import { carregarEnvRaiz } from '@loja/comum';
import { criarLojaParceira } from './app.ts';

carregarEnvRaiz();
const porta = Number(process.env.PORTA_LOJA_PARCEIRA ?? 4100);
const { app } = criarLojaParceira({
  apiUrl: process.env.API_URL ?? `http://localhost:${process.env.PORTA_API ?? 3000}/api/v1`,
  apiKey: process.env.PARCEIRO_DEMO_API_KEY ?? 'ls_demo_cafe_raizes_123456',
  webhookSegredo: process.env.PARCEIRO_DEMO_WEBHOOK_SEGREDO ?? 'dev-cafe-raizes-segredo',
});
app.listen(porta, () => console.log(`Loja parceira (Café Raízes) em http://localhost:${porta}`));
