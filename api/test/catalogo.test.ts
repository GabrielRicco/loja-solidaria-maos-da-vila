import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { criarContexto } from './ajudantes.ts';
import { semear } from '../src/db/seed.ts';
import { um } from '../src/db/banco.ts';

describe('seed', () => {
  it('cria 15 produtos, o admin e o parceiro de demonstração uma única vez', () => {
    const { db, config } = criarContexto();
    const contar = (tabela: string) => um<{ n: number }>(db, `SELECT COUNT(*) AS n FROM ${tabela}`)!.n;
    expect(contar('produtos')).toBe(15);
    expect(contar('admins')).toBe(1);
    expect(contar('parceiros')).toBe(1);
    expect(semear(db, config)).toBe(false);
    expect(contar('produtos')).toBe(15);
  });
});

describe('GET /api/v1/produtos', () => {
  it('lista os produtos ativos em ordem de id', async () => {
    const { app } = criarContexto();
    const res = await request(app).get('/api/v1/produtos');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(15);
    expect(res.body[0]).toMatchObject({ id: 1, nome: 'Tapete de crochê redondo', preco_centavos: 12000, estoque: 4, ativo: true });
  });

  it('filtra por categoria', async () => {
    const { app } = criarContexto();
    const res = await request(app).get('/api/v1/produtos?categoria=ceramica');
    expect(res.body).toHaveLength(3);
    expect(res.body.every((p: { categoria: string }) => p.categoria === 'ceramica')).toBe(true);
  });

  it('busca por nome, descrição ou artesã', async () => {
    const { app } = criarContexto();
    const res = await request(app).get('/api/v1/produtos?busca=Lourdes');
    expect(res.body.map((p: { id: number }) => p.id)).toEqual([1, 2]);
  });

  it('recusa categoria inválida', async () => {
    const { app } = criarContexto();
    const res = await request(app).get('/api/v1/produtos?categoria=madeira');
    expect(res.status).toBe(400);
    expect(res.body.erro.codigo).toBe('VALIDACAO');
  });

  it('esconde produtos inativos', async () => {
    const { app, db } = criarContexto();
    db.prepare('UPDATE produtos SET ativo = 0 WHERE id = 1').run();
    expect((await request(app).get('/api/v1/produtos')).body).toHaveLength(14);
    expect((await request(app).get('/api/v1/produtos/1')).status).toBe(404);
  });
});

describe('GET /api/v1/produtos/:id', () => {
  it('mostra o produto', async () => {
    const { app } = criarContexto();
    const res = await request(app).get('/api/v1/produtos/13');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 13, categoria: 'sabonetes', preco_centavos: 1500 });
  });

  it('404 para id desconhecido e 400 para id inválido', async () => {
    const { app } = criarContexto();
    expect((await request(app).get('/api/v1/produtos/999')).status).toBe(404);
    expect((await request(app).get('/api/v1/produtos/abc')).status).toBe(400);
  });
});
