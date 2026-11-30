import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { criarContexto } from './ajudantes.ts';

describe('documentação', () => {
  it('serve a interface do Swagger em /docs/', async () => {
    const { app } = criarContexto();
    const res = await request(app).get('/docs/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('swagger-ui');
  });

  it('documenta todas as rotas da API', async () => {
    const { app } = criarContexto();
    const res = await request(app).get('/openapi.json');
    expect(Object.keys(res.body.paths).sort()).toEqual(
      [
        '/health',
        '/produtos',
        '/produtos/{id}',
        '/pedidos',
        '/pedidos/{codigo}',
        '/auth/login',
        '/admin/produtos',
        '/admin/produtos/{id}',
        '/admin/pedidos',
        '/admin/pedidos/{id}',
        '/admin/pedidos/{id}/status',
        '/admin/resumo',
        '/admin/parceiros',
        '/admin/parceiros/{id}',
        '/admin/webhooks',
        '/admin/webhooks/{id}/reenviar',
        '/parceiros/catalogo',
        '/parceiros/pedidos',
        '/parceiros/pedidos/{codigo}',
        '/webhooks/pagamentos',
      ].sort(),
    );
  });
});
