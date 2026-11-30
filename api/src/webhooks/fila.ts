import { randomUUID } from 'node:crypto';
import { agoraIso, type Banco } from '../db/banco.ts';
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

// PROCESSAMENTO_DA_FILA
