import { randomUUID } from 'node:crypto';
import express from 'express';
import { verificarAssinatura } from '@loja/comum';
import { paginaInicial } from './paginas.ts';

export type ConfigLojaParceira = { apiUrl: string; apiKey: string; webhookSegredo: string };
export type ProdutoCatalogo = { id: number; nome: string; categoria: string; preco_centavos: number; estoque: number };
export type PedidoLocal = { codigo: string; produto: string; status: string; total_centavos: number; criado_em: string; ultimo_evento_em?: string };
export type WebhookRecebido = { recebido_em: string; evento: string; codigo: string; status: string; assinatura_valida: boolean };
export type EstadoLoja = { pedidos: PedidoLocal[]; webhooks: WebhookRecebido[]; foraDoAr: boolean; ultimoErro: string | null };

/** Sistema falso de uma loja parceira ("Café Raízes") que revende os produtos da cooperativa. */
export function criarLojaParceira(config: ConfigLojaParceira) {
  const estado: EstadoLoja = { pedidos: [], webhooks: [], foraDoAr: false, ultimoErro: null };
  const app = express();

  async function chamarApi<T>(caminho: string, init: RequestInit = {}): Promise<T> {
    let resposta: Response;
    try {
      resposta = await fetch(`${config.apiUrl}${caminho}`, {
        ...init,
        headers: { 'Content-Type': 'application/json', 'X-API-Key': config.apiKey, ...(init.headers as Record<string, string>) },
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw new Error(`Não foi possível falar com a API da cooperativa em ${config.apiUrl}. Ela está rodando?`);
    }
    const corpo = await resposta.json().catch(() => null);
    if (!resposta.ok) throw new Error(corpo?.erro?.mensagem ?? `A API respondeu HTTP ${resposta.status}`);
    return corpo as T;
  }

  /** Escolhe um produto do catálogo e faz um pedido com Idempotency-Key. */
  async function criarPedidoTeste(): Promise<PedidoLocal> {
    const catalogo = await chamarApi<ProdutoCatalogo[]>('/parceiros/catalogo');
    const produto = catalogo[Math.floor(Math.random() * catalogo.length)];
    if (!produto) throw new Error('O catálogo da cooperativa está sem produtos com estoque.');
    const pedido = await chamarApi<{ codigo: string; status: string; total_centavos: number; criado_em: string }>('/parceiros/pedidos', {
      method: 'POST',
      headers: { 'Idempotency-Key': randomUUID() },
      body: JSON.stringify({
        cliente: {
          nome: 'Cliente do Café Raízes',
          email: 'pedidos@caferaizes.test',
          telefone: '11955554444',
          endereco: 'Retirada no Café Raízes - Rua do Comércio, 200',
        },
        itens: [{ produto_id: produto.id, quantidade: 1 }],
      }),
    });
    const local: PedidoLocal = {
      codigo: pedido.codigo,
      produto: produto.nome,
      status: pedido.status,
      total_centavos: pedido.total_centavos,
      criado_em: pedido.criado_em,
    };
    estado.pedidos.unshift(local);
    return local;
  }

  // O webhook precisa do corpo BRUTO (texto) para conferir a assinatura.
  app.post('/webhooks', express.text({ type: 'application/json' }), (req, res) => {
    if (estado.foraDoAr) {
      res.status(503).json({ erro: 'Loja fora do ar (simulação).' });
      return;
    }
    const corpo = typeof req.body === 'string' ? req.body : '';
    const assinaturaValida = verificarAssinatura(config.webhookSegredo, corpo, req.header('x-assinatura'));
    let evento: { evento?: string; criado_em?: string; dados?: { codigo?: string; status?: string } } = {};
    try {
      evento = JSON.parse(corpo);
    } catch {
      // corpo inválido: fica registrado com "?"
    }
    estado.webhooks.unshift({
      recebido_em: new Date().toISOString(),
      evento: evento.evento ?? '?',
      codigo: evento.dados?.codigo ?? '?',
      status: evento.dados?.status ?? '?',
      assinatura_valida: assinaturaValida,
    });
    if (!assinaturaValida) {
      res.status(401).json({ erro: 'Assinatura inválida.' });
      return;
    }
    const pedido = estado.pedidos.find((p) => p.codigo === evento.dados?.codigo);
    if (pedido && evento.dados?.status) {
      // retentativas podem chegar fora de ordem: só um evento mais novo muda o status
      const criadoEm = typeof evento.criado_em === 'string' ? evento.criado_em : '';
      if (!pedido.ultimo_evento_em || criadoEm > pedido.ultimo_evento_em) {
        pedido.status = evento.dados.status;
        if (criadoEm) pedido.ultimo_evento_em = criadoEm;
      }
    }
    res.json({ ok: true });
  });

  app.use(express.urlencoded({ extended: false }));

  app.get('/', async (_req, res) => {
    let catalogo: ProdutoCatalogo[] = [];
    let erroCatalogo: string | null = null;
    try {
      catalogo = await chamarApi<ProdutoCatalogo[]>('/parceiros/catalogo');
    } catch (e) {
      erroCatalogo = (e as Error).message;
    }
    res.type('html').send(paginaInicial({ estado, catalogo, erroCatalogo }));
  });

  app.post('/criar-pedido', async (_req, res) => {
    try {
      await criarPedidoTeste();
      estado.ultimoErro = null;
    } catch (e) {
      estado.ultimoErro = (e as Error).message;
    }
    res.redirect(303, '/');
  });

  app.post('/fora-do-ar', (_req, res) => {
    estado.foraDoAr = !estado.foraDoAr;
    res.redirect(303, '/');
  });

  app.get('/estado', (_req, res) => {
    res.json(estado);
  });

  return { app, estado, criarPedidoTeste };
}
