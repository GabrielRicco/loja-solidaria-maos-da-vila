import { todos, um, type Banco } from '../db/banco.ts';
import { STATUS_PEDIDO, type StatusPedido } from './repositorio.ts';

export const PERCENTUAL_FUNDO = 0.1;
export const LIMITE_ESTOQUE_BAIXO = 3;

export function calcularResumo(db: Banco, agora = new Date()) {
  const inicioMes = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), 1)).toISOString();
  const mes = um<{ vendas: number; doacoes: number; pedidos: number }>(
    db,
    `SELECT COALESCE(SUM(subtotal_centavos), 0) AS vendas, COALESCE(SUM(doacao_centavos), 0) AS doacoes, COUNT(*) AS pedidos
     FROM pedidos WHERE status IN ('pago', 'enviado', 'entregue') AND pago_em >= ?`,
    inicioMes,
  )!;

  const pedidosPorStatus = Object.fromEntries(STATUS_PEDIDO.map((s) => [s, 0])) as Record<StatusPedido, number>;
  for (const linha of todos<{ status: StatusPedido; total: number }>(db, 'SELECT status, COUNT(*) AS total FROM pedidos GROUP BY status')) {
    pedidosPorStatus[linha.status] = linha.total;
  }

  return {
    mes: inicioMes.slice(0, 7),
    vendas_mes_centavos: mes.vendas,
    doacoes_mes_centavos: mes.doacoes,
    fundo_cooperativa_centavos: Math.round(mes.vendas * PERCENTUAL_FUNDO),
    pedidos_pagos_mes: mes.pedidos,
    pedidos_por_status: pedidosPorStatus,
    estoque_baixo: todos<{ id: number; nome: string; estoque: number }>(
      db,
      'SELECT id, nome, estoque FROM produtos WHERE ativo = 1 AND estoque <= ? ORDER BY estoque, id',
      LIMITE_ESTOQUE_BAIXO,
    ),
    ultimos_pedidos: todos<{ id: number; codigo: string; cliente_nome: string; status: StatusPedido; total_centavos: number; criado_em: string }>(
      db,
      'SELECT id, codigo, cliente_nome, status, total_centavos, criado_em FROM pedidos ORDER BY id DESC LIMIT 5',
    ),
    webhooks_com_falha: um<{ n: number }>(db, "SELECT COUNT(*) AS n FROM webhooks_saida WHERE status = 'falhou'")!.n,
  };
}
