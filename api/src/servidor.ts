import { carregarEnvRaiz } from '@loja/comum';
import { criarApp } from './app.ts';
import { lerConfig } from './config.ts';
import { abrirBanco } from './db/banco.ts';
import { semear } from './db/seed.ts';
import { criarGatewayHttp } from './gateway/gateway.ts';
import { iniciarWorkerWebhooks } from './webhooks/fila.ts';

carregarEnvRaiz();
const config = lerConfig();
const db = abrirBanco(config.caminhoBanco);
if (semear(db, config)) console.log('Banco novo criado com os dados de exemplo da cooperativa.');

const app = criarApp({ config, db, gateway: criarGatewayHttp(config.gatewayUrl, config.gatewayToken) });
iniciarWorkerWebhooks(db);

app.listen(config.porta, () => {
  console.log(`API da Loja Solidária em http://localhost:${config.porta}`);
  console.log(`Documentação (Swagger): http://localhost:${config.porta}/docs`);
});
