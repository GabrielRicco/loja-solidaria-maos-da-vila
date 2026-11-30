import { Router } from 'express';
import type { Contexto } from '../app.ts';
import { naoEncontrado } from '../erros.ts';
import { lerChaveIdempotencia, lerId, validar } from '../validacao.ts';
import { criarPedido } from '../pedidos/criarPedido.ts';
import { esquemaPedidoPortal } from '../pedidos/esquemas.ts';
import { buscarPedidoPorCodigo, formatarPedidoPublico } from '../pedidos/repositorio.ts';
import { buscarProduto, listarProdutos } from '../produtos/repositorio.ts';
import { esquemaFiltroProdutos } from '../produtos/esquemas.ts';

export function rotasPublicas(ctx: Contexto): Router {
  const r = Router();

  r.get('/produtos', (req, res) => {
    const filtro = validar(esquemaFiltroProdutos, req.query);
    res.json(listarProdutos(ctx.db, filtro));
  });

  r.get('/produtos/:id', (req, res) => {
    const produto = buscarProduto(ctx.db, lerId(req.params.id));
    if (!produto || !produto.ativo) throw naoEncontrado('Produto');
    res.json(produto);
  });

  r.post('/pedidos', async (req, res) => {
    const entrada = validar(esquemaPedidoPortal, req.body);
    const chave = lerChaveIdempotencia(req, false);
    const { pedido, repetido } = await criarPedido(ctx, { tipo: 'portal' }, entrada, chave, req.requestId);
    if (repetido) res.setHeader('Idempotent-Replayed', 'true');
    res.status(repetido ? 200 : 201).json(formatarPedidoPublico(pedido));
  });

  r.get('/pedidos/:codigo', (req, res) => {
    const pedido = buscarPedidoPorCodigo(ctx.db, String(req.params.codigo).toUpperCase());
    if (!pedido) throw naoEncontrado('Pedido');
    res.json(formatarPedidoPublico(pedido));
  });

  return r;
}
