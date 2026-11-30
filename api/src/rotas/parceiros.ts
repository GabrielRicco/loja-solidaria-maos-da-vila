import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { Contexto } from '../app.ts';
import { ErroApi, naoEncontrado } from '../erros.ts';
import { autenticarParceiro } from '../middlewares/autenticarParceiro.ts';
import { criarPedido } from '../pedidos/criarPedido.ts';
import { esquemaPedidoParceiro } from '../pedidos/esquemas.ts';
import { buscarPedidoPorCodigo, formatarPedidoPublico } from '../pedidos/repositorio.ts';
import { listarProdutos } from '../produtos/repositorio.ts';
import { hashChave } from '../seguranca/chaves.ts';
import { lerChaveIdempotencia, validar } from '../validacao.ts';

/** Montado em /parceiros. Autenticação por X-API-Key e limite de 60 req/min por chave. */
export function rotasParceiros(ctx: Contexto): Router {
  const r = Router();

  r.use(
    rateLimit({
      windowMs: 60_000,
      limit: 60,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      keyGenerator: (req) => hashChave(req.header('x-api-key') ?? ''),
      handler: (_req, _res, next) =>
        next(new ErroApi(429, 'MUITAS_REQUISICOES', 'Limite de 60 requisições por minuto atingido. Aguarde um pouco.')),
    }),
  );
  r.use(autenticarParceiro(ctx.db));

  r.get('/catalogo', (_req, res) => {
    res.json(listarProdutos(ctx.db, { somenteComEstoque: true }));
  });

  r.post('/pedidos', async (req, res) => {
    const corpo = validar(esquemaPedidoParceiro, req.body);
    const chave = lerChaveIdempotencia(req, true);
    const { pedido, repetido } = await criarPedido(
      ctx,
      { tipo: 'parceiro', parceiroId: req.parceiro!.id },
      { ...corpo, doacao_centavos: 0 },
      chave,
      req.requestId,
    );
    if (repetido) res.setHeader('Idempotent-Replayed', 'true');
    res.status(repetido ? 200 : 201).json(formatarPedidoPublico(pedido));
  });

  r.get('/pedidos/:codigo', (req, res) => {
    const pedido = buscarPedidoPorCodigo(ctx.db, String(req.params.codigo).toUpperCase());
    if (!pedido || pedido.parceiro_id !== req.parceiro!.id) throw naoEncontrado('Pedido');
    res.json(formatarPedidoPublico(pedido));
  });

  return r;
}
