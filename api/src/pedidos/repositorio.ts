import type { SQLInputValue } from 'node:sqlite';
import { todos, um, type Banco } from '../db/banco.ts';

export const STATUS_PEDIDO = ['aguardando_pagamento', 'pago', 'enviado', 'entregue', 'cancelado'] as const;
export type StatusPedido = (typeof STATUS_PEDIDO)[number];

export type Origem = { tipo: 'portal' } | { tipo: 'parceiro'; parceiroId: number };

export type ItemPedido = {
  produto_id: number;
  nome_produto: string;
  quantidade: number;
  preco_unitario_centavos: number;
};

export type Pedido = {
  id: number;
  codigo: string;
  origem: 'portal' | 'parceiro';
  parceiro_id: number | null;
  cliente_nome: string;
  cliente_email: string;
  cliente_telefone: string;
  endereco: string;
  status: StatusPedido;
  subtotal_centavos: number;
  doacao_centavos: number;
  total_centavos: number;
  cobranca_id: string;
  pix_copia_e_cola: string;
  idempotency_key: string | null;
  criado_em: string;
  pago_em: string | null;
  atualizado_em: string;
  itens: ItemPedido[];
};

function carregar(db: Banco, where: string, ...params: SQLInputValue[]): Pedido | undefined {
  const linha = um<Omit<Pedido, 'itens'>>(db, `SELECT * FROM pedidos WHERE ${where}`, ...params);
  if (!linha) return undefined;
  const itens = todos<ItemPedido>(
    db,
    'SELECT produto_id, nome_produto, quantidade, preco_unitario_centavos FROM itens_pedido WHERE pedido_id = ? ORDER BY id',
    linha.id,
  );
  return { ...linha, itens };
}

export const buscarPedidoPorId = (db: Banco, id: number) => carregar(db, 'id = ?', id);
export const buscarPedidoPorCodigo = (db: Banco, codigo: string) => carregar(db, 'codigo = ?', codigo);
export const buscarPedidoPorCobranca = (db: Banco, cobrancaId: string) => carregar(db, 'cobranca_id = ?', cobrancaId);

export function buscarPedidoPorChave(db: Banco, origem: Origem, chave: string): Pedido | undefined {
  const parceiroId = origem.tipo === 'parceiro' ? origem.parceiroId : 0;
  return carregar(db, 'origem = ? AND COALESCE(parceiro_id, 0) = ? AND idempotency_key = ?', origem.tipo, parceiroId, chave);
}

export function listarPedidos(db: Banco, status?: StatusPedido): Pedido[] {
  const ids = status
    ? todos<{ id: number }>(db, 'SELECT id FROM pedidos WHERE status = ? ORDER BY id DESC', status)
    : todos<{ id: number }>(db, 'SELECT id FROM pedidos ORDER BY id DESC');
  return ids.map(({ id }) => buscarPedidoPorId(db, id)!);
}

/** "maria@exemplo.test" -> "ma***@exemplo.test" */
export function mascararEmail(email: string): string {
  const [usuario = '', dominio = ''] = email.split('@');
  return `${usuario.slice(0, 2)}***@${dominio}`;
}

/** Visão segura para o cliente e o parceiro: sem endereço e com e-mail mascarado. */
export function formatarPedidoPublico(p: Pedido) {
  const aguardando = p.status === 'aguardando_pagamento';
  return {
    codigo: p.codigo,
    status: p.status,
    cliente_nome: p.cliente_nome,
    cliente_email: mascararEmail(p.cliente_email),
    itens: p.itens,
    subtotal_centavos: p.subtotal_centavos,
    doacao_centavos: p.doacao_centavos,
    total_centavos: p.total_centavos,
    cobranca_id: aguardando ? p.cobranca_id : null,
    pix_copia_e_cola: aguardando ? p.pix_copia_e_cola : null,
    criado_em: p.criado_em,
    pago_em: p.pago_em,
    atualizado_em: p.atualizado_em,
  };
}
