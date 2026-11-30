import { fileURLToPath } from 'node:url';

export type Config = {
  porta: number;
  caminhoBanco: string;
  urlPublicaApi: string;
  origensPortal: string[];
  jwtSegredo: string;
  gatewayUrl: string;
  gatewayToken: string;
  gatewayWebhookSegredo: string;
  adminEmail: string;
  adminSenha: string;
  parceiroDemo: { nome: string; apiKey: string; webhookSegredo: string; webhookUrl: string };
  logs: boolean;
};

export function lerConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const porta = Number(env.PORTA_API ?? 3000);
  return {
    porta,
    caminhoBanco: env.CAMINHO_BANCO ?? fileURLToPath(new URL('../dados/loja.db', import.meta.url)),
    urlPublicaApi: env.URL_PUBLICA_API ?? `http://localhost:${porta}`,
    origensPortal: (env.ORIGENS_PORTAL ?? 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173')
      .split(',')
      .map((o) => o.trim()),
    jwtSegredo: env.JWT_SEGREDO ?? 'dev-jwt-segredo-troque-em-producao',
    gatewayUrl: env.GATEWAY_URL ?? 'http://localhost:4000',
    gatewayToken: env.GATEWAY_TOKEN ?? 'dev-gateway-token',
    gatewayWebhookSegredo: env.GATEWAY_WEBHOOK_SEGREDO ?? 'dev-gateway-webhook-segredo',
    adminEmail: env.ADMIN_EMAIL ?? 'admin@maosdavila.test',
    adminSenha: env.ADMIN_SENHA ?? 'artesanato123',
    parceiroDemo: {
      nome: 'Café Raízes',
      apiKey: env.PARCEIRO_DEMO_API_KEY ?? 'ls_demo_cafe_raizes_123456',
      webhookSegredo: env.PARCEIRO_DEMO_WEBHOOK_SEGREDO ?? 'dev-cafe-raizes-segredo',
      webhookUrl: env.PARCEIRO_DEMO_WEBHOOK_URL ?? 'http://localhost:4100/webhooks',
    },
    logs: env.LOGS !== 'false',
  };
}
