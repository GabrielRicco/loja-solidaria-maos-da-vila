import type { Contexto } from '../app.ts';
import { agoraIso, emTransacao, type Banco } from '../db/banco.ts';
import { ErroApi } from '../erros.ts';
import type { Cobranca } from '../gateway/gateway.ts';
import { buscarProduto, type Produto } from '../produtos/repositorio.ts';
import { gerarCodigoUnico } from './codigo.ts';
import type { EntradaPedido } from './esquemas.ts';
import { buscarPedidoPorChave, buscarPedidoPorId, type Origem, type Pedido } from './repositorio.ts';

type Item = EntradaPedido['itens'][number];

function checarEstoque(db: Banco, itens: Item[]): void {
  const faltando = itens.flatMap((item) => {
    const produto = buscarProduto(db, item.produto_id)!;
    return produto.estoque < item.quantidade
      ? [{ produto_id: produto.id, nome: produto.nome, disponivel: produto.estoque, solicitado: item.quantidade }]
      : [];
  });
  if (faltando.length > 0) {
    throw new ErroApi(409, 'ESTOQUE_INSUFICIENTE', 'Não há estoque suficiente para alguns itens do pedido.', faltando);
  }
}

// SQLITE_CONSTRAINT_UNIQUE
const ehViolacaoUnica = (erro: unknown) => (erro as { errcode?: number }).errcode === 2067;

export async function criarPedido(
  ctx: Contexto,
  origem: Origem,
  entrada: EntradaPedido,
  chave: string | null,
  requestId?: string,
): Promise<{ pedido: Pedido; repetido: boolean }> {
  const { db } = ctx;

  // 1. Idempotência: a mesma chave devolve o pedido já criado.
  if (chave) {
    const existente = buscarPedidoPorChave(db, origem, chave);
    if (existente) return { pedido: existente, repetido: true };
  }

  // 2. Produtos e estoque (antes de chamar o gateway, para não criar cobranças à toa).
  const produtos = new Map<number, Produto>();
  for (const item of entrada.itens) {
    const produto = buscarProduto(db, item.produto_id);
    if (!produto || !produto.ativo) {
      throw new ErroApi(400, 'VALIDACAO', 'O pedido tem produtos inexistentes ou indisponíveis.', [
        { campo: 'itens', produto_id: item.produto_id },
      ]);
    }
    produtos.set(produto.id, produto);
  }
  checarEstoque(db, entrada.itens);

  // 3. Valores calculados SEMPRE no servidor.
  const subtotal = entrada.itens.reduce((soma, item) => soma + produtos.get(item.produto_id)!.preco_centavos * item.quantidade, 0);
  const total = subtotal + entrada.doacao_centavos;
  const codigo = gerarCodigoUnico(db);

  // 4. Cobrança PIX no gateway (o cliente HTTP tem timeout de 5 s).
  let cobranca: Cobranca;
  try {
    cobranca = await ctx.gateway.criarCobranca(
      { valor_centavos: total, referencia: codigo, webhook_url: `${ctx.config.urlPublicaApi}/api/v1/webhooks/pagamentos` },
      requestId,
    );
  } catch (erro) {
    console.error(`[${requestId ?? '-'}] falha ao criar cobrança no gateway: ${(erro as Error).message}`);
    throw new ErroApi(503, 'GATEWAY_INDISPONIVEL', 'O serviço de pagamento está indisponível no momento. Tente novamente em instantes.');
  }

  // 5. Grava o pedido e reserva o estoque numa única transação.
  try {
    const pedidoId = emTransacao(db, () => {
      checarEstoque(db, entrada.itens); // o estoque pode ter mudado durante a chamada ao gateway
      const agora = agoraIso();
      for (const item of entrada.itens) {
        db.prepare('UPDATE produtos SET estoque = estoque - ?, atualizado_em = ? WHERE id = ?').run(item.quantidade, agora, item.produto_id);
      }
      const { cliente } = entrada;
      const resultado = db
        .prepare(
          `INSERT INTO pedidos (codigo, origem, parceiro_id, cliente_nome, cliente_email, cliente_telefone, endereco, status,
             subtotal_centavos, doacao_centavos, total_centavos, cobranca_id, pix_copia_e_cola, idempotency_key, criado_em, atualizado_em)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'aguardando_pagamento', ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          codigo,
          origem.tipo,
          origem.tipo === 'parceiro' ? origem.parceiroId : null,
          cliente.nome,
          cliente.email,
          cliente.telefone,
          cliente.endereco,
          subtotal,
          entrada.doacao_centavos,
          total,
          cobranca.id,
          cobranca.pix_copia_e_cola,
          chave,
          agora,
          agora,
        );
      const id = Number(resultado.lastInsertRowid);
      const inserirItem = db.prepare(
        'INSERT INTO itens_pedido (pedido_id, produto_id, nome_produto, quantidade, preco_unitario_centavos) VALUES (?, ?, ?, ?, ?)',
      );
      for (const item of entrada.itens) {
        const produto = produtos.get(item.produto_id)!;
        inserirItem.run(id, produto.id, produto.nome, item.quantidade, produto.preco_centavos);
      }
      return id;
    });
    return { pedido: buscarPedidoPorId(db, pedidoId)!, repetido: false };
  } catch (erro) {
    // Duas requisições simultâneas com a mesma chave: devolve a que gravou primeiro.
    if (chave && ehViolacaoUnica(erro)) {
      const existente = buscarPedidoPorChave(db, origem, chave);
      if (existente) return { pedido: existente, repetido: true };
    }
    throw erro;
  }
}
