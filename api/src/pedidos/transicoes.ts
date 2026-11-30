import { agoraIso, emTransacao, type Banco } from '../db/banco.ts';
import { ErroApi, naoEncontrado } from '../erros.ts';
import { enfileirarEvento } from '../webhooks/fila.ts';
import { buscarPedidoPorCobranca, buscarPedidoPorId, type Pedido, type StatusPedido } from './repositorio.ts';

export type StatusAdmin = 'enviado' | 'entregue' | 'cancelado';

/** O que a coordenação pode fazer em cada status. "pago" só chega pelo webhook do gateway. */
export const TRANSICOES_ADMIN: Record<StatusPedido, StatusAdmin[]> = {
  aguardando_pagamento: ['cancelado'],
  pago: ['enviado', 'cancelado'],
  enviado: ['entregue'],
  entregue: [],
  cancelado: [],
};

export function mudarStatus(db: Banco, pedidoId: number, novo: StatusAdmin): Pedido {
  const pedido = buscarPedidoPorId(db, pedidoId);
  if (!pedido) throw naoEncontrado('Pedido');
  if (!TRANSICOES_ADMIN[pedido.status].includes(novo)) {
    throw new ErroApi(409, 'TRANSICAO_INVALIDA', `Não é possível mudar o pedido de "${pedido.status}" para "${novo}".`);
  }
  emTransacao(db, () => {
    const agora = agoraIso();
    db.prepare('UPDATE pedidos SET status = ?, atualizado_em = ? WHERE id = ?').run(novo, agora, pedidoId);
    if (novo === 'cancelado') {
      for (const item of pedido.itens) {
        db.prepare('UPDATE produtos SET estoque = estoque + ?, atualizado_em = ? WHERE id = ?').run(item.quantidade, agora, item.produto_id);
      }
    }
    enfileirarEvento(db, pedidoId, `pedido.${novo}`);
  });
  return buscarPedidoPorId(db, pedidoId)!;
}

/** Chamado pelo webhook do gateway. Idempotente: avisos repetidos não mudam nada. */
export function confirmarPagamento(db: Banco, cobrancaId: string, valorCentavos?: number): { pedido: Pedido; alterado: boolean } {
  const pedido = buscarPedidoPorCobranca(db, cobrancaId);
  if (!pedido) throw naoEncontrado('Pedido para esta cobrança');
  if (valorCentavos !== undefined && valorCentavos !== pedido.total_centavos) {
    throw new ErroApi(400, 'VALIDACAO', 'O valor pago não confere com o total do pedido.');
  }
  if (pedido.status !== 'aguardando_pagamento') {
    if (pedido.status === 'cancelado') console.warn(`Pagamento recebido para o pedido cancelado ${pedido.codigo}: devolver o valor ao cliente.`);
    return { pedido, alterado: false };
  }
  emTransacao(db, () => {
    const agora = agoraIso();
    db.prepare("UPDATE pedidos SET status = 'pago', pago_em = ?, atualizado_em = ? WHERE id = ?").run(agora, agora, pedido.id);
    enfileirarEvento(db, pedido.id, 'pedido.pago');
  });
  return { pedido: buscarPedidoPorId(db, pedido.id)!, alterado: true };
}
