import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { corpoPedido, criarContexto, loginAdmin } from './ajudantes.ts';
import { um } from '../src/db/banco.ts';

const CHAVE_DEMO = 'ls_demo_cafe_raizes_123456';

describe('autenticação dos parceiros', () => {
  it('recusa sem chave, com chave errada e com parceiro desativado', async () => {
    const { app, db } = criarContexto();
    expect((await request(app).get('/api/v1/parceiros/catalogo')).status).toBe(401);
    expect((await request(app).get('/api/v1/parceiros/catalogo').set('X-API-Key', 'ls_errada')).status).toBe(401);
    expect((await request(app).get('/api/v1/parceiros/catalogo').set('X-API-Key', CHAVE_DEMO)).status).toBe(200);
    db.prepare('UPDATE parceiros SET ativo = 0').run();
    const res = await request(app).get('/api/v1/parceiros/catalogo').set('X-API-Key', CHAVE_DEMO);
    expect(res.status).toBe(401);
    expect(res.body.erro.codigo).toBe('NAO_AUTENTICADO');
  });
});

describe('GET /api/v1/parceiros/catalogo', () => {
  it('lista apenas produtos ativos e com estoque', async () => {
    const { app, db } = criarContexto();
    db.prepare('UPDATE produtos SET estoque = 0 WHERE id = 9').run();
    db.prepare('UPDATE produtos SET ativo = 0 WHERE id = 2').run();
    const res = await request(app).get('/api/v1/parceiros/catalogo').set('X-API-Key', CHAVE_DEMO);
    expect(res.body).toHaveLength(13);
    expect(res.body.some((p: { id: number }) => p.id === 9 || p.id === 2)).toBe(false);
  });
});

describe('POST /api/v1/parceiros/pedidos', () => {
  it('exige Idempotency-Key', async () => {
    const { app } = criarContexto();
    const res = await request(app).post('/api/v1/parceiros/pedidos').set('X-API-Key', CHAVE_DEMO).send(corpoPedido());
    expect(res.status).toBe(400);
    expect(res.body.erro.mensagem).toContain('Idempotency-Key');
  });

  it('cria pedido de origem parceiro, sem doação', async () => {
    const { app, db } = criarContexto();
    const res = await request(app)
      .post('/api/v1/parceiros/pedidos')
      .set('X-API-Key', CHAVE_DEMO)
      .set('Idempotency-Key', 'cafe-001')
      .send(corpoPedido());
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ doacao_centavos: 0, total_centavos: 25500 });
    const linha = um<{ origem: string; parceiro_id: number }>(db, 'SELECT origem, parceiro_id FROM pedidos WHERE codigo = ?', res.body.codigo)!;
    expect(linha).toEqual({ origem: 'parceiro', parceiro_id: 1 });
  });

  it('repete o pedido com a mesma chave e não confunde com chaves do portal', async () => {
    const { app } = criarContexto();
    const portal = await request(app).post('/api/v1/pedidos').set('Idempotency-Key', 'k1').send(corpoPedido());
    const enviar = () =>
      request(app).post('/api/v1/parceiros/pedidos').set('X-API-Key', CHAVE_DEMO).set('Idempotency-Key', 'k1').send(corpoPedido());
    const primeiro = await enviar();
    const segundo = await enviar();
    expect(portal.status).toBe(201);
    expect(primeiro.status).toBe(201);
    expect(primeiro.body.codigo).not.toBe(portal.body.codigo);
    expect(segundo.status).toBe(200);
    expect(segundo.body.codigo).toBe(primeiro.body.codigo);
  });
});

describe('GET /api/v1/parceiros/pedidos/:codigo', () => {
  it('mostra apenas os pedidos do próprio parceiro', async () => {
    const { app } = criarContexto();
    const doParceiro = await request(app)
      .post('/api/v1/parceiros/pedidos')
      .set('X-API-Key', CHAVE_DEMO)
      .set('Idempotency-Key', 'cafe-002')
      .send(corpoPedido());
    const doPortal = await request(app).post('/api/v1/pedidos').send(corpoPedido({ itens: [{ produto_id: 13, quantidade: 1 }] }));
    const consultar = (codigo: string) => request(app).get(`/api/v1/parceiros/pedidos/${codigo}`).set('X-API-Key', CHAVE_DEMO);
    expect((await consultar(doParceiro.body.codigo)).status).toBe(200);
    expect((await consultar(doPortal.body.codigo)).status).toBe(404);
  });
});

describe('cadastro de parceiros (admin)', () => {
  it('cria parceiro mostrando a chave e o segredo uma única vez', async () => {
    const { app } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    const criado = await request(app)
      .post('/api/v1/admin/parceiros')
      .set('Authorization', auth)
      .send({ nome: 'Empório Verde', webhook_url: 'http://localhost:4200/webhooks' });
    expect(criado.status).toBe(201);
    expect(criado.body.api_key).toMatch(/^ls_/);
    expect(criado.body.webhook_segredo).toMatch(/^whsec_/);

    const catalogo = await request(app).get('/api/v1/parceiros/catalogo').set('X-API-Key', criado.body.api_key);
    expect(catalogo.status).toBe(200);

    const lista = await request(app).get('/api/v1/admin/parceiros').set('Authorization', auth);
    expect(lista.body).toHaveLength(2);
    for (const parceiro of lista.body) {
      expect(parceiro).not.toHaveProperty('api_key');
      expect(parceiro).not.toHaveProperty('api_key_hash');
      expect(parceiro).not.toHaveProperty('webhook_segredo');
    }
    expect(lista.body[1]).toMatchObject({ nome: 'Empório Verde', api_key_prefixo: criado.body.api_key.slice(0, 10), ativo: true });
  });

  it('valida os dados do parceiro', async () => {
    const { app } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    for (const webhook_url of ['ftp://servidor/x', 'nao-e-url']) {
      const res = await request(app).post('/api/v1/admin/parceiros').set('Authorization', auth).send({ nome: 'Teste', webhook_url });
      expect(res.status).toBe(400);
    }
  });

  it('desativa o parceiro e a chave deixa de funcionar', async () => {
    const { app } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    expect((await request(app).delete('/api/v1/admin/parceiros/1').set('Authorization', auth)).status).toBe(204);
    expect((await request(app).get('/api/v1/parceiros/catalogo').set('X-API-Key', CHAVE_DEMO)).status).toBe(401);
    expect((await request(app).delete('/api/v1/admin/parceiros/999').set('Authorization', auth)).status).toBe(404);
  });
});
