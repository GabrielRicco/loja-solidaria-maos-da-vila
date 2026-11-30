import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { parse } from 'yaml';
import type { Config } from './config.ts';
import type { Banco } from './db/banco.ts';
import type { Gateway } from './gateway/gateway.ts';
import { rotaInexistente, tratarErros } from './erros.ts';
import { requestId } from './middlewares/requestId.ts';
import { rotasPublicas } from './rotas/publicas.ts';
import { autenticarAdmin } from './middlewares/autenticarAdmin.ts';
import { rotasAuth } from './rotas/auth.ts';
import { rotasAdmin } from './rotas/admin.ts';
import { rotasParceiros } from './rotas/parceiros.ts';
import { rotasAdminParceiros } from './rotas/adminParceiros.ts';
import { rotasWebhooks } from './rotas/webhooks.ts';

export const VERSAO = '1.0.0';

const documentoOpenApi = parse(fs.readFileSync(fileURLToPath(new URL('../openapi.yaml', import.meta.url)), 'utf8'));

export type Contexto = { config: Config; db: Banco; gateway: Gateway };

export function criarApp(ctx: Contexto) {
  const app = express();
  app.disable('x-powered-by');
  app.use(requestId(ctx.config.logs));

  // A documentação vem antes do helmet, cuja política de conteúdo bloquearia o Swagger.
  app.get('/openapi.json', (_req, res) => {
    res.json(documentoOpenApi);
  });
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(documentoOpenApi, { customSiteTitle: 'API Loja Solidária Mãos da Vila' }));

  app.use(helmet());
  app.use(cors({ origin: ctx.config.origensPortal, exposedHeaders: ['X-Request-Id', 'Idempotent-Replayed'] }));
  app.use(
    express.json({
      limit: '100kb',
      verify: (req, _res, buf) => {
        (req as express.Request).corpoBruto = buf.toString('utf8');
      },
    }),
  );

  app.get('/health', (_req, res) => {
    try {
      ctx.db.prepare('SELECT 1').get();
      res.json({ status: 'ok', banco: 'ok', versao: VERSAO });
    } catch {
      res.status(503).json({ status: 'erro', banco: 'erro', versao: VERSAO });
    }
  });

  const v1 = express.Router();
  v1.use(rotasPublicas(ctx));
  v1.use(rotasAuth(ctx));

  const admin = express.Router();
  admin.use(autenticarAdmin(ctx.config.jwtSegredo));
  admin.use(rotasAdmin(ctx));
  admin.use(rotasAdminParceiros(ctx));
  // ROTAS_ADMIN
  v1.use('/admin', admin);

  v1.use('/parceiros', rotasParceiros(ctx));
  v1.use(rotasWebhooks(ctx));
  app.use('/api/v1', v1);

  app.use(rotaInexistente);
  app.use(tratarErros);
  return app;
}
