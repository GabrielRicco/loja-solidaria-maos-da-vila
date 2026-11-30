import { Router } from 'express';
import { z } from 'zod';
import type { Contexto } from '../app.ts';
import { naoEncontrado } from '../erros.ts';
import { lerId, validar } from '../validacao.ts';
import { atualizarProduto, buscarProduto, criarProduto, listarProdutos } from '../produtos/repositorio.ts';
import { esquemaProduto } from '../produtos/esquemas.ts';
import { buscarPedidoPorId, listarPedidos, STATUS_PEDIDO } from '../pedidos/repositorio.ts';
import { mudarStatus, TRANSICOES_ADMIN } from '../pedidos/transicoes.ts';
import type { Pedido } from '../pedidos/repositorio.ts';
import { calcularResumo } from '../pedidos/resumo.ts';

const esquemaFiltroPedidos = z.object({ status: z.enum(STATUS_PEDIDO).optional() });
const esquemaStatus = z.object({ status: z.enum(['enviado', 'entregue', 'cancelado']) });
const comTransicoes = (pedido: Pedido) => ({ ...pedido, transicoes_permitidas: TRANSICOES_ADMIN[pedido.status] });

/** Montado em /admin, já atrás do autenticarAdmin. */
export function rotasAdmin(ctx: Contexto): Router {
  const r = Router();
  const { db } = ctx;

  r.get('/produtos', (_req, res) => {
    res.json(listarProdutos(db, { incluirInativos: true }));
  });

  r.post('/produtos', (req, res) => {
    res.status(201).json(criarProduto(db, validar(esquemaProduto, req.body)));
  });

  r.put('/produtos/:id', (req, res) => {
    const produto = atualizarProduto(db, lerId(req.params.id), validar(esquemaProduto, req.body));
    if (!produto) throw naoEncontrado('Produto');
    res.json(produto);
  });

  // Exclusão lógica: o produto some da loja, mas o histórico dos pedidos continua.
  r.delete('/produtos/:id', (req, res) => {
    const id = lerId(req.params.id);
    const produto = buscarProduto(db, id);
    if (!produto) throw naoEncontrado('Produto');
    atualizarProduto(db, id, { ...produto, ativo: false });
    res.status(204).end();
  });

  r.get('/pedidos', (req, res) => {
    const { status } = validar(esquemaFiltroPedidos, req.query);
    res.json(listarPedidos(db, status));
  });

  r.get('/pedidos/:id', (req, res) => {
    const pedido = buscarPedidoPorId(db, lerId(req.params.id));
    if (!pedido) throw naoEncontrado('Pedido');
    res.json(comTransicoes(pedido));
  });

  r.patch('/pedidos/:id/status', (req, res) => {
    const { status } = validar(esquemaStatus, req.body);
    res.json(comTransicoes(mudarStatus(db, lerId(req.params.id), status)));
  });

  r.get('/resumo', (_req, res) => {
    res.json(calcularResumo(db));
  });

  return r;
}
