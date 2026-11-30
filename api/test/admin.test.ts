import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { corpoPedido, criarContexto, loginAdmin } from './ajudantes.ts';

const novoProduto = {
  nome: 'Porta-copos de crochê',
  descricao: 'Jogo com 6 peças.',
  categoria: 'croche',
  artesa: 'Rita Moura',
  preco_centavos: 2000,
  estoque: 10,
};

describe('POST /api/v1/auth/login', () => {
  it('devolve token com as credenciais corretas (e-mail sem diferenciar maiúsculas)', async () => {
    const { app } = criarContexto();
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'ADMIN@maosdavila.test', senha: 'artesanato123' });
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.admin).toEqual({ nome: 'Coordenação Mãos da Vila', email: 'admin@maosdavila.test' });
  });

  it('recusa senha errada e e-mail desconhecido', async () => {
    const { app } = criarContexto();
    for (const corpo of [
      { email: 'admin@maosdavila.test', senha: 'errada' },
      { email: 'ninguem@maosdavila.test', senha: 'artesanato123' },
    ]) {
      const res = await request(app).post('/api/v1/auth/login').send(corpo);
      expect(res.status).toBe(401);
      expect(res.body.erro.codigo).toBe('NAO_AUTENTICADO');
    }
  });

  it('bloqueia depois de 5 tentativas em um minuto', async () => {
    const { app } = criarContexto();
    for (let i = 0; i < 5; i++) {
      await request(app).post('/api/v1/auth/login').send({ email: 'admin@maosdavila.test', senha: 'errada' });
    }
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'admin@maosdavila.test', senha: 'artesanato123' });
    expect(res.status).toBe(429);
    expect(res.body.erro.codigo).toBe('MUITAS_REQUISICOES');
  });
});

describe('rotas /api/v1/admin', () => {
  it('exigem um token válido', async () => {
    const { app } = criarContexto();
    expect((await request(app).get('/api/v1/admin/produtos')).status).toBe(401);
    const res = await request(app).get('/api/v1/admin/produtos').set('Authorization', 'Bearer token-falso');
    expect(res.status).toBe(401);
    expect(res.body.erro.codigo).toBe('NAO_AUTENTICADO');
  });

  it('listam todos os produtos, inclusive os inativos', async () => {
    const { app, db } = criarContexto();
    db.prepare('UPDATE produtos SET ativo = 0 WHERE id = 1').run();
    const token = await loginAdmin(app);
    const res = await request(app).get('/api/v1/admin/produtos').set('Authorization', `Bearer ${token}`);
    expect(res.body).toHaveLength(15);
    expect(res.body[0]).toMatchObject({ id: 1, ativo: false });
  });

  it('criam, editam e desativam um produto', async () => {
    const { app } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    const criado = await request(app).post('/api/v1/admin/produtos').set('Authorization', auth).send(novoProduto);
    expect(criado.status).toBe(201);
    expect(criado.body).toMatchObject({ id: 16, ...novoProduto, ativo: true });

    const editado = await request(app)
      .put('/api/v1/admin/produtos/16')
      .set('Authorization', auth)
      .send({ ...novoProduto, preco_centavos: 2500 });
    expect(editado.status).toBe(200);
    expect(editado.body.preco_centavos).toBe(2500);

    expect((await request(app).delete('/api/v1/admin/produtos/16').set('Authorization', auth)).status).toBe(204);
    expect((await request(app).get('/api/v1/produtos/16')).status).toBe(404);
  });

  it('validam o produto e respondem 404 para id desconhecido', async () => {
    const { app } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    const invalido = await request(app).post('/api/v1/admin/produtos').set('Authorization', auth).send({ ...novoProduto, categoria: 'madeira' });
    expect(invalido.status).toBe(400);
    expect((await request(app).put('/api/v1/admin/produtos/999').set('Authorization', auth).send(novoProduto)).status).toBe(404);
    expect((await request(app).delete('/api/v1/admin/produtos/999').set('Authorization', auth)).status).toBe(404);
  });

  it('listam e detalham pedidos com os dados completos do cliente', async () => {
    const { app } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    await request(app).post('/api/v1/pedidos').send(corpoPedido());
    const segundo = await request(app).post('/api/v1/pedidos').send(corpoPedido({ itens: [{ produto_id: 13, quantidade: 1 }] }));

    const lista = await request(app).get('/api/v1/admin/pedidos').set('Authorization', auth);
    expect(lista.body).toHaveLength(2);
    expect(lista.body[0].codigo).toBe(segundo.body.codigo); // mais novo primeiro
    expect((await request(app).get('/api/v1/admin/pedidos?status=pago').set('Authorization', auth)).body).toHaveLength(0);

    const detalhe = await request(app).get(`/api/v1/admin/pedidos/${lista.body[0].id}`).set('Authorization', auth);
    expect(detalhe.body).toMatchObject({ cliente_email: 'maria@exemplo.test', endereco: 'Rua das Palmeiras, 45 - Vila Esperança' });
    expect((await request(app).get('/api/v1/admin/pedidos/999').set('Authorization', auth)).status).toBe(404);
  });

  it('calculam o resumo do mês', async () => {
    const { app, db } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    await request(app).post('/api/v1/pedidos').send(corpoPedido());
    db.prepare("UPDATE pedidos SET status = 'pago', pago_em = ?").run(new Date().toISOString());

    const res = await request(app).get('/api/v1/admin/resumo').set('Authorization', auth);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      vendas_mes_centavos: 25500,
      doacoes_mes_centavos: 1000,
      fundo_cooperativa_centavos: 2550,
      pedidos_pagos_mes: 1,
      webhooks_com_falha: 0,
    });
    expect(res.body.pedidos_por_status).toEqual({ aguardando_pagamento: 0, pago: 1, enviado: 0, entregue: 0, cancelado: 0 });
    expect(res.body.estoque_baixo.map((p: { id: number }) => p.id)).toEqual([9, 1, 3, 5, 15]);
    expect(res.body.ultimos_pedidos).toHaveLength(1);
  });
});
