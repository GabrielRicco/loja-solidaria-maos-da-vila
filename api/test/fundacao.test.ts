import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { criarContexto } from './ajudantes.ts';

describe('fundação da API', () => {
  it('GET /health responde ok', async () => {
    const { app } = criarContexto();
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', banco: 'ok' });
  });

  it('rota inexistente devolve 404 no formato padrão', async () => {
    const { app } = criarContexto();
    const res = await request(app).get('/api/v1/nao-existe');
    expect(res.status).toBe(404);
    expect(res.body.erro.codigo).toBe('NAO_ENCONTRADO');
    expect(typeof res.body.erro.mensagem).toBe('string');
  });

  it('gera X-Request-Id quando não recebe e reaproveita quando recebe', async () => {
    const { app } = criarContexto();
    const gerado = await request(app).get('/health');
    expect(gerado.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    const recebido = await request(app).get('/health').set('X-Request-Id', 'meu-id-123');
    expect(recebido.headers['x-request-id']).toBe('meu-id-123');
  });

  it('JSON malformado devolve 400 VALIDACAO', async () => {
    const { app } = criarContexto();
    const res = await request(app)
      .post('/api/v1/pedidos')
      .set('Content-Type', 'application/json')
      .send('{"quebrado":');
    expect(res.status).toBe(400);
    expect(res.body.erro.codigo).toBe('VALIDACAO');
  });

  it('cria todas as tabelas', () => {
    const { db } = criarContexto();
    const tabelas = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all()
      .map((l) => l.name);
    expect(tabelas).toEqual(['admins', 'itens_pedido', 'parceiros', 'pedidos', 'produtos', 'webhooks_saida']);
  });
});
