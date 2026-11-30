import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { assinar } from '@loja/comum';
import { corpoPedido, criarContexto, loginAdmin } from './ajudantes.ts';
import { todos, um } from '../src/db/banco.ts';

const SEGREDO_GATEWAY = 'dev-gateway-webhook-segredo';
const CHAVE_DEMO = 'ls_demo_cafe_raizes_123456';
type App = ReturnType<typeof criarContexto>['app'];

/** Simula o gateway chamando a API com um webhook assinado. */
function webhookPagamento(
  app: App,
  dados: { cobranca_id: string; valor_centavos?: number },
  opcoes: { segredo?: string; atrasoSeg?: number } = {},
) {
  const corpo = JSON.stringify({ id_evento: 'evt_1', evento: 'cobranca.paga', pago_em: new Date().toISOString(), ...dados });
  const agoraSeg = Math.floor(Date.now() / 1000) - (opcoes.atrasoSeg ?? 0);
  return request(app)
    .post('/api/v1/webhooks/pagamentos')
    .set('Content-Type', 'application/json')
    .set('X-Assinatura', assinar(opcoes.segredo ?? SEGREDO_GATEWAY, corpo, agoraSeg))
    .send(corpo);
}

async function idDoPedido(app: App, auth: string, codigo: string): Promise<number> {
  const lista = await request(app).get('/api/v1/admin/pedidos').set('Authorization', auth);
  return lista.body.find((p: { codigo: string }) => p.codigo === codigo).id;
}

describe('POST /api/v1/webhooks/pagamentos', () => {
  it('confirma o pagamento com assinatura válida', async () => {
    const { app } = criarContexto();
    const pedido = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    const res = await webhookPagamento(app, { cobranca_id: pedido.body.cobranca_id, valor_centavos: 26500 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ recebido: true, codigo: pedido.body.codigo, status: 'pago', alterado: true });

    const consulta = await request(app).get(`/api/v1/pedidos/${pedido.body.codigo}`);
    expect(consulta.body.status).toBe('pago');
    expect(consulta.body.pago_em).toBeTruthy();
    expect(consulta.body.pix_copia_e_cola).toBeNull();
  });

  it('recusa assinatura inválida ou vencida', async () => {
    const { app } = criarContexto();
    const pedido = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    const errada = await webhookPagamento(app, { cobranca_id: pedido.body.cobranca_id }, { segredo: 'outro' });
    const vencida = await webhookPagamento(app, { cobranca_id: pedido.body.cobranca_id }, { atrasoSeg: 600 });
    for (const res of [errada, vencida]) {
      expect(res.status).toBe(401);
      expect(res.body.erro.codigo).toBe('ASSINATURA_INVALIDA');
    }
    expect((await request(app).get(`/api/v1/pedidos/${pedido.body.codigo}`)).body.status).toBe('aguardando_pagamento');
  });

  it('é idempotente: o mesmo aviso repetido não muda nada', async () => {
    const { app } = criarContexto();
    const pedido = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    await webhookPagamento(app, { cobranca_id: pedido.body.cobranca_id });
    const repetido = await webhookPagamento(app, { cobranca_id: pedido.body.cobranca_id });
    expect(repetido.status).toBe(200);
    expect(repetido.body.alterado).toBe(false);
  });

  it('404 para cobrança desconhecida e 400 para valor divergente', async () => {
    const { app } = criarContexto();
    const pedido = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    expect((await webhookPagamento(app, { cobranca_id: 'cob_nao_existe' })).status).toBe(404);
    const divergente = await webhookPagamento(app, { cobranca_id: pedido.body.cobranca_id, valor_centavos: 1 });
    expect(divergente.status).toBe(400);
    expect(divergente.body.erro.codigo).toBe('VALIDACAO');
  });

  it('não reativa pedido cancelado', async () => {
    const { app } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    const pedido = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    const id = await idDoPedido(app, auth, pedido.body.codigo);
    await request(app).patch(`/api/v1/admin/pedidos/${id}/status`).set('Authorization', auth).send({ status: 'cancelado' });
    const res = await webhookPagamento(app, { cobranca_id: pedido.body.cobranca_id });
    expect(res.body).toMatchObject({ status: 'cancelado', alterado: false });
  });
});

