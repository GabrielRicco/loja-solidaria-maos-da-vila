import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { verificarAssinatura } from '@loja/comum';
import { corpoPedido, criarContexto, loginAdmin } from './ajudantes.ts';
import { um, type Banco } from '../src/db/banco.ts';
import { confirmarPagamento } from '../src/pedidos/transicoes.ts';
import { processarFila, type Enviador } from '../src/webhooks/fila.ts';

const CHAVE_DEMO = 'ls_demo_cafe_raizes_123456';

async function pedidoDeParceiroPago() {
  const contexto = criarContexto();
  const res = await request(contexto.app)
    .post('/api/v1/parceiros/pedidos')
    .set('X-API-Key', CHAVE_DEMO)
    .set('Idempotency-Key', 'fila-1')
    .send(corpoPedido());
  confirmarPagamento(contexto.db, res.body.cobranca_id);
  return { ...contexto, codigo: res.body.codigo as string };
}

type LinhaWebhook = {
  status: string;
  tentativas: number;
  proxima_tentativa_em: string;
  ultimo_status_http: number | null;
  ultimo_erro: string | null;
};
const ultimoWebhook = (db: Banco) => um<LinhaWebhook>(db, 'SELECT * FROM webhooks_saida ORDER BY id DESC LIMIT 1')!;

describe('processarFila', () => {
  it('entrega o evento assinado na URL do parceiro', async () => {
    const { db, codigo } = await pedidoDeParceiroPago();
    const chamadas: { url: string; corpo: string; headers: Record<string, string> }[] = [];
    const enviar: Enviador = async (url, corpo, headers) => {
      chamadas.push({ url, corpo, headers });
      return 200;
    };
    expect(await processarFila(db, enviar)).toBe(1);
    expect(chamadas[0].url).toBe('http://localhost:4100/webhooks');
    expect(verificarAssinatura('dev-cafe-raizes-segredo', chamadas[0].corpo, chamadas[0].headers['X-Assinatura'])).toBe(true);
    expect(JSON.parse(chamadas[0].corpo)).toMatchObject({ evento: 'pedido.pago', dados: { codigo, status: 'pago' } });
    expect(ultimoWebhook(db)).toMatchObject({ status: 'entregue', tentativas: 1, ultimo_status_http: 200 });
    expect(await processarFila(db, enviar)).toBe(0);
  });

  it('reagenda com espera crescente quando o parceiro responde erro', async () => {
    const { db } = await pedidoDeParceiroPago();
    const enviar: Enviador = async () => 503;
    const t0 = Date.now() + 1000;
    await processarFila(db, enviar, new Date(t0));
    expect(ultimoWebhook(db)).toMatchObject({
      status: 'pendente',
      tentativas: 1,
      ultimo_status_http: 503,
      ultimo_erro: 'Parceiro respondeu HTTP 503',
      proxima_tentativa_em: new Date(t0 + 5_000).toISOString(),
    });
    expect(await processarFila(db, enviar, new Date(t0 + 4_000))).toBe(0); // ainda não chegou a hora
    await processarFila(db, enviar, new Date(t0 + 5_000));
    expect(ultimoWebhook(db)).toMatchObject({ tentativas: 2, proxima_tentativa_em: new Date(t0 + 5_000 + 15_000).toISOString() });
  });

  it('marca como falhou depois de 5 tentativas', async () => {
    const { db } = await pedidoDeParceiroPago();
    const enviar: Enviador = async () => {
      throw new Error('connect ECONNREFUSED');
    };
    let agora = Date.now() + 1000;
    for (let i = 0; i < 5; i++) {
      await processarFila(db, enviar, new Date(agora));
      agora += 200_000;
    }
    const webhook = ultimoWebhook(db);
    expect(webhook).toMatchObject({ status: 'falhou', tentativas: 5, ultimo_status_http: null });
    expect(webhook.ultimo_erro).toContain('Falha de conexão');
  });
});

describe('webhooks no admin', () => {
  it('lista os webhooks e reenvia os que falharam', async () => {
    const { app, db } = await pedidoDeParceiroPago();
    db.prepare("UPDATE webhooks_saida SET status = 'falhou', tentativas = 5").run();
    const auth = `Bearer ${await loginAdmin(app)}`;

    const lista = await request(app).get('/api/v1/admin/webhooks').set('Authorization', auth);
    expect(lista.body[0]).toMatchObject({ evento: 'pedido.pago', status: 'falhou', parceiro_nome: 'Café Raízes' });
    const id = lista.body[0].id;

    const reenviado = await request(app).post(`/api/v1/admin/webhooks/${id}/reenviar`).set('Authorization', auth);
    expect(reenviado.status).toBe(200);
    expect(reenviado.body).toMatchObject({ status: 'pendente', tentativas: 0 });
    expect((await request(app).post(`/api/v1/admin/webhooks/${id}/reenviar`).set('Authorization', auth)).status).toBe(409);
    expect((await request(app).post('/api/v1/admin/webhooks/999/reenviar').set('Authorization', auth)).status).toBe(404);
    expect((await request(app).get('/api/v1/admin/webhooks?status=falhou').set('Authorization', auth)).body).toHaveLength(0);
  });
});
