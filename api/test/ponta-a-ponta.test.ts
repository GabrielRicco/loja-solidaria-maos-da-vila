import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, describe, expect, it } from 'vitest';
import { criarGateway } from '@loja/gateway-pix';
import { criarLojaParceira } from '@loja/loja-parceira';
import { criarApp } from '../src/app.ts';
import { lerConfig, type Config } from '../src/config.ts';
import { abrirBanco } from '../src/db/banco.ts';
import { semear } from '../src/db/seed.ts';
import { criarGatewayHttp } from '../src/gateway/gateway.ts';
import { processarFila } from '../src/webhooks/fila.ts';

/** Sobe um servidor HTTP vazio numa porta livre; o app é ligado depois, quando todas as URLs já são conhecidas. */
async function servidorVazio() {
  const servidor = http.createServer();
  await new Promise<void>((pronto) => servidor.listen(0, '127.0.0.1', pronto));
  return { servidor, url: `http://127.0.0.1:${(servidor.address() as AddressInfo).port}` };
}

describe('fluxo completo entre os sistemas (HTTP de verdade)', () => {
  const servidores: http.Server[] = [];
  afterAll(() => {
    for (const s of servidores) {
      s.closeAllConnections();
      s.close();
    }
  });

  it('parceiro cria pedido → gateway confirma o pagamento → parceiro recebe pedido.pago', async () => {
    const api = await servidorVazio();
    const gw = await servidorVazio();
    const loja = await servidorVazio();
    servidores.push(api.servidor, gw.servidor, loja.servidor);

    const gateway = criarGateway({ token: 'tk-e2e', webhookSegredo: 'seg-gateway-e2e' });
    gw.servidor.on('request', gateway.app);

    const lojaParceira = criarLojaParceira({ apiUrl: `${api.url}/api/v1`, apiKey: 'ls_chave_e2e', webhookSegredo: 'seg-loja-e2e' });
    loja.servidor.on('request', lojaParceira.app);

    const config: Config = {
      ...lerConfig({}),
      caminhoBanco: ':memory:',
      logs: false,
      urlPublicaApi: api.url,
      gatewayUrl: gw.url,
      gatewayToken: 'tk-e2e',
      gatewayWebhookSegredo: 'seg-gateway-e2e',
      parceiroDemo: { nome: 'Café Raízes', apiKey: 'ls_chave_e2e', webhookSegredo: 'seg-loja-e2e', webhookUrl: `${loja.url}/webhooks` },
    };
    const db = abrirBanco(config.caminhoBanco);
    semear(db, config);
    api.servidor.on('request', criarApp({ config, db, gateway: criarGatewayHttp(config.gatewayUrl, config.gatewayToken) }));

    // 1. A loja parceira cria um pedido na API, que cria a cobrança no gateway por HTTP.
    const pedido = await lojaParceira.criarPedidoTeste();
    expect(pedido.status).toBe('aguardando_pagamento');
    const [cobranca] = [...gateway.cobrancas.values()];
    expect(cobranca).toMatchObject({ referencia: pedido.codigo, status: 'pendente' });

    // 2. O cliente paga e o gateway avisa a API com um webhook assinado.
    const pago = await fetch(`${gw.url}/cobrancas/${cobranca.id}/pagar`, { method: 'POST' }).then((r) => r.json());
    expect(pago.webhook).toMatchObject({ status_http: 200, erro: null });

    // 3. A fila da API entrega o evento para a loja parceira.
    expect(await processarFila(db)).toBe(1);
    expect(lojaParceira.estado.webhooks[0]).toMatchObject({
      evento: 'pedido.pago',
      codigo: pedido.codigo,
      status: 'pago',
      assinatura_valida: true,
    });
    expect(lojaParceira.estado.pedidos[0].status).toBe('pago');
  });
});