describe('PATCH /api/v1/admin/pedidos/:id/status', () => {
  it('segue o fluxo pago → enviado → entregue', async () => {
    const { app } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    const pedido = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    const id = await idDoPedido(app, auth, pedido.body.codigo);

    const antes = await request(app).get(`/api/v1/admin/pedidos/${id}`).set('Authorization', auth);
    expect(antes.body.transicoes_permitidas).toEqual(['cancelado']);

    await webhookPagamento(app, { cobranca_id: pedido.body.cobranca_id });
    const enviado = await request(app).patch(`/api/v1/admin/pedidos/${id}/status`).set('Authorization', auth).send({ status: 'enviado' });
    expect(enviado.status).toBe(200);
    expect(enviado.body).toMatchObject({ status: 'enviado', transicoes_permitidas: ['entregue'] });
    const entregue = await request(app).patch(`/api/v1/admin/pedidos/${id}/status`).set('Authorization', auth).send({ status: 'entregue' });
    expect(entregue.body).toMatchObject({ status: 'entregue', transicoes_permitidas: [] });
  });

  it('recusa transições inválidas', async () => {
    const { app } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    const pedido = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    const id = await idDoPedido(app, auth, pedido.body.codigo);
    const pularPagamento = await request(app).patch(`/api/v1/admin/pedidos/${id}/status`).set('Authorization', auth).send({ status: 'enviado' });
    expect(pularPagamento.status).toBe(409);
    expect(pularPagamento.body.erro.codigo).toBe('TRANSICAO_INVALIDA');
    // "pago" só pode vir do gateway
    expect((await request(app).patch(`/api/v1/admin/pedidos/${id}/status`).set('Authorization', auth).send({ status: 'pago' })).status).toBe(400);
  });

  it('cancelar devolve o estoque, e cancelar de novo dá 409', async () => {
    const { app, db } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    const pedido = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    const id = await idDoPedido(app, auth, pedido.body.codigo);
    const estoque = () => um<{ estoque: number }>(db, 'SELECT estoque FROM produtos WHERE id = 1')!.estoque;
    expect(estoque()).toBe(2);
    expect((await request(app).patch(`/api/v1/admin/pedidos/${id}/status`).set('Authorization', auth).send({ status: 'cancelado' })).status).toBe(200);
    expect(estoque()).toBe(4);
    expect((await request(app).patch(`/api/v1/admin/pedidos/${id}/status`).set('Authorization', auth).send({ status: 'cancelado' })).status).toBe(409);
  });
});

describe('fila de webhooks para parceiros', () => {
  it('pedido de parceiro enfileira um evento a cada mudança de status', async () => {
    const { app, db } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    const pedido = await request(app)
      .post('/api/v1/parceiros/pedidos')
      .set('X-API-Key', CHAVE_DEMO)
      .set('Idempotency-Key', 'fila-1')
      .send(corpoPedido());
    await webhookPagamento(app, { cobranca_id: pedido.body.cobranca_id });
    const id = await idDoPedido(app, auth, pedido.body.codigo);
    await request(app).patch(`/api/v1/admin/pedidos/${id}/status`).set('Authorization', auth).send({ status: 'enviado' });

    const fila = todos<{ evento: string; status: string; payload: string; parceiro_id: number }>(
      db,
      'SELECT evento, status, payload, parceiro_id FROM webhooks_saida ORDER BY id',
    );
    expect(fila.map((w) => w.evento)).toEqual(['pedido.pago', 'pedido.enviado']);
    expect(fila.every((w) => w.status === 'pendente' && w.parceiro_id === 1)).toBe(true);
    expect(JSON.parse(fila[0].payload)).toMatchObject({ evento: 'pedido.pago', dados: { codigo: pedido.body.codigo, status: 'pago' } });
  });

  it('pedido do portal não gera webhook', async () => {
    const { app, db } = criarContexto();
    const pedido = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    await webhookPagamento(app, { cobranca_id: pedido.body.cobranca_id });
    expect(um<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM webhooks_saida')!.n).toBe(0);
  });
});
