import { Router } from 'express';
import type { Contexto } from '../app.ts';
import { naoEncontrado } from '../erros.ts';
import { lerId, validar } from '../validacao.ts';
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

  // PEDIDOS_PUBLICOS

  return r;
}
