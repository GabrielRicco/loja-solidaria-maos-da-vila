import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { verificarAssinatura } from '@loja/comum';
import { criarGateway, type Enviador } from '../src/app.ts';
import { gerarPixCopiaECola } from '../src/pix.ts';

function criar(resposta: Enviador = async () => 200) {
  const chamadas: { url: string; corpo: string; headers: Record<string, string> }[] = [];
  const gateway = criarGateway({
    token: 'tk',
    webhookSegredo: 'seg',
    enviar: async (url, corpo, headers) => {
      chamadas.push({ url, corpo, headers });
      return resposta(url, corpo, headers);
    },
  });
  return { ...gateway, chamadas };
}

const novaCobranca = (app: ReturnType<typeof criar>['app']) =>
  request(app)
    .post('/cobrancas')
    .set('X-Gateway-Token', 'tk')
    .send({ valor_centavos: 26500, referencia: 'LS-ABCDE', webhook_url: 'http://localhost:3000/api/v1/webhooks/pagamentos' });

describe('PIX copia e cola', () => {
  it('segue o formato EMV, com valor e CRC', () => {
    const pix = gerarPixCopiaECola('cob_123', 26500);
    expect(pix.startsWith('000201')).toBe(true);
    expect(pix).toContain('5406265.00');
    expect(pix).toMatch(/6304[0-9A-F]{4}$/);
  });
});

describe('gateway simulado', () => {
  it('exige o token e valida os dados', async () => {
    const { app } = criar();
    expect((await request(app).post('/cobrancas').send({})).status).toBe(401);
    const invalida = await request(app).post('/cobrancas').set('X-Gateway-Token', 'tk').send({ valor_centavos: -1 });
    expect(invalida.status).toBe(400);
  });

  it('cria cobrança pendente', async () => {
    const { app } = criar();
    const res = await novaCobranca(app);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ status: 'pendente', valor_centavos: 26500, referencia: 'LS-ABCDE', webhook: null });
    expect(res.body.id).toMatch(/^cob_[0-9a-f]{12}$/);
    expect((await request(app).get(`/cobrancas/${res.body.id}`)).body.status).toBe('pendente');
    expect((await request(app).get('/cobrancas/cob_nao_existe')).status).toBe(404);
  });

  it('ao pagar envia um webhook assinado, uma única vez', async () => {
    const { app, chamadas } = criar();
    const { body: cobranca } = await novaCobranca(app);
    const pago = await request(app).post(`/cobrancas/${cobranca.id}/pagar`);
    expect(pago.body).toMatchObject({ status: 'paga', webhook: { status_http: 200, erro: null } });

    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].url).toBe('http://localhost:3000/api/v1/webhooks/pagamentos');
    expect(verificarAssinatura('seg', chamadas[0].corpo, chamadas[0].headers['X-Assinatura'])).toBe(true);
    expect(JSON.parse(chamadas[0].corpo)).toMatchObject({
      evento: 'cobranca.paga',
      cobranca_id: cobranca.id,
      referencia: 'LS-ABCDE',
      valor_centavos: 26500,
    });

    await request(app).post(`/cobrancas/${cobranca.id}/pagar`);
    expect(chamadas).toHaveLength(1);
  });

  it('registra a falha do webhook e permite reenviar', async () => {
    const { app, chamadas } = criar(async () => 503);
    const { body: cobranca } = await novaCobranca(app);
    const pago = await request(app).post(`/cobrancas/${cobranca.id}/pagar`);
    expect(pago.body.webhook).toMatchObject({ status_http: 503, erro: 'A loja respondeu HTTP 503' });
    await request(app).post(`/cobrancas/${cobranca.id}/reenviar-webhook`);
    expect(chamadas).toHaveLength(2);
  });

  it('formulários HTML voltam para a página indicada', async () => {
    const { app } = criar();
    const { body: cobranca } = await novaCobranca(app);
    const res = await request(app).post(`/cobrancas/${cobranca.id}/pagar?voltar=/pagar/${cobranca.id}`).type('form').send('');
    expect(res.status).toBe(303);
    expect(res.headers.location).toBe(`/pagar/${cobranca.id}`);
  });

  it('ignora voltar que não é um caminho local', async () => {
    const { app } = criar();
    const { body: cobranca } = await novaCobranca(app);
    const pagar = await request(app).post(`/cobrancas/${cobranca.id}/pagar?voltar=//evil.example`).type('form').send('');
    expect(pagar.status).toBe(200);
    expect(pagar.headers.location).toBeUndefined();

    const reenviar = await request(app)
      .post(`/cobrancas/${cobranca.id}/reenviar-webhook?voltar=${encodeURIComponent('/\\evil.example')}`)
      .type('form')
      .send('');
    expect(reenviar.status).toBe(200);
    expect(reenviar.headers.location).toBeUndefined();
  });

  it('escapa valores dinâmicos no HTML', async () => {
    const { app } = criar();
    const { body: cobranca } = await request(app)
      .post('/cobrancas')
      .set('X-Gateway-Token', 'tk')
      .send({ valor_centavos: 1000, referencia: '<script>x</script>', webhook_url: 'http://localhost:3000/api/v1/webhooks/pagamentos' });
    const lista = await request(app).get('/');
    expect(lista.text).toContain('&lt;script&gt;');
    expect(lista.text).not.toContain('<script>x</script>');
    const pagina = await request(app).get(`/pagar/${cobranca.id}`);
    expect(pagina.text).toContain('&lt;script&gt;');
    expect(pagina.text).not.toContain('<script>x</script>');
  });

  it('mostra as páginas de lista e de pagamento', async () => {
    const { app } = criar();
    const { body: cobranca } = await novaCobranca(app);
    expect((await request(app).get('/')).text).toContain(cobranca.id);
    const pagina = await request(app).get(`/pagar/${cobranca.id}`);
    expect(pagina.text).toContain('265,00');
    expect(pagina.text).toContain('Pagar');
    expect((await request(app).get('/pagar/cob_nao_existe')).status).toBe(404);
  });
});
