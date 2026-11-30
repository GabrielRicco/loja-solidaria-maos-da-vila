import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { corpoPedido, criarContexto } from './ajudantes.ts';
import { um, type Banco } from '../src/db/banco.ts';

const estoque = (db: Banco, id: number) => um<{ estoque: number }>(db, 'SELECT estoque FROM produtos WHERE id = ?', id)!.estoque;
const totalPedidos = (db: Banco) => um<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM pedidos')!.n;

describe('POST /api/v1/pedidos', () => {
  it('cria o pedido calculando os valores no servidor e reservando o estoque', async () => {
    const { app, db, gateway } = criarContexto();
    const res = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      status: 'aguardando_pagamento',
      subtotal_centavos: 25500,
      doacao_centavos: 1000,
      total_centavos: 26500,
      cliente_email: 'ma***@exemplo.test',
      cobranca_id: 'cob_teste_1',
      pix_copia_e_cola: 'PIX-TESTE-cob_teste_1',
    });
    expect(res.body.codigo).toMatch(/^LS-[A-Z2-9]{5}$/);
    expect(res.body).not.toHaveProperty('endereco');
    expect(res.body.itens).toEqual([
      { produto_id: 1, nome_produto: 'Tapete de crochê redondo', quantidade: 2, preco_unitario_centavos: 12000 },
      { produto_id: 13, nome_produto: 'Sabonete de erva-doce', quantidade: 1, preco_unitario_centavos: 1500 },
    ]);
    expect(gateway.cobrancas[0]).toMatchObject({
      valor_centavos: 26500,
      referencia: res.body.codigo,
      webhook_url: 'http://localhost:3000/api/v1/webhooks/pagamentos',
    });
    expect(estoque(db, 1)).toBe(2);
  });

  it('ignora qualquer preço enviado pelo cliente', async () => {
    const { app } = criarContexto();
    const res = await request(app)
      .post('/api/v1/pedidos')
      .send(corpoPedido({ itens: [{ produto_id: 1, quantidade: 1, preco_unitario_centavos: 1 }], doacao_centavos: 0 }));
    expect(res.status).toBe(201);
    expect(res.body.total_centavos).toBe(12000);
  });

  it('recusa produto inexistente ou inativo', async () => {
    const { app, db } = criarContexto();
    db.prepare('UPDATE produtos SET ativo = 0 WHERE id = 2').run();
    for (const produto_id of [999, 2]) {
      const res = await request(app).post('/api/v1/pedidos').send(corpoPedido({ itens: [{ produto_id, quantidade: 1 }] }));
      expect(res.status).toBe(400);
      expect(res.body.erro.codigo).toBe('VALIDACAO');
    }
  });

  it('recusa dados inválidos', async () => {
    const { app } = criarContexto();
    const casos = [
      corpoPedido({ itens: [{ produto_id: 1, quantidade: 0 }] }),
      corpoPedido({ itens: [{ produto_id: 1, quantidade: 1 }, { produto_id: 1, quantidade: 1 }] }),
      corpoPedido({ itens: [] }),
      corpoPedido({ doacao_centavos: 100_001 }),
      corpoPedido({ cliente: { nome: 'M', email: 'sem-arroba', telefone: '1', endereco: '' } }),
    ];
    for (const corpo of casos) {
      const res = await request(app).post('/api/v1/pedidos').send(corpo);
      expect(res.status).toBe(400);
      expect(Array.isArray(res.body.erro.detalhes)).toBe(true);
    }
  });

  it('responde 409 quando falta estoque, sem chamar o gateway', async () => {
    const { app, gateway } = criarContexto();
    const res = await request(app).post('/api/v1/pedidos').send(corpoPedido({ itens: [{ produto_id: 9, quantidade: 2 }] }));
    expect(res.status).toBe(409);
    expect(res.body.erro.codigo).toBe('ESTOQUE_INSUFICIENTE');
    expect(res.body.erro.detalhes[0]).toMatchObject({ produto_id: 9, disponivel: 1, solicitado: 2 });
    expect(gateway.cobrancas).toHaveLength(0);
  });

  it('responde 503 quando o gateway está fora, sem gravar nada', async () => {
    const { app, db, gateway } = criarContexto();
    gateway.falhar = true;
    const res = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    expect(res.status).toBe(503);
    expect(res.body.erro.codigo).toBe('GATEWAY_INDISPONIVEL');
    expect(totalPedidos(db)).toBe(0);
    expect(estoque(db, 1)).toBe(4);
  });

  it('com a mesma Idempotency-Key devolve o pedido original', async () => {
    const { app, db, gateway } = criarContexto();
    const primeiro = await request(app).post('/api/v1/pedidos').set('Idempotency-Key', 'chave-1').send(corpoPedido());
    const segundo = await request(app).post('/api/v1/pedidos').set('Idempotency-Key', 'chave-1').send(corpoPedido());
    expect(primeiro.status).toBe(201);
    expect(segundo.status).toBe(200);
    expect(segundo.headers['idempotent-replayed']).toBe('true');
    expect(segundo.body.codigo).toBe(primeiro.body.codigo);
    expect(totalPedidos(db)).toBe(1);
    expect(gateway.cobrancas).toHaveLength(1);
    expect(estoque(db, 1)).toBe(2);
  });
});

describe('GET /api/v1/pedidos/:codigo', () => {
  it('mostra o pedido, inclusive com o código em minúsculas', async () => {
    const { app } = criarContexto();
    const criado = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    const res = await request(app).get(`/api/v1/pedidos/${criado.body.codigo.toLowerCase()}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ codigo: criado.body.codigo, status: 'aguardando_pagamento', cliente_email: 'ma***@exemplo.test' });
  });

  it('404 para código desconhecido', async () => {
    const { app } = criarContexto();
    expect((await request(app).get('/api/v1/pedidos/LS-ZZZZZ')).status).toBe(404);
  });
});
