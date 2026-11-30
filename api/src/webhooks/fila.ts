import { randomUUID } from 'node:crypto';
import { assinar } from '@loja/comum';
import { agoraIso, todos, um, type Banco } from '../db/banco.ts';
import { ErroApi, naoEncontrado } from '../erros.ts';
import { buscarPedidoPorId } from '../pedidos/repositorio.ts';

export type EventoPedido = 'pedido.pago' | 'pedido.enviado' | 'pedido.entregue' | 'pedido.cancelado';

/**
 * Coloca um aviso para o parceiro na fila (padrão outbox). Só vale para pedidos de origem "parceiro".
 * Chame DEPOIS de atualizar o status e dentro da mesma transação.
 */
export function enfileirarEvento(db: Banco, pedidoId: number, evento: EventoPedido): void {
  const pedido = buscarPedidoPorId(db, pedidoId);
  if (!pedido || pedido.origem !== 'parceiro' || pedido.parceiro_id === null) return;
  const agora = agoraIso();
  const payload = {
    id_evento: randomUUID(),
    evento,
    criado_em: agora,
    dados: { codigo: pedido.codigo, status: pedido.status, total_centavos: pedido.total_centavos, itens: pedido.itens },
  };
  db.prepare(
    `INSERT INTO webhooks_saida (parceiro_id, pedido_id, evento, payload, status, tentativas, proxima_tentativa_em, criado_em)
     VALUES (?, ?, ?, ?, 'pendente', 0, ?, ?)`,
  ).run(pedido.parceiro_id, pedido.id, evento, JSON.stringify(payload), agora, agora);
}

/** Espera depois da 1ª, 2ª, 3ª e 4ª falha. Na 5ª falha o webhook vira "falhou". */
export const INTERVALOS_REENVIO_MS = [5_000, 15_000, 45_000, 120_000];
export const MAX_TENTATIVAS = 5;

export type Enviador = (url: string, corpo: string, headers: Record<string, string>) => Promise<number>;

export const enviarHttp: Enviador = async (url, corpo, headers) => {
  const resposta = await fetch(url, { method: 'POST', headers, body: corpo, signal: AbortSignal.timeout(5000) });
  return resposta.status;
};

type Pendente = { id: number; evento: string; payload: string; tentativas: number; webhook_url: string; webhook_segredo: string };

/** Envia os webhooks pendentes cuja hora chegou. Devolve quantos foram processados. */
export async function processarFila(db: Banco, enviar: Enviador = enviarHttp, agora = new Date()): Promise<number> {
  const agoraTexto = agora.toISOString();
  const pendentes = todos<Pendente>(
    db,
    `SELECT w.id, w.evento, w.payload, w.tentativas, p.webhook_url, p.webhook_segredo
     FROM webhooks_saida w JOIN parceiros p ON p.id = w.parceiro_id
     WHERE w.status = 'pendente' AND w.proxima_tentativa_em <= ?
     ORDER BY w.id LIMIT 20`,
    agoraTexto,
  );

  for (const webhook of pendentes) {
    const headers = {
      'Content-Type': 'application/json',
      'X-Evento': webhook.evento,
      'X-Assinatura': assinar(webhook.webhook_segredo, webhook.payload, Math.floor(agora.getTime() / 1000)),
    };
    let statusHttp: number | null = null;
    let erro: string | null = null;
    try {
      statusHttp = await enviar(webhook.webhook_url, webhook.payload, headers);
      if (statusHttp < 200 || statusHttp >= 300) erro = `Parceiro respondeu HTTP ${statusHttp}`;
    } catch (e) {
      erro = `Falha de conexão: ${(e as Error).message}`;
    }

    const tentativas = webhook.tentativas + 1;
    if (!erro) {
      db.prepare("UPDATE webhooks_saida SET status = 'entregue', tentativas = ?, ultimo_status_http = ?, ultimo_erro = NULL, entregue_em = ? WHERE id = ?")
        .run(tentativas, statusHttp, agoraTexto, webhook.id);
    } else if (tentativas >= MAX_TENTATIVAS) {
      db.prepare("UPDATE webhooks_saida SET status = 'falhou', tentativas = ?, ultimo_status_http = ?, ultimo_erro = ? WHERE id = ?")
        .run(tentativas, statusHttp, erro, webhook.id);
    } else {
      const proxima = new Date(agora.getTime() + INTERVALOS_REENVIO_MS[tentativas - 1]).toISOString();
      db.prepare('UPDATE webhooks_saida SET tentativas = ?, ultimo_status_http = ?, ultimo_erro = ?, proxima_tentativa_em = ? WHERE id = ?')
        .run(tentativas, statusHttp, erro, proxima, webhook.id);
    }
  }
  return pendentes.length;
}

/** Roda processarFila a cada `intervaloMs`, sem sobrepor execuções. Devolve a função que para o worker. */
export function iniciarWorkerWebhooks(db: Banco, intervaloMs = 2000, enviar: Enviador = enviarHttp): () => void {
  let ocupado = false;
  const timer = setInterval(async () => {
    if (ocupado) return;
    ocupado = true;
    try {
      await processarFila(db, enviar);
    } catch (e) {
      console.error('Erro no worker de webhooks:', e);
    } finally {
      ocupado = false;
    }
  }, intervaloMs);
  return () => clearInterval(timer);
}

export const STATUS_WEBHOOK = ['pendente', 'entregue', 'falhou'] as const;

export type WebhookSaida = {
  id: number;
  parceiro_id: number;
  parceiro_nome: string;
  pedido_id: number;
  pedido_codigo: string;
  evento: string;
  status: (typeof STATUS_WEBHOOK)[number];
  tentativas: number;
  proxima_tentativa_em: string;
  ultimo_status_http: number | null;
  ultimo_erro: string | null;
  criado_em: string;
  entregue_em: string | null;
};

const SELECT_WEBHOOK = `
  SELECT w.id, w.parceiro_id, p.nome AS parceiro_nome, w.pedido_id, pd.codigo AS pedido_codigo, w.evento, w.status,
         w.tentativas, w.proxima_tentativa_em, w.ultimo_status_http, w.ultimo_erro, w.criado_em, w.entregue_em
  FROM webhooks_saida w
  JOIN parceiros p ON p.id = w.parceiro_id
  JOIN pedidos pd ON pd.id = w.pedido_id`;

export function listarWebhooks(db: Banco, status?: WebhookSaida['status']): WebhookSaida[] {
  return status
    ? todos<WebhookSaida>(db, `${SELECT_WEBHOOK} WHERE w.status = ? ORDER BY w.id DESC LIMIT 100`, status)
    : todos<WebhookSaida>(db, `${SELECT_WEBHOOK} ORDER BY w.id DESC LIMIT 100`);
}

/** Reenvio manual pelo admin: volta um webhook "falhou" para a fila, com as tentativas zeradas. */
export function reenviarWebhook(db: Banco, id: number): WebhookSaida {
  const atual = um<{ status: string }>(db, 'SELECT status FROM webhooks_saida WHERE id = ?', id);
  if (!atual) throw naoEncontrado('Webhook');
  if (atual.status !== 'falhou') throw new ErroApi(409, 'TRANSICAO_INVALIDA', 'Só é possível reenviar webhooks que falharam.');
  db.prepare("UPDATE webhooks_saida SET status = 'pendente', tentativas = 0, proxima_tentativa_em = ?, ultimo_erro = NULL WHERE id = ?")
    .run(agoraIso(), id);
  return um<WebhookSaida>(db, `${SELECT_WEBHOOK} WHERE w.id = ?`, id)!;
}
