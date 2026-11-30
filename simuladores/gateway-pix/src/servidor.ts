import { carregarEnvRaiz } from '@loja/comum';
import { criarGateway } from './app.ts';

carregarEnvRaiz();
const porta = Number(process.env.PORTA_GATEWAY ?? 4000);
const { app } = criarGateway({
  token: process.env.GATEWAY_TOKEN ?? 'dev-gateway-token',
  webhookSegredo: process.env.GATEWAY_WEBHOOK_SEGREDO ?? 'dev-gateway-webhook-segredo',
});
app.listen(porta, () => console.log(`Gateway PIX simulado em http://localhost:${porta}`));
