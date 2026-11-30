import { randomBytes, randomUUID } from 'node:crypto';
import express, { type Request, type Response } from 'express';
import { assinar } from '@loja/comum';
import { paginaCobranca, paginaLista } from './paginas.ts';
import { gerarPixCopiaECola } from './pix.ts';

export type Enviador = (url: string, corpo: string, headers: Record<string, string>) => Promise<number>;
export type ConfigGateway = { token: string; webhookSegredo: string; enviar?: Enviador };

export type Cobranca = {
  id: string;
  valor_centavos: number;
  referencia: string;
  webhook_url: string;
  status: 'pendente' | 'paga';
  pix_copia_e_cola: string;
  criado_em: string;
  pago_em: string | null;
  webhook: { status_http: number | null; erro: string | null; enviado_em: string } | null;
};

const enviarHttp: Enviador = async (url, corpo, headers) => {
  const resposta = await fetch(url, { method: 'POST', headers, body: corpo, signal: AbortSignal.timeout(5000) });
  return resposta.status;
};

/** Gateway de pagamento falso. Guarda as cobranças só em memória. */
export function criarGateway(config: ConfigGateway) {
  const cobrancas = new Map<string, Cobranca>();
  const enviar = config.enviar ?? enviarHttp;
  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));

  /** Avisa a loja (a API) que a cobrança foi paga, com o corpo assinado por HMAC. */
  async function avisarLoja(cobranca: Cobranca): Promise<void> {
    const corpo = JSON.stringify({
      id_evento: randomUUID(),
      evento: 'cobranca.paga',
      cobranca_id: cobranca.id,
      referencia: cobranca.referencia,
      valor_centavos: cobranca.valor_centavos,
      pago_em: cobranca.pago_em,
    });
    const enviado_em = new Date().toISOString();
    try {
      const status = await enviar(cobranca.webhook_url, corpo, {
        'Content-Type': 'application/json',
        'X-Assinatura': assinar(config.webhookSegredo, corpo),
      });
      cobranca.webhook = { status_http: status, erro: status >= 200 && status < 300 ? null : `A loja respondeu HTTP ${status}`, enviado_em };
    } catch (e) {
      cobranca.webhook = { status_http: null, erro: `Falha de conexão: ${(e as Error).message}`, enviado_em };
    }
    console.log(`webhook da cobrança ${cobranca.id} (${cobranca.referencia}): ${cobranca.webhook.erro ?? `HTTP ${cobranca.webhook.status_http}`}`);
  }

  /** Formulários HTML mandam ?voltar=/caminho; chamadas de API recebem JSON. */
  function responder(req: Request, res: Response, cobranca: Cobranca): void {
    const voltar = typeof req.query.voltar === 'string' && /^\/(?![\/\\])/.test(req.query.voltar) ? req.query.voltar : null;
    if (voltar) res.redirect(303, voltar);
    else res.json(cobranca);
  }

  app.post('/cobrancas', (req, res) => {
    if (req.header('x-gateway-token') !== config.token) {
      res.status(401).json({ erro: 'Token do gateway inválido.' });
      return;
    }
    const { valor_centavos, referencia, webhook_url } = req.body ?? {};
    if (
      !Number.isInteger(valor_centavos) ||
      valor_centavos <= 0 ||
      typeof referencia !== 'string' ||
      typeof webhook_url !== 'string' ||
      !/^https?:\/\//.test(webhook_url)
    ) {
      res.status(400).json({ erro: 'Dados da cobrança inválidos.' });
      return;
    }
    const id = `cob_${randomBytes(6).toString('hex')}`;
    const cobranca: Cobranca = {
      id,
      valor_centavos,
      referencia,
      webhook_url,
      status: 'pendente',
      pix_copia_e_cola: gerarPixCopiaECola(id, valor_centavos),
      criado_em: new Date().toISOString(),
      pago_em: null,
      webhook: null,
    };
    cobrancas.set(id, cobranca);
    console.log(`[${req.header('x-request-id') ?? '-'}] cobrança ${id} criada para ${referencia}: ${valor_centavos} centavos`);
    res.status(201).json(cobranca);
  });

  app.get('/cobrancas/:id', (req, res) => {
    const cobranca = cobrancas.get(req.params.id);
    if (!cobranca) {
      res.status(404).json({ erro: 'Cobrança não encontrada.' });
      return;
    }
    res.json(cobranca);
  });

  app.post('/cobrancas/:id/pagar', async (req, res) => {
    const cobranca = cobrancas.get(req.params.id);
    if (!cobranca) {
      res.status(404).json({ erro: 'Cobrança não encontrada.' });
      return;
    }
    if (cobranca.status === 'pendente') {
      cobranca.status = 'paga';
      cobranca.pago_em = new Date().toISOString();
      await avisarLoja(cobranca);
    }
    responder(req, res, cobranca);
  });

  app.post('/cobrancas/:id/reenviar-webhook', async (req, res) => {
    const cobranca = cobrancas.get(req.params.id);
    if (!cobranca) {
      res.status(404).json({ erro: 'Cobrança não encontrada.' });
      return;
    }
    if (cobranca.status !== 'paga') {
      res.status(409).json({ erro: 'A cobrança ainda não foi paga.' });
      return;
    }
    await avisarLoja(cobranca);
    responder(req, res, cobranca);
  });

  app.get('/', (_req, res) => {
    res.type('html').send(paginaLista([...cobrancas.values()].reverse()));
  });

  app.get('/pagar/:id', (req, res) => {
    const cobranca = cobrancas.get(req.params.id);
    res.status(cobranca ? 200 : 404).type('html').send(paginaCobranca(cobranca));
  });

  return { app, cobrancas };
}
