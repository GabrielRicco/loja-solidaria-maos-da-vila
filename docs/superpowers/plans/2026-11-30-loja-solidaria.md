# Loja Solidária Mãos da Vila — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir o Portal de Negócios Digitais (React) e o Módulo de Integração (API REST + webhooks) da loja solidária fictícia, com gateway PIX e loja parceira simulados, tudo rodando localmente com `npm install && npm run dev`.

**Architecture:** Monorepo com npm workspaces: `pacotes/comum` (assinatura HMAC e carga do `.env`), `api` (Express 5 + `node:sqlite`, com injeção de dependências via `criarApp(ctx)`), `simuladores/gateway-pix` e `simuladores/loja-parceira` (Express com páginas HTML) e `portal` (React + Vite). A API recebe o gateway como interface (`Gateway`), o que permite usar um objeto falso nos testes e o HTTP real em execução. Os webhooks de saída usam uma fila em tabela (outbox), processada por um worker com reenvio e espera crescente.

**Tech Stack:** Node ≥ 22.22, TypeScript (executado com `tsx`, sem build), Express 5, Zod 4, jose 6, helmet, cors, express-rate-limit 8, swagger-ui-express + yaml, Vitest 5 + Supertest, React 19, React Router 8 (modo declarativo), Vite 8, qrcode, vite-plugin-pwa 2, concurrently.

**Especificação:** `docs/especificacao.md` (leia antes de começar).

## Global Constraints

- Node `>=22.22.0` (exigido pelo react-router 8). O banco é `node:sqlite` (`DatabaseSync`), sem dependências nativas.
- Todo o código, os nomes de domínio, as mensagens de erro e os textos de interface ficam em **português do Brasil**.
- Valores em dinheiro são inteiros em **centavos**. Datas são strings ISO 8601 UTC (`new Date().toISOString()`).
- Imports relativos em TypeScript usam a extensão `.ts` (ex.: `import { x } from './config.ts'`), e os pacotes são ESM (`"type": "module"`).
- Não use `import.meta.dirname`. Use `fileURLToPath(new URL('...', import.meta.url))`, que funciona no Node e no Vitest.
- Não use parameter properties do TypeScript (`constructor(public x)`). Declare os campos explicitamente.
- Formato de erro da API: `{"erro":{"codigo","mensagem","detalhes"?}}`. Os códigos: `VALIDACAO` (400/413), `NAO_AUTENTICADO` (401), `ASSINATURA_INVALIDA` (401), `PROIBIDO` (403), `NAO_ENCONTRADO` (404), `ESTOQUE_INSUFICIENTE` (409), `TRANSICAO_INVALIDA` (409), `MUITAS_REQUISICOES` (429), `GATEWAY_INDISPONIVEL` (503), `ERRO_INTERNO` (500).
- Portas: API 3000, portal 5173, gateway 4000, loja parceira 4100.
- Valores padrão de desenvolvimento (iguais em `.env.example` e no código):

  | Variável | Valor padrão |
  |---|---|
  | `JWT_SEGREDO` | `dev-jwt-segredo-troque-em-producao` |
  | `GATEWAY_TOKEN` | `dev-gateway-token` |
  | `GATEWAY_WEBHOOK_SEGREDO` | `dev-gateway-webhook-segredo` |
  | `ADMIN_EMAIL` | `admin@maosdavila.test` |
  | `ADMIN_SENHA` | `artesanato123` |
  | `PARCEIRO_DEMO_API_KEY` | `ls_demo_cafe_raizes_123456` |
  | `PARCEIRO_DEMO_WEBHOOK_SEGREDO` | `dev-cafe-raizes-segredo` |
  | `PARCEIRO_DEMO_WEBHOOK_URL` | `http://localhost:4100/webhooks` |
- Todo commit termina com o trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Nos comandos abaixo ele vai como segundo `-m`.
- Rode os comandos a partir da raiz do repositório, salvo quando o passo indicar outra pasta.

## Estrutura de arquivos

```
package.json                 workspaces + scripts raiz (dev, test, reset, build, typecheck)
tsconfig.base.json           opções TS compartilhadas pelos pacotes Node
.env.example                 documenta todas as variáveis (opcional criar .env)
README.md                    guia em português para quem corrige
pacotes/comum/
  src/assinatura.ts          assinar()/verificarAssinatura() HMAC "t=...,v1=..."
  src/env.ts                 carregarEnvRaiz()
  src/index.ts               reexporta tudo
  test/assinatura.test.ts
api/
  openapi.yaml               documentação Swagger (escrita à mão)
  src/config.ts              Config + lerConfig(env)
  src/express.d.ts           campos extras em Request (requestId, corpoBruto, admin, parceiro)
  src/erros.ts               ErroApi, naoEncontrado, rotaInexistente, tratarErros
  src/validacao.ts           validar(esquema, dados), lerId(valor), lerChaveIdempotencia(req, obrigatoria)
  src/app.ts                 criarApp(ctx) monta middlewares e rotas
  src/servidor.ts            ponto de entrada (porta 3000 + worker)
  src/reset.ts               apaga o banco
  src/db/esquema.ts          SQL das tabelas
  src/db/banco.ts            abrirBanco, emTransacao, um, todos, agoraIso
  src/db/seed.ts             semear(db, config): produtos, admin, parceiro demo
  src/seguranca/senha.ts     gerarHashSenha, conferirSenha (scrypt)
  src/seguranca/chaves.ts    gerarChaveApi, hashChave, gerarSegredoWebhook
  src/seguranca/jwt.ts       emitirToken, verificarToken
  src/middlewares/requestId.ts
  src/middlewares/autenticarAdmin.ts
  src/middlewares/autenticarParceiro.ts
  src/gateway/gateway.ts     interface Gateway + criarGatewayHttp(url, token)
  src/produtos/repositorio.ts  tipos, listarProdutos, buscarProduto, criarProduto, atualizarProduto
  src/produtos/esquemas.ts   esquemaProduto, esquemaFiltroProdutos
  src/pedidos/repositorio.ts tipos Pedido/Origem/Status, buscas, formatarPedidoPublico
  src/pedidos/esquemas.ts    esquemaPedidoPortal, esquemaPedidoParceiro
  src/pedidos/codigo.ts      gerarCodigoUnico
  src/pedidos/criarPedido.ts criarPedido(ctx, origem, entrada, chave, requestId)
  src/pedidos/transicoes.ts  TRANSICOES_ADMIN, mudarStatus, confirmarPagamento
  src/pedidos/resumo.ts      calcularResumo
  src/webhooks/fila.ts       enfileirarEvento, processarFila, iniciarWorkerWebhooks
  src/rotas/publicas.ts      /produtos, /pedidos
  src/rotas/auth.ts          /auth/login
  src/rotas/admin.ts         /admin/produtos, /admin/pedidos, /admin/resumo
  src/rotas/adminParceiros.ts /admin/parceiros, /admin/webhooks
  src/rotas/parceiros.ts     /parceiros/*
  src/rotas/webhooks.ts      /webhooks/pagamentos
  test/ajudantes.ts          criarContexto, GatewayFalso, loginAdmin, corpoPedido
  test/*.test.ts
simuladores/gateway-pix/src/{app.ts,pix.ts,paginas.ts,servidor.ts}, test/gateway.test.ts
simuladores/loja-parceira/src/{app.ts,paginas.ts,servidor.ts}
portal/  index.html, vite.config.ts, public/, scripts/gerar-icones.mjs, src/...
```

---

### Task 1: Monorepo base e pacote `comum` (assinatura HMAC)

**Files:**
- Create: `package.json`, `tsconfig.base.json`
- Create: `pacotes/comum/package.json`, `pacotes/comum/tsconfig.json`, `pacotes/comum/src/assinatura.ts`, `pacotes/comum/src/env.ts`, `pacotes/comum/src/index.ts`
- Test: `pacotes/comum/test/assinatura.test.ts`

**Interfaces:**
- Produces: `assinar(segredo: string, corpo: string, agoraSeg?: number): string`, `verificarAssinatura(segredo: string, corpo: string, header: string | undefined, agoraSeg?: number): boolean`, `TOLERANCIA_SEGUNDOS = 300`, `carregarEnvRaiz(): void`, todos importáveis de `@loja/comum`.

- [ ] **Step 1: Criar a raiz do monorepo**

`package.json`:
```json
{
  "name": "loja-solidaria-maos-da-vila",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "engines": { "node": ">=22.22.0" },
  "workspaces": [
    "pacotes/comum",
    "api",
    "simuladores/gateway-pix",
    "simuladores/loja-parceira",
    "portal"
  ],
  "scripts": {
    "test": "npm run test --workspaces --if-present",
    "typecheck": "npm run typecheck --workspaces --if-present"
  },
  "devDependencies": {
    "@types/node": "^26.6.11",
    "concurrently": "^10.0.7",
    "tsx": "^4.23.15",
    "typescript": "^7.0.2",
    "vitest": "^5.1.2"
  }
}
```

`tsconfig.base.json`:
```json
{
  "compilerOptions": {
    "target": "ES2023",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "noEmit": true,
    "allowImportingTsExtensions": true,
    "types": ["node"]
  }
}
```

`pacotes/comum/package.json`:
```json
{
  "name": "@loja/comum",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "exports": { ".": "./src/index.ts" },
  "scripts": {
    "test": "vitest run",
    "typecheck": "tsc -p tsconfig.json"
  }
}
```

`pacotes/comum/tsconfig.json`:
```json
{ "extends": "../../tsconfig.base.json", "include": ["src", "test"] }
```

- [ ] **Step 2: Escrever o teste da assinatura (falhando)**

`pacotes/comum/test/assinatura.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { assinar, verificarAssinatura } from '../src/assinatura.ts';

const SEGREDO = 'segredo-de-teste';
const CORPO = JSON.stringify({ ola: 'mundo' });
const AGORA = 1_800_000_000;

describe('assinatura HMAC', () => {
  it('gera o header no formato t=...,v1=...', () => {
    expect(assinar(SEGREDO, CORPO, AGORA)).toMatch(/^t=1800000000,v1=[0-9a-f]{64}$/);
  });

  it('aceita uma assinatura válida', () => {
    const header = assinar(SEGREDO, CORPO, AGORA);
    expect(verificarAssinatura(SEGREDO, CORPO, header, AGORA + 10)).toBe(true);
  });

  it('rejeita corpo adulterado', () => {
    const header = assinar(SEGREDO, CORPO, AGORA);
    expect(verificarAssinatura(SEGREDO, CORPO.replace('mundo', 'hacker'), header, AGORA)).toBe(false);
  });

  it('rejeita segredo diferente', () => {
    const header = assinar('outro-segredo', CORPO, AGORA);
    expect(verificarAssinatura(SEGREDO, CORPO, header, AGORA)).toBe(false);
  });

  it('rejeita assinatura com mais de 5 minutos', () => {
    const header = assinar(SEGREDO, CORPO, AGORA);
    expect(verificarAssinatura(SEGREDO, CORPO, header, AGORA + 301)).toBe(false);
    expect(verificarAssinatura(SEGREDO, CORPO, header, AGORA - 301)).toBe(false);
  });

  it('rejeita header ausente ou malformado', () => {
    expect(verificarAssinatura(SEGREDO, CORPO, undefined, AGORA)).toBe(false);
    expect(verificarAssinatura(SEGREDO, CORPO, 'lixo', AGORA)).toBe(false);
    expect(verificarAssinatura(SEGREDO, CORPO, 't=abc,v1=xyz', AGORA)).toBe(false);
  });
});
```

- [ ] **Step 3: Instalar e confirmar a falha**

Run: `npm install` e depois `npm test -w @loja/comum`
Expected: FAIL, porque `../src/assinatura.ts` não existe.

- [ ] **Step 4: Implementar**

`pacotes/comum/src/assinatura.ts`:
```ts
import { createHmac, timingSafeEqual } from 'node:crypto';

/** Diferença máxima aceita entre o timestamp da assinatura e o relógio local. */
export const TOLERANCIA_SEGUNDOS = 300;

function calcular(segredo: string, timestamp: number, corpo: string): string {
  return createHmac('sha256', segredo).update(`${timestamp}.${corpo}`).digest('hex');
}

/** Gera o valor do header X-Assinatura: "t=<unix>,v1=<hmac-sha256 em hex>". */
export function assinar(segredo: string, corpo: string, agoraSeg = Math.floor(Date.now() / 1000)): string {
  return `t=${agoraSeg},v1=${calcular(segredo, agoraSeg, corpo)}`;
}

/** Confere o header X-Assinatura. Retorna false se faltar, estiver adulterado ou vencido. */
export function verificarAssinatura(
  segredo: string,
  corpo: string,
  header: string | undefined,
  agoraSeg = Math.floor(Date.now() / 1000),
): boolean {
  if (!header) return false;
  const partes = new Map<string, string>();
  for (const parte of header.split(',')) {
    const i = parte.indexOf('=');
    if (i > 0) partes.set(parte.slice(0, i).trim(), parte.slice(i + 1).trim());
  }
  const t = Number(partes.get('t'));
  const v1 = partes.get('v1');
  if (!Number.isInteger(t) || !v1 || !/^[0-9a-f]{64}$/.test(v1)) return false;
  if (Math.abs(agoraSeg - t) > TOLERANCIA_SEGUNDOS) return false;
  const esperado = Buffer.from(calcular(segredo, t, corpo), 'hex');
  return timingSafeEqual(esperado, Buffer.from(v1, 'hex'));
}
```

`pacotes/comum/src/env.ts`:
```ts
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Carrega o .env da raiz do repositório, se existir. Variáveis já definidas não são sobrescritas. */
export function carregarEnvRaiz(): void {
  const arquivo = fileURLToPath(new URL('../../../.env', import.meta.url));
  if (fs.existsSync(arquivo)) process.loadEnvFile(arquivo);
}
```

`pacotes/comum/src/index.ts`:
```ts
export * from './assinatura.ts';
export * from './env.ts';
```

- [ ] **Step 5: Confirmar que passa**

Run: `npm test -w @loja/comum`
Expected: PASS (6 testes).

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json tsconfig.base.json pacotes
git commit -m "feat: monorepo e assinatura HMAC compartilhada" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Fundação da API (config, banco, erros, app, health)

**Files:**
- Create: `api/package.json`, `api/tsconfig.json`, `api/src/config.ts`, `api/src/express.d.ts`, `api/src/erros.ts`, `api/src/validacao.ts`, `api/src/db/esquema.ts`, `api/src/db/banco.ts`, `api/src/middlewares/requestId.ts`, `api/src/gateway/gateway.ts`, `api/src/app.ts`
- Test: `api/test/ajudantes.ts`, `api/test/fundacao.test.ts`

**Interfaces:**
- Consumes: nada além de bibliotecas.
- Produces:
  - `type Config` e `lerConfig(env?): Config`, com os campos `porta, caminhoBanco, urlPublicaApi, origensPortal: string[], jwtSegredo, gatewayUrl, gatewayToken, gatewayWebhookSegredo, adminEmail, adminSenha, parceiroDemo: {nome, apiKey, webhookSegredo, webhookUrl}, logs`.
  - `type Banco = DatabaseSync`, `abrirBanco(caminho): Banco`, `emTransacao<T>(db, fn: () => T): T`, `um<T>(db, sql, ...params): T | undefined`, `todos<T>(db, sql, ...params): T[]`, `agoraIso(): string`.
  - `class ErroApi(status, codigo, mensagem, detalhes?)`, `naoEncontrado(oQue): ErroApi`.
  - `validar(esquema, dados)`, `lerId(valor): number`, `lerChaveIdempotencia(req, obrigatoria): string | null`.
  - `interface Gateway { criarCobranca(dados: DadosCobranca, requestId?: string): Promise<Cobranca> }`, `type DadosCobranca = {valor_centavos, referencia, webhook_url}`, `type Cobranca = {id, pix_copia_e_cola}`, `criarGatewayHttp(url, token): Gateway`.
  - `type Contexto = { config: Config; db: Banco; gateway: Gateway }`, `criarApp(ctx: Contexto): express.Express`.
  - Ajudantes de teste: `criarContexto(sobrescrever?)` → `{ config, db, gateway: GatewayFalso, ctx, app }`.

- [ ] **Step 1: Criar o pacote**

`api/package.json`:
```json
{
  "name": "@loja/api",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/servidor.ts",
    "start": "tsx src/servidor.ts",
    "reset": "tsx src/reset.ts",
    "test": "vitest run",
    "typecheck": "tsc -p tsconfig.json"
  },
  "dependencies": {
    "@loja/comum": "*",
    "cors": "^2.8.6",
    "express": "^5.3.0",
    "express-rate-limit": "^8.7.5",
    "helmet": "^8.3.0",
    "jose": "^6.2.18",
    "swagger-ui-express": "^5.0.1",
    "yaml": "^2.9.1",
    "zod": "^4.6.7"
  },
  "devDependencies": {
    "@types/cors": "^2.8.19",
    "@types/express": "^5.0.6",
    "@types/supertest": "^7.2.1",
    "@types/swagger-ui-express": "^4.1.8",
    "supertest": "^7.3.2"
  }
}
```

`api/tsconfig.json`:
```json
{ "extends": "../tsconfig.base.json", "include": ["src", "test"] }
```

Run: `npm install`

- [ ] **Step 2: Escrever os ajudantes e o teste (falhando)**

`api/test/ajudantes.ts`:
```ts
import { lerConfig, type Config } from '../src/config.ts';
import { abrirBanco } from '../src/db/banco.ts';
import { criarApp, type Contexto } from '../src/app.ts';
import type { Cobranca, DadosCobranca, Gateway } from '../src/gateway/gateway.ts';

/** Gateway em memória: registra as cobranças e pode simular indisponibilidade. */
export class GatewayFalso implements Gateway {
  cobrancas: (DadosCobranca & { id: string })[] = [];
  falhar = false;

  async criarCobranca(dados: DadosCobranca): Promise<Cobranca> {
    if (this.falhar) throw new Error('gateway fora do ar');
    const id = `cob_teste_${this.cobrancas.length + 1}`;
    this.cobrancas.push({ ...dados, id });
    return { id, pix_copia_e_cola: `PIX-TESTE-${id}` };
  }
}

export function criarContexto(sobrescrever: Partial<Config> = {}) {
  const config: Config = { ...lerConfig({}), caminhoBanco: ':memory:', logs: false, ...sobrescrever };
  const db = abrirBanco(config.caminhoBanco);
  const gateway = new GatewayFalso();
  const ctx: Contexto = { config, db, gateway };
  return { config, db, gateway, ctx, app: criarApp(ctx) };
}
```

`api/test/fundacao.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { criarContexto } from './ajudantes.ts';

describe('fundação da API', () => {
  it('GET /health responde ok', async () => {
    const { app } = criarContexto();
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', banco: 'ok' });
  });

  it('rota inexistente devolve 404 no formato padrão', async () => {
    const { app } = criarContexto();
    const res = await request(app).get('/api/v1/nao-existe');
    expect(res.status).toBe(404);
    expect(res.body.erro.codigo).toBe('NAO_ENCONTRADO');
    expect(typeof res.body.erro.mensagem).toBe('string');
  });

  it('gera X-Request-Id quando não recebe e reaproveita quando recebe', async () => {
    const { app } = criarContexto();
    const gerado = await request(app).get('/health');
    expect(gerado.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    const recebido = await request(app).get('/health').set('X-Request-Id', 'meu-id-123');
    expect(recebido.headers['x-request-id']).toBe('meu-id-123');
  });

  it('JSON malformado devolve 400 VALIDACAO', async () => {
    const { app } = criarContexto();
    const res = await request(app)
      .post('/api/v1/pedidos')
      .set('Content-Type', 'application/json')
      .send('{"quebrado":');
    expect(res.status).toBe(400);
    expect(res.body.erro.codigo).toBe('VALIDACAO');
  });

  it('cria todas as tabelas', () => {
    const { db } = criarContexto();
    const tabelas = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all()
      .map((l) => l.name);
    expect(tabelas).toEqual(['admins', 'itens_pedido', 'parceiros', 'pedidos', 'produtos', 'webhooks_saida']);
  });
});
```

- [ ] **Step 3: Confirmar a falha**

Run: `npm test -w @loja/api`
Expected: FAIL, porque os módulos de `../src/...` não existem.

- [ ] **Step 4: Implementar config, tipos e erros**

`api/src/config.ts`:
```ts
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
```

`api/src/express.d.ts`:
```ts
import 'express';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      corpoBruto?: string;
      admin?: { id: number; nome: string; email: string };
      parceiro?: { id: number; nome: string };
    }
  }
}

export {};
```

`api/src/erros.ts`:
```ts
import type { ErrorRequestHandler, RequestHandler } from 'express';

export type CodigoErro =
  | 'VALIDACAO'
  | 'NAO_AUTENTICADO'
  | 'ASSINATURA_INVALIDA'
  | 'PROIBIDO'
  | 'NAO_ENCONTRADO'
  | 'ESTOQUE_INSUFICIENTE'
  | 'TRANSICAO_INVALIDA'
  | 'MUITAS_REQUISICOES'
  | 'GATEWAY_INDISPONIVEL'
  | 'ERRO_INTERNO';

/** Erro de negócio que vira uma resposta HTTP no formato padrão. */
export class ErroApi extends Error {
  status: number;
  codigo: CodigoErro;
  detalhes?: unknown;

  constructor(status: number, codigo: CodigoErro, mensagem: string, detalhes?: unknown) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
    this.detalhes = detalhes;
  }
}

export const naoEncontrado = (oQue = 'Recurso') => new ErroApi(404, 'NAO_ENCONTRADO', `${oQue} não encontrado.`);

export const rotaInexistente: RequestHandler = (req, _res, next) => {
  next(new ErroApi(404, 'NAO_ENCONTRADO', `A rota ${req.method} ${req.path} não existe.`));
};

export const tratarErros: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ErroApi) {
    res.status(err.status).json({
      erro: { codigo: err.codigo, mensagem: err.message, ...(err.detalhes !== undefined && { detalhes: err.detalhes }) },
    });
    return;
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ erro: { codigo: 'VALIDACAO', mensagem: 'O corpo da requisição não é um JSON válido.' } });
    return;
  }
  if (err?.type === 'entity.too.large') {
    res.status(413).json({ erro: { codigo: 'VALIDACAO', mensagem: 'O corpo da requisição é grande demais (máx. 100 kB).' } });
    return;
  }
  console.error(`[${req.requestId}] erro inesperado:`, err);
  res.status(500).json({ erro: { codigo: 'ERRO_INTERNO', mensagem: 'Erro interno. Tente novamente mais tarde.' } });
};
```

`api/src/validacao.ts`:
```ts
import type { Request } from 'express';
import { z } from 'zod';
import { ErroApi } from './erros.ts';

// Mensagens de validação do Zod em português.
z.config(z.locales.pt());

/** Valida `dados` com o esquema Zod; lança ErroApi 400 com a lista de campos inválidos. */
export function validar<T extends z.ZodType>(esquema: T, dados: unknown): z.output<T> {
  const resultado = esquema.safeParse(dados);
  if (!resultado.success) {
    throw new ErroApi(
      400,
      'VALIDACAO',
      'Alguns dados enviados são inválidos.',
      resultado.error.issues.map((i) => ({ campo: i.path.join('.'), mensagem: i.message })),
    );
  }
  return resultado.data;
}

/** Converte o parâmetro de rota em id numérico positivo, ou lança 400. */
export function lerId(valor: unknown): number {
  const id = Number(valor);
  if (!Number.isInteger(id) || id <= 0) throw new ErroApi(400, 'VALIDACAO', 'Identificador inválido.');
  return id;
}

/** Lê o header Idempotency-Key (1 a 100 caracteres). */
export function lerChaveIdempotencia(req: Request, obrigatoria: boolean): string | null {
  const chave = req.header('idempotency-key')?.trim();
  if (!chave) {
    if (obrigatoria) throw new ErroApi(400, 'VALIDACAO', 'O header Idempotency-Key é obrigatório.');
    return null;
  }
  if (chave.length > 100) throw new ErroApi(400, 'VALIDACAO', 'O header Idempotency-Key aceita no máximo 100 caracteres.');
  return chave;
}
```

- [ ] **Step 5: Implementar o banco**

`api/src/db/esquema.ts`:
```ts
export const ESQUEMA = `
CREATE TABLE IF NOT EXISTS produtos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  descricao TEXT NOT NULL DEFAULT '',
  categoria TEXT NOT NULL CHECK (categoria IN ('croche', 'bordado', 'ceramica', 'bolsas', 'sabonetes')),
  artesa TEXT NOT NULL,
  preco_centavos INTEGER NOT NULL CHECK (preco_centavos > 0),
  estoque INTEGER NOT NULL CHECK (estoque >= 0),
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  criado_em TEXT NOT NULL,
  atualizado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS parceiros (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  api_key_hash TEXT NOT NULL UNIQUE,
  api_key_prefixo TEXT NOT NULL,
  webhook_url TEXT NOT NULL,
  webhook_segredo TEXT NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pedidos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo TEXT NOT NULL UNIQUE,
  origem TEXT NOT NULL CHECK (origem IN ('portal', 'parceiro')),
  parceiro_id INTEGER REFERENCES parceiros(id),
  cliente_nome TEXT NOT NULL,
  cliente_email TEXT NOT NULL,
  cliente_telefone TEXT NOT NULL,
  endereco TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('aguardando_pagamento', 'pago', 'enviado', 'entregue', 'cancelado')),
  subtotal_centavos INTEGER NOT NULL,
  doacao_centavos INTEGER NOT NULL DEFAULT 0,
  total_centavos INTEGER NOT NULL,
  cobranca_id TEXT NOT NULL,
  pix_copia_e_cola TEXT NOT NULL,
  idempotency_key TEXT,
  criado_em TEXT NOT NULL,
  pago_em TEXT,
  atualizado_em TEXT NOT NULL
);
-- COALESCE porque no SQLite valores NULL nunca colidem em índice único.
CREATE UNIQUE INDEX IF NOT EXISTS ux_pedidos_idempotencia
  ON pedidos (origem, COALESCE(parceiro_id, 0), idempotency_key);
CREATE INDEX IF NOT EXISTS ix_pedidos_cobranca ON pedidos (cobranca_id);

CREATE TABLE IF NOT EXISTS itens_pedido (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
  produto_id INTEGER NOT NULL REFERENCES produtos(id),
  nome_produto TEXT NOT NULL,
  quantidade INTEGER NOT NULL CHECK (quantidade >= 1),
  preco_unitario_centavos INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  senha_hash TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS webhooks_saida (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parceiro_id INTEGER NOT NULL REFERENCES parceiros(id),
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
  evento TEXT NOT NULL,
  payload TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pendente', 'entregue', 'falhou')),
  tentativas INTEGER NOT NULL DEFAULT 0,
  proxima_tentativa_em TEXT NOT NULL,
  ultimo_status_http INTEGER,
  ultimo_erro TEXT,
  criado_em TEXT NOT NULL,
  entregue_em TEXT
);
CREATE INDEX IF NOT EXISTS ix_webhooks_pendentes ON webhooks_saida (status, proxima_tentativa_em);
`;
```

`api/src/db/banco.ts`:
```ts
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { ESQUEMA } from './esquema.ts';

export type Banco = DatabaseSync;

export function abrirBanco(caminho: string): Banco {
  if (caminho !== ':memory:') fs.mkdirSync(path.dirname(caminho), { recursive: true });
  const db = new DatabaseSync(caminho);
  db.exec('PRAGMA foreign_keys = ON;');
  if (caminho !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  db.exec(ESQUEMA);
  return db;
}

/** Executa `fn` numa transação. Se `fn` lançar erro, tudo é desfeito e o erro é repassado. */
export function emTransacao<T>(db: Banco, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const resultado = fn();
    db.exec('COMMIT');
    return resultado;
  } catch (erro) {
    db.exec('ROLLBACK');
    throw erro;
  }
}

export function um<T>(db: Banco, sql: string, ...params: SQLInputValue[]): T | undefined {
  return db.prepare(sql).get(...params) as unknown as T | undefined;
}

export function todos<T>(db: Banco, sql: string, ...params: SQLInputValue[]): T[] {
  return db.prepare(sql).all(...params) as unknown as T[];
}

export const agoraIso = (): string => new Date().toISOString();
```

- [ ] **Step 6: Implementar request id, gateway e app**

`api/src/middlewares/requestId.ts`:
```ts
import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

/** Aceita o X-Request-Id recebido (ou gera um), devolve na resposta e registra uma linha de log. */
export function requestId(logs: boolean): RequestHandler {
  return (req, res, next) => {
    const recebido = req.header('x-request-id');
    req.requestId = recebido && /^[\w-]{1,100}$/.test(recebido) ? recebido : randomUUID();
    res.setHeader('X-Request-Id', req.requestId);
    if (logs) {
      const inicio = performance.now();
      res.on('finish', () => {
        const ms = Math.round(performance.now() - inicio);
        console.log(`${new Date().toISOString()} [${req.requestId}] ${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`);
      });
    }
    next();
  };
}
```

`api/src/gateway/gateway.ts`:
```ts
export type DadosCobranca = { valor_centavos: number; referencia: string; webhook_url: string };
export type Cobranca = { id: string; pix_copia_e_cola: string };

/** Contrato com o gateway de pagamento. Nos testes é substituído por um objeto falso. */
export interface Gateway {
  criarCobranca(dados: DadosCobranca, requestId?: string): Promise<Cobranca>;
}

/** Implementação real: chama o gateway por HTTP com timeout de 5 s. */
export function criarGatewayHttp(url: string, token: string): Gateway {
  return {
    async criarCobranca(dados, requestId) {
      const resposta = await fetch(`${url}/cobrancas`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Gateway-Token': token,
          ...(requestId && { 'X-Request-Id': requestId }),
        },
        body: JSON.stringify(dados),
        signal: AbortSignal.timeout(5000),
      });
      if (!resposta.ok) throw new Error(`gateway respondeu HTTP ${resposta.status}`);
      const corpo = (await resposta.json()) as Cobranca;
      return { id: corpo.id, pix_copia_e_cola: corpo.pix_copia_e_cola };
    },
  };
}
```

`api/src/app.ts`:
```ts
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import type { Config } from './config.ts';
import type { Banco } from './db/banco.ts';
import type { Gateway } from './gateway/gateway.ts';
import { rotaInexistente, tratarErros } from './erros.ts';
import { requestId } from './middlewares/requestId.ts';

export const VERSAO = '1.0.0';

export type Contexto = { config: Config; db: Banco; gateway: Gateway };

export function criarApp(ctx: Contexto) {
  const app = express();
  app.disable('x-powered-by');
  app.use(requestId(ctx.config.logs));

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
  // ROTAS_V1 (as tarefas seguintes registram os routers aqui)
  app.use('/api/v1', v1);

  app.use(rotaInexistente);
  app.use(tratarErros);
  return app;
}
```

- [ ] **Step 7: Confirmar que passa**

Run: `npm test -w @loja/api`
Expected: PASS (5 testes). Se `z.locales.pt` não existir na versão instalada do Zod, rode `node -e "import('zod').then(m=>console.log(Object.keys(m.z.locales)))"` a partir de `api/`, use a chave do português que aparecer e anote a troca no commit.

- [ ] **Step 8: Commit**

```bash
git add api package-lock.json
git commit -m "feat(api): fundação com config, banco SQLite, erros padronizados e health" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 3: Segurança básica, seed e catálogo público

**Files:**
- Create: `api/src/seguranca/senha.ts`, `api/src/seguranca/chaves.ts`, `api/src/produtos/repositorio.ts`, `api/src/produtos/esquemas.ts`, `api/src/db/seed.ts`, `api/src/rotas/publicas.ts`
- Modify: `api/src/app.ts` (registrar `rotasPublicas`), `api/test/ajudantes.ts` (semear o banco)
- Test: `api/test/seguranca.test.ts`, `api/test/catalogo.test.ts`

**Interfaces:**
- Consumes: `Banco`, `um`, `todos`, `emTransacao`, `agoraIso` (Task 2); `Config`; `validar`, `lerId`; `naoEncontrado`.
- Produces:
  - `gerarHashSenha(senha): string`, `conferirSenha(senha, hash): boolean`.
  - `hashChave(chave): string`, `gerarChaveApi(): {chave, hash, prefixo}`, `gerarSegredoWebhook(): string`.
  - `CATEGORIAS`, `type Categoria`, `type Produto` (com `ativo: boolean`), `type DadosProduto`.
  - `listarProdutos(db, filtro?: {busca?, categoria?, incluirInativos?, somenteComEstoque?})`, `buscarProduto(db, id)`, `criarProduto(db, dados)`, `atualizarProduto(db, id, dados)`.
  - `esquemaProduto`, `esquemaFiltroProdutos`.
  - `semear(db, config): boolean`, que só insere quando não há produtos. Os ids gerados são fixos: 1 = Tapete (R$ 120, estoque 4), 9 = Pratinhos (R$ 180, estoque 1), 13 = Sabonete de erva-doce (R$ 15, estoque 30).
  - `rotasPublicas(ctx): Router`, com o marcador `// PEDIDOS_PUBLICOS`.

- [ ] **Step 1: Escrever os testes (falhando)**

`api/test/seguranca.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { conferirSenha, gerarHashSenha } from '../src/seguranca/senha.ts';
import { gerarChaveApi, gerarSegredoWebhook, hashChave } from '../src/seguranca/chaves.ts';

describe('senhas', () => {
  it('confere a senha correta e recusa a errada', () => {
    const hash = gerarHashSenha('artesanato123');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(conferirSenha('artesanato123', hash)).toBe(true);
    expect(conferirSenha('outra', hash)).toBe(false);
  });

  it('usa salt aleatório (mesma senha, hashes diferentes)', () => {
    expect(gerarHashSenha('x12345')).not.toBe(gerarHashSenha('x12345'));
  });

  it('recusa hash malformado', () => {
    expect(conferirSenha('x', 'lixo')).toBe(false);
  });
});

describe('chaves de API', () => {
  it('gera chave com prefixo ls_ e guarda só o hash', () => {
    const { chave, hash, prefixo } = gerarChaveApi();
    expect(chave).toMatch(/^ls_[\w-]{40,}$/);
    expect(hash).toBe(hashChave(chave));
    expect(prefixo).toBe(chave.slice(0, 10));
    expect(gerarSegredoWebhook()).toMatch(/^whsec_[\w-]{40,}$/);
  });
});
```

`api/test/catalogo.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { criarContexto } from './ajudantes.ts';
import { semear } from '../src/db/seed.ts';
import { um } from '../src/db/banco.ts';

describe('seed', () => {
  it('cria 15 produtos, o admin e o parceiro de demonstração uma única vez', () => {
    const { db, config } = criarContexto();
    const contar = (tabela: string) => um<{ n: number }>(db, `SELECT COUNT(*) AS n FROM ${tabela}`)!.n;
    expect(contar('produtos')).toBe(15);
    expect(contar('admins')).toBe(1);
    expect(contar('parceiros')).toBe(1);
    expect(semear(db, config)).toBe(false);
    expect(contar('produtos')).toBe(15);
  });
});

describe('GET /api/v1/produtos', () => {
  it('lista os produtos ativos em ordem de id', async () => {
    const { app } = criarContexto();
    const res = await request(app).get('/api/v1/produtos');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(15);
    expect(res.body[0]).toMatchObject({ id: 1, nome: 'Tapete de crochê redondo', preco_centavos: 12000, estoque: 4, ativo: true });
  });

  it('filtra por categoria', async () => {
    const { app } = criarContexto();
    const res = await request(app).get('/api/v1/produtos?categoria=ceramica');
    expect(res.body).toHaveLength(3);
    expect(res.body.every((p: { categoria: string }) => p.categoria === 'ceramica')).toBe(true);
  });

  it('busca por nome, descrição ou artesã', async () => {
    const { app } = criarContexto();
    const res = await request(app).get('/api/v1/produtos?busca=Lourdes');
    expect(res.body.map((p: { id: number }) => p.id)).toEqual([1, 2]);
  });

  it('recusa categoria inválida', async () => {
    const { app } = criarContexto();
    const res = await request(app).get('/api/v1/produtos?categoria=madeira');
    expect(res.status).toBe(400);
    expect(res.body.erro.codigo).toBe('VALIDACAO');
  });

  it('esconde produtos inativos', async () => {
    const { app, db } = criarContexto();
    db.prepare('UPDATE produtos SET ativo = 0 WHERE id = 1').run();
    expect((await request(app).get('/api/v1/produtos')).body).toHaveLength(14);
    expect((await request(app).get('/api/v1/produtos/1')).status).toBe(404);
  });
});

describe('GET /api/v1/produtos/:id', () => {
  it('mostra o produto', async () => {
    const { app } = criarContexto();
    const res = await request(app).get('/api/v1/produtos/13');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 13, categoria: 'sabonetes', preco_centavos: 1500 });
  });

  it('404 para id desconhecido e 400 para id inválido', async () => {
    const { app } = criarContexto();
    expect((await request(app).get('/api/v1/produtos/999')).status).toBe(404);
    expect((await request(app).get('/api/v1/produtos/abc')).status).toBe(400);
  });
});
```

- [ ] **Step 2: Confirmar a falha**

Run: `npm test -w @loja/api`
Expected: FAIL nos novos arquivos (módulos inexistentes).

- [ ] **Step 3: Implementar a segurança**

`api/src/seguranca/senha.ts`:
```ts
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/** Hash no formato "scrypt$<salt hex>$<hash hex>". */
export function gerarHashSenha(senha: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(senha, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export function conferirSenha(senha: string, armazenado: string): boolean {
  const [algoritmo, saltHex, hashHex] = armazenado.split('$');
  if (algoritmo !== 'scrypt' || !saltHex || !hashHex) return false;
  const esperado = Buffer.from(hashHex, 'hex');
  const calculado = scryptSync(senha, Buffer.from(saltHex, 'hex'), esperado.length);
  return timingSafeEqual(calculado, esperado);
}
```

`api/src/seguranca/chaves.ts`:
```ts
import { createHash, randomBytes } from 'node:crypto';

/** O banco guarda só o SHA-256 da chave, nunca a chave em si. */
export const hashChave = (chave: string): string => createHash('sha256').update(chave).digest('hex');

export function gerarChaveApi(): { chave: string; hash: string; prefixo: string } {
  const chave = `ls_${randomBytes(32).toString('base64url')}`;
  return { chave, hash: hashChave(chave), prefixo: chave.slice(0, 10) };
}

export const gerarSegredoWebhook = (): string => `whsec_${randomBytes(32).toString('base64url')}`;
```

- [ ] **Step 4: Implementar os produtos**

`api/src/produtos/repositorio.ts`:
```ts
import type { SQLInputValue } from 'node:sqlite';
import { agoraIso, todos, um, type Banco } from '../db/banco.ts';

export const CATEGORIAS = ['croche', 'bordado', 'ceramica', 'bolsas', 'sabonetes'] as const;
export type Categoria = (typeof CATEGORIAS)[number];

export type Produto = {
  id: number;
  nome: string;
  descricao: string;
  categoria: Categoria;
  artesa: string;
  preco_centavos: number;
  estoque: number;
  ativo: boolean;
  criado_em: string;
  atualizado_em: string;
};
export type DadosProduto = Omit<Produto, 'id' | 'criado_em' | 'atualizado_em'>;
type LinhaProduto = Omit<Produto, 'ativo'> & { ativo: number };

const paraProduto = (linha: LinhaProduto): Produto => ({ ...linha, ativo: linha.ativo === 1 });

export type FiltroProdutos = {
  busca?: string;
  categoria?: Categoria;
  incluirInativos?: boolean;
  somenteComEstoque?: boolean;
};

export function listarProdutos(db: Banco, filtro: FiltroProdutos = {}): Produto[] {
  const condicoes: string[] = [];
  const params: SQLInputValue[] = [];
  if (!filtro.incluirInativos) condicoes.push('ativo = 1');
  if (filtro.somenteComEstoque) condicoes.push('estoque > 0');
  if (filtro.categoria) {
    condicoes.push('categoria = ?');
    params.push(filtro.categoria);
  }
  if (filtro.busca) {
    condicoes.push('(nome LIKE ? OR descricao LIKE ? OR artesa LIKE ?)');
    const termo = `%${filtro.busca}%`;
    params.push(termo, termo, termo);
  }
  const where = condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : '';
  return todos<LinhaProduto>(db, `SELECT * FROM produtos ${where} ORDER BY id`, ...params).map(paraProduto);
}

export function buscarProduto(db: Banco, id: number): Produto | undefined {
  const linha = um<LinhaProduto>(db, 'SELECT * FROM produtos WHERE id = ?', id);
  return linha && paraProduto(linha);
}

export function criarProduto(db: Banco, dados: DadosProduto): Produto {
  const agora = agoraIso();
  const resultado = db
    .prepare(
      `INSERT INTO produtos (nome, descricao, categoria, artesa, preco_centavos, estoque, ativo, criado_em, atualizado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(dados.nome, dados.descricao, dados.categoria, dados.artesa, dados.preco_centavos, dados.estoque, dados.ativo ? 1 : 0, agora, agora);
  return buscarProduto(db, Number(resultado.lastInsertRowid))!;
}

export function atualizarProduto(db: Banco, id: number, dados: DadosProduto): Produto | undefined {
  const resultado = db
    .prepare(
      `UPDATE produtos SET nome = ?, descricao = ?, categoria = ?, artesa = ?, preco_centavos = ?, estoque = ?, ativo = ?, atualizado_em = ?
       WHERE id = ?`,
    )
    .run(dados.nome, dados.descricao, dados.categoria, dados.artesa, dados.preco_centavos, dados.estoque, dados.ativo ? 1 : 0, agoraIso(), id);
  return resultado.changes > 0 ? buscarProduto(db, id) : undefined;
}
```

`api/src/produtos/esquemas.ts`:
```ts
import { z } from 'zod';
import { CATEGORIAS } from './repositorio.ts';

export const esquemaProduto = z.object({
  nome: z.string().trim().min(2).max(100),
  descricao: z.string().trim().max(1000).default(''),
  categoria: z.enum(CATEGORIAS),
  artesa: z.string().trim().min(2).max(100),
  preco_centavos: z.number().int().positive().max(1_000_000),
  estoque: z.number().int().min(0).max(10_000),
  ativo: z.boolean().default(true),
});

export const esquemaFiltroProdutos = z.object({
  busca: z.string().trim().max(100).optional(),
  categoria: z.enum(CATEGORIAS).optional(),
});
```

- [ ] **Step 5: Implementar o seed**

`api/src/db/seed.ts`:
```ts
import type { Config } from '../config.ts';
import { criarProduto, type DadosProduto } from '../produtos/repositorio.ts';
import { hashChave } from '../seguranca/chaves.ts';
import { gerarHashSenha } from '../seguranca/senha.ts';
import { agoraIso, emTransacao, um, type Banco } from './banco.ts';

/** A ordem importa: os testes usam os ids 1, 9 e 13. */
export const PRODUTOS_INICIAIS: Omit<DadosProduto, 'ativo'>[] = [
  { nome: 'Tapete de crochê redondo', categoria: 'croche', artesa: 'Dona Lourdes', preco_centavos: 12000, estoque: 4, descricao: 'Tapete de 80 cm feito com barbante 100% algodão, em tons de terra.' },
  { nome: 'Jogo americano de crochê (4 peças)', categoria: 'croche', artesa: 'Dona Lourdes', preco_centavos: 8500, estoque: 6, descricao: 'Quatro jogos americanos ovais, laváveis à mão.' },
  { nome: 'Amigurumi gatinho', categoria: 'croche', artesa: 'Rita Moura', preco_centavos: 6000, estoque: 2, descricao: 'Bichinho de 20 cm com enchimento antialérgico.' },
  { nome: 'Pano de prato bordado à mão', categoria: 'bordado', artesa: 'Cida Ferreira', preco_centavos: 2500, estoque: 15, descricao: 'Algodão cru com barrado de flores do campo.' },
  { nome: 'Bastidor decorativo Flores do Quintal', categoria: 'bordado', artesa: 'Joana Prado', preco_centavos: 7000, estoque: 3, descricao: 'Bordado livre em bastidor de 20 cm, pronto para pendurar.' },
  { nome: 'Toalha de lavabo bordada', categoria: 'bordado', artesa: 'Cida Ferreira', preco_centavos: 4500, estoque: 8, descricao: 'Toalha felpuda com bordado em ponto cruz.' },
  { nome: 'Caneca de cerâmica esmaltada', categoria: 'ceramica', artesa: 'Marta Silva', preco_centavos: 5500, estoque: 10, descricao: 'Caneca de 300 ml modelada à mão, pode ir ao micro-ondas.' },
  { nome: 'Vaso de cerâmica rústico', categoria: 'ceramica', artesa: 'Marta Silva', preco_centavos: 9500, estoque: 5, descricao: 'Vaso de 25 cm com acabamento queimado.' },
  { nome: 'Conjunto de 4 pratinhos de cerâmica', categoria: 'ceramica', artesa: 'Bete Santos', preco_centavos: 18000, estoque: 1, descricao: 'Pratinhos de sobremesa pintados à mão.' },
  { nome: 'Ecobag de tecido reaproveitado', categoria: 'bolsas', artesa: 'Sônia Ribeiro', preco_centavos: 3500, estoque: 20, descricao: 'Feita com retalhos de confecções do bairro.' },
  { nome: 'Bolsa tiracolo de retalhos', categoria: 'bolsas', artesa: 'Sônia Ribeiro', preco_centavos: 9000, estoque: 4, descricao: 'Bolsa forrada com alça regulável e bolso interno.' },
  { nome: 'Necessaire estampada', categoria: 'bolsas', artesa: 'Ana Paula Costa', preco_centavos: 3000, estoque: 12, descricao: 'Necessaire com zíper e forro impermeável.' },
  { nome: 'Sabonete de erva-doce', categoria: 'sabonetes', artesa: 'Lúcia Andrade', preco_centavos: 1500, estoque: 30, descricao: 'Sabonete vegetal de 90 g com óleo essencial.' },
  { nome: 'Kit 3 sabonetes de ervas', categoria: 'sabonetes', artesa: 'Lúcia Andrade', preco_centavos: 4000, estoque: 9, descricao: 'Alecrim, camomila e capim-limão em caixinha de papel semente.' },
  { nome: 'Sabonete esfoliante de café', categoria: 'sabonetes', artesa: 'Ana Paula Costa', preco_centavos: 1800, estoque: 3, descricao: 'Feito com borra de café reaproveitada.' },
];

/** Popula o banco vazio. Retorna false (sem mudar nada) se já houver produtos. */
export function semear(db: Banco, config: Config): boolean {
  const { total } = um<{ total: number }>(db, 'SELECT COUNT(*) AS total FROM produtos')!;
  if (total > 0) return false;
  emTransacao(db, () => {
    for (const produto of PRODUTOS_INICIAIS) criarProduto(db, { ...produto, ativo: true });
    db.prepare('INSERT INTO admins (nome, email, senha_hash) VALUES (?, ?, ?)').run(
      'Coordenação Mãos da Vila',
      config.adminEmail.toLowerCase(),
      gerarHashSenha(config.adminSenha),
    );
    const demo = config.parceiroDemo;
    db.prepare(
      `INSERT INTO parceiros (nome, api_key_hash, api_key_prefixo, webhook_url, webhook_segredo, ativo, criado_em)
       VALUES (?, ?, ?, ?, ?, 1, ?)`,
    ).run(demo.nome, hashChave(demo.apiKey), demo.apiKey.slice(0, 10), demo.webhookUrl, demo.webhookSegredo, agoraIso());
  });
  return true;
}
```

- [ ] **Step 6: Implementar as rotas públicas e registrá-las**

`api/src/rotas/publicas.ts`:
```ts
import { Router } from 'express';
import type { Contexto } from '../app.ts';
import { naoEncontrado } from '../erros.ts';
import { lerId, validar } from '../validacao.ts';
import { buscarProduto, listarProdutos } from '../produtos/repositorio.ts';
import { esquemaFiltroProdutos } from '../produtos/esquemas.ts';

export function rotasPublicas(ctx: Contexto): Router {
  const r = Router();

  r.get('/produtos', (req, res) => {
    const filtro = validar(esquemaFiltroProdutos, req.query);
    res.json(listarProdutos(ctx.db, filtro));
  });

  r.get('/produtos/:id', (req, res) => {
    const produto = buscarProduto(ctx.db, lerId(req.params.id));
    if (!produto || !produto.ativo) throw naoEncontrado('Produto');
    res.json(produto);
  });

  // PEDIDOS_PUBLICOS

  return r;
}
```

Em `api/src/app.ts`, adicione o import `import { rotasPublicas } from './rotas/publicas.ts';` e troque a linha do marcador por:
```ts
  v1.use(rotasPublicas(ctx));
  // ROTAS_V1 (as tarefas seguintes registram os routers aqui)
```

Em `api/test/ajudantes.ts`, adicione `import { semear } from '../src/db/seed.ts';` e, dentro de `criarContexto`, logo após `const db = abrirBanco(config.caminhoBanco);`, a linha:
```ts
  semear(db, config);
```

- [ ] **Step 7: Confirmar que passa**

Run: `npm test -w @loja/api`
Expected: PASS em todos os arquivos (fundação, segurança e catálogo).

- [ ] **Step 8: Commit**

```bash
git add api
git commit -m "feat(api): seed da cooperativa e catálogo público de produtos" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Criação e consulta de pedidos (portal)

**Files:**
- Create: `api/src/pedidos/repositorio.ts`, `api/src/pedidos/esquemas.ts`, `api/src/pedidos/codigo.ts`, `api/src/pedidos/criarPedido.ts`
- Modify: `api/src/rotas/publicas.ts` (rotas de pedido no marcador), `api/test/ajudantes.ts` (função `corpoPedido`)
- Test: `api/test/pedidos.test.ts`

**Interfaces:**
- Consumes: `Contexto`, `Gateway`, `Cobranca`, `buscarProduto`, `Produto`, `emTransacao`, `um`, `todos`, `agoraIso`, `ErroApi`, `validar`, `lerChaveIdempotencia`.
- Produces:
  - `STATUS_PEDIDO`, `type StatusPedido`, `type Origem = {tipo:'portal'} | {tipo:'parceiro'; parceiroId:number}`, `type ItemPedido`, `type Pedido` (linha completa + `itens`).
  - `buscarPedidoPorId(db, id)`, `buscarPedidoPorCodigo(db, codigo)`, `buscarPedidoPorCobranca(db, cobrancaId)`, `buscarPedidoPorChave(db, origem, chave)`, `listarPedidos(db, status?)`.
  - `mascararEmail(email)`, `formatarPedidoPublico(pedido)`.
  - `esquemaPedidoPortal`, `esquemaPedidoParceiro`, `type EntradaPedido`.
  - `gerarCodigoUnico(db): string`.
  - `criarPedido(ctx, origem, entrada, chave, requestId?): Promise<{ pedido: Pedido; repetido: boolean }>`.
  - Teste: `corpoPedido(extra?)`, com itens 1×2 + 13×1 (subtotal 25500), doação 1000 e total 26500.

- [ ] **Step 1: Adicionar o ajudante e escrever o teste (falhando)**

Ao final de `api/test/ajudantes.ts`:
```ts
/** Pedido válido: 2 tapetes (id 1, R$ 120) + 1 sabonete (id 13, R$ 15) + R$ 10 de doação = R$ 265. */
export function corpoPedido(extra: Record<string, unknown> = {}) {
  return {
    cliente: {
      nome: 'Maria da Silva',
      email: 'maria@exemplo.test',
      telefone: '11988887777',
      endereco: 'Rua das Palmeiras, 45 - Vila Esperança',
    },
    itens: [
      { produto_id: 1, quantidade: 2 },
      { produto_id: 13, quantidade: 1 },
    ],
    doacao_centavos: 1000,
    ...extra,
  };
}
```

`api/test/pedidos.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { corpoPedido, criarContexto } from './ajudantes.ts';
import { um, type Banco } from '../src/db/banco.ts';

const estoque = (db: Banco, id: number) => um<{ estoque: number }>(db, 'SELECT estoque FROM produtos WHERE id = ?', id)!.estoque;
const totalPedidos = (db: Banco) => um<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM pedidos')!.n;

describe('POST /api/v1/pedidos', () => {
  it('cria o pedido calculando os valores no servidor e reservando o estoque', async () => {
    const { app, db, gateway } = criarContexto();
    const res = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      status: 'aguardando_pagamento',
      subtotal_centavos: 25500,
      doacao_centavos: 1000,
      total_centavos: 26500,
      cliente_email: 'ma***@exemplo.test',
      cobranca_id: 'cob_teste_1',
      pix_copia_e_cola: 'PIX-TESTE-cob_teste_1',
    });
    expect(res.body.codigo).toMatch(/^LS-[A-Z2-9]{5}$/);
    expect(res.body).not.toHaveProperty('endereco');
    expect(res.body.itens).toEqual([
      { produto_id: 1, nome_produto: 'Tapete de crochê redondo', quantidade: 2, preco_unitario_centavos: 12000 },
      { produto_id: 13, nome_produto: 'Sabonete de erva-doce', quantidade: 1, preco_unitario_centavos: 1500 },
    ]);
    expect(gateway.cobrancas[0]).toMatchObject({
      valor_centavos: 26500,
      referencia: res.body.codigo,
      webhook_url: 'http://localhost:3000/api/v1/webhooks/pagamentos',
    });
    expect(estoque(db, 1)).toBe(2);
  });

  it('ignora qualquer preço enviado pelo cliente', async () => {
    const { app } = criarContexto();
    const res = await request(app)
      .post('/api/v1/pedidos')
      .send(corpoPedido({ itens: [{ produto_id: 1, quantidade: 1, preco_unitario_centavos: 1 }], doacao_centavos: 0 }));
    expect(res.status).toBe(201);
    expect(res.body.total_centavos).toBe(12000);
  });

  it('recusa produto inexistente ou inativo', async () => {
    const { app, db } = criarContexto();
    db.prepare('UPDATE produtos SET ativo = 0 WHERE id = 2').run();
    for (const produto_id of [999, 2]) {
      const res = await request(app).post('/api/v1/pedidos').send(corpoPedido({ itens: [{ produto_id, quantidade: 1 }] }));
      expect(res.status).toBe(400);
      expect(res.body.erro.codigo).toBe('VALIDACAO');
    }
  });

  it('recusa dados inválidos', async () => {
    const { app } = criarContexto();
    const casos = [
      corpoPedido({ itens: [{ produto_id: 1, quantidade: 0 }] }),
      corpoPedido({ itens: [{ produto_id: 1, quantidade: 1 }, { produto_id: 1, quantidade: 1 }] }),
      corpoPedido({ itens: [] }),
      corpoPedido({ doacao_centavos: 100_001 }),
      corpoPedido({ cliente: { nome: 'M', email: 'sem-arroba', telefone: '1', endereco: '' } }),
    ];
    for (const corpo of casos) {
      const res = await request(app).post('/api/v1/pedidos').send(corpo);
      expect(res.status).toBe(400);
      expect(Array.isArray(res.body.erro.detalhes)).toBe(true);
    }
  });

  it('responde 409 quando falta estoque, sem chamar o gateway', async () => {
    const { app, gateway } = criarContexto();
    const res = await request(app).post('/api/v1/pedidos').send(corpoPedido({ itens: [{ produto_id: 9, quantidade: 2 }] }));
    expect(res.status).toBe(409);
    expect(res.body.erro.codigo).toBe('ESTOQUE_INSUFICIENTE');
    expect(res.body.erro.detalhes[0]).toMatchObject({ produto_id: 9, disponivel: 1, solicitado: 2 });
    expect(gateway.cobrancas).toHaveLength(0);
  });

  it('responde 503 quando o gateway está fora, sem gravar nada', async () => {
    const { app, db, gateway } = criarContexto();
    gateway.falhar = true;
    const res = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    expect(res.status).toBe(503);
    expect(res.body.erro.codigo).toBe('GATEWAY_INDISPONIVEL');
    expect(totalPedidos(db)).toBe(0);
    expect(estoque(db, 1)).toBe(4);
  });

  it('com a mesma Idempotency-Key devolve o pedido original', async () => {
    const { app, db, gateway } = criarContexto();
    const primeiro = await request(app).post('/api/v1/pedidos').set('Idempotency-Key', 'chave-1').send(corpoPedido());
    const segundo = await request(app).post('/api/v1/pedidos').set('Idempotency-Key', 'chave-1').send(corpoPedido());
    expect(primeiro.status).toBe(201);
    expect(segundo.status).toBe(200);
    expect(segundo.headers['idempotent-replayed']).toBe('true');
    expect(segundo.body.codigo).toBe(primeiro.body.codigo);
    expect(totalPedidos(db)).toBe(1);
    expect(gateway.cobrancas).toHaveLength(1);
    expect(estoque(db, 1)).toBe(2);
  });
});

describe('GET /api/v1/pedidos/:codigo', () => {
  it('mostra o pedido, inclusive com o código em minúsculas', async () => {
    const { app } = criarContexto();
    const criado = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    const res = await request(app).get(`/api/v1/pedidos/${criado.body.codigo.toLowerCase()}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ codigo: criado.body.codigo, status: 'aguardando_pagamento', cliente_email: 'ma***@exemplo.test' });
  });

  it('404 para código desconhecido', async () => {
    const { app } = criarContexto();
    expect((await request(app).get('/api/v1/pedidos/LS-ZZZZZ')).status).toBe(404);
  });
});
```

- [ ] **Step 2: Confirmar a falha**

Run: `npm test -w @loja/api -- pedidos`
Expected: FAIL (o POST responde 404 porque a rota não existe).

- [ ] **Step 3: Implementar repositório, esquemas e código**

`api/src/pedidos/repositorio.ts`:
```ts
import type { SQLInputValue } from 'node:sqlite';
import { todos, um, type Banco } from '../db/banco.ts';

export const STATUS_PEDIDO = ['aguardando_pagamento', 'pago', 'enviado', 'entregue', 'cancelado'] as const;
export type StatusPedido = (typeof STATUS_PEDIDO)[number];

export type Origem = { tipo: 'portal' } | { tipo: 'parceiro'; parceiroId: number };

export type ItemPedido = {
  produto_id: number;
  nome_produto: string;
  quantidade: number;
  preco_unitario_centavos: number;
};

export type Pedido = {
  id: number;
  codigo: string;
  origem: 'portal' | 'parceiro';
  parceiro_id: number | null;
  cliente_nome: string;
  cliente_email: string;
  cliente_telefone: string;
  endereco: string;
  status: StatusPedido;
  subtotal_centavos: number;
  doacao_centavos: number;
  total_centavos: number;
  cobranca_id: string;
  pix_copia_e_cola: string;
  idempotency_key: string | null;
  criado_em: string;
  pago_em: string | null;
  atualizado_em: string;
  itens: ItemPedido[];
};

function carregar(db: Banco, where: string, ...params: SQLInputValue[]): Pedido | undefined {
  const linha = um<Omit<Pedido, 'itens'>>(db, `SELECT * FROM pedidos WHERE ${where}`, ...params);
  if (!linha) return undefined;
  const itens = todos<ItemPedido>(
    db,
    'SELECT produto_id, nome_produto, quantidade, preco_unitario_centavos FROM itens_pedido WHERE pedido_id = ? ORDER BY id',
    linha.id,
  );
  return { ...linha, itens };
}

export const buscarPedidoPorId = (db: Banco, id: number) => carregar(db, 'id = ?', id);
export const buscarPedidoPorCodigo = (db: Banco, codigo: string) => carregar(db, 'codigo = ?', codigo);
export const buscarPedidoPorCobranca = (db: Banco, cobrancaId: string) => carregar(db, 'cobranca_id = ?', cobrancaId);

export function buscarPedidoPorChave(db: Banco, origem: Origem, chave: string): Pedido | undefined {
  const parceiroId = origem.tipo === 'parceiro' ? origem.parceiroId : 0;
  return carregar(db, 'origem = ? AND COALESCE(parceiro_id, 0) = ? AND idempotency_key = ?', origem.tipo, parceiroId, chave);
}

export function listarPedidos(db: Banco, status?: StatusPedido): Pedido[] {
  const ids = status
    ? todos<{ id: number }>(db, 'SELECT id FROM pedidos WHERE status = ? ORDER BY id DESC', status)
    : todos<{ id: number }>(db, 'SELECT id FROM pedidos ORDER BY id DESC');
  return ids.map(({ id }) => buscarPedidoPorId(db, id)!);
}

/** "maria@exemplo.test" -> "ma***@exemplo.test" */
export function mascararEmail(email: string): string {
  const [usuario = '', dominio = ''] = email.split('@');
  return `${usuario.slice(0, 2)}***@${dominio}`;
}

/** Visão segura para o cliente e o parceiro: sem endereço e com e-mail mascarado. */
export function formatarPedidoPublico(p: Pedido) {
  const aguardando = p.status === 'aguardando_pagamento';
  return {
    codigo: p.codigo,
    status: p.status,
    cliente_nome: p.cliente_nome,
    cliente_email: mascararEmail(p.cliente_email),
    itens: p.itens,
    subtotal_centavos: p.subtotal_centavos,
    doacao_centavos: p.doacao_centavos,
    total_centavos: p.total_centavos,
    cobranca_id: aguardando ? p.cobranca_id : null,
    pix_copia_e_cola: aguardando ? p.pix_copia_e_cola : null,
    criado_em: p.criado_em,
    pago_em: p.pago_em,
    atualizado_em: p.atualizado_em,
  };
}
```

`api/src/pedidos/esquemas.ts`:
```ts
import { z } from 'zod';

export const esquemaCliente = z.object({
  nome: z.string().trim().min(2).max(100),
  email: z.email().max(150),
  telefone: z.string().trim().min(8).max(20),
  endereco: z.string().trim().min(5).max(300),
});

export const esquemaItens = z
  .array(
    z.object({
      produto_id: z.number().int().positive(),
      quantidade: z.number().int().min(1).max(20),
    }),
  )
  .min(1)
  .max(30)
  .refine((itens) => new Set(itens.map((i) => i.produto_id)).size === itens.length, {
    message: 'O mesmo produto aparece mais de uma vez no pedido.',
  });

export const esquemaPedidoPortal = z.object({
  cliente: esquemaCliente,
  itens: esquemaItens,
  doacao_centavos: z.number().int().min(0).max(100_000).default(0),
});

/** Parceiros não enviam doação. */
export const esquemaPedidoParceiro = z.object({ cliente: esquemaCliente, itens: esquemaItens });

export type EntradaPedido = z.output<typeof esquemaPedidoPortal>;
```

`api/src/pedidos/codigo.ts`:
```ts
import { randomInt } from 'node:crypto';
import { um, type Banco } from '../db/banco.ts';

// Sem 0/O e 1/I/L, para facilitar ditar o código por telefone.
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function gerarCodigo(): string {
  let sufixo = '';
  for (let i = 0; i < 5; i++) sufixo += ALFABETO[randomInt(ALFABETO.length)];
  return `LS-${sufixo}`;
}

export function gerarCodigoUnico(db: Banco): string {
  for (;;) {
    const codigo = gerarCodigo();
    if (!um(db, 'SELECT 1 AS existe FROM pedidos WHERE codigo = ?', codigo)) return codigo;
  }
}
```

- [ ] **Step 4: Implementar a criação do pedido**

`api/src/pedidos/criarPedido.ts`:
```ts
import type { Contexto } from '../app.ts';
import { agoraIso, emTransacao, type Banco } from '../db/banco.ts';
import { ErroApi } from '../erros.ts';
import type { Cobranca } from '../gateway/gateway.ts';
import { buscarProduto, type Produto } from '../produtos/repositorio.ts';
import { gerarCodigoUnico } from './codigo.ts';
import type { EntradaPedido } from './esquemas.ts';
import { buscarPedidoPorChave, buscarPedidoPorId, type Origem, type Pedido } from './repositorio.ts';

type Item = EntradaPedido['itens'][number];

function checarEstoque(db: Banco, itens: Item[]): void {
  const faltando = itens.flatMap((item) => {
    const produto = buscarProduto(db, item.produto_id)!;
    return produto.estoque < item.quantidade
      ? [{ produto_id: produto.id, nome: produto.nome, disponivel: produto.estoque, solicitado: item.quantidade }]
      : [];
  });
  if (faltando.length > 0) {
    throw new ErroApi(409, 'ESTOQUE_INSUFICIENTE', 'Não há estoque suficiente para alguns itens do pedido.', faltando);
  }
}

// SQLITE_CONSTRAINT_UNIQUE
const ehViolacaoUnica = (erro: unknown) => (erro as { errcode?: number }).errcode === 2067;

export async function criarPedido(
  ctx: Contexto,
  origem: Origem,
  entrada: EntradaPedido,
  chave: string | null,
  requestId?: string,
): Promise<{ pedido: Pedido; repetido: boolean }> {
  const { db } = ctx;

  // 1. Idempotência: a mesma chave devolve o pedido já criado.
  if (chave) {
    const existente = buscarPedidoPorChave(db, origem, chave);
    if (existente) return { pedido: existente, repetido: true };
  }

  // 2. Produtos e estoque (antes de chamar o gateway, para não criar cobranças à toa).
  const produtos = new Map<number, Produto>();
  for (const item of entrada.itens) {
    const produto = buscarProduto(db, item.produto_id);
    if (!produto || !produto.ativo) {
      throw new ErroApi(400, 'VALIDACAO', 'O pedido tem produtos inexistentes ou indisponíveis.', [
        { campo: 'itens', produto_id: item.produto_id },
      ]);
    }
    produtos.set(produto.id, produto);
  }
  checarEstoque(db, entrada.itens);

  // 3. Valores calculados SEMPRE no servidor.
  const subtotal = entrada.itens.reduce((soma, item) => soma + produtos.get(item.produto_id)!.preco_centavos * item.quantidade, 0);
  const total = subtotal + entrada.doacao_centavos;
  const codigo = gerarCodigoUnico(db);

  // 4. Cobrança PIX no gateway (o cliente HTTP tem timeout de 5 s).
  let cobranca: Cobranca;
  try {
    cobranca = await ctx.gateway.criarCobranca(
      { valor_centavos: total, referencia: codigo, webhook_url: `${ctx.config.urlPublicaApi}/api/v1/webhooks/pagamentos` },
      requestId,
    );
  } catch (erro) {
    console.error(`[${requestId ?? '-'}] falha ao criar cobrança no gateway: ${(erro as Error).message}`);
    throw new ErroApi(503, 'GATEWAY_INDISPONIVEL', 'O serviço de pagamento está indisponível no momento. Tente novamente em instantes.');
  }

  // 5. Grava o pedido e reserva o estoque numa única transação.
  try {
    const pedidoId = emTransacao(db, () => {
      checarEstoque(db, entrada.itens); // o estoque pode ter mudado durante a chamada ao gateway
      const agora = agoraIso();
      for (const item of entrada.itens) {
        db.prepare('UPDATE produtos SET estoque = estoque - ?, atualizado_em = ? WHERE id = ?').run(item.quantidade, agora, item.produto_id);
      }
      const { cliente } = entrada;
      const resultado = db
        .prepare(
          `INSERT INTO pedidos (codigo, origem, parceiro_id, cliente_nome, cliente_email, cliente_telefone, endereco, status,
             subtotal_centavos, doacao_centavos, total_centavos, cobranca_id, pix_copia_e_cola, idempotency_key, criado_em, atualizado_em)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'aguardando_pagamento', ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          codigo,
          origem.tipo,
          origem.tipo === 'parceiro' ? origem.parceiroId : null,
          cliente.nome,
          cliente.email,
          cliente.telefone,
          cliente.endereco,
          subtotal,
          entrada.doacao_centavos,
          total,
          cobranca.id,
          cobranca.pix_copia_e_cola,
          chave,
          agora,
          agora,
        );
      const id = Number(resultado.lastInsertRowid);
      const inserirItem = db.prepare(
        'INSERT INTO itens_pedido (pedido_id, produto_id, nome_produto, quantidade, preco_unitario_centavos) VALUES (?, ?, ?, ?, ?)',
      );
      for (const item of entrada.itens) {
        const produto = produtos.get(item.produto_id)!;
        inserirItem.run(id, produto.id, produto.nome, item.quantidade, produto.preco_centavos);
      }
      return id;
    });
    return { pedido: buscarPedidoPorId(db, pedidoId)!, repetido: false };
  } catch (erro) {
    // Duas requisições simultâneas com a mesma chave: devolve a que gravou primeiro.
    if (chave && ehViolacaoUnica(erro)) {
      const existente = buscarPedidoPorChave(db, origem, chave);
      if (existente) return { pedido: existente, repetido: true };
    }
    throw erro;
  }
}
```

- [ ] **Step 5: Registrar as rotas de pedido**

Em `api/src/rotas/publicas.ts`, troque o import de `../validacao.ts` por `import { lerChaveIdempotencia, lerId, validar } from '../validacao.ts';` e acrescente:
```ts
import { criarPedido } from '../pedidos/criarPedido.ts';
import { esquemaPedidoPortal } from '../pedidos/esquemas.ts';
import { buscarPedidoPorCodigo, formatarPedidoPublico } from '../pedidos/repositorio.ts';
```
Depois troque a linha `// PEDIDOS_PUBLICOS` por:
```ts
  r.post('/pedidos', async (req, res) => {
    const entrada = validar(esquemaPedidoPortal, req.body);
    const chave = lerChaveIdempotencia(req, false);
    const { pedido, repetido } = await criarPedido(ctx, { tipo: 'portal' }, entrada, chave, req.requestId);
    if (repetido) res.setHeader('Idempotent-Replayed', 'true');
    res.status(repetido ? 200 : 201).json(formatarPedidoPublico(pedido));
  });

  r.get('/pedidos/:codigo', (req, res) => {
    const pedido = buscarPedidoPorCodigo(ctx.db, String(req.params.codigo).toUpperCase());
    if (!pedido) throw naoEncontrado('Pedido');
    res.json(formatarPedidoPublico(pedido));
  });
```

- [ ] **Step 6: Confirmar que passa**

Run: `npm test -w @loja/api`
Expected: PASS em tudo.

- [ ] **Step 7: Commit**

```bash
git add api
git commit -m "feat(api): criação de pedidos com PIX, reserva de estoque e idempotência" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Área administrativa (login, produtos, pedidos, resumo)

**Files:**
- Create: `api/src/seguranca/jwt.ts`, `api/src/middlewares/autenticarAdmin.ts`, `api/src/rotas/auth.ts`, `api/src/rotas/admin.ts`, `api/src/pedidos/resumo.ts`
- Modify: `api/src/app.ts`, `api/test/ajudantes.ts` (função `loginAdmin`)
- Test: `api/test/admin.test.ts`

**Interfaces:**
- Consumes: `conferirSenha`, `listarProdutos`, `buscarProduto`, `criarProduto`, `atualizarProduto`, `esquemaProduto`, `listarPedidos`, `buscarPedidoPorId`, `STATUS_PEDIDO`, `um`, `todos`, `validar`, `lerId`, `ErroApi`, `naoEncontrado`.
- Produces:
  - `emitirToken(admin, segredo): Promise<string>` e `verificarToken(token, segredo): Promise<{id, nome, email}>`.
  - `autenticarAdmin(segredo): RequestHandler`, que preenche `req.admin`.
  - `rotasAuth(ctx)`, que responde `POST /auth/login`.
  - `rotasAdmin(ctx)`, montado em `/admin` atrás do `autenticarAdmin`, com o marcador `// STATUS_PEDIDO_ADMIN`.
  - `calcularResumo(db, agora?)`.
  - Em `app.ts`, o router `admin` com o marcador `// ROTAS_ADMIN`.
  - Teste: `loginAdmin(app): Promise<string>`.

- [ ] **Step 1: Adicionar o ajudante e escrever o teste (falhando)**

Em `api/test/ajudantes.ts`, adicione `import request from 'supertest';` no topo e, ao final:
```ts
export async function loginAdmin(app: ReturnType<typeof criarApp>): Promise<string> {
  const res = await request(app).post('/api/v1/auth/login').send({ email: 'admin@maosdavila.test', senha: 'artesanato123' });
  if (res.status !== 200) throw new Error(`login falhou: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.token;
}
```

`api/test/admin.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { corpoPedido, criarContexto, loginAdmin } from './ajudantes.ts';

const novoProduto = {
  nome: 'Porta-copos de crochê',
  descricao: 'Jogo com 6 peças.',
  categoria: 'croche',
  artesa: 'Rita Moura',
  preco_centavos: 2000,
  estoque: 10,
};

describe('POST /api/v1/auth/login', () => {
  it('devolve token com as credenciais corretas (e-mail sem diferenciar maiúsculas)', async () => {
    const { app } = criarContexto();
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'ADMIN@maosdavila.test', senha: 'artesanato123' });
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.admin).toEqual({ nome: 'Coordenação Mãos da Vila', email: 'admin@maosdavila.test' });
  });

  it('recusa senha errada e e-mail desconhecido', async () => {
    const { app } = criarContexto();
    for (const corpo of [
      { email: 'admin@maosdavila.test', senha: 'errada' },
      { email: 'ninguem@maosdavila.test', senha: 'artesanato123' },
    ]) {
      const res = await request(app).post('/api/v1/auth/login').send(corpo);
      expect(res.status).toBe(401);
      expect(res.body.erro.codigo).toBe('NAO_AUTENTICADO');
    }
  });

  it('bloqueia depois de 5 tentativas em um minuto', async () => {
    const { app } = criarContexto();
    for (let i = 0; i < 5; i++) {
      await request(app).post('/api/v1/auth/login').send({ email: 'admin@maosdavila.test', senha: 'errada' });
    }
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'admin@maosdavila.test', senha: 'artesanato123' });
    expect(res.status).toBe(429);
    expect(res.body.erro.codigo).toBe('MUITAS_REQUISICOES');
  });
});

describe('rotas /api/v1/admin', () => {
  it('exigem um token válido', async () => {
    const { app } = criarContexto();
    expect((await request(app).get('/api/v1/admin/produtos')).status).toBe(401);
    const res = await request(app).get('/api/v1/admin/produtos').set('Authorization', 'Bearer token-falso');
    expect(res.status).toBe(401);
    expect(res.body.erro.codigo).toBe('NAO_AUTENTICADO');
  });

  it('listam todos os produtos, inclusive os inativos', async () => {
    const { app, db } = criarContexto();
    db.prepare('UPDATE produtos SET ativo = 0 WHERE id = 1').run();
    const token = await loginAdmin(app);
    const res = await request(app).get('/api/v1/admin/produtos').set('Authorization', `Bearer ${token}`);
    expect(res.body).toHaveLength(15);
    expect(res.body[0]).toMatchObject({ id: 1, ativo: false });
  });

  it('criam, editam e desativam um produto', async () => {
    const { app } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    const criado = await request(app).post('/api/v1/admin/produtos').set('Authorization', auth).send(novoProduto);
    expect(criado.status).toBe(201);
    expect(criado.body).toMatchObject({ id: 16, ...novoProduto, ativo: true });

    const editado = await request(app)
      .put('/api/v1/admin/produtos/16')
      .set('Authorization', auth)
      .send({ ...novoProduto, preco_centavos: 2500 });
    expect(editado.status).toBe(200);
    expect(editado.body.preco_centavos).toBe(2500);

    expect((await request(app).delete('/api/v1/admin/produtos/16').set('Authorization', auth)).status).toBe(204);
    expect((await request(app).get('/api/v1/produtos/16')).status).toBe(404);
  });

  it('validam o produto e respondem 404 para id desconhecido', async () => {
    const { app } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    const invalido = await request(app).post('/api/v1/admin/produtos').set('Authorization', auth).send({ ...novoProduto, categoria: 'madeira' });
    expect(invalido.status).toBe(400);
    expect((await request(app).put('/api/v1/admin/produtos/999').set('Authorization', auth).send(novoProduto)).status).toBe(404);
    expect((await request(app).delete('/api/v1/admin/produtos/999').set('Authorization', auth)).status).toBe(404);
  });

  it('listam e detalham pedidos com os dados completos do cliente', async () => {
    const { app } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    await request(app).post('/api/v1/pedidos').send(corpoPedido());
    const segundo = await request(app).post('/api/v1/pedidos').send(corpoPedido({ itens: [{ produto_id: 13, quantidade: 1 }] }));

    const lista = await request(app).get('/api/v1/admin/pedidos').set('Authorization', auth);
    expect(lista.body).toHaveLength(2);
    expect(lista.body[0].codigo).toBe(segundo.body.codigo); // mais novo primeiro
    expect((await request(app).get('/api/v1/admin/pedidos?status=pago').set('Authorization', auth)).body).toHaveLength(0);

    const detalhe = await request(app).get(`/api/v1/admin/pedidos/${lista.body[0].id}`).set('Authorization', auth);
    expect(detalhe.body).toMatchObject({ cliente_email: 'maria@exemplo.test', endereco: 'Rua das Palmeiras, 45 - Vila Esperança' });
    expect((await request(app).get('/api/v1/admin/pedidos/999').set('Authorization', auth)).status).toBe(404);
  });

  it('calculam o resumo do mês', async () => {
    const { app, db } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    await request(app).post('/api/v1/pedidos').send(corpoPedido());
    db.prepare("UPDATE pedidos SET status = 'pago', pago_em = ?").run(new Date().toISOString());

    const res = await request(app).get('/api/v1/admin/resumo').set('Authorization', auth);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      vendas_mes_centavos: 25500,
      doacoes_mes_centavos: 1000,
      fundo_cooperativa_centavos: 2550,
      pedidos_pagos_mes: 1,
      webhooks_com_falha: 0,
    });
    expect(res.body.pedidos_por_status).toEqual({ aguardando_pagamento: 0, pago: 1, enviado: 0, entregue: 0, cancelado: 0 });
    expect(res.body.estoque_baixo.map((p: { id: number }) => p.id)).toEqual([9, 1, 3, 5, 15]);
    expect(res.body.ultimos_pedidos).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Confirmar a falha**

Run: `npm test -w @loja/api -- admin`
Expected: FAIL (as rotas retornam 404).

- [ ] **Step 3: Implementar o JWT e o middleware**

`api/src/seguranca/jwt.ts`:
```ts
import { SignJWT, jwtVerify } from 'jose';

export type AdminLogado = { id: number; nome: string; email: string };

const chave = (segredo: string) => new TextEncoder().encode(segredo);

export function emitirToken(admin: AdminLogado, segredo: string): Promise<string> {
  return new SignJWT({ nome: admin.nome, email: admin.email })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(admin.id))
    .setIssuedAt()
    .setExpirationTime('8h')
    .sign(chave(segredo));
}

export async function verificarToken(token: string, segredo: string): Promise<AdminLogado> {
  const { payload } = await jwtVerify(token, chave(segredo), { algorithms: ['HS256'] });
  return { id: Number(payload.sub), nome: String(payload.nome), email: String(payload.email) };
}
```

`api/src/middlewares/autenticarAdmin.ts`:
```ts
import type { RequestHandler } from 'express';
import { ErroApi } from '../erros.ts';
import { verificarToken } from '../seguranca/jwt.ts';

export function autenticarAdmin(segredo: string): RequestHandler {
  return async (req, _res, next) => {
    const [tipo, token] = (req.header('authorization') ?? '').split(' ');
    if (tipo !== 'Bearer' || !token) throw new ErroApi(401, 'NAO_AUTENTICADO', 'Faça login para continuar.');
    try {
      req.admin = await verificarToken(token, segredo);
    } catch {
      throw new ErroApi(401, 'NAO_AUTENTICADO', 'Sessão inválida ou expirada. Faça login novamente.');
    }
    next();
  };
}
```

- [ ] **Step 4: Implementar o login, o resumo e as rotas de admin**

`api/src/rotas/auth.ts`:
```ts
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { Contexto } from '../app.ts';
import { um } from '../db/banco.ts';
import { ErroApi } from '../erros.ts';
import { emitirToken } from '../seguranca/jwt.ts';
import { conferirSenha } from '../seguranca/senha.ts';
import { validar } from '../validacao.ts';

const esquemaLogin = z.object({ email: z.email(), senha: z.string().min(1).max(200) });

export function rotasAuth(ctx: Contexto): Router {
  const r = Router();
  const limitador = rateLimit({
    windowMs: 60_000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new ErroApi(429, 'MUITAS_REQUISICOES', 'Muitas tentativas de login. Aguarde um minuto.')),
  });

  r.post('/auth/login', limitador, async (req, res) => {
    const { email, senha } = validar(esquemaLogin, req.body);
    const admin = um<{ id: number; nome: string; email: string; senha_hash: string }>(
      ctx.db,
      'SELECT id, nome, email, senha_hash FROM admins WHERE email = ?',
      email.toLowerCase(),
    );
    if (!admin || !conferirSenha(senha, admin.senha_hash)) {
      throw new ErroApi(401, 'NAO_AUTENTICADO', 'E-mail ou senha incorretos.');
    }
    const token = await emitirToken({ id: admin.id, nome: admin.nome, email: admin.email }, ctx.config.jwtSegredo);
    res.json({ token, admin: { nome: admin.nome, email: admin.email } });
  });

  return r;
}
```

`api/src/pedidos/resumo.ts`:
```ts
import { todos, um, type Banco } from '../db/banco.ts';
import { STATUS_PEDIDO, type StatusPedido } from './repositorio.ts';

export const PERCENTUAL_FUNDO = 0.1;
export const LIMITE_ESTOQUE_BAIXO = 3;

export function calcularResumo(db: Banco, agora = new Date()) {
  const inicioMes = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), 1)).toISOString();
  const mes = um<{ vendas: number; doacoes: number; pedidos: number }>(
    db,
    `SELECT COALESCE(SUM(subtotal_centavos), 0) AS vendas, COALESCE(SUM(doacao_centavos), 0) AS doacoes, COUNT(*) AS pedidos
     FROM pedidos WHERE status IN ('pago', 'enviado', 'entregue') AND pago_em >= ?`,
    inicioMes,
  )!;

  const pedidosPorStatus = Object.fromEntries(STATUS_PEDIDO.map((s) => [s, 0])) as Record<StatusPedido, number>;
  for (const linha of todos<{ status: StatusPedido; total: number }>(db, 'SELECT status, COUNT(*) AS total FROM pedidos GROUP BY status')) {
    pedidosPorStatus[linha.status] = linha.total;
  }

  return {
    mes: inicioMes.slice(0, 7),
    vendas_mes_centavos: mes.vendas,
    doacoes_mes_centavos: mes.doacoes,
    fundo_cooperativa_centavos: Math.round(mes.vendas * PERCENTUAL_FUNDO),
    pedidos_pagos_mes: mes.pedidos,
    pedidos_por_status: pedidosPorStatus,
    estoque_baixo: todos<{ id: number; nome: string; estoque: number }>(
      db,
      'SELECT id, nome, estoque FROM produtos WHERE ativo = 1 AND estoque <= ? ORDER BY estoque, id',
      LIMITE_ESTOQUE_BAIXO,
    ),
    ultimos_pedidos: todos<{ id: number; codigo: string; cliente_nome: string; status: StatusPedido; total_centavos: number; criado_em: string }>(
      db,
      'SELECT id, codigo, cliente_nome, status, total_centavos, criado_em FROM pedidos ORDER BY id DESC LIMIT 5',
    ),
    webhooks_com_falha: um<{ n: number }>(db, "SELECT COUNT(*) AS n FROM webhooks_saida WHERE status = 'falhou'")!.n,
  };
}
```

`api/src/rotas/admin.ts`:
```ts
import { Router } from 'express';
import { z } from 'zod';
import type { Contexto } from '../app.ts';
import { naoEncontrado } from '../erros.ts';
import { lerId, validar } from '../validacao.ts';
import { atualizarProduto, buscarProduto, criarProduto, listarProdutos } from '../produtos/repositorio.ts';
import { esquemaProduto } from '../produtos/esquemas.ts';
import { buscarPedidoPorId, listarPedidos, STATUS_PEDIDO } from '../pedidos/repositorio.ts';
import { calcularResumo } from '../pedidos/resumo.ts';

const esquemaFiltroPedidos = z.object({ status: z.enum(STATUS_PEDIDO).optional() });

/** Montado em /admin, já atrás do autenticarAdmin. */
export function rotasAdmin(ctx: Contexto): Router {
  const r = Router();
  const { db } = ctx;

  r.get('/produtos', (_req, res) => {
    res.json(listarProdutos(db, { incluirInativos: true }));
  });

  r.post('/produtos', (req, res) => {
    res.status(201).json(criarProduto(db, validar(esquemaProduto, req.body)));
  });

  r.put('/produtos/:id', (req, res) => {
    const produto = atualizarProduto(db, lerId(req.params.id), validar(esquemaProduto, req.body));
    if (!produto) throw naoEncontrado('Produto');
    res.json(produto);
  });

  // Exclusão lógica: o produto some da loja, mas o histórico dos pedidos continua.
  r.delete('/produtos/:id', (req, res) => {
    const id = lerId(req.params.id);
    const produto = buscarProduto(db, id);
    if (!produto) throw naoEncontrado('Produto');
    atualizarProduto(db, id, { ...produto, ativo: false });
    res.status(204).end();
  });

  r.get('/pedidos', (req, res) => {
    const { status } = validar(esquemaFiltroPedidos, req.query);
    res.json(listarPedidos(db, status));
  });

  r.get('/pedidos/:id', (req, res) => {
    const pedido = buscarPedidoPorId(db, lerId(req.params.id));
    if (!pedido) throw naoEncontrado('Pedido');
    res.json(pedido);
  });

  // STATUS_PEDIDO_ADMIN

  r.get('/resumo', (_req, res) => {
    res.json(calcularResumo(db));
  });

  return r;
}
```

Em `api/src/app.ts`, adicione os imports:
```ts
import { autenticarAdmin } from './middlewares/autenticarAdmin.ts';
import { rotasAuth } from './rotas/auth.ts';
import { rotasAdmin } from './rotas/admin.ts';
```
e troque a linha `// ROTAS_V1 (as tarefas seguintes registram os routers aqui)` por:
```ts
  v1.use(rotasAuth(ctx));

  const admin = express.Router();
  admin.use(autenticarAdmin(ctx.config.jwtSegredo));
  admin.use(rotasAdmin(ctx));
  // ROTAS_ADMIN
  v1.use('/admin', admin);

  // ROTAS_V1 (as tarefas seguintes registram os routers aqui)
```

- [ ] **Step 5: Confirmar que passa**

Run: `npm test -w @loja/api`
Expected: PASS em tudo.

- [ ] **Step 6: Commit**

```bash
git add api
git commit -m "feat(api): login da coordenação, gestão de produtos e pedidos e resumo do mês" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Integração com parceiros (chave de API) e cadastro de parceiros

**Files:**
- Create: `api/src/middlewares/autenticarParceiro.ts`, `api/src/rotas/parceiros.ts`, `api/src/rotas/adminParceiros.ts`
- Modify: `api/src/app.ts`
- Test: `api/test/parceiros.test.ts`

**Interfaces:**
- Consumes: `hashChave`, `gerarChaveApi`, `gerarSegredoWebhook`, `listarProdutos`, `criarPedido`, `esquemaPedidoParceiro`, `buscarPedidoPorCodigo`, `formatarPedidoPublico`, `lerChaveIdempotencia`, `lerId`, `validar`, `todos`, `um`, `agoraIso`.
- Produces:
  - `autenticarParceiro(db): RequestHandler`, que preenche `req.parceiro = {id, nome}`.
  - `rotasParceiros(ctx)`, montado em `/parceiros`.
  - `rotasAdminParceiros(ctx)`, montado no router `admin`, com o marcador `// WEBHOOKS_ADMIN`.

- [ ] **Step 1: Escrever o teste (falhando)**

`api/test/parceiros.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { corpoPedido, criarContexto, loginAdmin } from './ajudantes.ts';
import { um } from '../src/db/banco.ts';

const CHAVE_DEMO = 'ls_demo_cafe_raizes_123456';

describe('autenticação dos parceiros', () => {
  it('recusa sem chave, com chave errada e com parceiro desativado', async () => {
    const { app, db } = criarContexto();
    expect((await request(app).get('/api/v1/parceiros/catalogo')).status).toBe(401);
    expect((await request(app).get('/api/v1/parceiros/catalogo').set('X-API-Key', 'ls_errada')).status).toBe(401);
    expect((await request(app).get('/api/v1/parceiros/catalogo').set('X-API-Key', CHAVE_DEMO)).status).toBe(200);
    db.prepare('UPDATE parceiros SET ativo = 0').run();
    const res = await request(app).get('/api/v1/parceiros/catalogo').set('X-API-Key', CHAVE_DEMO);
    expect(res.status).toBe(401);
    expect(res.body.erro.codigo).toBe('NAO_AUTENTICADO');
  });
});

describe('GET /api/v1/parceiros/catalogo', () => {
  it('lista apenas produtos ativos e com estoque', async () => {
    const { app, db } = criarContexto();
    db.prepare('UPDATE produtos SET estoque = 0 WHERE id = 9').run();
    db.prepare('UPDATE produtos SET ativo = 0 WHERE id = 2').run();
    const res = await request(app).get('/api/v1/parceiros/catalogo').set('X-API-Key', CHAVE_DEMO);
    expect(res.body).toHaveLength(13);
    expect(res.body.some((p: { id: number }) => p.id === 9 || p.id === 2)).toBe(false);
  });
});

describe('POST /api/v1/parceiros/pedidos', () => {
  it('exige Idempotency-Key', async () => {
    const { app } = criarContexto();
    const res = await request(app).post('/api/v1/parceiros/pedidos').set('X-API-Key', CHAVE_DEMO).send(corpoPedido());
    expect(res.status).toBe(400);
    expect(res.body.erro.mensagem).toContain('Idempotency-Key');
  });

  it('cria pedido de origem parceiro, sem doação', async () => {
    const { app, db } = criarContexto();
    const res = await request(app)
      .post('/api/v1/parceiros/pedidos')
      .set('X-API-Key', CHAVE_DEMO)
      .set('Idempotency-Key', 'cafe-001')
      .send(corpoPedido());
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ doacao_centavos: 0, total_centavos: 25500 });
    const linha = um<{ origem: string; parceiro_id: number }>(db, 'SELECT origem, parceiro_id FROM pedidos WHERE codigo = ?', res.body.codigo)!;
    expect(linha).toEqual({ origem: 'parceiro', parceiro_id: 1 });
  });

  it('repete o pedido com a mesma chave e não confunde com chaves do portal', async () => {
    const { app } = criarContexto();
    const portal = await request(app).post('/api/v1/pedidos').set('Idempotency-Key', 'k1').send(corpoPedido());
    const enviar = () =>
      request(app).post('/api/v1/parceiros/pedidos').set('X-API-Key', CHAVE_DEMO).set('Idempotency-Key', 'k1').send(corpoPedido());
    const primeiro = await enviar();
    const segundo = await enviar();
    expect(portal.status).toBe(201);
    expect(primeiro.status).toBe(201);
    expect(primeiro.body.codigo).not.toBe(portal.body.codigo);
    expect(segundo.status).toBe(200);
    expect(segundo.body.codigo).toBe(primeiro.body.codigo);
  });
});

describe('GET /api/v1/parceiros/pedidos/:codigo', () => {
  it('mostra apenas os pedidos do próprio parceiro', async () => {
    const { app } = criarContexto();
    const doParceiro = await request(app)
      .post('/api/v1/parceiros/pedidos')
      .set('X-API-Key', CHAVE_DEMO)
      .set('Idempotency-Key', 'cafe-002')
      .send(corpoPedido());
    const doPortal = await request(app).post('/api/v1/pedidos').send(corpoPedido({ itens: [{ produto_id: 13, quantidade: 1 }] }));
    const consultar = (codigo: string) => request(app).get(`/api/v1/parceiros/pedidos/${codigo}`).set('X-API-Key', CHAVE_DEMO);
    expect((await consultar(doParceiro.body.codigo)).status).toBe(200);
    expect((await consultar(doPortal.body.codigo)).status).toBe(404);
  });
});

describe('cadastro de parceiros (admin)', () => {
  it('cria parceiro mostrando a chave e o segredo uma única vez', async () => {
    const { app } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    const criado = await request(app)
      .post('/api/v1/admin/parceiros')
      .set('Authorization', auth)
      .send({ nome: 'Empório Verde', webhook_url: 'http://localhost:4200/webhooks' });
    expect(criado.status).toBe(201);
    expect(criado.body.api_key).toMatch(/^ls_/);
    expect(criado.body.webhook_segredo).toMatch(/^whsec_/);

    const catalogo = await request(app).get('/api/v1/parceiros/catalogo').set('X-API-Key', criado.body.api_key);
    expect(catalogo.status).toBe(200);

    const lista = await request(app).get('/api/v1/admin/parceiros').set('Authorization', auth);
    expect(lista.body).toHaveLength(2);
    for (const parceiro of lista.body) {
      expect(parceiro).not.toHaveProperty('api_key');
      expect(parceiro).not.toHaveProperty('api_key_hash');
      expect(parceiro).not.toHaveProperty('webhook_segredo');
    }
    expect(lista.body[1]).toMatchObject({ nome: 'Empório Verde', api_key_prefixo: criado.body.api_key.slice(0, 10), ativo: true });
  });

  it('valida os dados do parceiro', async () => {
    const { app } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    for (const webhook_url of ['ftp://servidor/x', 'nao-e-url']) {
      const res = await request(app).post('/api/v1/admin/parceiros').set('Authorization', auth).send({ nome: 'Teste', webhook_url });
      expect(res.status).toBe(400);
    }
  });

  it('desativa o parceiro e a chave deixa de funcionar', async () => {
    const { app } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    expect((await request(app).delete('/api/v1/admin/parceiros/1').set('Authorization', auth)).status).toBe(204);
    expect((await request(app).get('/api/v1/parceiros/catalogo').set('X-API-Key', CHAVE_DEMO)).status).toBe(401);
    expect((await request(app).delete('/api/v1/admin/parceiros/999').set('Authorization', auth)).status).toBe(404);
  });
});
```

- [ ] **Step 2: Confirmar a falha**

Run: `npm test -w @loja/api -- parceiros`
Expected: FAIL (as rotas não existem).

- [ ] **Step 3: Implementar a autenticação e as rotas dos parceiros**

`api/src/middlewares/autenticarParceiro.ts`:
```ts
import type { RequestHandler } from 'express';
import { um, type Banco } from '../db/banco.ts';
import { ErroApi } from '../erros.ts';
import { hashChave } from '../seguranca/chaves.ts';

export function autenticarParceiro(db: Banco): RequestHandler {
  return (req, _res, next) => {
    const chave = req.header('x-api-key');
    if (!chave) throw new ErroApi(401, 'NAO_AUTENTICADO', 'Informe a chave de API no header X-API-Key.');
    const parceiro = um<{ id: number; nome: string; ativo: number }>(
      db,
      'SELECT id, nome, ativo FROM parceiros WHERE api_key_hash = ?',
      hashChave(chave),
    );
    if (!parceiro || parceiro.ativo !== 1) throw new ErroApi(401, 'NAO_AUTENTICADO', 'Chave de API inválida ou desativada.');
    req.parceiro = { id: parceiro.id, nome: parceiro.nome };
    next();
  };
}
```

`api/src/rotas/parceiros.ts`:
```ts
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { Contexto } from '../app.ts';
import { ErroApi, naoEncontrado } from '../erros.ts';
import { autenticarParceiro } from '../middlewares/autenticarParceiro.ts';
import { criarPedido } from '../pedidos/criarPedido.ts';
import { esquemaPedidoParceiro } from '../pedidos/esquemas.ts';
import { buscarPedidoPorCodigo, formatarPedidoPublico } from '../pedidos/repositorio.ts';
import { listarProdutos } from '../produtos/repositorio.ts';
import { hashChave } from '../seguranca/chaves.ts';
import { lerChaveIdempotencia, validar } from '../validacao.ts';

/** Montado em /parceiros. Autenticação por X-API-Key e limite de 60 req/min por chave. */
export function rotasParceiros(ctx: Contexto): Router {
  const r = Router();

  r.use(
    rateLimit({
      windowMs: 60_000,
      limit: 60,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      keyGenerator: (req) => hashChave(req.header('x-api-key') ?? ''),
      handler: (_req, _res, next) =>
        next(new ErroApi(429, 'MUITAS_REQUISICOES', 'Limite de 60 requisições por minuto atingido. Aguarde um pouco.')),
    }),
  );
  r.use(autenticarParceiro(ctx.db));

  r.get('/catalogo', (_req, res) => {
    res.json(listarProdutos(ctx.db, { somenteComEstoque: true }));
  });

  r.post('/pedidos', async (req, res) => {
    const corpo = validar(esquemaPedidoParceiro, req.body);
    const chave = lerChaveIdempotencia(req, true);
    const { pedido, repetido } = await criarPedido(
      ctx,
      { tipo: 'parceiro', parceiroId: req.parceiro!.id },
      { ...corpo, doacao_centavos: 0 },
      chave,
      req.requestId,
    );
    if (repetido) res.setHeader('Idempotent-Replayed', 'true');
    res.status(repetido ? 200 : 201).json(formatarPedidoPublico(pedido));
  });

  r.get('/pedidos/:codigo', (req, res) => {
    const pedido = buscarPedidoPorCodigo(ctx.db, String(req.params.codigo).toUpperCase());
    if (!pedido || pedido.parceiro_id !== req.parceiro!.id) throw naoEncontrado('Pedido');
    res.json(formatarPedidoPublico(pedido));
  });

  return r;
}
```

`api/src/rotas/adminParceiros.ts`:
```ts
import { Router } from 'express';
import { z } from 'zod';
import type { Contexto } from '../app.ts';
import { agoraIso, todos } from '../db/banco.ts';
import { naoEncontrado } from '../erros.ts';
import { gerarChaveApi, gerarSegredoWebhook } from '../seguranca/chaves.ts';
import { lerId, validar } from '../validacao.ts';

const esquemaParceiro = z.object({
  nome: z.string().trim().min(2).max(100),
  webhook_url: z.url().refine((url) => /^https?:\/\//.test(url), { message: 'Use uma URL http ou https.' }),
});

type LinhaParceiro = { id: number; nome: string; api_key_prefixo: string; webhook_url: string; ativo: number; criado_em: string };

/** Montado no router /admin (já autenticado). */
export function rotasAdminParceiros(ctx: Contexto): Router {
  const r = Router();
  const { db } = ctx;

  r.get('/parceiros', (_req, res) => {
    const parceiros = todos<LinhaParceiro>(db, 'SELECT id, nome, api_key_prefixo, webhook_url, ativo, criado_em FROM parceiros ORDER BY id');
    res.json(parceiros.map((p) => ({ ...p, ativo: p.ativo === 1 })));
  });

  r.post('/parceiros', (req, res) => {
    const dados = validar(esquemaParceiro, req.body);
    const { chave, hash, prefixo } = gerarChaveApi();
    const segredo = gerarSegredoWebhook();
    const resultado = db
      .prepare(
        `INSERT INTO parceiros (nome, api_key_hash, api_key_prefixo, webhook_url, webhook_segredo, ativo, criado_em)
         VALUES (?, ?, ?, ?, ?, 1, ?)`,
      )
      .run(dados.nome, hash, prefixo, dados.webhook_url, segredo, agoraIso());
    res.status(201).json({
      id: Number(resultado.lastInsertRowid),
      nome: dados.nome,
      webhook_url: dados.webhook_url,
      ativo: true,
      api_key: chave,
      webhook_segredo: segredo,
      aviso: 'Guarde a chave de API e o segredo do webhook agora: eles não serão exibidos novamente.',
    });
  });

  r.delete('/parceiros/:id', (req, res) => {
    const resultado = db.prepare('UPDATE parceiros SET ativo = 0 WHERE id = ?').run(lerId(req.params.id));
    if (resultado.changes === 0) throw naoEncontrado('Parceiro');
    res.status(204).end();
  });

  // WEBHOOKS_ADMIN

  return r;
}
```

Em `api/src/app.ts`, adicione os imports:
```ts
import { rotasParceiros } from './rotas/parceiros.ts';
import { rotasAdminParceiros } from './rotas/adminParceiros.ts';
```
troque `  // ROTAS_ADMIN` por:
```ts
  admin.use(rotasAdminParceiros(ctx));
  // ROTAS_ADMIN
```
e troque `  // ROTAS_V1 (as tarefas seguintes registram os routers aqui)` por:
```ts
  v1.use('/parceiros', rotasParceiros(ctx));
  // ROTAS_V1 (as tarefas seguintes registram os routers aqui)
```

- [ ] **Step 4: Confirmar que passa**

Run: `npm test -w @loja/api`
Expected: PASS em tudo.

- [ ] **Step 5: Commit**

```bash
git add api
git commit -m "feat(api): API de parceiros com chave de API, rate limit e cadastro no admin" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Confirmação de pagamento (webhook do gateway) e mudanças de status

**Files:**
- Create: `api/src/webhooks/fila.ts` (só `enfileirarEvento` nesta tarefa), `api/src/pedidos/transicoes.ts`, `api/src/rotas/webhooks.ts`
- Modify: `api/src/rotas/admin.ts`, `api/src/app.ts`
- Test: `api/test/pagamento.test.ts`

**Interfaces:**
- Consumes: `verificarAssinatura` (de `@loja/comum`), `buscarPedidoPorId`, `buscarPedidoPorCobranca`, `Pedido`, `StatusPedido`, `emTransacao`, `agoraIso`, `ErroApi`, `naoEncontrado`, `validar`, `lerId`.
- Produces:
  - `type EventoPedido = 'pedido.pago' | 'pedido.enviado' | 'pedido.entregue' | 'pedido.cancelado'`.
  - `enfileirarEvento(db, pedidoId, evento): void`. Só enfileira pedidos de origem `parceiro` e deve ser chamado **depois** do UPDATE de status, dentro da mesma transação.
  - `TRANSICOES_ADMIN: Record<StatusPedido, ('enviado'|'entregue'|'cancelado')[]>`.
  - `mudarStatus(db, pedidoId, novo): Pedido`.
  - `confirmarPagamento(db, cobrancaId, valorCentavos?): { pedido: Pedido; alterado: boolean }`.
  - `rotasWebhooks(ctx)`, que responde `POST /webhooks/pagamentos`.
  - O detalhe de pedido no admin passa a trazer `transicoes_permitidas`.

- [ ] **Step 1: Escrever o teste (falhando)**

`api/test/pagamento.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { assinar } from '@loja/comum';
import { corpoPedido, criarContexto, loginAdmin } from './ajudantes.ts';
import { todos, um } from '../src/db/banco.ts';

const SEGREDO_GATEWAY = 'dev-gateway-webhook-segredo';
const CHAVE_DEMO = 'ls_demo_cafe_raizes_123456';
type App = ReturnType<typeof criarContexto>['app'];

/** Simula o gateway chamando a API com um webhook assinado. */
function webhookPagamento(
  app: App,
  dados: { cobranca_id: string; valor_centavos?: number },
  opcoes: { segredo?: string; atrasoSeg?: number } = {},
) {
  const corpo = JSON.stringify({ id_evento: 'evt_1', evento: 'cobranca.paga', pago_em: new Date().toISOString(), ...dados });
  const agoraSeg = Math.floor(Date.now() / 1000) - (opcoes.atrasoSeg ?? 0);
  return request(app)
    .post('/api/v1/webhooks/pagamentos')
    .set('Content-Type', 'application/json')
    .set('X-Assinatura', assinar(opcoes.segredo ?? SEGREDO_GATEWAY, corpo, agoraSeg))
    .send(corpo);
}

async function idDoPedido(app: App, auth: string, codigo: string): Promise<number> {
  const lista = await request(app).get('/api/v1/admin/pedidos').set('Authorization', auth);
  return lista.body.find((p: { codigo: string }) => p.codigo === codigo).id;
}

describe('POST /api/v1/webhooks/pagamentos', () => {
  it('confirma o pagamento com assinatura válida', async () => {
    const { app } = criarContexto();
    const pedido = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    const res = await webhookPagamento(app, { cobranca_id: pedido.body.cobranca_id, valor_centavos: 26500 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ recebido: true, codigo: pedido.body.codigo, status: 'pago', alterado: true });

    const consulta = await request(app).get(`/api/v1/pedidos/${pedido.body.codigo}`);
    expect(consulta.body.status).toBe('pago');
    expect(consulta.body.pago_em).toBeTruthy();
    expect(consulta.body.pix_copia_e_cola).toBeNull();
  });

  it('recusa assinatura inválida ou vencida', async () => {
    const { app } = criarContexto();
    const pedido = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    const errada = await webhookPagamento(app, { cobranca_id: pedido.body.cobranca_id }, { segredo: 'outro' });
    const vencida = await webhookPagamento(app, { cobranca_id: pedido.body.cobranca_id }, { atrasoSeg: 600 });
    for (const res of [errada, vencida]) {
      expect(res.status).toBe(401);
      expect(res.body.erro.codigo).toBe('ASSINATURA_INVALIDA');
    }
    expect((await request(app).get(`/api/v1/pedidos/${pedido.body.codigo}`)).body.status).toBe('aguardando_pagamento');
  });

  it('é idempotente: o mesmo aviso repetido não muda nada', async () => {
    const { app } = criarContexto();
    const pedido = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    await webhookPagamento(app, { cobranca_id: pedido.body.cobranca_id });
    const repetido = await webhookPagamento(app, { cobranca_id: pedido.body.cobranca_id });
    expect(repetido.status).toBe(200);
    expect(repetido.body.alterado).toBe(false);
  });

  it('404 para cobrança desconhecida e 400 para valor divergente', async () => {
    const { app } = criarContexto();
    const pedido = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    expect((await webhookPagamento(app, { cobranca_id: 'cob_nao_existe' })).status).toBe(404);
    const divergente = await webhookPagamento(app, { cobranca_id: pedido.body.cobranca_id, valor_centavos: 1 });
    expect(divergente.status).toBe(400);
    expect(divergente.body.erro.codigo).toBe('VALIDACAO');
  });

  it('não reativa pedido cancelado', async () => {
    const { app } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    const pedido = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    const id = await idDoPedido(app, auth, pedido.body.codigo);
    await request(app).patch(`/api/v1/admin/pedidos/${id}/status`).set('Authorization', auth).send({ status: 'cancelado' });
    const res = await webhookPagamento(app, { cobranca_id: pedido.body.cobranca_id });
    expect(res.body).toMatchObject({ status: 'cancelado', alterado: false });
  });
});

describe('PATCH /api/v1/admin/pedidos/:id/status', () => {
  it('segue o fluxo pago → enviado → entregue', async () => {
    const { app } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    const pedido = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    const id = await idDoPedido(app, auth, pedido.body.codigo);

    const antes = await request(app).get(`/api/v1/admin/pedidos/${id}`).set('Authorization', auth);
    expect(antes.body.transicoes_permitidas).toEqual(['cancelado']);

    await webhookPagamento(app, { cobranca_id: pedido.body.cobranca_id });
    const enviado = await request(app).patch(`/api/v1/admin/pedidos/${id}/status`).set('Authorization', auth).send({ status: 'enviado' });
    expect(enviado.status).toBe(200);
    expect(enviado.body).toMatchObject({ status: 'enviado', transicoes_permitidas: ['entregue'] });
    const entregue = await request(app).patch(`/api/v1/admin/pedidos/${id}/status`).set('Authorization', auth).send({ status: 'entregue' });
    expect(entregue.body).toMatchObject({ status: 'entregue', transicoes_permitidas: [] });
  });

  it('recusa transições inválidas', async () => {
    const { app } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    const pedido = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    const id = await idDoPedido(app, auth, pedido.body.codigo);
    const pularPagamento = await request(app).patch(`/api/v1/admin/pedidos/${id}/status`).set('Authorization', auth).send({ status: 'enviado' });
    expect(pularPagamento.status).toBe(409);
    expect(pularPagamento.body.erro.codigo).toBe('TRANSICAO_INVALIDA');
    // "pago" só pode vir do gateway
    expect((await request(app).patch(`/api/v1/admin/pedidos/${id}/status`).set('Authorization', auth).send({ status: 'pago' })).status).toBe(400);
  });

  it('cancelar devolve o estoque, e cancelar de novo dá 409', async () => {
    const { app, db } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    const pedido = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    const id = await idDoPedido(app, auth, pedido.body.codigo);
    const estoque = () => um<{ estoque: number }>(db, 'SELECT estoque FROM produtos WHERE id = 1')!.estoque;
    expect(estoque()).toBe(2);
    expect((await request(app).patch(`/api/v1/admin/pedidos/${id}/status`).set('Authorization', auth).send({ status: 'cancelado' })).status).toBe(200);
    expect(estoque()).toBe(4);
    expect((await request(app).patch(`/api/v1/admin/pedidos/${id}/status`).set('Authorization', auth).send({ status: 'cancelado' })).status).toBe(409);
  });
});

describe('fila de webhooks para parceiros', () => {
  it('pedido de parceiro enfileira um evento a cada mudança de status', async () => {
    const { app, db } = criarContexto();
    const auth = `Bearer ${await loginAdmin(app)}`;
    const pedido = await request(app)
      .post('/api/v1/parceiros/pedidos')
      .set('X-API-Key', CHAVE_DEMO)
      .set('Idempotency-Key', 'fila-1')
      .send(corpoPedido());
    await webhookPagamento(app, { cobranca_id: pedido.body.cobranca_id });
    const id = await idDoPedido(app, auth, pedido.body.codigo);
    await request(app).patch(`/api/v1/admin/pedidos/${id}/status`).set('Authorization', auth).send({ status: 'enviado' });

    const fila = todos<{ evento: string; status: string; payload: string; parceiro_id: number }>(
      db,
      'SELECT evento, status, payload, parceiro_id FROM webhooks_saida ORDER BY id',
    );
    expect(fila.map((w) => w.evento)).toEqual(['pedido.pago', 'pedido.enviado']);
    expect(fila.every((w) => w.status === 'pendente' && w.parceiro_id === 1)).toBe(true);
    expect(JSON.parse(fila[0].payload)).toMatchObject({ evento: 'pedido.pago', dados: { codigo: pedido.body.codigo, status: 'pago' } });
  });

  it('pedido do portal não gera webhook', async () => {
    const { app, db } = criarContexto();
    const pedido = await request(app).post('/api/v1/pedidos').send(corpoPedido());
    await webhookPagamento(app, { cobranca_id: pedido.body.cobranca_id });
    expect(um<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM webhooks_saida')!.n).toBe(0);
  });
});
```

- [ ] **Step 2: Confirmar a falha**

Run: `npm test -w @loja/api -- pagamento`
Expected: FAIL (as rotas não existem).

- [ ] **Step 3: Implementar o enfileiramento e as transições**

`api/src/webhooks/fila.ts`:
```ts
import { randomUUID } from 'node:crypto';
import { agoraIso, type Banco } from '../db/banco.ts';
import { buscarPedidoPorId } from '../pedidos/repositorio.ts';

export type EventoPedido = 'pedido.pago' | 'pedido.enviado' | 'pedido.entregue' | 'pedido.cancelado';

/**
 * Coloca um aviso para o parceiro na fila (padrão outbox). Só vale para pedidos de origem "parceiro".
 * Chame DEPOIS de atualizar o status e dentro da mesma transação.
 */
export function enfileirarEvento(db: Banco, pedidoId: number, evento: EventoPedido): void {
  const pedido = buscarPedidoPorId(db, pedidoId);
  if (!pedido || pedido.origem !== 'parceiro' || pedido.parceiro_id === null) return;
  const agora = agoraIso();
  const payload = {
    id_evento: randomUUID(),
    evento,
    criado_em: agora,
    dados: { codigo: pedido.codigo, status: pedido.status, total_centavos: pedido.total_centavos, itens: pedido.itens },
  };
  db.prepare(
    `INSERT INTO webhooks_saida (parceiro_id, pedido_id, evento, payload, status, tentativas, proxima_tentativa_em, criado_em)
     VALUES (?, ?, ?, ?, 'pendente', 0, ?, ?)`,
  ).run(pedido.parceiro_id, pedido.id, evento, JSON.stringify(payload), agora, agora);
}

// PROCESSAMENTO_DA_FILA
```

`api/src/pedidos/transicoes.ts`:
```ts
import { agoraIso, emTransacao, type Banco } from '../db/banco.ts';
import { ErroApi, naoEncontrado } from '../erros.ts';
import { enfileirarEvento } from '../webhooks/fila.ts';
import { buscarPedidoPorCobranca, buscarPedidoPorId, type Pedido, type StatusPedido } from './repositorio.ts';

export type StatusAdmin = 'enviado' | 'entregue' | 'cancelado';

/** O que a coordenação pode fazer em cada status. "pago" só chega pelo webhook do gateway. */
export const TRANSICOES_ADMIN: Record<StatusPedido, StatusAdmin[]> = {
  aguardando_pagamento: ['cancelado'],
  pago: ['enviado', 'cancelado'],
  enviado: ['entregue'],
  entregue: [],
  cancelado: [],
};

export function mudarStatus(db: Banco, pedidoId: number, novo: StatusAdmin): Pedido {
  const pedido = buscarPedidoPorId(db, pedidoId);
  if (!pedido) throw naoEncontrado('Pedido');
  if (!TRANSICOES_ADMIN[pedido.status].includes(novo)) {
    throw new ErroApi(409, 'TRANSICAO_INVALIDA', `Não é possível mudar o pedido de "${pedido.status}" para "${novo}".`);
  }
  emTransacao(db, () => {
    const agora = agoraIso();
    db.prepare('UPDATE pedidos SET status = ?, atualizado_em = ? WHERE id = ?').run(novo, agora, pedidoId);
    if (novo === 'cancelado') {
      for (const item of pedido.itens) {
        db.prepare('UPDATE produtos SET estoque = estoque + ?, atualizado_em = ? WHERE id = ?').run(item.quantidade, agora, item.produto_id);
      }
    }
    enfileirarEvento(db, pedidoId, `pedido.${novo}`);
  });
  return buscarPedidoPorId(db, pedidoId)!;
}

/** Chamado pelo webhook do gateway. Idempotente: avisos repetidos não mudam nada. */
export function confirmarPagamento(db: Banco, cobrancaId: string, valorCentavos?: number): { pedido: Pedido; alterado: boolean } {
  const pedido = buscarPedidoPorCobranca(db, cobrancaId);
  if (!pedido) throw naoEncontrado('Pedido para esta cobrança');
  if (valorCentavos !== undefined && valorCentavos !== pedido.total_centavos) {
    throw new ErroApi(400, 'VALIDACAO', 'O valor pago não confere com o total do pedido.');
  }
  if (pedido.status !== 'aguardando_pagamento') {
    if (pedido.status === 'cancelado') console.warn(`Pagamento recebido para o pedido cancelado ${pedido.codigo}: devolver o valor ao cliente.`);
    return { pedido, alterado: false };
  }
  emTransacao(db, () => {
    const agora = agoraIso();
    db.prepare("UPDATE pedidos SET status = 'pago', pago_em = ?, atualizado_em = ? WHERE id = ?").run(agora, agora, pedido.id);
    enfileirarEvento(db, pedido.id, 'pedido.pago');
  });
  return { pedido: buscarPedidoPorId(db, pedido.id)!, alterado: true };
}
```

- [ ] **Step 4: Implementar as rotas**

`api/src/rotas/webhooks.ts`:
```ts
import { Router } from 'express';
import { z } from 'zod';
import { verificarAssinatura } from '@loja/comum';
import type { Contexto } from '../app.ts';
import { ErroApi } from '../erros.ts';
import { confirmarPagamento } from '../pedidos/transicoes.ts';
import { validar } from '../validacao.ts';

const esquemaWebhookPagamento = z.object({
  evento: z.literal('cobranca.paga'),
  cobranca_id: z.string().min(1).max(100),
  valor_centavos: z.number().int().positive().optional(),
});

export function rotasWebhooks(ctx: Contexto): Router {
  const r = Router();

  r.post('/webhooks/pagamentos', (req, res) => {
    // A assinatura é conferida sobre o corpo BRUTO, exatamente como o gateway enviou.
    if (!verificarAssinatura(ctx.config.gatewayWebhookSegredo, req.corpoBruto ?? '', req.header('x-assinatura'))) {
      throw new ErroApi(401, 'ASSINATURA_INVALIDA', 'Assinatura do webhook inválida ou expirada.');
    }
    const dados = validar(esquemaWebhookPagamento, req.body);
    const { pedido, alterado } = confirmarPagamento(ctx.db, dados.cobranca_id, dados.valor_centavos);
    res.json({ recebido: true, codigo: pedido.codigo, status: pedido.status, alterado });
  });

  return r;
}
```

Em `api/src/rotas/admin.ts`:
1. Adicione os imports:
```ts
import { mudarStatus, TRANSICOES_ADMIN } from '../pedidos/transicoes.ts';
import type { Pedido } from '../pedidos/repositorio.ts';
```
2. Logo abaixo de `const esquemaFiltroPedidos = ...`, adicione:
```ts
const esquemaStatus = z.object({ status: z.enum(['enviado', 'entregue', 'cancelado']) });
const comTransicoes = (pedido: Pedido) => ({ ...pedido, transicoes_permitidas: TRANSICOES_ADMIN[pedido.status] });
```
3. No handler `r.get('/pedidos/:id', ...)`, troque `res.json(pedido);` por `res.json(comTransicoes(pedido));`.
4. Troque a linha `  // STATUS_PEDIDO_ADMIN` por:
```ts
  r.patch('/pedidos/:id/status', (req, res) => {
    const { status } = validar(esquemaStatus, req.body);
    res.json(comTransicoes(mudarStatus(db, lerId(req.params.id), status)));
  });
```

Em `api/src/app.ts`, adicione `import { rotasWebhooks } from './rotas/webhooks.ts';` e troque `  // ROTAS_V1 (as tarefas seguintes registram os routers aqui)` por:
```ts
  v1.use(rotasWebhooks(ctx));
```

- [ ] **Step 5: Confirmar que passa**

Run: `npm test -w @loja/api`
Expected: PASS em tudo.

- [ ] **Step 6: Commit**

```bash
git add api
git commit -m "feat(api): webhook de pagamento assinado, transições de status e fila de eventos" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Entrega dos webhooks com reenvio, worker e log no admin

**Files:**
- Modify: `api/src/webhooks/fila.ts` (processamento no marcador `// PROCESSAMENTO_DA_FILA`), `api/src/rotas/adminParceiros.ts` (no marcador `// WEBHOOKS_ADMIN`)
- Test: `api/test/fila.test.ts`

**Interfaces:**
- Consumes: `assinar` (de `@loja/comum`), `enfileirarEvento`, `confirmarPagamento`, `todos`, `um`, `agoraIso`, `ErroApi`, `naoEncontrado`.
- Produces:
  - `INTERVALOS_REENVIO_MS = [5000, 15000, 45000, 120000]` e `MAX_TENTATIVAS = 5`.
  - `type Enviador = (url, corpo, headers) => Promise<number>` e `enviarHttp: Enviador`.
  - `processarFila(db, enviar?, agora?): Promise<number>`, que devolve quantos webhooks foram processados.
  - `iniciarWorkerWebhooks(db, intervaloMs?, enviar?): () => void`, que devolve a função que para o worker.
  - `STATUS_WEBHOOK`, `type WebhookSaida`, `listarWebhooks(db, status?)`, `reenviarWebhook(db, id)`.
  - Rotas `GET /admin/webhooks?status=` e `POST /admin/webhooks/:id/reenviar`.

- [ ] **Step 1: Escrever o teste (falhando)**

`api/test/fila.test.ts`:
```ts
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
```

- [ ] **Step 2: Confirmar a falha**

Run: `npm test -w @loja/api -- fila`
Expected: FAIL (`processarFila` não exportado).

- [ ] **Step 3: Implementar o processamento**

Em `api/src/webhooks/fila.ts`:
1. Troque os imports do topo por:
```ts
import { randomUUID } from 'node:crypto';
import { assinar } from '@loja/comum';
import { agoraIso, todos, um, type Banco } from '../db/banco.ts';
import { ErroApi, naoEncontrado } from '../erros.ts';
import { buscarPedidoPorId } from '../pedidos/repositorio.ts';
```
2. Troque a linha `// PROCESSAMENTO_DA_FILA` por:
```ts
/** Espera depois da 1ª, 2ª, 3ª e 4ª falha. Na 5ª falha o webhook vira "falhou". */
export const INTERVALOS_REENVIO_MS = [5_000, 15_000, 45_000, 120_000];
export const MAX_TENTATIVAS = 5;

export type Enviador = (url: string, corpo: string, headers: Record<string, string>) => Promise<number>;

export const enviarHttp: Enviador = async (url, corpo, headers) => {
  const resposta = await fetch(url, { method: 'POST', headers, body: corpo, signal: AbortSignal.timeout(5000) });
  return resposta.status;
};

type Pendente = { id: number; evento: string; payload: string; tentativas: number; webhook_url: string; webhook_segredo: string };

/** Envia os webhooks pendentes cuja hora chegou. Devolve quantos foram processados. */
export async function processarFila(db: Banco, enviar: Enviador = enviarHttp, agora = new Date()): Promise<number> {
  const agoraTexto = agora.toISOString();
  const pendentes = todos<Pendente>(
    db,
    `SELECT w.id, w.evento, w.payload, w.tentativas, p.webhook_url, p.webhook_segredo
     FROM webhooks_saida w JOIN parceiros p ON p.id = w.parceiro_id
     WHERE w.status = 'pendente' AND w.proxima_tentativa_em <= ?
     ORDER BY w.id LIMIT 20`,
    agoraTexto,
  );

  for (const webhook of pendentes) {
    const headers = {
      'Content-Type': 'application/json',
      'X-Evento': webhook.evento,
      'X-Assinatura': assinar(webhook.webhook_segredo, webhook.payload, Math.floor(agora.getTime() / 1000)),
    };
    let statusHttp: number | null = null;
    let erro: string | null = null;
    try {
      statusHttp = await enviar(webhook.webhook_url, webhook.payload, headers);
      if (statusHttp < 200 || statusHttp >= 300) erro = `Parceiro respondeu HTTP ${statusHttp}`;
    } catch (e) {
      erro = `Falha de conexão: ${(e as Error).message}`;
    }

    const tentativas = webhook.tentativas + 1;
    if (!erro) {
      db.prepare("UPDATE webhooks_saida SET status = 'entregue', tentativas = ?, ultimo_status_http = ?, ultimo_erro = NULL, entregue_em = ? WHERE id = ?")
        .run(tentativas, statusHttp, agoraTexto, webhook.id);
    } else if (tentativas >= MAX_TENTATIVAS) {
      db.prepare("UPDATE webhooks_saida SET status = 'falhou', tentativas = ?, ultimo_status_http = ?, ultimo_erro = ? WHERE id = ?")
        .run(tentativas, statusHttp, erro, webhook.id);
    } else {
      const proxima = new Date(agora.getTime() + INTERVALOS_REENVIO_MS[tentativas - 1]).toISOString();
      db.prepare('UPDATE webhooks_saida SET tentativas = ?, ultimo_status_http = ?, ultimo_erro = ?, proxima_tentativa_em = ? WHERE id = ?')
        .run(tentativas, statusHttp, erro, proxima, webhook.id);
    }
  }
  return pendentes.length;
}

/** Roda processarFila a cada `intervaloMs`, sem sobrepor execuções. Devolve a função que para o worker. */
export function iniciarWorkerWebhooks(db: Banco, intervaloMs = 2000, enviar: Enviador = enviarHttp): () => void {
  let ocupado = false;
  const timer = setInterval(async () => {
    if (ocupado) return;
    ocupado = true;
    try {
      await processarFila(db, enviar);
    } catch (e) {
      console.error('Erro no worker de webhooks:', e);
    } finally {
      ocupado = false;
    }
  }, intervaloMs);
  return () => clearInterval(timer);
}

export const STATUS_WEBHOOK = ['pendente', 'entregue', 'falhou'] as const;

export type WebhookSaida = {
  id: number;
  parceiro_id: number;
  parceiro_nome: string;
  pedido_id: number;
  pedido_codigo: string;
  evento: string;
  status: (typeof STATUS_WEBHOOK)[number];
  tentativas: number;
  proxima_tentativa_em: string;
  ultimo_status_http: number | null;
  ultimo_erro: string | null;
  criado_em: string;
  entregue_em: string | null;
};

const SELECT_WEBHOOK = `
  SELECT w.id, w.parceiro_id, p.nome AS parceiro_nome, w.pedido_id, pd.codigo AS pedido_codigo, w.evento, w.status,
         w.tentativas, w.proxima_tentativa_em, w.ultimo_status_http, w.ultimo_erro, w.criado_em, w.entregue_em
  FROM webhooks_saida w
  JOIN parceiros p ON p.id = w.parceiro_id
  JOIN pedidos pd ON pd.id = w.pedido_id`;

export function listarWebhooks(db: Banco, status?: WebhookSaida['status']): WebhookSaida[] {
  return status
    ? todos<WebhookSaida>(db, `${SELECT_WEBHOOK} WHERE w.status = ? ORDER BY w.id DESC LIMIT 100`, status)
    : todos<WebhookSaida>(db, `${SELECT_WEBHOOK} ORDER BY w.id DESC LIMIT 100`);
}

/** Reenvio manual pelo admin: volta um webhook "falhou" para a fila, com as tentativas zeradas. */
export function reenviarWebhook(db: Banco, id: number): WebhookSaida {
  const atual = um<{ status: string }>(db, 'SELECT status FROM webhooks_saida WHERE id = ?', id);
  if (!atual) throw naoEncontrado('Webhook');
  if (atual.status !== 'falhou') throw new ErroApi(409, 'TRANSICAO_INVALIDA', 'Só é possível reenviar webhooks que falharam.');
  db.prepare("UPDATE webhooks_saida SET status = 'pendente', tentativas = 0, proxima_tentativa_em = ?, ultimo_erro = NULL WHERE id = ?")
    .run(agoraIso(), id);
  return um<WebhookSaida>(db, `${SELECT_WEBHOOK} WHERE w.id = ?`, id)!;
}
```

- [ ] **Step 4: Expor o log no admin**

Em `api/src/rotas/adminParceiros.ts`, adicione o import `import { listarWebhooks, reenviarWebhook, STATUS_WEBHOOK } from '../webhooks/fila.ts';`, adicione abaixo de `esquemaParceiro`:
```ts
const esquemaFiltroWebhooks = z.object({ status: z.enum(STATUS_WEBHOOK).optional() });
```
e troque `  // WEBHOOKS_ADMIN` por:
```ts
  r.get('/webhooks', (req, res) => {
    const { status } = validar(esquemaFiltroWebhooks, req.query);
    res.json(listarWebhooks(db, status));
  });

  r.post('/webhooks/:id/reenviar', (req, res) => {
    res.json(reenviarWebhook(db, lerId(req.params.id)));
  });
```

- [ ] **Step 5: Confirmar que passa**

Run: `npm test -w @loja/api`
Expected: PASS em tudo.

- [ ] **Step 6: Commit**

```bash
git add api
git commit -m "feat(api): entrega de webhooks com reenvio e espera crescente, worker e log no admin" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Servidor da API, reset do banco e documentação Swagger

**Files:**
- Create: `api/src/servidor.ts`, `api/src/reset.ts`, `api/openapi.yaml`
- Modify: `api/src/app.ts` (rotas `/docs` e `/openapi.json`)
- Test: `api/test/docs.test.ts`

**Interfaces:**
- Consumes: `carregarEnvRaiz`, `lerConfig`, `abrirBanco`, `semear`, `criarApp`, `criarGatewayHttp`, `iniciarWorkerWebhooks`.
- Produces: `npm run dev -w @loja/api`, que sobe a API na porta 3000; `npm run reset -w @loja/api`; `GET /docs/`; `GET /openapi.json`.

- [ ] **Step 1: Escrever o teste (falhando)**

`api/test/docs.test.ts`:
```ts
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
```

- [ ] **Step 2: Confirmar a falha**

Run: `npm test -w @loja/api -- docs`
Expected: FAIL (404 em `/docs/`).

- [ ] **Step 3: Escrever o `openapi.yaml`**

`api/openapi.yaml`:
```yaml
openapi: 3.0.3
info:
  title: API da Loja Solidária Mãos da Vila
  version: 1.0.0
  description: |
    Módulo de Integração da Cooperativa de Artesãs Mãos da Vila (projeto acadêmico; a entidade é fictícia).

    - **Público**: catálogo e pedidos feitos pelo portal.
    - **Admin**: rotas da coordenação, com o token JWT obtido em `POST /auth/login` (botão *Authorize*).
    - **Parceiros**: lojas parceiras, com o header `X-API-Key`. Ao criar pedidos, o header `Idempotency-Key` é obrigatório.
    - **Webhooks recebidos**: o gateway PIX avisa os pagamentos com o header `X-Assinatura`.

    **Webhooks enviados aos parceiros:** a cada mudança de status (`pedido.pago`, `pedido.enviado`,
    `pedido.entregue`, `pedido.cancelado`), a API faz um `POST` na `webhook_url` do parceiro com o corpo
    `EventoParceiro` e o header `X-Assinatura: t=<unix>,v1=<HMAC-SHA256 de "<t>.<corpo>">`, usando o segredo
    do parceiro. Se o parceiro falhar, a API tenta de novo até 5 vezes (após 5 s, 15 s, 45 s e 2 min).

    Todos os erros seguem o formato `{"erro": {"codigo", "mensagem", "detalhes"}}`.
servers:
  - url: http://localhost:3000/api/v1
tags:
  - name: Público
  - name: Admin
  - name: Parceiros
  - name: Webhooks
  - name: Infra

components:
  securitySchemes:
    jwt:
      type: http
      scheme: bearer
      bearerFormat: JWT
    chaveApi:
      type: apiKey
      in: header
      name: X-API-Key
    assinatura:
      type: apiKey
      in: header
      name: X-Assinatura
      description: 't=<unix>,v1=<HMAC-SHA256 em hex de "<t>.<corpo bruto>">'
  parameters:
    IdempotencyKey:
      name: Idempotency-Key
      in: header
      required: false
      description: Repetir a mesma chave devolve o pedido original (status 200 e header Idempotent-Replayed).
      schema: { type: string, maxLength: 100 }
    IdempotencyKeyObrigatoria:
      name: Idempotency-Key
      in: header
      required: true
      description: Obrigatória para parceiros. Repetir a mesma chave devolve o pedido original.
      schema: { type: string, maxLength: 100 }
    Id:
      name: id
      in: path
      required: true
      schema: { type: integer, minimum: 1 }
    Codigo:
      name: codigo
      in: path
      required: true
      schema: { type: string, example: LS-7F3K2 }
  responses:
    Invalido:
      description: Dados inválidos (VALIDACAO)
      content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } }
    NaoAutenticado:
      description: Falta autenticação ou ela é inválida (NAO_AUTENTICADO / ASSINATURA_INVALIDA)
      content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } }
    NaoEncontrado:
      description: Não encontrado (NAO_ENCONTRADO)
      content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } }
    Conflito:
      description: Conflito de estado (ESTOQUE_INSUFICIENTE / TRANSICAO_INVALIDA)
      content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } }
    MuitasRequisicoes:
      description: Limite de requisições atingido (MUITAS_REQUISICOES)
      content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } }
    GatewayIndisponivel:
      description: O gateway de pagamento não respondeu (GATEWAY_INDISPONIVEL)
      content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } }
  schemas:
    Erro:
      type: object
      properties:
        erro:
          type: object
          properties:
            codigo: { type: string, example: VALIDACAO }
            mensagem: { type: string, example: Alguns dados enviados são inválidos. }
            detalhes: {}
    Categoria:
      type: string
      enum: [croche, bordado, ceramica, bolsas, sabonetes]
    StatusPedido:
      type: string
      enum: [aguardando_pagamento, pago, enviado, entregue, cancelado]
    ProdutoEntrada:
      type: object
      required: [nome, categoria, artesa, preco_centavos, estoque]
      properties:
        nome: { type: string, example: Caneca de cerâmica esmaltada }
        descricao: { type: string }
        categoria: { $ref: '#/components/schemas/Categoria' }
        artesa: { type: string, example: Marta Silva }
        preco_centavos: { type: integer, example: 5500 }
        estoque: { type: integer, example: 10 }
        ativo: { type: boolean, default: true }
    Produto:
      allOf:
        - $ref: '#/components/schemas/ProdutoEntrada'
        - type: object
          properties:
            id: { type: integer, example: 7 }
            criado_em: { type: string, format: date-time }
            atualizado_em: { type: string, format: date-time }
    Cliente:
      type: object
      required: [nome, email, telefone, endereco]
      properties:
        nome: { type: string, example: Maria da Silva }
        email: { type: string, format: email, example: maria@exemplo.test }
        telefone: { type: string, example: '11988887777' }
        endereco: { type: string, example: Rua das Palmeiras, 45 - Vila Esperança }
    ItemEntrada:
      type: object
      required: [produto_id, quantidade]
      properties:
        produto_id: { type: integer, example: 1 }
        quantidade: { type: integer, minimum: 1, maximum: 20, example: 2 }
    ItemPedido:
      type: object
      properties:
        produto_id: { type: integer }
        nome_produto: { type: string }
        quantidade: { type: integer }
        preco_unitario_centavos: { type: integer }
    PedidoPortalEntrada:
      type: object
      required: [cliente, itens]
      properties:
        cliente: { $ref: '#/components/schemas/Cliente' }
        itens: { type: array, items: { $ref: '#/components/schemas/ItemEntrada' } }
        doacao_centavos: { type: integer, minimum: 0, maximum: 100000, default: 0, example: 1000 }
    PedidoParceiroEntrada:
      type: object
      required: [cliente, itens]
      properties:
        cliente: { $ref: '#/components/schemas/Cliente' }
        itens: { type: array, items: { $ref: '#/components/schemas/ItemEntrada' } }
    PedidoPublico:
      type: object
      description: Visão do cliente e do parceiro (e-mail mascarado, sem endereço).
      properties:
        codigo: { type: string, example: LS-7F3K2 }
        status: { $ref: '#/components/schemas/StatusPedido' }
        cliente_nome: { type: string }
        cliente_email: { type: string, example: ma***@exemplo.test }
        itens: { type: array, items: { $ref: '#/components/schemas/ItemPedido' } }
        subtotal_centavos: { type: integer }
        doacao_centavos: { type: integer }
        total_centavos: { type: integer }
        cobranca_id: { type: string, nullable: true, description: Só enquanto aguarda pagamento }
        pix_copia_e_cola: { type: string, nullable: true, description: Só enquanto aguarda pagamento }
        criado_em: { type: string, format: date-time }
        pago_em: { type: string, format: date-time, nullable: true }
        atualizado_em: { type: string, format: date-time }
    PedidoAdmin:
      type: object
      description: Visão completa para a coordenação.
      properties:
        id: { type: integer }
        codigo: { type: string }
        origem: { type: string, enum: [portal, parceiro] }
        parceiro_id: { type: integer, nullable: true }
        cliente_nome: { type: string }
        cliente_email: { type: string }
        cliente_telefone: { type: string }
        endereco: { type: string }
        status: { $ref: '#/components/schemas/StatusPedido' }
        subtotal_centavos: { type: integer }
        doacao_centavos: { type: integer }
        total_centavos: { type: integer }
        itens: { type: array, items: { $ref: '#/components/schemas/ItemPedido' } }
        transicoes_permitidas: { type: array, items: { type: string, enum: [enviado, entregue, cancelado] } }
        criado_em: { type: string, format: date-time }
        pago_em: { type: string, format: date-time, nullable: true }
    Resumo:
      type: object
      properties:
        mes: { type: string, example: 2026-11 }
        vendas_mes_centavos: { type: integer }
        doacoes_mes_centavos: { type: integer }
        fundo_cooperativa_centavos: { type: integer, description: 10% das vendas do mês }
        pedidos_pagos_mes: { type: integer }
        pedidos_por_status: { type: object, additionalProperties: { type: integer } }
        estoque_baixo: { type: array, items: { type: object } }
        ultimos_pedidos: { type: array, items: { type: object } }
        webhooks_com_falha: { type: integer }
    Parceiro:
      type: object
      properties:
        id: { type: integer }
        nome: { type: string }
        api_key_prefixo: { type: string, example: ls_demo_ca }
        webhook_url: { type: string }
        ativo: { type: boolean }
        criado_em: { type: string, format: date-time }
    ParceiroCriado:
      type: object
      properties:
        id: { type: integer }
        nome: { type: string }
        webhook_url: { type: string }
        ativo: { type: boolean }
        api_key: { type: string, description: Exibida uma única vez }
        webhook_segredo: { type: string, description: Exibido uma única vez }
        aviso: { type: string }
    Webhook:
      type: object
      properties:
        id: { type: integer }
        parceiro_nome: { type: string }
        pedido_codigo: { type: string }
        evento: { type: string, example: pedido.pago }
        status: { type: string, enum: [pendente, entregue, falhou] }
        tentativas: { type: integer }
        proxima_tentativa_em: { type: string, format: date-time }
        ultimo_status_http: { type: integer, nullable: true }
        ultimo_erro: { type: string, nullable: true }
        criado_em: { type: string, format: date-time }
        entregue_em: { type: string, format: date-time, nullable: true }
    EventoParceiro:
      type: object
      description: Corpo dos webhooks que a API envia para os parceiros.
      properties:
        id_evento: { type: string, format: uuid }
        evento: { type: string, enum: [pedido.pago, pedido.enviado, pedido.entregue, pedido.cancelado] }
        criado_em: { type: string, format: date-time }
        dados:
          type: object
          properties:
            codigo: { type: string }
            status: { $ref: '#/components/schemas/StatusPedido' }
            total_centavos: { type: integer }
            itens: { type: array, items: { $ref: '#/components/schemas/ItemPedido' } }
    WebhookPagamento:
      type: object
      required: [evento, cobranca_id]
      properties:
        id_evento: { type: string }
        evento: { type: string, enum: [cobranca.paga] }
        cobranca_id: { type: string, example: cob_1a2b3c4d5e6f }
        referencia: { type: string, example: LS-7F3K2 }
        valor_centavos: { type: integer, example: 26500 }
        pago_em: { type: string, format: date-time }

paths:
  /health:
    servers:
      - url: http://localhost:3000
    get:
      tags: [Infra]
      summary: Verifica se a API e o banco estão no ar
      responses:
        '200':
          description: Tudo certo
          content:
            application/json:
              example: { status: ok, banco: ok, versao: 1.0.0 }
        '503': { description: Banco indisponível }

  /produtos:
    get:
      tags: [Público]
      summary: Lista os produtos ativos
      parameters:
        - { name: busca, in: query, schema: { type: string }, description: Procura no nome, na descrição e na artesã }
        - { name: categoria, in: query, schema: { $ref: '#/components/schemas/Categoria' } }
      responses:
        '200': { description: Lista de produtos, content: { application/json: { schema: { type: array, items: { $ref: '#/components/schemas/Produto' } } } } }
        '400': { $ref: '#/components/responses/Invalido' }
  /produtos/{id}:
    get:
      tags: [Público]
      summary: Detalhe de um produto ativo
      parameters: [{ $ref: '#/components/parameters/Id' }]
      responses:
        '200': { description: Produto, content: { application/json: { schema: { $ref: '#/components/schemas/Produto' } } } }
        '404': { $ref: '#/components/responses/NaoEncontrado' }
  /pedidos:
    post:
      tags: [Público]
      summary: Cria um pedido pelo portal e gera a cobrança PIX
      parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }]
      requestBody:
        required: true
        content: { application/json: { schema: { $ref: '#/components/schemas/PedidoPortalEntrada' } } }
      responses:
        '201': { description: Pedido criado, content: { application/json: { schema: { $ref: '#/components/schemas/PedidoPublico' } } } }
        '200': { description: Pedido já existente (mesma Idempotency-Key) }
        '400': { $ref: '#/components/responses/Invalido' }
        '409': { $ref: '#/components/responses/Conflito' }
        '503': { $ref: '#/components/responses/GatewayIndisponivel' }
  /pedidos/{codigo}:
    get:
      tags: [Público]
      summary: Acompanha um pedido pelo código
      parameters: [{ $ref: '#/components/parameters/Codigo' }]
      responses:
        '200': { description: Pedido, content: { application/json: { schema: { $ref: '#/components/schemas/PedidoPublico' } } } }
        '404': { $ref: '#/components/responses/NaoEncontrado' }

  /auth/login:
    post:
      tags: [Admin]
      summary: Login da coordenação (máximo de 5 tentativas por minuto)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [email, senha]
              properties:
                email: { type: string, example: admin@maosdavila.test }
                senha: { type: string, example: artesanato123 }
      responses:
        '200':
          description: Token JWT válido por 8 horas
          content:
            application/json:
              schema:
                type: object
                properties:
                  token: { type: string }
                  admin: { type: object, properties: { nome: { type: string }, email: { type: string } } }
        '401': { $ref: '#/components/responses/NaoAutenticado' }
        '429': { $ref: '#/components/responses/MuitasRequisicoes' }
  /admin/produtos:
    get:
      tags: [Admin]
      summary: Lista todos os produtos (inclusive os inativos)
      security: [{ jwt: [] }]
      responses:
        '200': { description: Produtos, content: { application/json: { schema: { type: array, items: { $ref: '#/components/schemas/Produto' } } } } }
        '401': { $ref: '#/components/responses/NaoAutenticado' }
    post:
      tags: [Admin]
      summary: Cadastra um produto
      security: [{ jwt: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/ProdutoEntrada' } } } }
      responses:
        '201': { description: Produto criado, content: { application/json: { schema: { $ref: '#/components/schemas/Produto' } } } }
        '400': { $ref: '#/components/responses/Invalido' }
        '401': { $ref: '#/components/responses/NaoAutenticado' }
  /admin/produtos/{id}:
    put:
      tags: [Admin]
      summary: Edita um produto
      security: [{ jwt: [] }]
      parameters: [{ $ref: '#/components/parameters/Id' }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/ProdutoEntrada' } } } }
      responses:
        '200': { description: Produto atualizado, content: { application/json: { schema: { $ref: '#/components/schemas/Produto' } } } }
        '400': { $ref: '#/components/responses/Invalido' }
        '404': { $ref: '#/components/responses/NaoEncontrado' }
    delete:
      tags: [Admin]
      summary: Desativa um produto (exclusão lógica)
      security: [{ jwt: [] }]
      parameters: [{ $ref: '#/components/parameters/Id' }]
      responses:
        '204': { description: Produto desativado }
        '404': { $ref: '#/components/responses/NaoEncontrado' }
  /admin/pedidos:
    get:
      tags: [Admin]
      summary: Lista os pedidos (mais novos primeiro)
      security: [{ jwt: [] }]
      parameters:
        - { name: status, in: query, schema: { $ref: '#/components/schemas/StatusPedido' } }
      responses:
        '200': { description: Pedidos, content: { application/json: { schema: { type: array, items: { $ref: '#/components/schemas/PedidoAdmin' } } } } }
  /admin/pedidos/{id}:
    get:
      tags: [Admin]
      summary: Detalhe completo de um pedido, com as transições permitidas
      security: [{ jwt: [] }]
      parameters: [{ $ref: '#/components/parameters/Id' }]
      responses:
        '200': { description: Pedido, content: { application/json: { schema: { $ref: '#/components/schemas/PedidoAdmin' } } } }
        '404': { $ref: '#/components/responses/NaoEncontrado' }
  /admin/pedidos/{id}/status:
    patch:
      tags: [Admin]
      summary: Muda o status (enviado, entregue ou cancelado). Cancelar devolve o estoque.
      security: [{ jwt: [] }]
      parameters: [{ $ref: '#/components/parameters/Id' }]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [status]
              properties:
                status: { type: string, enum: [enviado, entregue, cancelado] }
      responses:
        '200': { description: Pedido atualizado, content: { application/json: { schema: { $ref: '#/components/schemas/PedidoAdmin' } } } }
        '400': { $ref: '#/components/responses/Invalido' }
        '404': { $ref: '#/components/responses/NaoEncontrado' }
        '409': { $ref: '#/components/responses/Conflito' }
  /admin/resumo:
    get:
      tags: [Admin]
      summary: Painel do mês (vendas, doações, fundo, estoque baixo)
      security: [{ jwt: [] }]
      responses:
        '200': { description: Resumo, content: { application/json: { schema: { $ref: '#/components/schemas/Resumo' } } } }
  /admin/parceiros:
    get:
      tags: [Admin]
      summary: Lista os parceiros (só o prefixo da chave)
      security: [{ jwt: [] }]
      responses:
        '200': { description: Parceiros, content: { application/json: { schema: { type: array, items: { $ref: '#/components/schemas/Parceiro' } } } } }
    post:
      tags: [Admin]
      summary: Cadastra um parceiro e devolve a chave de API e o segredo UMA ÚNICA VEZ
      security: [{ jwt: [] }]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [nome, webhook_url]
              properties:
                nome: { type: string, example: Empório Verde }
                webhook_url: { type: string, example: http://localhost:4200/webhooks }
      responses:
        '201': { description: Parceiro criado, content: { application/json: { schema: { $ref: '#/components/schemas/ParceiroCriado' } } } }
        '400': { $ref: '#/components/responses/Invalido' }
  /admin/parceiros/{id}:
    delete:
      tags: [Admin]
      summary: Desativa o parceiro (a chave deixa de funcionar)
      security: [{ jwt: [] }]
      parameters: [{ $ref: '#/components/parameters/Id' }]
      responses:
        '204': { description: Parceiro desativado }
        '404': { $ref: '#/components/responses/NaoEncontrado' }
  /admin/webhooks:
    get:
      tags: [Admin]
      summary: Log dos webhooks enviados aos parceiros (últimos 100)
      security: [{ jwt: [] }]
      parameters:
        - { name: status, in: query, schema: { type: string, enum: [pendente, entregue, falhou] } }
      responses:
        '200': { description: Webhooks, content: { application/json: { schema: { type: array, items: { $ref: '#/components/schemas/Webhook' } } } } }
  /admin/webhooks/{id}/reenviar:
    post:
      tags: [Admin]
      summary: Coloca de volta na fila um webhook que falhou
      security: [{ jwt: [] }]
      parameters: [{ $ref: '#/components/parameters/Id' }]
      responses:
        '200': { description: Webhook pendente de novo, content: { application/json: { schema: { $ref: '#/components/schemas/Webhook' } } } }
        '404': { $ref: '#/components/responses/NaoEncontrado' }
        '409': { $ref: '#/components/responses/Conflito' }

  /parceiros/catalogo:
    get:
      tags: [Parceiros]
      summary: Produtos ativos e com estoque (limite de 60 req/min por chave)
      security: [{ chaveApi: [] }]
      responses:
        '200': { description: Catálogo, content: { application/json: { schema: { type: array, items: { $ref: '#/components/schemas/Produto' } } } } }
        '401': { $ref: '#/components/responses/NaoAutenticado' }
        '429': { $ref: '#/components/responses/MuitasRequisicoes' }
  /parceiros/pedidos:
    post:
      tags: [Parceiros]
      summary: Cria um pedido em nome do parceiro
      security: [{ chaveApi: [] }]
      parameters: [{ $ref: '#/components/parameters/IdempotencyKeyObrigatoria' }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/PedidoParceiroEntrada' } } } }
      responses:
        '201': { description: Pedido criado, content: { application/json: { schema: { $ref: '#/components/schemas/PedidoPublico' } } } }
        '200': { description: Pedido já existente (mesma Idempotency-Key) }
        '400': { $ref: '#/components/responses/Invalido' }
        '401': { $ref: '#/components/responses/NaoAutenticado' }
        '409': { $ref: '#/components/responses/Conflito' }
        '503': { $ref: '#/components/responses/GatewayIndisponivel' }
  /parceiros/pedidos/{codigo}:
    get:
      tags: [Parceiros]
      summary: Consulta um pedido do próprio parceiro
      security: [{ chaveApi: [] }]
      parameters: [{ $ref: '#/components/parameters/Codigo' }]
      responses:
        '200': { description: Pedido, content: { application/json: { schema: { $ref: '#/components/schemas/PedidoPublico' } } } }
        '404': { $ref: '#/components/responses/NaoEncontrado' }

  /webhooks/pagamentos:
    post:
      tags: [Webhooks]
      summary: Aviso de pagamento enviado pelo gateway PIX (assinado com HMAC)
      security: [{ assinatura: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/WebhookPagamento' } } } }
      responses:
        '200':
          description: Recebido. `alterado` é false quando o aviso é repetido.
          content:
            application/json:
              example: { recebido: true, codigo: LS-7F3K2, status: pago, alterado: true }
        '400': { $ref: '#/components/responses/Invalido' }
        '401': { $ref: '#/components/responses/NaoAutenticado' }
        '404': { $ref: '#/components/responses/NaoEncontrado' }
```

- [ ] **Step 4: Servir a documentação**

Em `api/src/app.ts`, adicione os imports:
```ts
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import swaggerUi from 'swagger-ui-express';
import { parse } from 'yaml';
```
logo abaixo de `export const VERSAO = '1.0.0';`, adicione:
```ts
const documentoOpenApi = parse(fs.readFileSync(fileURLToPath(new URL('../openapi.yaml', import.meta.url)), 'utf8'));
```
e logo depois de `app.use(requestId(ctx.config.logs));`, adicione (antes do `helmet`, cuja política de conteúdo bloquearia o Swagger):
```ts
  app.get('/openapi.json', (_req, res) => {
    res.json(documentoOpenApi);
  });
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(documentoOpenApi, { customSiteTitle: 'API Loja Solidária Mãos da Vila' }));
```

- [ ] **Step 5: Criar o servidor e o reset**

`api/src/servidor.ts`:
```ts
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
```

`api/src/reset.ts`:
```ts
import fs from 'node:fs';
import { carregarEnvRaiz } from '@loja/comum';
import { lerConfig } from './config.ts';

carregarEnvRaiz();
const { caminhoBanco } = lerConfig();
for (const arquivo of [caminhoBanco, `${caminhoBanco}-wal`, `${caminhoBanco}-shm`]) {
  fs.rmSync(arquivo, { force: true });
}
console.log(`Banco apagado (${caminhoBanco}). Ele será recriado com os dados de exemplo quando a API iniciar.`);
```

- [ ] **Step 6: Confirmar que passa e que o servidor sobe**

Run: `npm test -w @loja/api`
Expected: PASS em tudo.

Run em background: `npm start -w @loja/api`. Em seguida, `curl -s http://localhost:3000/health`.
Expected: `{"status":"ok","banco":"ok","versao":"1.0.0"}`, e o arquivo `api/dados/loja.db` criado. Pare o servidor e rode `npm run reset -w @loja/api`. Expected: a mensagem "Banco apagado".

- [ ] **Step 7: Commit**

```bash
git add api
git commit -m "feat(api): servidor, reset do banco e documentação Swagger" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Simulador do gateway PIX

**Files:**
- Create: `pacotes/comum/src/html.ts`
- Modify: `pacotes/comum/src/index.ts`
- Create: `simuladores/gateway-pix/package.json`, `simuladores/gateway-pix/tsconfig.json`, `simuladores/gateway-pix/src/pix.ts`, `simuladores/gateway-pix/src/app.ts`, `simuladores/gateway-pix/src/paginas.ts`, `simuladores/gateway-pix/src/servidor.ts`
- Test: `simuladores/gateway-pix/test/gateway.test.ts`

**Interfaces:**
- Consumes: `assinar`, `carregarEnvRaiz` (de `@loja/comum`).
- Produces:
  - Em `@loja/comum`: `escaparHtml(texto)`, `formatarReais(centavos)` e `formatarDataHora(iso | null)`.
  - `gerarPixCopiaECola(cobrancaId, valorCentavos): string`, uma string EMV fictícia com CRC16.
  - `criarGateway({ token, webhookSegredo, enviar? })`, que devolve `{ app, cobrancas: Map<string, Cobranca> }`.
  - `type Cobranca = { id, valor_centavos, referencia, webhook_url, status: 'pendente'|'paga', pix_copia_e_cola, criado_em, pago_em, webhook: {status_http, erro, enviado_em} | null }`.
  - `type Enviador`.
  - Rotas HTTP:
    - `POST /cobrancas` (header `X-Gateway-Token`) e `GET /cobrancas/:id`;
    - `POST /cobrancas/:id/pagar` e `POST /cobrancas/:id/reenviar-webhook`. Ambas aceitam `?voltar=/caminho` (responde 303 para formulários HTML) e, sem esse parâmetro, respondem JSON;
    - páginas `GET /` e `GET /pagar/:id`.
  - `@loja/gateway-pix` exporta `./src/app.ts`.

- [ ] **Step 1: Criar o pacote e os utilitários de HTML**

`pacotes/comum/src/html.ts`:
```ts
const ENTIDADES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const escaparHtml = (texto: string): string => texto.replace(/[&<>"']/g, (c) => ENTIDADES[c]!);

export const formatarReais = (centavos: number): string =>
  (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const formatarDataHora = (iso: string | null): string => (iso ? new Date(iso).toLocaleString('pt-BR') : '-');
```

Em `pacotes/comum/src/index.ts`, adicione a linha `export * from './html.ts';`.

`simuladores/gateway-pix/package.json`:
```json
{
  "name": "@loja/gateway-pix",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "exports": { ".": "./src/app.ts" },
  "scripts": {
    "dev": "tsx watch src/servidor.ts",
    "start": "tsx src/servidor.ts",
    "test": "vitest run",
    "typecheck": "tsc -p tsconfig.json"
  },
  "dependencies": {
    "@loja/comum": "*",
    "express": "^5.3.0"
  },
  "devDependencies": {
    "@types/express": "^5.0.6",
    "@types/supertest": "^7.2.1",
    "supertest": "^7.3.2"
  }
}
```

`simuladores/gateway-pix/tsconfig.json`:
```json
{ "extends": "../../tsconfig.base.json", "include": ["src", "test"] }
```

Run: `npm install`

- [ ] **Step 2: Escrever o teste (falhando)**

`simuladores/gateway-pix/test/gateway.test.ts`:
```ts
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
```

- [ ] **Step 3: Confirmar a falha**

Run: `npm test -w @loja/gateway-pix`
Expected: FAIL (módulos inexistentes).

- [ ] **Step 4: Implementar**

`simuladores/gateway-pix/src/pix.ts`:
```ts
/** CRC16-CCITT (polinômio 0x1021, valor inicial 0xFFFF), o mesmo usado pelo PIX. */
function crc16(texto: string): string {
  let crc = 0xffff;
  for (const byte of Buffer.from(texto, 'utf8')) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

const campo = (id: string, valor: string) => `${id}${String(valor.length).padStart(2, '0')}${valor}`;

/** Gera um "PIX copia e cola" FICTÍCIO no formato EMV do Banco Central. Não serve para pagar nada de verdade. */
export function gerarPixCopiaECola(cobrancaId: string, valorCentavos: number): string {
  const conta = campo('00', 'br.gov.bcb.pix') + campo('01', `simulador+${cobrancaId}@maosdavila.test`);
  const semCrc =
    campo('00', '01') +
    campo('26', conta) +
    campo('52', '0000') +
    campo('53', '986') +
    campo('54', (valorCentavos / 100).toFixed(2)) +
    campo('58', 'BR') +
    campo('59', 'COOP MAOS DA VILA') +
    campo('60', 'VILA ESPERANCA') +
    campo('62', campo('05', cobrancaId.slice(-25))) +
    '6304';
  return semCrc + crc16(semCrc);
}
```

`simuladores/gateway-pix/src/app.ts`:
```ts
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
    const voltar = typeof req.query.voltar === 'string' && req.query.voltar.startsWith('/') ? req.query.voltar : null;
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
```

`simuladores/gateway-pix/src/paginas.ts`:
```ts
import { escaparHtml as esc, formatarDataHora, formatarReais } from '@loja/comum';
import type { Cobranca } from './app.ts';

const CSS = `
  :root { color-scheme: light; --azul: #1d4ed8; --azul-escuro: #1e3a8a; --fundo: #f1f5f9; --texto: #0f172a; --suave: #64748b; --ok: #15803d; --erro: #b91c1c; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; background: var(--fundo); color: var(--texto); }
  header { background: var(--azul-escuro); color: #fff; padding: 14px 16px; }
  header small { opacity: .8; margin-left: 8px; }
  main { max-width: 760px; margin: 24px auto; padding: 0 16px; }
  .cartao { background: #fff; border-radius: 12px; padding: 20px; box-shadow: 0 1px 3px rgba(15,23,42,.12); margin-bottom: 16px; }
  h1 { font-size: 1.3rem; margin: 0 0 12px; }
  .valor { font-size: 2rem; font-weight: 700; margin: 8px 0; }
  .etiqueta { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: .85rem; font-weight: 600; }
  .pendente { background: #fef3c7; color: #92400e; }
  .paga { background: #dcfce7; color: var(--ok); }
  button { background: var(--azul); color: #fff; border: 0; border-radius: 8px; padding: 10px 18px; font-size: 1rem; font-weight: 600; cursor: pointer; }
  button.secundario { background: #e2e8f0; color: var(--texto); }
  table { width: 100%; border-collapse: collapse; font-size: .92rem; }
  th, td { text-align: left; padding: 8px 6px; border-bottom: 1px solid #e2e8f0; vertical-align: middle; }
  .tabela { overflow-x: auto; }
  .suave { color: var(--suave); font-size: .9rem; }
  .ok { color: var(--ok); }
  .erro { color: var(--erro); }
  code { word-break: break-all; font-size: .8rem; background: #f8fafc; padding: 8px; display: block; border-radius: 6px; }
  footer { text-align: center; color: var(--suave); font-size: .8rem; padding: 24px 16px; }
`;

function layout(titulo: string, conteudo: string, atualizar = false): string {
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
${atualizar ? '<meta http-equiv="refresh" content="5">' : ''}<title>${esc(titulo)}</title><style>${CSS}</style></head>
<body><header><strong>Banco Simulado</strong><small>Gateway PIX de testes</small></header>
<main>${conteudo}</main>
<footer>Ambiente de simulação: nenhum dinheiro de verdade é movimentado.</footer></body></html>`;
}

function situacaoWebhook(c: Cobranca): string {
  if (!c.webhook) return '<span class="suave">Loja ainda não avisada</span>';
  if (!c.webhook.erro) return `<span class="ok">Loja avisada (HTTP ${c.webhook.status_http})</span>`;
  return `<span class="erro">${esc(c.webhook.erro)}</span>`;
}

function botao(c: Cobranca, voltar: string): string {
  const destino = encodeURIComponent(voltar);
  if (c.status === 'pendente') {
    return `<form method="post" action="/cobrancas/${esc(c.id)}/pagar?voltar=${destino}"><button>Pagar</button></form>`;
  }
  if (c.webhook?.erro) {
    return `<form method="post" action="/cobrancas/${esc(c.id)}/reenviar-webhook?voltar=${destino}"><button class="secundario">Reenviar webhook</button></form>`;
  }
  return '';
}

export function paginaCobranca(c: Cobranca | undefined): string {
  if (!c) {
    return layout(
      'Cobrança não encontrada',
      `<div class="cartao"><h1>Cobrança não encontrada</h1>
       <p>O simulador guarda as cobranças só na memória. Se ele foi reiniciado, faça um pedido novo no portal.</p>
       <p><a href="/">Ver todas as cobranças</a></p></div>`,
    );
  }
  const paga = c.status === 'paga';
  return layout(
    `Pagar ${c.referencia}`,
    `<div class="cartao">
       <h1>Pagamento PIX</h1>
       <p class="suave">Pedido ${esc(c.referencia)} · Cooperativa Mãos da Vila</p>
       <p class="valor">${formatarReais(c.valor_centavos)}</p>
       <p><span class="etiqueta ${c.status}">${paga ? 'Paga' : 'Aguardando pagamento'}</span></p>
       ${
         paga
           ? `<p>Pago em ${formatarDataHora(c.pago_em)}. ${situacaoWebhook(c)}</p>
              <p class="suave">Pode voltar para a aba da loja: a tela do pedido se atualiza sozinha.</p>`
           : '<p class="suave">Clique em <strong>Pagar</strong> para simular que o cliente pagou o PIX no app do banco.</p>'
       }
       ${botao(c, `/pagar/${c.id}`)}
     </div>
     <div class="cartao"><p class="suave">PIX copia e cola (fictício):</p><code>${esc(c.pix_copia_e_cola)}</code></div>
     <p><a href="/">Ver todas as cobranças</a></p>`,
  );
}

export function paginaLista(cobrancas: Cobranca[]): string {
  const linhas = cobrancas
    .map(
      (c) => `<tr>
        <td><a href="/pagar/${esc(c.id)}">${esc(c.referencia)}</a><br><span class="suave">${esc(c.id)}</span></td>
        <td>${formatarReais(c.valor_centavos)}</td>
        <td><span class="etiqueta ${c.status}">${c.status === 'paga' ? 'Paga' : 'Pendente'}</span></td>
        <td>${situacaoWebhook(c)}</td>
        <td>${botao(c, '/')}</td>
      </tr>`,
    )
    .join('');
  return layout(
    'Gateway PIX simulado',
    `<div class="cartao">
       <h1>Cobranças recebidas</h1>
       <p class="suave">Cada pedido feito na loja cria uma cobrança aqui. Esta página se atualiza a cada 5 segundos.</p>
       ${
         cobrancas.length === 0
           ? '<p>Nenhuma cobrança ainda. Faça um pedido no portal: <a href="http://localhost:5173">http://localhost:5173</a></p>'
           : `<div class="tabela"><table><thead><tr><th>Pedido</th><th>Valor</th><th>Status</th><th>Webhook</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>`
       }
     </div>`,
    true,
  );
}
```

`simuladores/gateway-pix/src/servidor.ts`:
```ts
import { carregarEnvRaiz } from '@loja/comum';
import { criarGateway } from './app.ts';

carregarEnvRaiz();
const porta = Number(process.env.PORTA_GATEWAY ?? 4000);
const { app } = criarGateway({
  token: process.env.GATEWAY_TOKEN ?? 'dev-gateway-token',
  webhookSegredo: process.env.GATEWAY_WEBHOOK_SEGREDO ?? 'dev-gateway-webhook-segredo',
});
app.listen(porta, () => console.log(`Gateway PIX simulado em http://localhost:${porta}`));
```

- [ ] **Step 5: Confirmar que passa**

Run: `npm test -w @loja/gateway-pix` e `npm test -w @loja/comum`
Expected: PASS nos dois.

- [ ] **Step 6: Commit**

```bash
git add pacotes simuladores/gateway-pix package-lock.json
git commit -m "feat(simuladores): gateway PIX simulado com webhook assinado" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Simulador da loja parceira e teste de ponta a ponta

**Files:**
- Create: `simuladores/loja-parceira/package.json`, `simuladores/loja-parceira/tsconfig.json`, `simuladores/loja-parceira/src/app.ts`, `simuladores/loja-parceira/src/paginas.ts`, `simuladores/loja-parceira/src/servidor.ts`
- Modify: `api/package.json` (devDependencies dos simuladores)
- Test: `api/test/ponta-a-ponta.test.ts`

**Interfaces:**
- Consumes: `verificarAssinatura`, `escaparHtml`, `formatarReais`, `formatarDataHora`, `carregarEnvRaiz` (de `@loja/comum`); `criarGateway` (de `@loja/gateway-pix`); da API, `criarApp`, `lerConfig`, `abrirBanco`, `semear`, `criarGatewayHttp` e `processarFila`.
- Produces:
  - `criarLojaParceira({ apiUrl, apiKey, webhookSegredo })`, que devolve `{ app, estado, criarPedidoTeste }`.
  - `estado = { pedidos: PedidoLocal[], webhooks: WebhookRecebido[], foraDoAr: boolean, ultimoErro: string | null }`.
  - Rotas: `GET /`, `POST /criar-pedido`, `POST /fora-do-ar` (alterna), `POST /webhooks` e `GET /estado`.
  - `@loja/loja-parceira` exporta `./src/app.ts`.

- [ ] **Step 1: Criar o pacote**

`simuladores/loja-parceira/package.json`:
```json
{
  "name": "@loja/loja-parceira",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "exports": { ".": "./src/app.ts" },
  "scripts": {
    "dev": "tsx watch src/servidor.ts",
    "start": "tsx src/servidor.ts",
    "typecheck": "tsc -p tsconfig.json"
  },
  "dependencies": {
    "@loja/comum": "*",
    "express": "^5.3.0"
  },
  "devDependencies": {
    "@types/express": "^5.0.6"
  }
}
```

`simuladores/loja-parceira/tsconfig.json`:
```json
{ "extends": "../../tsconfig.base.json", "include": ["src"] }
```

Em `api/package.json`, acrescente em `devDependencies`:
```json
    "@loja/gateway-pix": "*",
    "@loja/loja-parceira": "*",
```

Run: `npm install`

- [ ] **Step 2: Escrever o teste de ponta a ponta (falhando)**

`api/test/ponta-a-ponta.test.ts`:
```ts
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
```

- [ ] **Step 3: Confirmar a falha**

Run: `npm test -w @loja/api -- ponta-a-ponta`
Expected: FAIL (`@loja/loja-parceira` ainda não tem `src/app.ts`).

- [ ] **Step 4: Implementar a loja parceira**

`simuladores/loja-parceira/src/app.ts`:
```ts
import { randomUUID } from 'node:crypto';
import express from 'express';
import { verificarAssinatura } from '@loja/comum';
import { paginaInicial } from './paginas.ts';

export type ConfigLojaParceira = { apiUrl: string; apiKey: string; webhookSegredo: string };
export type ProdutoCatalogo = { id: number; nome: string; categoria: string; preco_centavos: number; estoque: number };
export type PedidoLocal = { codigo: string; produto: string; status: string; total_centavos: number; criado_em: string };
export type WebhookRecebido = { recebido_em: string; evento: string; codigo: string; status: string; assinatura_valida: boolean };
export type EstadoLoja = { pedidos: PedidoLocal[]; webhooks: WebhookRecebido[]; foraDoAr: boolean; ultimoErro: string | null };

/** Sistema falso de uma loja parceira ("Café Raízes") que revende os produtos da cooperativa. */
export function criarLojaParceira(config: ConfigLojaParceira) {
  const estado: EstadoLoja = { pedidos: [], webhooks: [], foraDoAr: false, ultimoErro: null };
  const app = express();

  async function chamarApi<T>(caminho: string, init: RequestInit = {}): Promise<T> {
    let resposta: Response;
    try {
      resposta = await fetch(`${config.apiUrl}${caminho}`, {
        ...init,
        headers: { 'Content-Type': 'application/json', 'X-API-Key': config.apiKey, ...(init.headers as Record<string, string>) },
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw new Error(`Não foi possível falar com a API da cooperativa em ${config.apiUrl}. Ela está rodando?`);
    }
    const corpo = await resposta.json().catch(() => null);
    if (!resposta.ok) throw new Error(corpo?.erro?.mensagem ?? `A API respondeu HTTP ${resposta.status}`);
    return corpo as T;
  }

  /** Escolhe um produto do catálogo e faz um pedido com Idempotency-Key. */
  async function criarPedidoTeste(): Promise<PedidoLocal> {
    const catalogo = await chamarApi<ProdutoCatalogo[]>('/parceiros/catalogo');
    const produto = catalogo[Math.floor(Math.random() * catalogo.length)];
    if (!produto) throw new Error('O catálogo da cooperativa está sem produtos com estoque.');
    const pedido = await chamarApi<{ codigo: string; status: string; total_centavos: number; criado_em: string }>('/parceiros/pedidos', {
      method: 'POST',
      headers: { 'Idempotency-Key': randomUUID() },
      body: JSON.stringify({
        cliente: {
          nome: 'Cliente do Café Raízes',
          email: 'pedidos@caferaizes.test',
          telefone: '11955554444',
          endereco: 'Retirada no Café Raízes - Rua do Comércio, 200',
        },
        itens: [{ produto_id: produto.id, quantidade: 1 }],
      }),
    });
    const local: PedidoLocal = {
      codigo: pedido.codigo,
      produto: produto.nome,
      status: pedido.status,
      total_centavos: pedido.total_centavos,
      criado_em: pedido.criado_em,
    };
    estado.pedidos.unshift(local);
    return local;
  }

  // O webhook precisa do corpo BRUTO (texto) para conferir a assinatura.
  app.post('/webhooks', express.text({ type: 'application/json' }), (req, res) => {
    if (estado.foraDoAr) {
      res.status(503).json({ erro: 'Loja fora do ar (simulação).' });
      return;
    }
    const corpo = typeof req.body === 'string' ? req.body : '';
    const assinaturaValida = verificarAssinatura(config.webhookSegredo, corpo, req.header('x-assinatura'));
    let evento: { evento?: string; dados?: { codigo?: string; status?: string } } = {};
    try {
      evento = JSON.parse(corpo);
    } catch {
      // corpo inválido: fica registrado com "?"
    }
    estado.webhooks.unshift({
      recebido_em: new Date().toISOString(),
      evento: evento.evento ?? '?',
      codigo: evento.dados?.codigo ?? '?',
      status: evento.dados?.status ?? '?',
      assinatura_valida: assinaturaValida,
    });
    if (!assinaturaValida) {
      res.status(401).json({ erro: 'Assinatura inválida.' });
      return;
    }
    const pedido = estado.pedidos.find((p) => p.codigo === evento.dados?.codigo);
    if (pedido && evento.dados?.status) pedido.status = evento.dados.status;
    res.json({ ok: true });
  });

  app.use(express.urlencoded({ extended: false }));

  app.get('/', async (_req, res) => {
    let catalogo: ProdutoCatalogo[] = [];
    let erroCatalogo: string | null = null;
    try {
      catalogo = await chamarApi<ProdutoCatalogo[]>('/parceiros/catalogo');
    } catch (e) {
      erroCatalogo = (e as Error).message;
    }
    res.type('html').send(paginaInicial({ estado, catalogo, erroCatalogo }));
  });

  app.post('/criar-pedido', async (_req, res) => {
    try {
      await criarPedidoTeste();
      estado.ultimoErro = null;
    } catch (e) {
      estado.ultimoErro = (e as Error).message;
    }
    res.redirect(303, '/');
  });

  app.post('/fora-do-ar', (_req, res) => {
    estado.foraDoAr = !estado.foraDoAr;
    res.redirect(303, '/');
  });

  app.get('/estado', (_req, res) => {
    res.json(estado);
  });

  return { app, estado, criarPedidoTeste };
}
```

`simuladores/loja-parceira/src/paginas.ts`:
```ts
import { escaparHtml as esc, formatarDataHora, formatarReais } from '@loja/comum';
import type { EstadoLoja, ProdutoCatalogo } from './app.ts';

const CSS = `
  :root { color-scheme: light; --cafe: #4a2c1d; --creme: #faf3e8; --verde: #3f6212; --texto: #1c1917; --suave: #78716c; --erro: #b91c1c; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; background: var(--creme); color: var(--texto); }
  header { background: var(--cafe); color: #fff; padding: 14px 16px; }
  header small { opacity: .8; margin-left: 8px; }
  main { max-width: 900px; margin: 24px auto; padding: 0 16px; }
  .cartao { background: #fff; border-radius: 12px; padding: 20px; box-shadow: 0 1px 3px rgba(28,25,23,.12); margin-bottom: 16px; }
  h2 { font-size: 1.1rem; margin: 0 0 12px; }
  .linha { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
  button { background: var(--verde); color: #fff; border: 0; border-radius: 8px; padding: 10px 16px; font-size: .95rem; font-weight: 600; cursor: pointer; }
  button.perigo { background: var(--erro); }
  .etiqueta { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: .85rem; font-weight: 600; }
  .online { background: #dcfce7; color: #166534; }
  .offline { background: #fee2e2; color: var(--erro); }
  table { width: 100%; border-collapse: collapse; font-size: .9rem; }
  th, td { text-align: left; padding: 8px 6px; border-bottom: 1px solid #e7e5e4; }
  .tabela { overflow-x: auto; }
  .suave { color: var(--suave); font-size: .9rem; }
  .erro { color: var(--erro); }
  footer { text-align: center; color: var(--suave); font-size: .8rem; padding: 24px 16px; }
`;

const tabela = (cabecalho: string[], linhas: string[], vazio: string) =>
  linhas.length === 0
    ? `<p class="suave">${vazio}</p>`
    : `<div class="tabela"><table><thead><tr>${cabecalho.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${linhas.join('')}</tbody></table></div>`;

export function paginaInicial(dados: { estado: EstadoLoja; catalogo: ProdutoCatalogo[]; erroCatalogo: string | null }): string {
  const { estado, catalogo, erroCatalogo } = dados;

  const produtos = catalogo.map(
    (p) => `<tr><td>${esc(p.nome)}</td><td>${esc(p.categoria)}</td><td>${formatarReais(p.preco_centavos)}</td><td>${p.estoque}</td></tr>`,
  );
  const pedidos = estado.pedidos.map(
    (p) => `<tr><td><strong>${esc(p.codigo)}</strong></td><td>${esc(p.produto)}</td><td>${formatarReais(p.total_centavos)}</td><td>${esc(p.status)}</td></tr>`,
  );
  const webhooks = estado.webhooks.map(
    (w) => `<tr><td>${formatarDataHora(w.recebido_em)}</td><td>${esc(w.evento)}</td><td>${esc(w.codigo)}</td><td>${esc(w.status)}</td>
            <td>${w.assinatura_valida ? 'válida' : '<span class="erro">inválida</span>'}</td></tr>`,
  );

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="5"><title>Café Raízes · loja parceira</title><style>${CSS}</style></head>
<body><header><strong>Café Raízes</strong><small>Sistema da loja parceira (simulado)</small></header>
<main>
  <div class="cartao">
    <h2>Conexão com a Cooperativa Mãos da Vila</h2>
    <div class="linha">
      <span class="etiqueta ${estado.foraDoAr ? 'offline' : 'online'}">${estado.foraDoAr ? 'Fora do ar (simulação)' : 'Recebendo webhooks'}</span>
      <form method="post" action="/fora-do-ar"><button class="${estado.foraDoAr ? '' : 'perigo'}">${estado.foraDoAr ? 'Voltar ao ar' : 'Simular fora do ar'}</button></form>
    </div>
    <p class="suave">Fora do ar, esta loja responde HTTP 503 aos webhooks. A API da cooperativa tenta de novo depois de 5 s, 15 s, 45 s e 2 min, e o histórico aparece em Admin › Parceiros.</p>
  </div>

  <div class="cartao">
    <h2>Pedidos feitos pelo café</h2>
    <form method="post" action="/criar-pedido"><button>Criar pedido de teste</button></form>
    ${estado.ultimoErro ? `<p class="erro">${esc(estado.ultimoErro)}</p>` : ''}
    <p class="suave">Para pagar um pedido, abra o gateway em <a href="http://localhost:4000">http://localhost:4000</a>.</p>
    ${tabela(['Código', 'Produto', 'Total', 'Status'], pedidos, 'Nenhum pedido ainda.')}
  </div>

  <div class="cartao">
    <h2>Webhooks recebidos</h2>
    ${tabela(['Recebido em', 'Evento', 'Pedido', 'Status', 'Assinatura'], webhooks, 'Nenhum webhook recebido ainda.')}
  </div>

  <div class="cartao">
    <h2>Catálogo da cooperativa (via API)</h2>
    ${erroCatalogo ? `<p class="erro">${esc(erroCatalogo)}</p>` : tabela(['Produto', 'Categoria', 'Preço', 'Estoque'], produtos, 'Catálogo vazio.')}
  </div>
</main>
<footer>Esta página se atualiza a cada 5 segundos.</footer></body></html>`;
}
```

`simuladores/loja-parceira/src/servidor.ts`:
```ts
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
```

- [ ] **Step 5: Confirmar que passa**

Run: `npm test`
Expected: PASS em todos os workspaces (comum, api com ponta-a-ponta, gateway-pix).

- [ ] **Step 6: Commit**

```bash
git add simuladores/loja-parceira api package-lock.json
git commit -m "feat(simuladores): loja parceira simulada e teste de ponta a ponta entre os sistemas" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 12: Portal — base, vitrine, produto e carrinho

**Files:**
- Create: `portal/package.json`, `portal/tsconfig.json`, `portal/vite.config.ts`, `portal/index.html`, `portal/public/icone.svg`
- Create: `portal/src/main.tsx`, `portal/src/App.tsx`, `portal/src/estilos.css`
- Create: `portal/src/api/cliente.ts`, `portal/src/api/tipos.ts`, `portal/src/api/useDados.ts`, `portal/src/util/formatar.ts`
- Create: `portal/src/carrinho/logica.ts`, `portal/src/carrinho/ContextoCarrinho.tsx`
- Create: `portal/src/componentes/Layout.tsx`, `portal/src/componentes/Ilustracao.tsx`, `portal/src/componentes/CartaoProduto.tsx`, `portal/src/componentes/Aviso.tsx`
- Create: `portal/src/paginas/Inicio.tsx`, `portal/src/paginas/Loja.tsx`, `portal/src/paginas/ProdutoPagina.tsx`, `portal/src/paginas/Carrinho.tsx`, `portal/src/paginas/NaoEncontrada.tsx`
- Test: `portal/test/formatar.test.ts`, `portal/test/carrinho.test.ts`

**Interfaces:**
- Consumes: a API pública (`GET /produtos`, `GET /produtos/:id`), na porta 3000.
- Produces (usados nas Tasks 13 e 14):
  - `chamarApi<T>(caminho, { metodo?, corpo?, token?, headers? }): Promise<T>`, `class ErroDaApi { status, codigo, detalhes }`, `descreverErro(e): ErroDescrito`, `type ErroDescrito = { mensagem: string; detalhes: string[] }`, `API_URL`, `GATEWAY_URL`, `URL_DOCS`, `type OpcoesChamada`.
  - `useDados<T>(carregar, deps)`, que devolve `{ dados, erro, carregando, recarregar }`.
  - Tipos: `Categoria`, `CATEGORIAS`, `rotuloCategoria`, `Produto`, `StatusPedido`, `STATUS_PEDIDO`, `StatusAdmin`, `ItemPedido`, `PedidoPublico`, `PedidoAdmin`, `Resumo`, `Parceiro`, `ParceiroCriado`, `WebhookSaida`.
  - Formatação: `formatarReais`, `formatarData`, `ROTULOS_STATUS`, `reaisParaCentavos`, `centavosParaTexto`.
  - Carrinho: `useCarrinho()`, que devolve `{ itens, adicionar(produto, qtd), alterar(id, qtd), remover(id), limpar(), subtotal, quantidade }`; `MAX_POR_ITEM`; `type ItemCarrinho`.
  - Componentes: `Carregando`, `Erro({ mensagem, detalhes?, aoTentarDeNovo? })`, `Sucesso`, `Ilustracao({ categoria, className })`, `CartaoProduto`, `Layout`.
  - CSS: as classes `botao`, `botao-secundario`, `botao-perigo`, `botao-link`, `cartao`, `campo`, `formulario`, `filtros`, `chips`/`chip`, `aviso`, `status status-<status>`, `tabela`, `linhas-resumo`, `linha-do-tempo`, `checkout`, `pix`, `acoes`, `suave`.

- [ ] **Step 1: Criar o pacote**

`portal/package.json`:
```json
{
  "name": "@loja/portal",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "typecheck": "tsc -p tsconfig.json"
  },
  "dependencies": {
    "qrcode": "^1.5.4",
    "react": "^19.3.1",
    "react-dom": "^19.3.1",
    "react-router": "^8.5.3"
  },
  "devDependencies": {
    "@types/qrcode": "^1.5.6",
    "@types/react": "^19.3.3",
    "@types/react-dom": "^19.3.0",
    "@vitejs/plugin-react": "^6.3.0",
    "vite": "^8.4.0"
  }
}
```

`portal/tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "skipLibCheck": true,
    "noEmit": true,
    "allowImportingTsExtensions": true,
    "types": ["vite/client"]
  },
  "include": ["src", "test"]
}
```

`portal/vite.config.ts`:
```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
```

`portal/index.html`:
```html
<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#b5523b" />
    <meta name="description" content="Loja online da Cooperativa de Artesãs Mãos da Vila: artesanato feito à mão, com 10% de cada venda para o fundo da cooperativa." />
    <link rel="icon" href="/icone.svg" type="image/svg+xml" />
    <title>Loja Solidária Mãos da Vila</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

`portal/public/icone.svg`:
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#b5523b"/><path d="M32 50C17 40 11 31 15 23c3-6 11-8 17-1 6-7 14-5 17 1 4 8-2 17-17 27z" fill="#fbf6ee"/></svg>
```

Run: `npm install`

- [ ] **Step 2: Escrever os testes das funções puras (falhando)**

`portal/test/formatar.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { centavosParaTexto, formatarReais, reaisParaCentavos } from '../src/util/formatar.ts';

describe('formatação de dinheiro', () => {
  it('formata centavos em reais', () => {
    expect(formatarReais(26500)).toMatch(/^R\$\s265,00$/);
    expect(formatarReais(150)).toMatch(/^R\$\s1,50$/);
  });

  it('converte texto em reais para centavos', () => {
    expect(reaisParaCentavos('12,50')).toBe(1250);
    expect(reaisParaCentavos('1.234,56')).toBe(123456);
    expect(reaisParaCentavos('15')).toBe(1500);
    expect(reaisParaCentavos('')).toBeNull();
    expect(reaisParaCentavos('abc')).toBeNull();
    expect(reaisParaCentavos('-3')).toBeNull();
  });

  it('converte centavos para o texto do formulário', () => {
    expect(centavosParaTexto(2590)).toBe('25,90');
  });
});
```

`portal/test/carrinho.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import type { Produto } from '../src/api/tipos.ts';
import {
  adicionarItem,
  alterarQuantidade,
  calcularSubtotal,
  contarItens,
  lerCarrinhoSalvo,
  removerItem,
} from '../src/carrinho/logica.ts';

const produto = (id: number, preco: number, estoque: number): Produto => ({
  id,
  nome: `Produto ${id}`,
  descricao: '',
  categoria: 'croche',
  artesa: 'Artesã',
  preco_centavos: preco,
  estoque,
  ativo: true,
  criado_em: '',
  atualizado_em: '',
});

describe('lógica do carrinho', () => {
  it('adiciona um produto novo e soma quando ele já existe, sem passar do estoque', () => {
    let itens = adicionarItem([], produto(1, 1000, 3), 2);
    expect(itens).toEqual([expect.objectContaining({ produto_id: 1, quantidade: 2, preco_centavos: 1000 })]);
    itens = adicionarItem(itens, produto(1, 1000, 3), 5);
    expect(itens[0].quantidade).toBe(3);
  });

  it('altera a quantidade e remove quando chega a zero', () => {
    const itens = adicionarItem(adicionarItem([], produto(1, 1000, 10), 1), produto(2, 500, 10), 1);
    expect(alterarQuantidade(itens, 1, 4)[0].quantidade).toBe(4);
    expect(alterarQuantidade(itens, 1, 0)).toHaveLength(1);
    expect(removerItem(itens, 2)).toHaveLength(1);
  });

  it('calcula subtotal e quantidade', () => {
    const itens = adicionarItem(adicionarItem([], produto(1, 1000, 10), 2), produto(2, 500, 10), 3);
    expect(calcularSubtotal(itens)).toBe(3500);
    expect(contarItens(itens)).toBe(5);
  });

  it('ignora carrinho salvo corrompido', () => {
    expect(lerCarrinhoSalvo(null)).toEqual([]);
    expect(lerCarrinhoSalvo('{lixo')).toEqual([]);
    expect(lerCarrinhoSalvo('[{"produto_id":"x"}]')).toEqual([]);
  });
});
```

Run: `npm test -w @loja/portal`
Expected: FAIL (módulos inexistentes).

- [ ] **Step 3: Implementar tipos, formatação e carrinho**

`portal/src/api/tipos.ts`:
```ts
export type Categoria = 'croche' | 'bordado' | 'ceramica' | 'bolsas' | 'sabonetes';

export const CATEGORIAS: { valor: Categoria; rotulo: string }[] = [
  { valor: 'croche', rotulo: 'Crochê' },
  { valor: 'bordado', rotulo: 'Bordado' },
  { valor: 'ceramica', rotulo: 'Cerâmica' },
  { valor: 'bolsas', rotulo: 'Bolsas' },
  { valor: 'sabonetes', rotulo: 'Sabonetes' },
];

export const rotuloCategoria = (categoria: Categoria): string =>
  CATEGORIAS.find((c) => c.valor === categoria)?.rotulo ?? categoria;

export type Produto = {
  id: number;
  nome: string;
  descricao: string;
  categoria: Categoria;
  artesa: string;
  preco_centavos: number;
  estoque: number;
  ativo: boolean;
  criado_em: string;
  atualizado_em: string;
};

export const STATUS_PEDIDO = ['aguardando_pagamento', 'pago', 'enviado', 'entregue', 'cancelado'] as const;
export type StatusPedido = (typeof STATUS_PEDIDO)[number];
export type StatusAdmin = 'enviado' | 'entregue' | 'cancelado';

export type ItemPedido = {
  produto_id: number;
  nome_produto: string;
  quantidade: number;
  preco_unitario_centavos: number;
};

export type PedidoPublico = {
  codigo: string;
  status: StatusPedido;
  cliente_nome: string;
  cliente_email: string;
  itens: ItemPedido[];
  subtotal_centavos: number;
  doacao_centavos: number;
  total_centavos: number;
  cobranca_id: string | null;
  pix_copia_e_cola: string | null;
  criado_em: string;
  pago_em: string | null;
  atualizado_em: string;
};

export type PedidoAdmin = {
  id: number;
  codigo: string;
  origem: 'portal' | 'parceiro';
  parceiro_id: number | null;
  cliente_nome: string;
  cliente_email: string;
  cliente_telefone: string;
  endereco: string;
  status: StatusPedido;
  itens: ItemPedido[];
  subtotal_centavos: number;
  doacao_centavos: number;
  total_centavos: number;
  criado_em: string;
  pago_em: string | null;
  transicoes_permitidas?: StatusAdmin[];
};

export type Resumo = {
  mes: string;
  vendas_mes_centavos: number;
  doacoes_mes_centavos: number;
  fundo_cooperativa_centavos: number;
  pedidos_pagos_mes: number;
  pedidos_por_status: Record<StatusPedido, number>;
  estoque_baixo: { id: number; nome: string; estoque: number }[];
  ultimos_pedidos: { id: number; codigo: string; cliente_nome: string; status: StatusPedido; total_centavos: number; criado_em: string }[];
  webhooks_com_falha: number;
};

export type Parceiro = { id: number; nome: string; api_key_prefixo: string; webhook_url: string; ativo: boolean; criado_em: string };

export type ParceiroCriado = {
  id: number;
  nome: string;
  webhook_url: string;
  ativo: boolean;
  api_key: string;
  webhook_segredo: string;
  aviso: string;
};

export type WebhookSaida = {
  id: number;
  parceiro_nome: string;
  pedido_codigo: string;
  evento: string;
  status: 'pendente' | 'entregue' | 'falhou';
  tentativas: number;
  proxima_tentativa_em: string;
  ultimo_status_http: number | null;
  ultimo_erro: string | null;
  criado_em: string;
  entregue_em: string | null;
};
```

`portal/src/util/formatar.ts`:
```ts
import type { StatusPedido } from '../api/tipos.ts';

export const formatarReais = (centavos: number): string =>
  (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const formatarData = (iso: string | null): string =>
  iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';

export const ROTULOS_STATUS: Record<StatusPedido, string> = {
  aguardando_pagamento: 'Aguardando pagamento',
  pago: 'Pago',
  enviado: 'Enviado',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
};

/** "1.234,56" -> 123456. Devolve null para texto vazio, inválido ou negativo. */
export function reaisParaCentavos(texto: string): number | null {
  const limpo = texto.trim().replace(/\./g, '').replace(',', '.');
  if (!limpo) return null;
  const valor = Number(limpo);
  return Number.isFinite(valor) && valor >= 0 ? Math.round(valor * 100) : null;
}

/** 2590 -> "25,90" (para preencher campos de formulário). */
export const centavosParaTexto = (centavos: number): string => (centavos / 100).toFixed(2).replace('.', ',');
```

`portal/src/carrinho/logica.ts`:
```ts
import type { Categoria, Produto } from '../api/tipos.ts';

export type ItemCarrinho = {
  produto_id: number;
  nome: string;
  categoria: Categoria;
  preco_centavos: number;
  estoque: number;
  quantidade: number;
};

/** O mesmo limite por item que a API aceita. */
export const MAX_POR_ITEM = 20;
const limite = (estoque: number) => Math.min(estoque, MAX_POR_ITEM);

export function adicionarItem(itens: ItemCarrinho[], produto: Produto, quantidade: number): ItemCarrinho[] {
  const existente = itens.find((i) => i.produto_id === produto.id);
  if (existente) {
    return itens.map((i) =>
      i.produto_id === produto.id
        ? { ...i, preco_centavos: produto.preco_centavos, estoque: produto.estoque, quantidade: Math.min(i.quantidade + quantidade, limite(produto.estoque)) }
        : i,
    );
  }
  const novo: ItemCarrinho = {
    produto_id: produto.id,
    nome: produto.nome,
    categoria: produto.categoria,
    preco_centavos: produto.preco_centavos,
    estoque: produto.estoque,
    quantidade: Math.min(quantidade, limite(produto.estoque)),
  };
  return novo.quantidade > 0 ? [...itens, novo] : itens;
}

export const removerItem = (itens: ItemCarrinho[], produtoId: number): ItemCarrinho[] =>
  itens.filter((i) => i.produto_id !== produtoId);

export function alterarQuantidade(itens: ItemCarrinho[], produtoId: number, quantidade: number): ItemCarrinho[] {
  if (quantidade <= 0) return removerItem(itens, produtoId);
  return itens.map((i) => (i.produto_id === produtoId ? { ...i, quantidade: Math.min(quantidade, limite(i.estoque)) } : i));
}

export const calcularSubtotal = (itens: ItemCarrinho[]): number => itens.reduce((soma, i) => soma + i.preco_centavos * i.quantidade, 0);

export const contarItens = (itens: ItemCarrinho[]): number => itens.reduce((soma, i) => soma + i.quantidade, 0);

const ehItemValido = (i: unknown): i is ItemCarrinho => {
  const item = i as ItemCarrinho;
  return (
    typeof item === 'object' &&
    item !== null &&
    Number.isInteger(item.produto_id) &&
    Number.isInteger(item.quantidade) &&
    item.quantidade > 0 &&
    typeof item.nome === 'string' &&
    Number.isInteger(item.preco_centavos)
  );
};

/** Lê o carrinho salvo no navegador, descartando qualquer coisa malformada. */
export function lerCarrinhoSalvo(texto: string | null): ItemCarrinho[] {
  try {
    const dados: unknown = JSON.parse(texto ?? '[]');
    return Array.isArray(dados) ? dados.filter(ehItemValido) : [];
  } catch {
    return [];
  }
}
```

Run: `npm test -w @loja/portal`
Expected: PASS (7 testes).

- [ ] **Step 4: Implementar o cliente da API, o hook de dados e o contexto do carrinho**

`portal/src/api/cliente.ts`:
```ts
export const API_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1';
export const GATEWAY_URL: string = import.meta.env.VITE_GATEWAY_URL ?? 'http://localhost:4000';
export const URL_DOCS = `${API_URL.replace(/\/api\/v1\/?$/, '')}/docs`;

export class ErroDaApi extends Error {
  status: number;
  codigo: string;
  detalhes?: unknown;

  constructor(status: number, codigo: string, mensagem: string, detalhes?: unknown) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
    this.detalhes = detalhes;
  }
}

export type OpcoesChamada = {
  metodo?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  corpo?: unknown;
  token?: string | null;
  headers?: Record<string, string>;
};

export async function chamarApi<T>(caminho: string, opcoes: OpcoesChamada = {}): Promise<T> {
  const headers: Record<string, string> = { ...opcoes.headers };
  if (opcoes.corpo !== undefined) headers['Content-Type'] = 'application/json';
  if (opcoes.token) headers.Authorization = `Bearer ${opcoes.token}`;

  let resposta: Response;
  try {
    resposta = await fetch(`${API_URL}${caminho}`, {
      method: opcoes.metodo ?? 'GET',
      headers,
      body: opcoes.corpo !== undefined ? JSON.stringify(opcoes.corpo) : undefined,
    });
  } catch {
    throw new ErroDaApi(0, 'SEM_CONEXAO', 'Não foi possível falar com o servidor da loja. Confira se a API está rodando (npm run dev).');
  }

  if (resposta.status === 204) return undefined as T;
  const dados = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    const erro = dados?.erro;
    throw new ErroDaApi(resposta.status, erro?.codigo ?? 'ERRO', erro?.mensagem ?? `Erro inesperado (HTTP ${resposta.status}).`, erro?.detalhes);
  }
  return dados as T;
}

export type ErroDescrito = { mensagem: string; detalhes: string[] };

const NOMES_CAMPOS: Record<string, string> = {
  'cliente.nome': 'Nome',
  'cliente.email': 'E-mail',
  'cliente.telefone': 'Telefone',
  'cliente.endereco': 'Endereço',
  doacao_centavos: 'Doação',
  itens: 'Itens',
  nome: 'Nome',
  descricao: 'Descrição',
  categoria: 'Categoria',
  artesa: 'Artesã',
  preco_centavos: 'Preço',
  estoque: 'Estoque',
  webhook_url: 'URL do webhook',
};

/** Transforma o erro da API em textos para mostrar na tela. */
export function descreverErro(e: unknown): ErroDescrito {
  if (!(e instanceof ErroDaApi)) return { mensagem: 'Algo deu errado. Tente novamente.', detalhes: [] };
  const lista: unknown[] = Array.isArray(e.detalhes) ? e.detalhes : [];
  const detalhes = lista
    .map((d) => {
      const item = d as { campo?: string; mensagem?: string; nome?: string; disponivel?: number; solicitado?: number };
      if (e.codigo === 'ESTOQUE_INSUFICIENTE') return `${item.nome}: só há ${item.disponivel} disponível(is) e você pediu ${item.solicitado}.`;
      if (item.campo && item.mensagem) return `${NOMES_CAMPOS[item.campo] ?? item.campo}: ${item.mensagem}`;
      return null;
    })
    .filter((texto): texto is string => texto !== null);
  return { mensagem: e.message, detalhes };
}
```

`portal/src/api/useDados.ts`:
```ts
import { useEffect, useState } from 'react';

type Estado<T> = { dados: T | null; erro: string | null; carregando: boolean };

/** Carrega dados ao montar e sempre que `deps` mudar. `recarregar()` busca de novo mantendo os dados atuais na tela. */
export function useDados<T>(carregar: () => Promise<T>, deps: unknown[]) {
  const [estado, setEstado] = useState<Estado<T>>({ dados: null, erro: null, carregando: true });
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let ativo = true;
    setEstado((atual) => ({ ...atual, carregando: true, erro: null }));
    carregar().then(
      (dados) => {
        if (ativo) setEstado({ dados, erro: null, carregando: false });
      },
      (erro: unknown) => {
        if (ativo) setEstado((atual) => ({ ...atual, erro: erro instanceof Error ? erro.message : 'Erro inesperado.', carregando: false }));
      },
    );
    return () => {
      ativo = false;
    };
    // `carregar` muda a cada render; quem decide quando recarregar são `deps` e `versao`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, versao]);

  return { ...estado, recarregar: () => setVersao((v) => v + 1) };
}
```

`portal/src/carrinho/ContextoCarrinho.tsx`:
```tsx
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Produto } from '../api/tipos.ts';
import {
  adicionarItem,
  alterarQuantidade,
  calcularSubtotal,
  contarItens,
  lerCarrinhoSalvo,
  removerItem,
  type ItemCarrinho,
} from './logica.ts';

const CHAVE = 'carrinho-maos-da-vila';

type ValorCarrinho = {
  itens: ItemCarrinho[];
  adicionar: (produto: Produto, quantidade: number) => void;
  alterar: (produtoId: number, quantidade: number) => void;
  remover: (produtoId: number) => void;
  limpar: () => void;
  subtotal: number;
  quantidade: number;
};

const Contexto = createContext<ValorCarrinho | null>(null);

function lerDoNavegador(): ItemCarrinho[] {
  try {
    return lerCarrinhoSalvo(localStorage.getItem(CHAVE));
  } catch {
    return [];
  }
}

export function ProvedorCarrinho({ children }: { children: ReactNode }) {
  const [itens, setItens] = useState<ItemCarrinho[]>(lerDoNavegador);

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(itens));
    } catch {
      // Sem armazenamento (ex.: aba anônima bloqueada): o carrinho vale só enquanto a aba estiver aberta.
    }
  }, [itens]);

  const valor = useMemo<ValorCarrinho>(
    () => ({
      itens,
      adicionar: (produto, quantidade) => setItens((atual) => adicionarItem(atual, produto, quantidade)),
      alterar: (produtoId, quantidade) => setItens((atual) => alterarQuantidade(atual, produtoId, quantidade)),
      remover: (produtoId) => setItens((atual) => removerItem(atual, produtoId)),
      limpar: () => setItens([]),
      subtotal: calcularSubtotal(itens),
      quantidade: contarItens(itens),
    }),
    [itens],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useCarrinho(): ValorCarrinho {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useCarrinho precisa estar dentro de <ProvedorCarrinho>.');
  return valor;
}
```

- [ ] **Step 5: Implementar os componentes**

`portal/src/componentes/Aviso.tsx`:
```tsx
import type { ReactNode } from 'react';

export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  return (
    <p className="carregando" role="status">
      {texto}
    </p>
  );
}

export function Erro({ mensagem, detalhes = [], aoTentarDeNovo }: { mensagem: string; detalhes?: string[]; aoTentarDeNovo?: () => void }) {
  return (
    <div className="aviso aviso-erro" role="alert">
      <p>{mensagem}</p>
      {detalhes.length > 0 && (
        <ul>
          {detalhes.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      )}
      {aoTentarDeNovo && (
        <button type="button" className="botao-link" onClick={aoTentarDeNovo}>
          Tentar de novo
        </button>
      )}
    </div>
  );
}

export function Sucesso({ children }: { children: ReactNode }) {
  return (
    <div className="aviso aviso-sucesso" role="status">
      {children}
    </div>
  );
}
```

`portal/src/componentes/Ilustracao.tsx`:
```tsx
import type { ReactNode } from 'react';
import { rotuloCategoria, type Categoria } from '../api/tipos.ts';

const CORES: Record<Categoria, { fundo: string; traco: string }> = {
  croche: { fundo: '#f4dcc3', traco: '#b5523b' },
  bordado: { fundo: '#e3ecd6', traco: '#5b6b2f' },
  ceramica: { fundo: '#f0dfd2', traco: '#8a4b2f' },
  bolsas: { fundo: '#dde7ee', traco: '#33607a' },
  sabonetes: { fundo: '#efe6f5', traco: '#7a4f93' },
};

const FORMAS: Record<Categoria, ReactNode> = {
  croche: (
    <>
      <circle cx="60" cy="45" r="22" />
      <path d="M42 33c10 6 26 6 36 0M39 46c12 6 30 6 42 0M44 60c9 4 23 4 32 0" />
      <path d="M80 58c10 6 18 8 26 4" />
    </>
  ),
  bordado: (
    <>
      <circle cx="60" cy="45" r="26" />
      <circle cx="60" cy="45" r="21" />
      <circle cx="60" cy="39" r="5" />
      <path d="M60 44v15M60 52c-6-2-9-6-9-6M60 55c6-2 9-6 9-6" />
    </>
  ),
  ceramica: (
    <>
      <path d="M45 24h30l-3 8c8 6 8 26-3 34H51c-11-8-11-28-3-34z" />
      <path d="M49 40h22" />
    </>
  ),
  bolsas: (
    <>
      <path d="M36 38h48l-5 32H41z" />
      <path d="M48 38c0-14 24-14 24 0" />
    </>
  ),
  sabonetes: (
    <>
      <rect x="38" y="40" width="44" height="26" rx="8" />
      <circle cx="50" cy="28" r="5" />
      <circle cx="64" cy="22" r="3.5" />
      <circle cx="74" cy="30" r="4" />
    </>
  ),
};

/** Ilustração SVG por categoria (o projeto não usa fotos baixadas da internet). */
export function Ilustracao({ categoria, className }: { categoria: Categoria; className?: string }) {
  const { fundo, traco } = CORES[categoria];
  return (
    <svg viewBox="0 0 120 90" className={className} role="img" aria-label={`Ilustração de ${rotuloCategoria(categoria).toLowerCase()}`}>
      <rect width="120" height="90" fill={fundo} />
      <g fill="none" stroke={traco} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        {FORMAS[categoria]}
      </g>
    </svg>
  );
}
```

`portal/src/componentes/CartaoProduto.tsx`:
```tsx
import { Link } from 'react-router';
import { rotuloCategoria, type Produto } from '../api/tipos.ts';
import { formatarReais } from '../util/formatar.ts';
import { Ilustracao } from './Ilustracao.tsx';

export function CartaoProduto({ produto }: { produto: Produto }) {
  return (
    <article className="cartao-produto">
      <Link to={`/produto/${produto.id}`} className="cartao-produto-link">
        <Ilustracao categoria={produto.categoria} className="cartao-produto-imagem" />
        <div className="cartao-produto-corpo">
          <span className="etiqueta">{rotuloCategoria(produto.categoria)}</span>
          <h3>{produto.nome}</h3>
          <p className="suave">por {produto.artesa}</p>
          <p className="preco">{formatarReais(produto.preco_centavos)}</p>
          {produto.estoque === 0 ? (
            <p className="esgotado">Esgotado</p>
          ) : produto.estoque <= 3 ? (
            <p className="ultimas">Últimas {produto.estoque} unidades</p>
          ) : null}
        </div>
      </Link>
    </article>
  );
}
```

`portal/src/componentes/Layout.tsx`:
```tsx
import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useCarrinho } from '../carrinho/ContextoCarrinho.tsx';

export function Layout() {
  const { quantidade } = useCarrinho();
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="pagina">
      <a className="pular" href="#conteudo">
        Pular para o conteúdo
      </a>
      <header className="topo">
        <div className="topo-interno">
          <Link to="/" className="marca">
            <img src="/icone.svg" alt="" width="36" height="36" />
            <span>
              Mãos da Vila<small>Loja Solidária</small>
            </span>
          </Link>
          <nav className="menu" aria-label="Principal">
            <NavLink to="/loja">Loja</NavLink>
            <NavLink to="/acompanhar">Meu pedido</NavLink>
            <NavLink to="/carrinho" className="link-carrinho">
              Carrinho
              {quantidade > 0 && (
                <span className="contador" aria-label={`${quantidade} itens`}>
                  {quantidade}
                </span>
              )}
            </NavLink>
          </nav>
        </div>
      </header>
      <main id="conteudo" className="conteudo">
        <Outlet />
      </main>
      <footer className="rodape">
        <p>
          <strong>Cooperativa de Artesãs Mãos da Vila</strong> · Vila Esperança · desde 2018
        </p>
        <p>
          10% de cada venda vai para o fundo da cooperativa. <Link to="/admin">Área da coordenação</Link>
        </p>
        <p className="suave">Projeto de extensão acadêmico: a entidade e os pagamentos são fictícios.</p>
      </footer>
    </div>
  );
}
```

- [ ] **Step 6: Implementar as páginas**

`portal/src/paginas/Inicio.tsx`:
```tsx
import { Link } from 'react-router';
import { chamarApi } from '../api/cliente.ts';
import type { Produto } from '../api/tipos.ts';
import { useDados } from '../api/useDados.ts';
import { Carregando, Erro } from '../componentes/Aviso.tsx';
import { CartaoProduto } from '../componentes/CartaoProduto.tsx';

export function Inicio() {
  const { dados: produtos, erro, carregando, recarregar } = useDados(() => chamarApi<Produto[]>('/produtos'), []);

  return (
    <>
      <section className="destaque">
        <p className="sobretitulo">Cooperativa de Artesãs Mãos da Vila</p>
        <h1>Artesanato feito à mão, renda que fica no bairro.</h1>
        <p>
          Desde 2018, 22 artesãs da Vila Esperança produzem crochê, bordado, cerâmica, bolsas de tecido reaproveitado e
          sabonetes artesanais. Agora você compra direto delas pela internet, com pagamento por PIX.
        </p>
        <div className="acoes">
          <Link to="/loja" className="botao">
            Conhecer a loja
          </Link>
          <Link to="/acompanhar" className="botao botao-secundario">
            Acompanhar pedido
          </Link>
        </div>
      </section>

      <section className="numeros" aria-label="A cooperativa em números">
        <div>
          <strong>22</strong>
          <span>artesãs cooperadas</span>
        </div>
        <div>
          <strong>5</strong>
          <span>tipos de artesanato</span>
        </div>
        <div>
          <strong>10%</strong>
          <span>de cada venda vai para o fundo da cooperativa</span>
        </div>
      </section>

      <section>
        <h2>Feitos com carinho</h2>
        {carregando && !produtos && <Carregando />}
        {erro && <Erro mensagem={erro} aoTentarDeNovo={recarregar} />}
        {produtos && (
          <div className="grade">
            {produtos.slice(0, 4).map((p) => (
              <CartaoProduto key={p.id} produto={p} />
            ))}
          </div>
        )}
      </section>

      <section className="como-funciona">
        <h2>Como funciona</h2>
        <ol>
          <li>
            <strong>Escolha</strong> as peças na loja e, se quiser, deixe uma doação para a cooperativa.
          </li>
          <li>
            <strong>Pague com PIX</strong>: a confirmação chega na hora, sem precisar mandar comprovante.
          </li>
          <li>
            <strong>Acompanhe</strong> o pedido pelo código até a entrega, que é combinada com a cooperativa.
          </li>
        </ol>
      </section>
    </>
  );
}
```

`portal/src/paginas/Loja.tsx`:
```tsx
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { chamarApi } from '../api/cliente.ts';
import { CATEGORIAS, type Produto } from '../api/tipos.ts';
import { useDados } from '../api/useDados.ts';
import { Carregando, Erro } from '../componentes/Aviso.tsx';
import { CartaoProduto } from '../componentes/CartaoProduto.tsx';

export function Loja() {
  const [parametros, setParametros] = useSearchParams();
  const busca = parametros.get('busca') ?? '';
  const categoria = parametros.get('categoria') ?? '';
  const [texto, setTexto] = useState(busca);

  const { dados, erro, carregando, recarregar } = useDados(() => {
    const consulta = new URLSearchParams();
    if (busca) consulta.set('busca', busca);
    if (categoria) consulta.set('categoria', categoria);
    const sufixo = consulta.toString();
    return chamarApi<Produto[]>(`/produtos${sufixo ? `?${sufixo}` : ''}`);
  }, [busca, categoria]);

  function mudar(chave: string, valor: string) {
    const novos = new URLSearchParams(parametros);
    if (valor) novos.set(chave, valor);
    else novos.delete(chave);
    setParametros(novos, { replace: true });
  }

  return (
    <>
      <h1>Loja</h1>
      <form
        className="filtros"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          mudar('busca', texto.trim());
        }}
      >
        <label className="campo">
          <span>Buscar</span>
          <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nome, material ou artesã" />
        </label>
        <button className="botao">Buscar</button>
      </form>

      <div className="chips" role="group" aria-label="Filtrar por categoria">
        <button type="button" className={!categoria ? 'chip ativo' : 'chip'} aria-pressed={!categoria} onClick={() => mudar('categoria', '')}>
          Todas
        </button>
        {CATEGORIAS.map((c) => (
          <button
            type="button"
            key={c.valor}
            className={categoria === c.valor ? 'chip ativo' : 'chip'}
            aria-pressed={categoria === c.valor}
            onClick={() => mudar('categoria', c.valor)}
          >
            {c.rotulo}
          </button>
        ))}
      </div>

      {carregando && !dados && <Carregando />}
      {erro && <Erro mensagem={erro} aoTentarDeNovo={recarregar} />}
      {dados &&
        (dados.length === 0 ? (
          <p>Nenhum produto encontrado. Tente outra busca.</p>
        ) : (
          <div className="grade">
            {dados.map((p) => (
              <CartaoProduto key={p.id} produto={p} />
            ))}
          </div>
        ))}
    </>
  );
}
```

`portal/src/paginas/ProdutoPagina.tsx`:
```tsx
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { chamarApi } from '../api/cliente.ts';
import { rotuloCategoria, type Produto } from '../api/tipos.ts';
import { useDados } from '../api/useDados.ts';
import { useCarrinho } from '../carrinho/ContextoCarrinho.tsx';
import { MAX_POR_ITEM } from '../carrinho/logica.ts';
import { Carregando, Erro, Sucesso } from '../componentes/Aviso.tsx';
import { Ilustracao } from '../componentes/Ilustracao.tsx';
import { formatarReais } from '../util/formatar.ts';

export function ProdutoPagina() {
  const { id } = useParams();
  const { adicionar, itens } = useCarrinho();
  const { dados: produto, erro, carregando } = useDados(() => chamarApi<Produto>(`/produtos/${id}`), [id]);
  const [quantidade, setQuantidade] = useState(1);
  const [adicionado, setAdicionado] = useState(false);

  if (carregando && !produto) return <Carregando />;
  if (erro || !produto) return <Erro mensagem={erro ?? 'Produto não encontrado.'} />;

  const noCarrinho = itens.find((i) => i.produto_id === produto.id)?.quantidade ?? 0;
  const maximo = Math.max(0, Math.min(produto.estoque, MAX_POR_ITEM) - noCarrinho);

  return (
    <article className="produto">
      <Ilustracao categoria={produto.categoria} className="produto-imagem" />
      <div>
        <Link to="/loja" className="voltar">
          ← Voltar para a loja
        </Link>
        <span className="etiqueta">{rotuloCategoria(produto.categoria)}</span>
        <h1>{produto.nome}</h1>
        <p className="suave">
          Feito por <strong>{produto.artesa}</strong>
        </p>
        <p>{produto.descricao}</p>
        <p className="preco preco-grande">{formatarReais(produto.preco_centavos)}</p>

        {produto.estoque === 0 ? (
          <p className="esgotado">Esgotado no momento.</p>
        ) : (
          <>
            <p className="suave">
              {produto.estoque} em estoque{noCarrinho > 0 && ` · ${noCarrinho} no seu carrinho`}
            </p>
            {maximo > 0 ? (
              <div className="comprar">
                <label className="campo campo-quantidade">
                  <span>Quantidade</span>
                  <select value={Math.min(quantidade, maximo)} onChange={(e) => setQuantidade(Number(e.target.value))}>
                    {Array.from({ length: maximo }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="botao"
                  onClick={() => {
                    adicionar(produto, Math.min(quantidade, maximo));
                    setAdicionado(true);
                    setQuantidade(1);
                  }}
                >
                  Adicionar ao carrinho
                </button>
              </div>
            ) : (
              <p>Você já colocou no carrinho todas as unidades disponíveis.</p>
            )}
            {adicionado && (
              <Sucesso>
                Produto adicionado! <Link to="/carrinho">Ver carrinho</Link>
              </Sucesso>
            )}
          </>
        )}
      </div>
    </article>
  );
}
```

`portal/src/paginas/Carrinho.tsx`:
```tsx
import { Link } from 'react-router';
import { useCarrinho } from '../carrinho/ContextoCarrinho.tsx';
import { MAX_POR_ITEM } from '../carrinho/logica.ts';
import { Ilustracao } from '../componentes/Ilustracao.tsx';
import { formatarReais } from '../util/formatar.ts';

export function Carrinho() {
  const { itens, alterar, remover, subtotal } = useCarrinho();

  if (itens.length === 0) {
    return (
      <div className="vazio">
        <h1>Seu carrinho está vazio</h1>
        <p>Que tal conhecer as peças das nossas artesãs?</p>
        <Link to="/loja" className="botao">
          Ir para a loja
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1>Carrinho</h1>
      <ul className="lista-carrinho">
        {itens.map((item) => (
          <li key={item.produto_id} className="item-carrinho">
            <Ilustracao categoria={item.categoria} className="item-carrinho-imagem" />
            <div className="item-carrinho-info">
              <Link to={`/produto/${item.produto_id}`}>{item.nome}</Link>
              <span className="suave">{formatarReais(item.preco_centavos)} cada</span>
            </div>
            <div className="item-carrinho-controles">
              <label className="campo campo-quantidade">
                <span className="visualmente-oculto">Quantidade de {item.nome}</span>
                <select value={item.quantidade} onChange={(e) => alterar(item.produto_id, Number(e.target.value))}>
                  {Array.from({ length: Math.min(item.estoque, MAX_POR_ITEM) }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" className="botao-link" onClick={() => remover(item.produto_id)} aria-label={`Remover ${item.nome}`}>
                Remover
              </button>
              <strong className="item-carrinho-total">{formatarReais(item.preco_centavos * item.quantidade)}</strong>
            </div>
          </li>
        ))}
      </ul>
      <div className="resumo-carrinho">
        <p>
          Subtotal: <strong>{formatarReais(subtotal)}</strong>
        </p>
        <p className="suave">Os preços e o estoque são confirmados pela loja ao fechar o pedido.</p>
        <Link to="/checkout" className="botao">
          Finalizar compra
        </Link>
      </div>
    </>
  );
}
```

`portal/src/paginas/NaoEncontrada.tsx`:
```tsx
import { Link } from 'react-router';

export function NaoEncontrada() {
  return (
    <div className="vazio">
      <h1>Página não encontrada</h1>
      <p>O endereço que você abriu não existe.</p>
      <Link to="/" className="botao">
        Voltar para o início
      </Link>
    </div>
  );
}
```

- [ ] **Step 7: Montar o app e os estilos**

`portal/src/App.tsx`:
```tsx
import { Route, Routes } from 'react-router';
import { Layout } from './componentes/Layout.tsx';
import { Carrinho } from './paginas/Carrinho.tsx';
import { Inicio } from './paginas/Inicio.tsx';
import { Loja } from './paginas/Loja.tsx';
import { NaoEncontrada } from './paginas/NaoEncontrada.tsx';
import { ProdutoPagina } from './paginas/ProdutoPagina.tsx';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="loja" element={<Loja />} />
        <Route path="produto/:id" element={<ProdutoPagina />} />
        <Route path="carrinho" element={<Carrinho />} />
        <Route path="*" element={<NaoEncontrada />} />
      </Route>
    </Routes>
  );
}
```

`portal/src/main.tsx`:
```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './App.tsx';
import { ProvedorCarrinho } from './carrinho/ContextoCarrinho.tsx';
import './estilos.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ProvedorCarrinho>
        <App />
      </ProvedorCarrinho>
    </BrowserRouter>
  </StrictMode>,
);
```

`portal/src/estilos.css`:
```css
:root {
  color-scheme: light;
  --terracota: #b5523b;
  --terracota-escuro: #8f3d2a;
  --creme: #fbf6ee;
  --areia: #f1e6d6;
  --oliva: #5b6b2f;
  --texto: #2b2118;
  --suave: #6f6259;
  --borda: #e4d6c3;
  --branco: #ffffff;
  --erro: #b42318;
  --erro-fundo: #fdecea;
  --sucesso: #2f6b2f;
  --sucesso-fundo: #e8f3e3;
  --raio: 12px;
  --sombra: 0 1px 3px rgba(43, 33, 24, 0.1), 0 4px 14px rgba(43, 33, 24, 0.06);
}

* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body {
  margin: 0;
  background: var(--creme);
  color: var(--texto);
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  line-height: 1.5;
}
img, svg { display: block; max-width: 100%; }
a { color: var(--terracota-escuro); }
h1, h2, h3 { line-height: 1.2; margin: 0 0 0.5em; }
h1 { font-size: clamp(1.6rem, 4vw, 2.2rem); }
h2 { font-size: 1.3rem; }
.suave { color: var(--suave); }
.visualmente-oculto { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.pular { position: absolute; left: -999px; top: 8px; background: var(--branco); padding: 8px 12px; z-index: 10; }
.pular:focus { left: 8px; }
:focus-visible { outline: 3px solid var(--oliva); outline-offset: 2px; }

/* Estrutura */
.pagina { min-height: 100vh; display: flex; flex-direction: column; }
.topo { background: var(--branco); border-bottom: 1px solid var(--borda); position: sticky; top: 0; z-index: 5; }
.topo-interno { max-width: 1080px; margin: 0 auto; padding: 10px 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.marca { display: flex; align-items: center; gap: 10px; text-decoration: none; color: var(--texto); font-weight: 800; }
.marca small { display: block; font-weight: 500; color: var(--suave); font-size: 0.75rem; }
.menu { display: flex; gap: 4px; flex-wrap: wrap; }
.menu a { text-decoration: none; color: var(--texto); padding: 8px 10px; border-radius: 8px; font-weight: 600; }
.menu a.active { background: var(--areia); }
.link-carrinho { display: inline-flex; align-items: center; gap: 6px; }
.contador { background: var(--terracota); color: var(--branco); border-radius: 999px; font-size: 0.75rem; min-width: 1.5em; padding: 0 6px; text-align: center; }
.conteudo { flex: 1; width: 100%; max-width: 1080px; margin: 0 auto; padding: 24px 16px 48px; }
.rodape { background: var(--areia); padding: 24px 16px; text-align: center; font-size: 0.9rem; }
.rodape p { margin: 4px 0; }

/* Componentes */
.botao {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  background: var(--terracota); color: var(--branco); border: 2px solid var(--terracota); border-radius: 10px;
  padding: 10px 20px; font: inherit; font-weight: 700; text-decoration: none; cursor: pointer; min-height: 44px;
}
.botao:hover { background: var(--terracota-escuro); border-color: var(--terracota-escuro); }
.botao:disabled { opacity: 0.6; cursor: progress; }
.botao-secundario { background: var(--branco); color: var(--terracota-escuro); }
.botao-secundario:hover { background: var(--areia); }
.botao-perigo { background: var(--erro); border-color: var(--erro); }
.botao-link { background: none; border: 0; padding: 4px; font: inherit; color: var(--terracota-escuro); text-decoration: underline; cursor: pointer; }
.cartao { background: var(--branco); border-radius: var(--raio); box-shadow: var(--sombra); padding: 20px; margin-bottom: 16px; }
.etiqueta { display: inline-block; background: var(--areia); color: var(--terracota-escuro); border-radius: 999px; padding: 2px 10px; font-size: 0.78rem; font-weight: 700; }
.aviso { border-radius: 10px; padding: 12px 16px; margin: 12px 0; }
.aviso p { margin: 0; }
.aviso ul { margin: 8px 0 0; padding-left: 20px; }
.aviso-erro { background: var(--erro-fundo); color: var(--erro); }
.aviso-sucesso { background: var(--sucesso-fundo); color: var(--sucesso); }
.carregando { color: var(--suave); }
.acoes { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 16px; }
section + section { margin-top: 32px; }

/* Formulários */
.campo { display: flex; flex-direction: column; gap: 4px; font-weight: 600; font-size: 0.92rem; }
.campo input, .campo select, .campo textarea {
  font: inherit; font-weight: 400; padding: 10px 12px; border: 1px solid var(--borda); border-radius: 8px;
  background: var(--branco); min-height: 44px; width: 100%; color: var(--texto);
}
.campo textarea { min-height: 80px; resize: vertical; }
.formulario { display: grid; gap: 14px; }
.filtros { display: flex; gap: 12px; align-items: flex-end; flex-wrap: wrap; margin-bottom: 12px; }
.filtros .campo { flex: 1 1 240px; }
.chips { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 20px; }
.chip { border: 1px solid var(--borda); background: var(--branco); color: var(--texto); border-radius: 999px; padding: 8px 14px; font: inherit; font-weight: 600; cursor: pointer; min-height: 40px; }
.chip.ativo { background: var(--terracota); border-color: var(--terracota); color: var(--branco); }

/* Início */
.destaque { background: linear-gradient(135deg, var(--areia), #f7e3d4); border-radius: 20px; padding: clamp(24px, 5vw, 56px); margin-bottom: 24px; }
.destaque h1 { max-width: 18ch; }
.destaque p { max-width: 60ch; }
.sobretitulo { text-transform: uppercase; letter-spacing: 0.08em; font-size: 0.8rem; font-weight: 700; color: var(--terracota-escuro); }
.numeros { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
.numeros div { background: var(--branco); border-radius: var(--raio); padding: 16px; box-shadow: var(--sombra); }
.numeros strong { display: block; font-size: 2rem; color: var(--terracota); }
.como-funciona ol { padding-left: 20px; display: grid; gap: 8px; max-width: 70ch; }

/* Produtos */
.grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr)); gap: 16px; }
.cartao-produto { background: var(--branco); border-radius: var(--raio); box-shadow: var(--sombra); overflow: hidden; }
.cartao-produto-link { display: block; color: inherit; text-decoration: none; height: 100%; }
.cartao-produto-link:hover h3 { text-decoration: underline; }
.cartao-produto-imagem { width: 100%; height: auto; aspect-ratio: 4 / 3; }
.cartao-produto-corpo { padding: 12px 14px 16px; }
.cartao-produto-corpo h3 { font-size: 1rem; margin: 8px 0 2px; }
.cartao-produto-corpo p { margin: 2px 0; }
.preco { font-weight: 800; font-size: 1.1rem; }
.preco-grande { font-size: 1.8rem; }
.ultimas { color: var(--terracota-escuro); font-size: 0.85rem; font-weight: 700; }
.esgotado { color: var(--erro); font-weight: 700; }
.produto { display: grid; grid-template-columns: 1fr; gap: 24px; }
.produto-imagem { width: 100%; height: auto; border-radius: var(--raio); aspect-ratio: 4 / 3; }
.voltar { display: block; margin-bottom: 12px; }
.comprar { display: flex; gap: 12px; align-items: flex-end; flex-wrap: wrap; margin: 16px 0; }
.campo-quantidade { width: 100px; }
@media (min-width: 760px) { .produto { grid-template-columns: 1fr 1fr; align-items: start; } }

/* Carrinho */
.vazio { text-align: center; padding: 48px 0; }
.lista-carrinho { list-style: none; padding: 0; margin: 0 0 24px; display: grid; gap: 12px; }
.item-carrinho { display: grid; grid-template-columns: 72px 1fr; gap: 10px 14px; align-items: center; background: var(--branco); border-radius: var(--raio); box-shadow: var(--sombra); padding: 12px; }
.item-carrinho-imagem { width: 72px; height: 54px; border-radius: 8px; }
.item-carrinho-info { display: flex; flex-direction: column; }
.item-carrinho-controles { grid-column: 1 / -1; display: flex; align-items: center; gap: 12px; }
.item-carrinho-total { margin-left: auto; }
@media (min-width: 640px) {
  .item-carrinho { grid-template-columns: 72px 1fr auto; }
  .item-carrinho-controles { grid-column: auto; }
}
.resumo-carrinho { background: var(--branco); border-radius: var(--raio); box-shadow: var(--sombra); padding: 20px; max-width: 420px; margin-left: auto; }
.resumo-carrinho .botao { width: 100%; }

/* Checkout e pagamento */
.checkout { display: grid; gap: 24px; }
@media (min-width: 860px) { .checkout { grid-template-columns: 3fr 2fr; align-items: start; } }
.doacao fieldset { border: 0; padding: 0; margin: 0; }
.doacao legend { font-weight: 700; margin-bottom: 8px; }
.linhas-resumo { list-style: none; padding: 0; margin: 0 0 12px; }
.linhas-resumo li { display: flex; justify-content: space-between; gap: 12px; padding: 6px 0; border-bottom: 1px dashed var(--borda); }
.linhas-resumo li.total { border-bottom: 0; font-weight: 800; font-size: 1.1rem; }
.pix { display: grid; gap: 20px; }
@media (min-width: 760px) { .pix { grid-template-columns: 260px 1fr; align-items: start; } }
.pix-qr { background: var(--branco); padding: 10px; border-radius: var(--raio); border: 1px solid var(--borda); width: 260px; max-width: 100%; }
.pix-codigo { width: 100%; font-family: ui-monospace, Consolas, monospace; font-size: 0.8rem; min-height: 96px; padding: 10px; border: 1px solid var(--borda); border-radius: 8px; resize: none; }
.aguardando { display: flex; align-items: center; gap: 10px; color: var(--suave); }
.girando { width: 18px; height: 18px; border: 3px solid var(--borda); border-top-color: var(--terracota); border-radius: 50%; animation: girar 1s linear infinite; }
@keyframes girar { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .girando { animation: none; } }

/* Linha do tempo */
.linha-do-tempo { list-style: none; padding: 0; margin: 16px 0; }
.linha-do-tempo li { display: flex; gap: 12px; align-items: flex-start; padding-bottom: 16px; position: relative; color: var(--suave); }
.linha-do-tempo li::before { content: ''; position: absolute; left: 8px; top: 22px; bottom: 0; width: 2px; background: var(--borda); }
.linha-do-tempo li:last-child::before { display: none; }
.linha-do-tempo small { display: block; font-size: 0.8rem; font-weight: 400; }
.marcador { width: 18px; height: 18px; border-radius: 50%; border: 2px solid var(--borda); background: var(--branco); flex: none; margin-top: 2px; }
.linha-do-tempo li.feita, .linha-do-tempo li.atual { color: var(--texto); }
.linha-do-tempo li.feita .marcador { background: var(--oliva); border-color: var(--oliva); }
.linha-do-tempo li.atual { font-weight: 700; }
.linha-do-tempo li.atual .marcador { background: var(--terracota); border-color: var(--terracota); box-shadow: 0 0 0 4px var(--areia); }

/* Status de pedido */
.status { display: inline-block; border-radius: 999px; padding: 2px 10px; font-size: 0.8rem; font-weight: 700; white-space: nowrap; }
.status-aguardando_pagamento { background: #fff4d6; color: #8a5a00; }
.status-pago { background: #e0efff; color: #1e4f8a; }
.status-enviado { background: #efe4fb; color: #5b3a85; }
.status-entregue { background: var(--sucesso-fundo); color: var(--sucesso); }
.status-cancelado { background: var(--erro-fundo); color: var(--erro); }

/* Tabelas */
.tabela { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 0.92rem; }
th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid var(--borda); vertical-align: middle; }
th { font-size: 0.78rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--suave); }
```

- [ ] **Step 8: Verificar o build e a tela**

Run: `npm test -w @loja/portal` e depois `npm run build -w @loja/portal`
Expected: os testes passam e o build termina sem erros, gerando `portal/dist/`.

Suba a API e o portal em background (`npm run dev -w @loja/api` e `npm run dev -w @loja/portal`) e abra `http://localhost:5173` no navegador (Browser pane). Confira:
- o início mostra 4 produtos;
- `/loja` filtra por categoria e faz a busca;
- `/produto/1` adiciona ao carrinho e o contador do topo aumenta;
- `/carrinho` muda a quantidade e remove itens;
- em largura de celular (375 px), não há rolagem horizontal.

Pare os servidores.

- [ ] **Step 9: Commit**

```bash
git add portal package-lock.json
git commit -m "feat(portal): vitrine, página de produto e carrinho" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 13: Portal — checkout, pagamento PIX e acompanhamento do pedido

**Files:**
- Create: `portal/src/componentes/EtiquetaStatus.tsx`, `portal/src/componentes/LinhaDoTempo.tsx`, `portal/src/componentes/ResumoPedido.tsx`, `portal/src/componentes/BotaoCopiar.tsx`
- Create: `portal/src/paginas/Checkout.tsx`, `portal/src/paginas/Pagamento.tsx`, `portal/src/paginas/Acompanhar.tsx`
- Modify: `portal/src/App.tsx` (substituir o arquivo inteiro)

**Interfaces:**
- Consumes: os itens da Task 12 (`chamarApi`, `ErroDaApi`, `descreverErro`, `ErroDescrito`, `GATEWAY_URL`, `useDados`, `useCarrinho`, `formatarReais`, `formatarData`, `reaisParaCentavos`, `ROTULOS_STATUS`, `Carregando`, `Erro`, `Sucesso`, os tipos `PedidoPublico`, `StatusPedido` e `ItemPedido`); da API, `POST /pedidos` (header `Idempotency-Key`) e `GET /pedidos/:codigo`.
- Produces:
  - `EtiquetaStatus({ status })`.
  - `LinhaDoTempo({ pedido: { status, criado_em, pago_em } })`.
  - `ResumoPedido({ pedido: { itens, subtotal_centavos, doacao_centavos, total_centavos } })`.
  - `BotaoCopiar({ texto, rotulo? })`.
  - As rotas `/checkout`, `/pedido/:codigo/pagamento`, `/acompanhar` e `/acompanhar/:codigo`.

- [ ] **Step 1: Componentes compartilhados**

`portal/src/componentes/EtiquetaStatus.tsx`:
```tsx
import type { StatusPedido } from '../api/tipos.ts';
import { ROTULOS_STATUS } from '../util/formatar.ts';

export function EtiquetaStatus({ status }: { status: StatusPedido }) {
  return <span className={`status status-${status}`}>{ROTULOS_STATUS[status]}</span>;
}
```

`portal/src/componentes/LinhaDoTempo.tsx`:
```tsx
import type { StatusPedido } from '../api/tipos.ts';
import { formatarData } from '../util/formatar.ts';

const ETAPAS: { status: StatusPedido; rotulo: string }[] = [
  { status: 'aguardando_pagamento', rotulo: 'Pedido feito' },
  { status: 'pago', rotulo: 'Pagamento confirmado' },
  { status: 'enviado', rotulo: 'Enviado' },
  { status: 'entregue', rotulo: 'Entregue' },
];

export function LinhaDoTempo({ pedido }: { pedido: { status: StatusPedido; criado_em: string; pago_em: string | null } }) {
  if (pedido.status === 'cancelado') {
    return (
      <p className="aviso aviso-erro">
        Este pedido foi cancelado. Se você já pagou, a cooperativa vai entrar em contato para devolver o valor.
      </p>
    );
  }
  const atual = ETAPAS.findIndex((e) => e.status === pedido.status);
  return (
    <ol className="linha-do-tempo">
      {ETAPAS.map((etapa, i) => (
        <li key={etapa.status} className={i < atual ? 'feita' : i === atual ? 'atual' : ''} aria-current={i === atual ? 'step' : undefined}>
          <span className="marcador" aria-hidden="true" />
          <span>
            {etapa.rotulo}
            {etapa.status === 'aguardando_pagamento' && <small>{formatarData(pedido.criado_em)}</small>}
            {etapa.status === 'pago' && pedido.pago_em && <small>{formatarData(pedido.pago_em)}</small>}
          </span>
        </li>
      ))}
    </ol>
  );
}
```

`portal/src/componentes/ResumoPedido.tsx`:
```tsx
import type { ItemPedido } from '../api/tipos.ts';
import { formatarReais } from '../util/formatar.ts';

type ComValores = { itens: ItemPedido[]; subtotal_centavos: number; doacao_centavos: number; total_centavos: number };

export function ResumoPedido({ pedido }: { pedido: ComValores }) {
  return (
    <ul className="linhas-resumo">
      {pedido.itens.map((item) => (
        <li key={item.produto_id}>
          <span>
            {item.quantidade}× {item.nome_produto}
          </span>
          <span>{formatarReais(item.preco_unitario_centavos * item.quantidade)}</span>
        </li>
      ))}
      {pedido.doacao_centavos > 0 && (
        <li>
          <span>Doação para a cooperativa</span>
          <span>{formatarReais(pedido.doacao_centavos)}</span>
        </li>
      )}
      <li className="total">
        <span>Total</span>
        <span>{formatarReais(pedido.total_centavos)}</span>
      </li>
    </ul>
  );
}
```

`portal/src/componentes/BotaoCopiar.tsx`:
```tsx
import { useState } from 'react';

export function BotaoCopiar({ texto, rotulo = 'Copiar' }: { texto: string; rotulo?: string }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      window.prompt('Copie o texto abaixo:', texto);
    }
  }

  return (
    <button type="button" className="botao botao-secundario" onClick={copiar}>
      {copiado ? 'Copiado!' : rotulo}
    </button>
  );
}
```

- [ ] **Step 2: Checkout**

`portal/src/paginas/Checkout.tsx`:
```tsx
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { chamarApi, descreverErro, type ErroDescrito } from '../api/cliente.ts';
import type { PedidoPublico } from '../api/tipos.ts';
import { useCarrinho } from '../carrinho/ContextoCarrinho.tsx';
import { Erro } from '../componentes/Aviso.tsx';
import { formatarReais, reaisParaCentavos } from '../util/formatar.ts';

const OPCOES_DOACAO = [0, 500, 1000, 2000];
type Cliente = { nome: string; email: string; telefone: string; endereco: string };

export function Checkout() {
  const { itens, subtotal, limpar } = useCarrinho();
  const navegar = useNavigate();
  const [cliente, setCliente] = useState<Cliente>({ nome: '', email: '', telefone: '', endereco: '' });
  const [doacao, setDoacao] = useState<number | 'outro'>(0);
  const [outroValor, setOutroValor] = useState('');
  // Uma chave por visita ao checkout: se o envio for repetido (clique duplo, nova tentativa), a API devolve o MESMO pedido.
  const [chaveIdempotencia] = useState(() => crypto.randomUUID());
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<ErroDescrito | null>(null);

  if (itens.length === 0 && !enviando) return <Navigate to="/carrinho" replace />;

  const doacaoCentavos = doacao === 'outro' ? (reaisParaCentavos(outroValor) ?? 0) : doacao;
  const total = subtotal + doacaoCentavos;
  const mudarCampo = (campo: keyof Cliente) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setCliente((atual) => ({ ...atual, [campo]: e.target.value }));

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setErro(null);
    try {
      const pedido = await chamarApi<PedidoPublico>('/pedidos', {
        metodo: 'POST',
        headers: { 'Idempotency-Key': chaveIdempotencia },
        corpo: {
          cliente,
          itens: itens.map((i) => ({ produto_id: i.produto_id, quantidade: i.quantidade })),
          doacao_centavos: doacaoCentavos,
        },
      });
      navegar(`/pedido/${pedido.codigo}/pagamento`, { replace: true });
      limpar();
    } catch (e) {
      setErro(descreverErro(e));
      setEnviando(false);
    }
  }

  return (
    <>
      <h1>Finalizar compra</h1>
      <div className="checkout">
        <form className="cartao formulario" onSubmit={enviar}>
          <h2>Seus dados</h2>
          <label className="campo">
            <span>Nome completo</span>
            <input required minLength={2} maxLength={100} autoComplete="name" value={cliente.nome} onChange={mudarCampo('nome')} />
          </label>
          <label className="campo">
            <span>E-mail</span>
            <input required type="email" maxLength={150} autoComplete="email" value={cliente.email} onChange={mudarCampo('email')} />
          </label>
          <label className="campo">
            <span>Telefone (WhatsApp)</span>
            <input required type="tel" minLength={8} maxLength={20} autoComplete="tel" value={cliente.telefone} onChange={mudarCampo('telefone')} />
          </label>
          <label className="campo">
            <span>Endereço de entrega</span>
            <textarea
              required
              minLength={5}
              maxLength={300}
              autoComplete="street-address"
              placeholder="Rua, número, bairro e cidade"
              value={cliente.endereco}
              onChange={mudarCampo('endereco')}
            />
          </label>
          <p className="suave">A cooperativa combina a entrega pelo telefone informado.</p>

          <div className="doacao">
            <fieldset>
              <legend>Quer deixar uma doação para a cooperativa?</legend>
              <div className="chips">
                {OPCOES_DOACAO.map((valor) => (
                  <button
                    type="button"
                    key={valor}
                    className={doacao === valor ? 'chip ativo' : 'chip'}
                    aria-pressed={doacao === valor}
                    onClick={() => setDoacao(valor)}
                  >
                    {valor === 0 ? 'Sem doação' : formatarReais(valor)}
                  </button>
                ))}
                <button
                  type="button"
                  className={doacao === 'outro' ? 'chip ativo' : 'chip'}
                  aria-pressed={doacao === 'outro'}
                  onClick={() => setDoacao('outro')}
                >
                  Outro valor
                </button>
              </div>
              {doacao === 'outro' && (
                <label className="campo">
                  <span>Valor da doação (R$)</span>
                  <input inputMode="decimal" placeholder="Ex.: 15,00" value={outroValor} onChange={(e) => setOutroValor(e.target.value)} />
                </label>
              )}
            </fieldset>
          </div>

          {erro && <Erro mensagem={erro.mensagem} detalhes={erro.detalhes} />}
          <button className="botao" disabled={enviando}>
            {enviando ? 'Gerando o PIX…' : `Pagar ${formatarReais(total)} com PIX`}
          </button>
        </form>

        <aside className="cartao" aria-label="Resumo do pedido">
          <h2>Resumo</h2>
          <ul className="linhas-resumo">
            {itens.map((i) => (
              <li key={i.produto_id}>
                <span>
                  {i.quantidade}× {i.nome}
                </span>
                <span>{formatarReais(i.preco_centavos * i.quantidade)}</span>
              </li>
            ))}
            <li>
              <span>Subtotal</span>
              <span>{formatarReais(subtotal)}</span>
            </li>
            {doacaoCentavos > 0 && (
              <li>
                <span>Doação</span>
                <span>{formatarReais(doacaoCentavos)}</span>
              </li>
            )}
            <li className="total">
              <span>Total</span>
              <span>{formatarReais(total)}</span>
            </li>
          </ul>
          <Link to="/carrinho">Alterar o carrinho</Link>
        </aside>
      </div>
    </>
  );
}
```

- [ ] **Step 3: Pagamento PIX**

`portal/src/paginas/Pagamento.tsx`:
```tsx
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import QRCode from 'qrcode';
import { chamarApi, ErroDaApi, GATEWAY_URL } from '../api/cliente.ts';
import type { PedidoPublico } from '../api/tipos.ts';
import { Carregando, Erro, Sucesso } from '../componentes/Aviso.tsx';
import { BotaoCopiar } from '../componentes/BotaoCopiar.tsx';
import { LinhaDoTempo } from '../componentes/LinhaDoTempo.tsx';
import { ResumoPedido } from '../componentes/ResumoPedido.tsx';

const INTERVALO_CONSULTA_MS = 3000;

export function Pagamento() {
  const { codigo = '' } = useParams();
  const [pedido, setPedido] = useState<PedidoPublico | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);

  // Consulta o pedido a cada 3 s enquanto ele aguarda pagamento (o webhook do gateway muda o status na API).
  useEffect(() => {
    let ativo = true;
    let temporizador: number | undefined;
    async function consultar() {
      try {
        const atual = await chamarApi<PedidoPublico>(`/pedidos/${codigo}`);
        if (!ativo) return;
        setPedido(atual);
        setErro(null);
        if (atual.status === 'aguardando_pagamento') temporizador = window.setTimeout(consultar, INTERVALO_CONSULTA_MS);
      } catch (e) {
        if (!ativo) return;
        setErro((e as Error).message);
        if (!(e instanceof ErroDaApi && e.status === 404)) temporizador = window.setTimeout(consultar, INTERVALO_CONSULTA_MS);
      }
    }
    consultar();
    return () => {
      ativo = false;
      window.clearTimeout(temporizador);
    };
  }, [codigo]);

  const pix = pedido?.pix_copia_e_cola ?? null;
  useEffect(() => {
    if (!pix) return;
    QRCode.toDataURL(pix, { width: 240, margin: 1 }).then(setQrCode, () => setQrCode(null));
  }, [pix]);

  if (!pedido && erro) return <Erro mensagem={erro} />;
  if (!pedido) return <Carregando texto="Carregando o pedido…" />;

  const aguardando = pedido.status === 'aguardando_pagamento';

  return (
    <>
      <h1>Pedido {pedido.codigo}</h1>
      {aguardando ? (
        <section className="cartao">
          <h2>Pague com PIX</h2>
          <div className="pix">
            {qrCode ? <img className="pix-qr" src={qrCode} alt="QR Code do PIX" width={240} height={240} /> : <Carregando texto="Gerando QR Code…" />}
            <div>
              <p>Abra o app do seu banco, escolha pagar com PIX e leia o QR Code, ou use o código copia e cola:</p>
              <textarea className="pix-codigo" readOnly value={pix ?? ''} aria-label="PIX copia e cola" onFocus={(e) => e.target.select()} />
              <div className="acoes">
                {pix && <BotaoCopiar texto={pix} rotulo="Copiar código PIX" />}
                {pedido.cobranca_id && (
                  <a className="botao" href={`${GATEWAY_URL}/pagar/${pedido.cobranca_id}`} target="_blank" rel="noopener noreferrer">
                    Abrir simulador de pagamento
                  </a>
                )}
              </div>
              <p className="aguardando" aria-live="polite">
                <span className="girando" aria-hidden="true" />
                Aguardando a confirmação do pagamento…
              </p>
              <p className="suave">
                Este é um ambiente de demonstração: o PIX é fictício. Use o simulador para "pagar" e esta tela se atualiza sozinha.
              </p>
            </div>
          </div>
          {erro && <Erro mensagem={`Não consegui atualizar agora: ${erro}`} />}
        </section>
      ) : pedido.status === 'cancelado' ? (
        <LinhaDoTempo pedido={pedido} />
      ) : (
        <>
          <Sucesso>
            <strong>Pagamento confirmado!</strong> Obrigada por apoiar as artesãs da Vila Esperança. Guarde o código{' '}
            <strong>{pedido.codigo}</strong> para acompanhar a entrega.
          </Sucesso>
          <LinhaDoTempo pedido={pedido} />
        </>
      )}

      <section className="cartao">
        <h2>Resumo</h2>
        <ResumoPedido pedido={pedido} />
        <Link to={`/acompanhar/${pedido.codigo}`}>Acompanhar este pedido</Link>
      </section>
    </>
  );
}
```

- [ ] **Step 4: Acompanhar pedido**

`portal/src/paginas/Acompanhar.tsx`:
```tsx
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { chamarApi } from '../api/cliente.ts';
import type { PedidoPublico } from '../api/tipos.ts';
import { useDados } from '../api/useDados.ts';
import { Carregando, Erro } from '../componentes/Aviso.tsx';
import { EtiquetaStatus } from '../componentes/EtiquetaStatus.tsx';
import { LinhaDoTempo } from '../componentes/LinhaDoTempo.tsx';
import { ResumoPedido } from '../componentes/ResumoPedido.tsx';

export function Acompanhar() {
  const { codigo } = useParams();
  const navegar = useNavigate();
  const [texto, setTexto] = useState(codigo ?? '');

  return (
    <>
      <h1>Acompanhar pedido</h1>
      <form
        className="filtros"
        onSubmit={(e) => {
          e.preventDefault();
          const limpo = texto.trim().toUpperCase();
          if (limpo) navegar(`/acompanhar/${limpo}`);
        }}
      >
        <label className="campo">
          <span>Código do pedido</span>
          <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="LS-XXXXX" autoCapitalize="characters" required />
        </label>
        <button className="botao">Consultar</button>
      </form>
      {codigo && <DetalhePedido key={codigo} codigo={codigo} />}
    </>
  );
}

function DetalhePedido({ codigo }: { codigo: string }) {
  const { dados: pedido, erro, carregando, recarregar } = useDados(() => chamarApi<PedidoPublico>(`/pedidos/${codigo}`), [codigo]);

  if (carregando && !pedido) return <Carregando />;
  if (erro) return <Erro mensagem={erro} />;
  if (!pedido) return null;

  return (
    <section className="cartao">
      <h2>
        Pedido {pedido.codigo} <EtiquetaStatus status={pedido.status} />
      </h2>
      <p className="suave">
        Em nome de {pedido.cliente_nome} ({pedido.cliente_email})
      </p>
      <LinhaDoTempo pedido={pedido} />
      {pedido.status === 'aguardando_pagamento' && (
        <p>
          <Link to={`/pedido/${pedido.codigo}/pagamento`} className="botao">
            Ir para o pagamento
          </Link>
        </p>
      )}
      <ResumoPedido pedido={pedido} />
      <button type="button" className="botao-link" onClick={recarregar}>
        Atualizar
      </button>
    </section>
  );
}
```

- [ ] **Step 5: Registrar as rotas**

Substitua `portal/src/App.tsx` inteiro por:
```tsx
import { Route, Routes } from 'react-router';
import { Layout } from './componentes/Layout.tsx';
import { Acompanhar } from './paginas/Acompanhar.tsx';
import { Carrinho } from './paginas/Carrinho.tsx';
import { Checkout } from './paginas/Checkout.tsx';
import { Inicio } from './paginas/Inicio.tsx';
import { Loja } from './paginas/Loja.tsx';
import { NaoEncontrada } from './paginas/NaoEncontrada.tsx';
import { Pagamento } from './paginas/Pagamento.tsx';
import { ProdutoPagina } from './paginas/ProdutoPagina.tsx';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="loja" element={<Loja />} />
        <Route path="produto/:id" element={<ProdutoPagina />} />
        <Route path="carrinho" element={<Carrinho />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="pedido/:codigo/pagamento" element={<Pagamento />} />
        <Route path="acompanhar" element={<Acompanhar />} />
        <Route path="acompanhar/:codigo" element={<Acompanhar />} />
        <Route path="*" element={<NaoEncontrada />} />
      </Route>
    </Routes>
  );
}
```

- [ ] **Step 6: Verificar o fluxo de compra de ponta a ponta**

Run: `npm run build -w @loja/portal`
Expected: o build termina sem erros.

Suba a API, o portal e o gateway em background (`npm run dev -w @loja/api`, `npm run dev -w @loja/portal`, `npm run dev -w @loja/gateway-pix`) e, no navegador:
1. Adicione 2 produtos ao carrinho → Finalizar compra → preencha os dados → escolha a doação de R$ 10 → **Pagar com PIX**.
2. Na tela de pagamento, confira o QR Code, o copia e cola e o link **Abrir simulador de pagamento**.
3. No simulador (`:4000/pagar/...`), clique em **Pagar**. Ele deve mostrar "Loja avisada (HTTP 200)".
4. Em até 3 s, a tela do pedido muda para "Pagamento confirmado!".
5. Em `/acompanhar`, digite o código e confira a linha do tempo.
6. Envie o checkout com o e-mail `x@` (desative a validação do navegador pelo DevTools ou chame a API direto) e confira que o erro aparece com os detalhes do campo.

Pare os servidores.

- [ ] **Step 7: Commit**

```bash
git add portal
git commit -m "feat(portal): checkout com doação, pagamento PIX com QR Code e acompanhamento do pedido" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 14: Portal — área administrativa da coordenação

**Files:**
- Create: `portal/src/admin/sessao.ts`, `portal/src/admin/useApiAdmin.ts`, `portal/src/admin/admin.css`
- Create: `portal/src/admin/LayoutAdmin.tsx`, `portal/src/admin/LoginAdmin.tsx`, `portal/src/admin/Painel.tsx`, `portal/src/admin/ProdutosAdmin.tsx`, `portal/src/admin/PedidosAdmin.tsx`, `portal/src/admin/ParceirosAdmin.tsx`
- Modify: `portal/src/App.tsx` (substituir o arquivo inteiro)

**Interfaces:**
- Consumes:
  - Da Task 12: `chamarApi`, `ErroDaApi`, `descreverErro`, `ErroDescrito`, `OpcoesChamada`, `URL_DOCS`, `useDados`, `formatarReais`, `formatarData`, `reaisParaCentavos`, `centavosParaTexto`, `ROTULOS_STATUS`, `CATEGORIAS`, `rotuloCategoria`, `STATUS_PEDIDO`, os tipos, `Carregando`, `Erro` e `Sucesso`.
  - Da Task 13: `EtiquetaStatus`, `ResumoPedido` e `BotaoCopiar`.
  - Da API: `POST /auth/login` e as rotas `/admin/*`.
- Produces:
  - Rotas `/admin/login`, `/admin`, `/admin/pedidos` (com `?status=` e `?id=`), `/admin/produtos` e `/admin/parceiros`.
  - `lerSessao(): Sessao | null`, `salvarSessao(s)` e `encerrarSessao()`. A sessão fica em memória e também no `localStorage`.
  - `useApiAdmin()`, que devolve uma função `<T>(caminho, opcoes?) => Promise<T>` com o token da sessão. Se a API responder 401, ela encerra a sessão e leva ao login.

- [ ] **Step 1: Sessão e chamada autenticada**

`portal/src/admin/sessao.ts`:
```ts
export type Sessao = { token: string; nome: string };

const CHAVE = 'sessao-admin-maos-da-vila';
// Cópia em memória: o login funciona mesmo quando o navegador bloqueia o localStorage.
let emMemoria: Sessao | null = null;

export function lerSessao(): Sessao | null {
  if (emMemoria) return emMemoria;
  try {
    const salva = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Sessao | null;
    emMemoria = salva && typeof salva.token === 'string' ? salva : null;
  } catch {
    emMemoria = null;
  }
  return emMemoria;
}

export function salvarSessao(sessao: Sessao): void {
  emMemoria = sessao;
  try {
    localStorage.setItem(CHAVE, JSON.stringify(sessao));
  } catch {
    // sem armazenamento: a sessão vale só nesta aba
  }
}

export function encerrarSessao(): void {
  emMemoria = null;
  try {
    localStorage.removeItem(CHAVE);
  } catch {
    // nada a fazer
  }
}
```

`portal/src/admin/useApiAdmin.ts`:
```ts
import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import { chamarApi, ErroDaApi, type OpcoesChamada } from '../api/cliente.ts';
import { encerrarSessao, lerSessao } from './sessao.ts';

/** Chamada à API com o token da coordenação. Se a sessão expirou (401), volta para o login. */
export function useApiAdmin() {
  const navegar = useNavigate();
  return useCallback(
    async <T>(caminho: string, opcoes: OpcoesChamada = {}): Promise<T> => {
      try {
        return await chamarApi<T>(caminho, { ...opcoes, token: lerSessao()?.token });
      } catch (e) {
        if (e instanceof ErroDaApi && e.status === 401) {
          encerrarSessao();
          navegar('/admin/login', { replace: true, state: { expirou: true } });
        }
        throw e;
      }
    },
    [navegar],
  );
}
```

`portal/src/admin/admin.css`:
```css
.admin { min-height: 100vh; background: #f6f1ea; }
.admin-topo { background: var(--texto); color: var(--branco); display: flex; flex-wrap: wrap; align-items: center; gap: 12px 24px; padding: 10px 16px; }
.admin-topo .marca, .admin-topo .marca small { color: var(--branco); }
.admin-menu { display: flex; gap: 4px; flex-wrap: wrap; }
.admin-menu a { color: #f3e9dc; text-decoration: none; padding: 8px 10px; border-radius: 8px; font-weight: 600; }
.admin-menu a.active { background: rgba(255, 255, 255, 0.16); color: var(--branco); }
.admin-usuario { margin-left: auto; display: flex; align-items: center; gap: 8px; font-size: 0.9rem; flex-wrap: wrap; }
.admin-usuario .botao-link, .admin-usuario a { color: #f3e9dc; }
.admin-conteudo { max-width: 1200px; margin: 0 auto; padding: 24px 16px 48px; }
.cabecalho-admin { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
.cabecalho-admin h1, .cabecalho-admin h2 { margin: 0; }
.indicadores { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; margin: 16px 0; }
.indicador { background: var(--branco); border-radius: var(--raio); box-shadow: var(--sombra); padding: 16px; display: flex; flex-direction: column; gap: 4px; }
.indicador span { color: var(--suave); font-size: 0.85rem; font-weight: 600; }
.indicador strong { font-size: 1.6rem; }
.indicador small { color: var(--suave); }
.colunas { display: grid; gap: 16px; }
@media (min-width: 860px) { .colunas { grid-template-columns: 1fr 1fr; } }
.lista-simples { list-style: none; padding: 0; margin: 0 0 12px; }
.lista-simples li { display: flex; justify-content: space-between; gap: 12px; padding: 6px 0; border-bottom: 1px solid var(--borda); }
tr.selecionada { background: var(--areia); }
.detalhe-admin { margin-top: 16px; border: 2px solid var(--terracota); }
.dados-cliente { display: grid; grid-template-columns: max-content 1fr; gap: 4px 16px; margin: 12px 0; }
.dados-cliente dt { font-weight: 700; color: var(--suave); }
.dados-cliente dd { margin: 0; overflow-wrap: anywhere; }
.campo-inline { flex-direction: row; align-items: center; gap: 8px; }
.campo-inline select { width: auto; }
.formulario-admin { display: grid; gap: 14px; }
@media (min-width: 760px) { .formulario-admin { grid-template-columns: 1fr 1fr; } .formulario-admin .largo { grid-column: 1 / -1; } }
.campo-check { flex-direction: row; align-items: center; gap: 8px; }
.campo-check input { width: auto; min-height: 0; }
.segredo { font-family: ui-monospace, Consolas, monospace; background: var(--branco); border: 1px dashed var(--terracota); border-radius: 8px; padding: 8px 10px; overflow-wrap: anywhere; display: block; margin: 4px 0 8px; }
.estoque-baixo { color: var(--erro); font-weight: 700; }
tr.inativo td { opacity: 0.55; }
.login { min-height: 100vh; display: grid; place-items: center; padding: 16px; background: var(--areia); }
.login-cartao { width: 100%; max-width: 380px; display: grid; gap: 14px; }
.login-cartao h1 { font-size: 1.4rem; margin: 0; }
```

- [ ] **Step 2: Layout e login**

`portal/src/admin/LayoutAdmin.tsx`:
```tsx
import { Link, Navigate, NavLink, Outlet, useNavigate } from 'react-router';
import { encerrarSessao, lerSessao } from './sessao.ts';
import './admin.css';

export function LayoutAdmin() {
  const navegar = useNavigate();
  const sessao = lerSessao();
  if (!sessao) return <Navigate to="/admin/login" replace />;

  return (
    <div className="admin">
      <header className="admin-topo">
        <Link to="/admin" className="marca">
          <img src="/icone.svg" alt="" width="30" height="30" />
          <span>
            Coordenação<small>Mãos da Vila</small>
          </span>
        </Link>
        <nav className="admin-menu" aria-label="Administração">
          <NavLink to="/admin" end>
            Painel
          </NavLink>
          <NavLink to="/admin/pedidos">Pedidos</NavLink>
          <NavLink to="/admin/produtos">Produtos</NavLink>
          <NavLink to="/admin/parceiros">Parceiros</NavLink>
        </nav>
        <div className="admin-usuario">
          <span>{sessao.nome}</span>
          <Link to="/">Ver loja</Link>
          <button
            type="button"
            className="botao-link"
            onClick={() => {
              encerrarSessao();
              navegar('/admin/login');
            }}
          >
            Sair
          </button>
        </div>
      </header>
      <main className="admin-conteudo">
        <Outlet />
      </main>
    </div>
  );
}
```

`portal/src/admin/LoginAdmin.tsx`:
```tsx
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { chamarApi } from '../api/cliente.ts';
import { Erro } from '../componentes/Aviso.tsx';
import { lerSessao, salvarSessao } from './sessao.ts';
import './admin.css';

export function LoginAdmin() {
  const navegar = useNavigate();
  const local = useLocation();
  const expirou = (local.state as { expirou?: boolean } | null)?.expirou;
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(expirou ? 'Sua sessão expirou. Entre de novo.' : null);
  const [enviando, setEnviando] = useState(false);

  if (lerSessao()) return <Navigate to="/admin" replace />;

  async function entrar(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setErro(null);
    try {
      const resposta = await chamarApi<{ token: string; admin: { nome: string } }>('/auth/login', { metodo: 'POST', corpo: { email, senha } });
      salvarSessao({ token: resposta.token, nome: resposta.admin.nome });
      navegar('/admin', { replace: true });
    } catch (e) {
      setErro((e as Error).message);
      setEnviando(false);
    }
  }

  return (
    <div className="login">
      <form className="cartao login-cartao" onSubmit={entrar}>
        <img src="/icone.svg" alt="" width="48" height="48" />
        <h1>Área da coordenação</h1>
        <label className="campo">
          <span>E-mail</span>
          <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="campo">
          <span>Senha</span>
          <input type="password" required autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        </label>
        {erro && <Erro mensagem={erro} />}
        <button className="botao" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
        <p className="suave">Ambiente de demonstração: o login de teste está no README do projeto.</p>
        <Link to="/">← Voltar para a loja</Link>
      </form>
    </div>
  );
}
```

- [ ] **Step 3: Painel**

`portal/src/admin/Painel.tsx`:
```tsx
import { Link } from 'react-router';
import type { Resumo, StatusPedido } from '../api/tipos.ts';
import { useDados } from '../api/useDados.ts';
import { Carregando, Erro } from '../componentes/Aviso.tsx';
import { EtiquetaStatus } from '../componentes/EtiquetaStatus.tsx';
import { formatarData, formatarReais, ROTULOS_STATUS } from '../util/formatar.ts';
import { useApiAdmin } from './useApiAdmin.ts';

function Indicador({ titulo, valor, detalhe }: { titulo: string; valor: string; detalhe?: string }) {
  return (
    <div className="indicador">
      <span>{titulo}</span>
      <strong>{valor}</strong>
      {detalhe && <small>{detalhe}</small>}
    </div>
  );
}

export function Painel() {
  const api = useApiAdmin();
  const { dados: resumo, erro, carregando, recarregar } = useDados(() => api<Resumo>('/admin/resumo'), []);

  if (carregando && !resumo) return <Carregando />;
  if (!resumo) return <Erro mensagem={erro ?? 'Não foi possível carregar o painel.'} aoTentarDeNovo={recarregar} />;

  return (
    <>
      <div className="cabecalho-admin">
        <h1>Painel</h1>
        <button type="button" className="botao botao-secundario" onClick={recarregar}>
          Atualizar
        </button>
      </div>
      <p className="suave">Mês de referência: {resumo.mes}</p>

      <div className="indicadores">
        <Indicador titulo="Vendas do mês" valor={formatarReais(resumo.vendas_mes_centavos)} detalhe={`${resumo.pedidos_pagos_mes} pedidos pagos`} />
        <Indicador titulo="Doações do mês" valor={formatarReais(resumo.doacoes_mes_centavos)} />
        <Indicador titulo="Fundo da cooperativa" valor={formatarReais(resumo.fundo_cooperativa_centavos)} detalhe="10% das vendas do mês" />
        <Indicador titulo="Aguardando envio" valor={String(resumo.pedidos_por_status.pago)} detalhe="pedidos pagos" />
      </div>

      {resumo.webhooks_com_falha > 0 && (
        <div className="aviso aviso-erro" role="alert">
          {resumo.webhooks_com_falha} aviso(s) para lojas parceiras falharam. <Link to="/admin/parceiros">Ver e reenviar</Link>
        </div>
      )}

      <div className="colunas">
        <section className="cartao">
          <h2>Pedidos por status</h2>
          <ul className="lista-simples">
            {(Object.entries(resumo.pedidos_por_status) as [StatusPedido, number][]).map(([status, total]) => (
              <li key={status}>
                <Link to={`/admin/pedidos?status=${status}`}>{ROTULOS_STATUS[status]}</Link>
                <strong>{total}</strong>
              </li>
            ))}
          </ul>
        </section>
        <section className="cartao">
          <h2>Estoque baixo</h2>
          {resumo.estoque_baixo.length === 0 ? (
            <p className="suave">Nenhum produto com estoque baixo.</p>
          ) : (
            <ul className="lista-simples">
              {resumo.estoque_baixo.map((p) => (
                <li key={p.id}>
                  <span>{p.nome}</span>
                  <strong className="estoque-baixo">{p.estoque}</strong>
                </li>
              ))}
            </ul>
          )}
          <Link to="/admin/produtos">Gerenciar produtos</Link>
        </section>
      </div>

      <section className="cartao">
        <h2>Últimos pedidos</h2>
        {resumo.ultimos_pedidos.length === 0 ? (
          <p className="suave">Nenhum pedido ainda.</p>
        ) : (
          <div className="tabela">
            <table>
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Cliente</th>
                  <th>Status</th>
                  <th>Total</th>
                  <th>Data</th>
                </tr>
              </thead>
              <tbody>
                {resumo.ultimos_pedidos.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link to={`/admin/pedidos?id=${p.id}`}>{p.codigo}</Link>
                    </td>
                    <td>{p.cliente_nome}</td>
                    <td>
                      <EtiquetaStatus status={p.status} />
                    </td>
                    <td>{formatarReais(p.total_centavos)}</td>
                    <td>{formatarData(p.criado_em)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
```

- [ ] **Step 4: Pedidos**

`portal/src/admin/PedidosAdmin.tsx`:
```tsx
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { STATUS_PEDIDO, type PedidoAdmin, type StatusAdmin } from '../api/tipos.ts';
import { useDados } from '../api/useDados.ts';
import { Carregando, Erro } from '../componentes/Aviso.tsx';
import { EtiquetaStatus } from '../componentes/EtiquetaStatus.tsx';
import { ResumoPedido } from '../componentes/ResumoPedido.tsx';
import { formatarData, formatarReais, ROTULOS_STATUS } from '../util/formatar.ts';
import { useApiAdmin } from './useApiAdmin.ts';

const ROTULOS_ACAO: Record<StatusAdmin, string> = {
  enviado: 'Marcar como enviado',
  entregue: 'Marcar como entregue',
  cancelado: 'Cancelar pedido',
};

export function PedidosAdmin() {
  const api = useApiAdmin();
  const [parametros, setParametros] = useSearchParams();
  const status = parametros.get('status') ?? '';
  const selecionado = Number(parametros.get('id')) || null;
  const lista = useDados(() => api<PedidoAdmin[]>(`/admin/pedidos${status ? `?status=${status}` : ''}`), [status]);

  function selecionar(id: number | null) {
    const novos = new URLSearchParams(parametros);
    if (id) novos.set('id', String(id));
    else novos.delete('id');
    setParametros(novos);
  }

  function filtrar(novoStatus: string) {
    setParametros(novoStatus ? { status: novoStatus } : {});
  }

  return (
    <>
      <div className="cabecalho-admin">
        <h1>Pedidos</h1>
        <label className="campo campo-inline">
          <span>Status</span>
          <select value={status} onChange={(e) => filtrar(e.target.value)}>
            <option value="">Todos</option>
            {STATUS_PEDIDO.map((s) => (
              <option key={s} value={s}>
                {ROTULOS_STATUS[s]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {selecionado && <DetalhePedido key={selecionado} id={selecionado} aoFechar={() => selecionar(null)} aoMudar={lista.recarregar} />}

      {lista.erro && <Erro mensagem={lista.erro} aoTentarDeNovo={lista.recarregar} />}
      {lista.carregando && !lista.dados && <Carregando />}
      {lista.dados &&
        (lista.dados.length === 0 ? (
          <p>Nenhum pedido{status && ' com esse status'}.</p>
        ) : (
          <div className="tabela cartao">
            <table>
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Cliente</th>
                  <th>Origem</th>
                  <th>Status</th>
                  <th>Total</th>
                  <th>Data</th>
                </tr>
              </thead>
              <tbody>
                {lista.dados.map((p) => (
                  <tr key={p.id} className={p.id === selecionado ? 'selecionada' : ''}>
                    <td>
                      <button type="button" className="botao-link" onClick={() => selecionar(p.id)}>
                        {p.codigo}
                      </button>
                    </td>
                    <td>{p.cliente_nome}</td>
                    <td>{p.origem === 'parceiro' ? 'Loja parceira' : 'Portal'}</td>
                    <td>
                      <EtiquetaStatus status={p.status} />
                    </td>
                    <td>{formatarReais(p.total_centavos)}</td>
                    <td>{formatarData(p.criado_em)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
    </>
  );
}

function DetalhePedido({ id, aoFechar, aoMudar }: { id: number; aoFechar: () => void; aoMudar: () => void }) {
  const api = useApiAdmin();
  const detalhe = useDados(() => api<PedidoAdmin>(`/admin/pedidos/${id}`), [id]);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const pedido = detalhe.dados;

  async function mudar(novo: StatusAdmin) {
    if (novo === 'cancelado' && !window.confirm('Cancelar este pedido? O estoque dos itens será devolvido.')) return;
    setOcupado(true);
    setErroAcao(null);
    try {
      await api(`/admin/pedidos/${id}/status`, { metodo: 'PATCH', corpo: { status: novo } });
      detalhe.recarregar();
      aoMudar();
    } catch (e) {
      setErroAcao((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="cartao detalhe-admin" aria-label="Detalhe do pedido">
      <div className="cabecalho-admin">
        <h2>Pedido {pedido?.codigo ?? ''}</h2>
        <button type="button" className="botao-link" onClick={aoFechar}>
          Fechar
        </button>
      </div>
      {detalhe.carregando && !pedido && <Carregando />}
      {detalhe.erro && <Erro mensagem={detalhe.erro} />}
      {pedido && (
        <>
          <p>
            <EtiquetaStatus status={pedido.status} /> · {pedido.origem === 'parceiro' ? 'Pedido de loja parceira' : 'Pedido pelo portal'} · criado em{' '}
            {formatarData(pedido.criado_em)}
            {pedido.pago_em && ` · pago em ${formatarData(pedido.pago_em)}`}
          </p>
          <dl className="dados-cliente">
            <dt>Cliente</dt>
            <dd>{pedido.cliente_nome}</dd>
            <dt>E-mail</dt>
            <dd>{pedido.cliente_email}</dd>
            <dt>Telefone</dt>
            <dd>{pedido.cliente_telefone}</dd>
            <dt>Endereço</dt>
            <dd>{pedido.endereco}</dd>
          </dl>
          <ResumoPedido pedido={pedido} />
          {erroAcao && <Erro mensagem={erroAcao} />}
          <div className="acoes">
            {(pedido.transicoes_permitidas ?? []).map((novo) => (
              <button
                key={novo}
                type="button"
                className={novo === 'cancelado' ? 'botao botao-perigo' : 'botao'}
                disabled={ocupado}
                onClick={() => mudar(novo)}
              >
                {ROTULOS_ACAO[novo]}
              </button>
            ))}
          </div>
          {pedido.status === 'aguardando_pagamento' && (
            <p className="suave">O status muda para "Pago" sozinho quando o gateway confirma o PIX.</p>
          )}
        </>
      )}
    </section>
  );
}
```

- [ ] **Step 5: Produtos**

`portal/src/admin/ProdutosAdmin.tsx`:
```tsx
import { useState, type FormEvent } from 'react';
import { descreverErro, type ErroDescrito } from '../api/cliente.ts';
import { CATEGORIAS, rotuloCategoria, type Categoria, type Produto } from '../api/tipos.ts';
import { useDados } from '../api/useDados.ts';
import { Carregando, Erro } from '../componentes/Aviso.tsx';
import { centavosParaTexto, formatarReais, reaisParaCentavos } from '../util/formatar.ts';
import { useApiAdmin } from './useApiAdmin.ts';

type Formulario = { nome: string; descricao: string; categoria: Categoria; artesa: string; preco: string; estoque: string; ativo: boolean };

const VAZIO: Formulario = { nome: '', descricao: '', categoria: 'croche', artesa: '', preco: '', estoque: '0', ativo: true };

const paraFormulario = (p: Produto): Formulario => ({
  nome: p.nome,
  descricao: p.descricao,
  categoria: p.categoria,
  artesa: p.artesa,
  preco: centavosParaTexto(p.preco_centavos),
  estoque: String(p.estoque),
  ativo: p.ativo,
});

const dadosDoProduto = (p: Produto) => ({
  nome: p.nome,
  descricao: p.descricao,
  categoria: p.categoria,
  artesa: p.artesa,
  preco_centavos: p.preco_centavos,
  estoque: p.estoque,
});

export function ProdutosAdmin() {
  const api = useApiAdmin();
  const lista = useDados(() => api<Produto[]>('/admin/produtos'), []);
  const [editando, setEditando] = useState<number | 'novo' | null>(null);
  const [form, setForm] = useState<Formulario>(VAZIO);
  const [erro, setErro] = useState<ErroDescrito | null>(null);
  const [salvando, setSalvando] = useState(false);

  function abrir(produto?: Produto) {
    setEditando(produto ? produto.id : 'novo');
    setForm(produto ? paraFormulario(produto) : VAZIO);
    setErro(null);
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    const preco_centavos = reaisParaCentavos(form.preco);
    if (!preco_centavos) {
      setErro({ mensagem: 'Informe um preço válido, por exemplo 25,90.', detalhes: [] });
      return;
    }
    const corpo = {
      nome: form.nome,
      descricao: form.descricao,
      categoria: form.categoria,
      artesa: form.artesa,
      preco_centavos,
      estoque: Number(form.estoque),
      ativo: form.ativo,
    };
    setSalvando(true);
    setErro(null);
    try {
      if (editando === 'novo') await api('/admin/produtos', { metodo: 'POST', corpo });
      else await api(`/admin/produtos/${editando}`, { metodo: 'PUT', corpo });
      setEditando(null);
      lista.recarregar();
    } catch (e) {
      setErro(descreverErro(e));
    } finally {
      setSalvando(false);
    }
  }

  async function alternarAtivo(produto: Produto) {
    setErro(null);
    try {
      if (produto.ativo) await api(`/admin/produtos/${produto.id}`, { metodo: 'DELETE' });
      else await api(`/admin/produtos/${produto.id}`, { metodo: 'PUT', corpo: { ...dadosDoProduto(produto), ativo: true } });
      lista.recarregar();
    } catch (e) {
      setErro(descreverErro(e));
    }
  }

  const atualizar = (campo: keyof Formulario, valor: string | boolean) => setForm((atual) => ({ ...atual, [campo]: valor }));

  return (
    <>
      <div className="cabecalho-admin">
        <h1>Produtos</h1>
        <button type="button" className="botao" onClick={() => abrir()}>
          Novo produto
        </button>
      </div>

      {editando !== null && (
        <form className="cartao formulario-admin" onSubmit={salvar}>
          <h2 className="largo">{editando === 'novo' ? 'Novo produto' : 'Editar produto'}</h2>
          <label className="campo">
            <span>Nome</span>
            <input required minLength={2} maxLength={100} value={form.nome} onChange={(e) => atualizar('nome', e.target.value)} />
          </label>
          <label className="campo">
            <span>Artesã</span>
            <input required minLength={2} maxLength={100} value={form.artesa} onChange={(e) => atualizar('artesa', e.target.value)} />
          </label>
          <label className="campo">
            <span>Categoria</span>
            <select value={form.categoria} onChange={(e) => atualizar('categoria', e.target.value)}>
              {CATEGORIAS.map((c) => (
                <option key={c.valor} value={c.valor}>
                  {c.rotulo}
                </option>
              ))}
            </select>
          </label>
          <label className="campo">
            <span>Preço (R$)</span>
            <input required inputMode="decimal" placeholder="25,90" value={form.preco} onChange={(e) => atualizar('preco', e.target.value)} />
          </label>
          <label className="campo">
            <span>Estoque</span>
            <input required type="number" min={0} max={10000} value={form.estoque} onChange={(e) => atualizar('estoque', e.target.value)} />
          </label>
          <label className="campo campo-check">
            <input type="checkbox" checked={form.ativo} onChange={(e) => atualizar('ativo', e.target.checked)} />
            <span>Visível na loja</span>
          </label>
          <label className="campo largo">
            <span>Descrição</span>
            <textarea maxLength={1000} value={form.descricao} onChange={(e) => atualizar('descricao', e.target.value)} />
          </label>
          {erro && (
            <div className="largo">
              <Erro mensagem={erro.mensagem} detalhes={erro.detalhes} />
            </div>
          )}
          <div className="acoes largo">
            <button className="botao" disabled={salvando}>
              {salvando ? 'Salvando…' : 'Salvar'}
            </button>
            <button type="button" className="botao botao-secundario" onClick={() => setEditando(null)}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {editando === null && erro && <Erro mensagem={erro.mensagem} detalhes={erro.detalhes} />}
      {lista.erro && <Erro mensagem={lista.erro} aoTentarDeNovo={lista.recarregar} />}
      {lista.carregando && !lista.dados && <Carregando />}
      {lista.dados && (
        <div className="tabela cartao">
          <table>
            <thead>
              <tr>
                <th>Produto</th>
                <th>Categoria</th>
                <th>Artesã</th>
                <th>Preço</th>
                <th>Estoque</th>
                <th>Situação</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {lista.dados.map((p) => (
                <tr key={p.id} className={p.ativo ? '' : 'inativo'}>
                  <td>{p.nome}</td>
                  <td>{rotuloCategoria(p.categoria)}</td>
                  <td>{p.artesa}</td>
                  <td>{formatarReais(p.preco_centavos)}</td>
                  <td className={p.estoque <= 3 ? 'estoque-baixo' : ''}>{p.estoque}</td>
                  <td>{p.ativo ? 'Na loja' : 'Desativado'}</td>
                  <td>
                    <button type="button" className="botao-link" onClick={() => abrir(p)}>
                      Editar
                    </button>
                    <button type="button" className="botao-link" onClick={() => alternarAtivo(p)}>
                      {p.ativo ? 'Desativar' : 'Reativar'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
```

- [ ] **Step 6: Parceiros e webhooks**

`portal/src/admin/ParceirosAdmin.tsx`:
```tsx
import { useState, type FormEvent } from 'react';
import { descreverErro, URL_DOCS, type ErroDescrito } from '../api/cliente.ts';
import type { Parceiro, ParceiroCriado, WebhookSaida } from '../api/tipos.ts';
import { useDados } from '../api/useDados.ts';
import { Carregando, Erro, Sucesso } from '../componentes/Aviso.tsx';
import { BotaoCopiar } from '../componentes/BotaoCopiar.tsx';
import { formatarData } from '../util/formatar.ts';
import { useApiAdmin } from './useApiAdmin.ts';

const ROTULO_WEBHOOK: Record<WebhookSaida['status'], { texto: string; classe: string }> = {
  pendente: { texto: 'Pendente', classe: 'status status-aguardando_pagamento' },
  entregue: { texto: 'Entregue', classe: 'status status-entregue' },
  falhou: { texto: 'Falhou', classe: 'status status-cancelado' },
};

export function ParceirosAdmin() {
  const api = useApiAdmin();
  const parceiros = useDados(() => api<Parceiro[]>('/admin/parceiros'), []);
  const webhooks = useDados(() => api<WebhookSaida[]>('/admin/webhooks'), []);
  const [nome, setNome] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [criado, setCriado] = useState<ParceiroCriado | null>(null);
  const [erro, setErro] = useState<ErroDescrito | null>(null);

  async function cadastrar(evento: FormEvent) {
    evento.preventDefault();
    setErro(null);
    try {
      const novo = await api<ParceiroCriado>('/admin/parceiros', { metodo: 'POST', corpo: { nome, webhook_url: webhookUrl } });
      setCriado(novo);
      setNome('');
      setWebhookUrl('');
      parceiros.recarregar();
    } catch (e) {
      setErro(descreverErro(e));
    }
  }

  async function desativar(parceiro: Parceiro) {
    if (!window.confirm(`Desativar ${parceiro.nome}? A chave de API deixa de funcionar na hora.`)) return;
    try {
      await api(`/admin/parceiros/${parceiro.id}`, { metodo: 'DELETE' });
      parceiros.recarregar();
    } catch (e) {
      setErro(descreverErro(e));
    }
  }

  async function reenviar(webhook: WebhookSaida) {
    try {
      await api(`/admin/webhooks/${webhook.id}/reenviar`, { metodo: 'POST' });
      webhooks.recarregar();
    } catch (e) {
      setErro(descreverErro(e));
    }
  }

  return (
    <>
      <h1>Lojas parceiras</h1>
      <p className="suave">
        As lojas parceiras revendem os produtos da cooperativa usando a API (documentação em{' '}
        <a href={URL_DOCS} target="_blank" rel="noopener noreferrer">
          {URL_DOCS}
        </a>
        ). Elas recebem avisos automáticos (webhooks) quando um pedido muda de status.
      </p>

      <form className="cartao formulario-admin" onSubmit={cadastrar}>
        <h2 className="largo">Cadastrar parceiro</h2>
        <label className="campo">
          <span>Nome da loja</span>
          <input required minLength={2} maxLength={100} value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        <label className="campo">
          <span>URL para receber webhooks</span>
          <input required type="url" placeholder="https://loja.exemplo/webhooks" value={webhookUrl} onChange={(e) => setWebhookUrl(e.target.value)} />
        </label>
        <div className="acoes largo">
          <button className="botao">Cadastrar</button>
        </div>
      </form>

      {criado && (
        <Sucesso>
          <p>
            <strong>{criado.nome}</strong> cadastrado. {criado.aviso}
          </p>
          <span>Chave de API (header X-API-Key):</span>
          <code className="segredo">{criado.api_key}</code>
          <BotaoCopiar texto={criado.api_key} rotulo="Copiar chave" />
          <span>Segredo para conferir a assinatura dos webhooks:</span>
          <code className="segredo">{criado.webhook_segredo}</code>
          <BotaoCopiar texto={criado.webhook_segredo} rotulo="Copiar segredo" />
        </Sucesso>
      )}
      {erro && <Erro mensagem={erro.mensagem} detalhes={erro.detalhes} />}

      <section className="cartao">
        <h2>Parceiros</h2>
        {parceiros.carregando && !parceiros.dados && <Carregando />}
        {parceiros.erro && <Erro mensagem={parceiros.erro} aoTentarDeNovo={parceiros.recarregar} />}
        {parceiros.dados && (
          <div className="tabela">
            <table>
              <thead>
                <tr>
                  <th>Loja</th>
                  <th>Chave</th>
                  <th>Webhook</th>
                  <th>Situação</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {parceiros.dados.map((p) => (
                  <tr key={p.id} className={p.ativo ? '' : 'inativo'}>
                    <td>{p.nome}</td>
                    <td>
                      <code>{p.api_key_prefixo}…</code>
                    </td>
                    <td>{p.webhook_url}</td>
                    <td>{p.ativo ? 'Ativo' : 'Desativado'}</td>
                    <td>
                      {p.ativo && (
                        <button type="button" className="botao-link" onClick={() => desativar(p)}>
                          Desativar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="cartao">
        <div className="cabecalho-admin">
          <h2>Webhooks enviados</h2>
          <button type="button" className="botao botao-secundario" onClick={webhooks.recarregar}>
            Atualizar
          </button>
        </div>
        <p className="suave">Se a loja parceira não responder, a API tenta de novo depois de 5 s, 15 s, 45 s e 2 min. Depois disso, o webhook fica como "Falhou" e pode ser reenviado aqui.</p>
        {webhooks.carregando && !webhooks.dados && <Carregando />}
        {webhooks.erro && <Erro mensagem={webhooks.erro} aoTentarDeNovo={webhooks.recarregar} />}
        {webhooks.dados &&
          (webhooks.dados.length === 0 ? (
            <p className="suave">Nenhum webhook enviado ainda.</p>
          ) : (
            <div className="tabela">
              <table>
                <thead>
                  <tr>
                    <th>Criado em</th>
                    <th>Parceiro</th>
                    <th>Pedido</th>
                    <th>Evento</th>
                    <th>Situação</th>
                    <th>Tentativas</th>
                    <th>Último erro</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {webhooks.dados.map((w) => (
                    <tr key={w.id}>
                      <td>{formatarData(w.criado_em)}</td>
                      <td>{w.parceiro_nome}</td>
                      <td>{w.pedido_codigo}</td>
                      <td>{w.evento}</td>
                      <td>
                        <span className={ROTULO_WEBHOOK[w.status].classe}>{ROTULO_WEBHOOK[w.status].texto}</span>
                      </td>
                      <td>{w.tentativas}</td>
                      <td>{w.ultimo_erro ?? '—'}</td>
                      <td>
                        {w.status === 'falhou' && (
                          <button type="button" className="botao-link" onClick={() => reenviar(w)}>
                            Reenviar
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </section>
    </>
  );
}
```

- [ ] **Step 7: Registrar as rotas de admin**

Substitua `portal/src/App.tsx` inteiro por:
```tsx
import { Route, Routes } from 'react-router';
import { LayoutAdmin } from './admin/LayoutAdmin.tsx';
import { LoginAdmin } from './admin/LoginAdmin.tsx';
import { Painel } from './admin/Painel.tsx';
import { ParceirosAdmin } from './admin/ParceirosAdmin.tsx';
import { PedidosAdmin } from './admin/PedidosAdmin.tsx';
import { ProdutosAdmin } from './admin/ProdutosAdmin.tsx';
import { Layout } from './componentes/Layout.tsx';
import { Acompanhar } from './paginas/Acompanhar.tsx';
import { Carrinho } from './paginas/Carrinho.tsx';
import { Checkout } from './paginas/Checkout.tsx';
import { Inicio } from './paginas/Inicio.tsx';
import { Loja } from './paginas/Loja.tsx';
import { NaoEncontrada } from './paginas/NaoEncontrada.tsx';
import { Pagamento } from './paginas/Pagamento.tsx';
import { ProdutoPagina } from './paginas/ProdutoPagina.tsx';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="loja" element={<Loja />} />
        <Route path="produto/:id" element={<ProdutoPagina />} />
        <Route path="carrinho" element={<Carrinho />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="pedido/:codigo/pagamento" element={<Pagamento />} />
        <Route path="acompanhar" element={<Acompanhar />} />
        <Route path="acompanhar/:codigo" element={<Acompanhar />} />
        <Route path="*" element={<NaoEncontrada />} />
      </Route>
      <Route path="admin/login" element={<LoginAdmin />} />
      <Route path="admin" element={<LayoutAdmin />}>
        <Route index element={<Painel />} />
        <Route path="pedidos" element={<PedidosAdmin />} />
        <Route path="produtos" element={<ProdutosAdmin />} />
        <Route path="parceiros" element={<ParceirosAdmin />} />
      </Route>
    </Routes>
  );
}
```

- [ ] **Step 8: Verificar no navegador**

Run: `npm run build -w @loja/portal`
Expected: o build termina sem erros.

Suba os quatro serviços em background (API, portal, gateway e loja parceira) e, no navegador:
1. `/admin` redireciona para `/admin/login`. Entre com `admin@maosdavila.test` / `artesanato123`.
2. O painel mostra os indicadores e o estoque baixo.
3. Em Produtos: crie um produto, edite o preço e desative. Confira que ele some de `/loja`.
4. Faça e pague um pedido pelo portal. Em Pedidos, abra o detalhe, marque como enviado e depois como entregue.
5. Na loja parceira (`:4100`), clique em **Criar pedido de teste** e pague no gateway. Em até 2 s, a loja parceira mostra o webhook `pedido.pago` com assinatura "válida".
6. Na loja parceira, clique em **Simular fora do ar** e marque o pedido dela como enviado no admin. Em Parceiros › Webhooks, as tentativas e o erro "HTTP 503" aparecem. Volte a loja ao ar e confira que o próximo reenvio fica "Entregue".
7. Em Parceiros, cadastre um parceiro e confira que a chave aparece uma vez, com o botão de copiar.

Pare os servidores.

- [ ] **Step 9: Commit**

```bash
git add portal
git commit -m "feat(portal): área da coordenação com painel, pedidos, produtos e parceiros" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 15: PWA, comando único, README e verificação final

**Files:**
- Create: `portal/scripts/gerar-icones.mjs`, `portal/public/icone-192.png`, `portal/public/icone-512.png` (gerados pelo script)
- Modify: `portal/vite.config.ts`, `portal/package.json` (vite-plugin-pwa), `package.json` (scripts da raiz), `.gitignore`
- Create: `.env.example`, `README.md`

**Interfaces:**
- Consumes: todos os pacotes anteriores.
- Produces:
  - `npm run dev`, que sobe os 4 serviços;
  - `npm test`, `npm run typecheck`, `npm run build` e `npm run reset`;
  - o portal instalável como PWA (no build);
  - o README para quem for corrigir.

- [ ] **Step 1: Ícones do PWA**

`portal/scripts/gerar-icones.mjs`:
```js
// Gera os ícones PNG do PWA (192 e 512 px) sem dependências:
// desenha um coração creme sobre fundo terracota e codifica o PNG com zlib.
import fs from 'node:fs';
import zlib from 'node:zlib';

const TERRACOTA = [0xb5, 0x52, 0x3b];
const CREME = [0xfb, 0xf6, 0xee];

const TABELA_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = TABELA_CRC[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function bloco(tipo, dados) {
  const tamanho = Buffer.alloc(4);
  tamanho.writeUInt32BE(dados.length);
  const corpo = Buffer.concat([Buffer.from(tipo, 'ascii'), dados]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(corpo));
  return Buffer.concat([tamanho, corpo, crc]);
}

// Curva do coração: (x² + y² − 1)³ − x²·y³ ≤ 0
function dentroDoCoracao(x, y) {
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y <= 0;
}

function gerarPng(tamanho) {
  const linhas = [];
  for (let py = 0; py < tamanho; py++) {
    const linha = Buffer.alloc(1 + tamanho * 3); // primeiro byte = filtro 0 (nenhum)
    for (let px = 0; px < tamanho; px++) {
      const x = ((px + 0.5) / tamanho - 0.5) * 3.2;
      const y = (0.5 - (py + 0.5) / tamanho) * 3.2 + 0.15;
      linha.set(dentroDoCoracao(x, y) ? CREME : TERRACOTA, 1 + px * 3);
    }
    linhas.push(linha);
  }
  const cabecalho = Buffer.alloc(13);
  cabecalho.writeUInt32BE(tamanho, 0);
  cabecalho.writeUInt32BE(tamanho, 4);
  cabecalho[8] = 8; // 8 bits por canal
  cabecalho[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloco('IHDR', cabecalho),
    bloco('IDAT', zlib.deflateSync(Buffer.concat(linhas))),
    bloco('IEND', Buffer.alloc(0)),
  ]);
}

for (const tamanho of [192, 512]) {
  fs.writeFileSync(new URL(`../public/icone-${tamanho}.png`, import.meta.url), gerarPng(tamanho));
  console.log(`public/icone-${tamanho}.png gerado`);
}
```

Run: `node portal/scripts/gerar-icones.mjs`
Expected: os dois arquivos PNG são criados. Abra `portal/public/icone-512.png` (com a ferramenta Read) e confira o coração creme sobre fundo terracota.

- [ ] **Step 2: Configurar o PWA**

Em `portal/package.json`, adicione `"vite-plugin-pwa": "^2.0.0"` em `devDependencies` e o script `"icones": "node scripts/gerar-icones.mjs"`. Run: `npm install`.

Substitua `portal/vite.config.ts` por:
```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // O .env (opcional) fica na raiz do repositório, junto com o dos outros serviços.
  envDir: '..',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icone.svg'],
      manifest: {
        name: 'Loja Solidária Mãos da Vila',
        short_name: 'Mãos da Vila',
        description: 'Artesanato da Cooperativa de Artesãs Mãos da Vila, com pagamento por PIX.',
        lang: 'pt-BR',
        start_url: '/',
        display: 'standalone',
        background_color: '#fbf6ee',
        theme_color: '#b5523b',
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
```

Run: `npm run build -w @loja/portal`
Expected: o build gera `portal/dist/manifest.webmanifest` e `portal/dist/sw.js`.

- [ ] **Step 3: Comando único na raiz e arquivos de configuração**

Em `package.json` (raiz), substitua o bloco `scripts` por:
```json
  "scripts": {
    "dev": "concurrently --kill-others-on-fail --names api,portal,gateway,parceira --prefix-colors blue,magenta,green,yellow \"npm run dev -w @loja/api\" \"npm run dev -w @loja/portal\" \"npm run dev -w @loja/gateway-pix\" \"npm run dev -w @loja/loja-parceira\"",
    "test": "npm run test --workspaces --if-present",
    "typecheck": "npm run typecheck --workspaces --if-present",
    "build": "npm run build -w @loja/portal",
    "reset": "npm run reset -w @loja/api"
  },
```

Acrescente ao `.gitignore`:
```
dev-dist/
```

`.env.example`:
```
# Opcional: copie este arquivo para ".env" só se quiser mudar algo.
# Sem .env, o projeto usa exatamente estes valores padrão.

# Portas
PORTA_API=3000
PORTA_GATEWAY=4000
PORTA_LOJA_PARCEIRA=4100

# API
JWT_SEGREDO=dev-jwt-segredo-troque-em-producao
URL_PUBLICA_API=http://localhost:3000
ORIGENS_PORTAL=http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173
GATEWAY_URL=http://localhost:4000

# Login de teste da coordenação (criado na primeira execução da API)
ADMIN_EMAIL=admin@maosdavila.test
ADMIN_SENHA=artesanato123

# Segredos compartilhados entre a API e o gateway PIX simulado
GATEWAY_TOKEN=dev-gateway-token
GATEWAY_WEBHOOK_SEGREDO=dev-gateway-webhook-segredo

# Loja parceira de demonstração (Café Raízes)
PARCEIRO_DEMO_API_KEY=ls_demo_cafe_raizes_123456
PARCEIRO_DEMO_WEBHOOK_SEGREDO=dev-cafe-raizes-segredo
PARCEIRO_DEMO_WEBHOOK_URL=http://localhost:4100/webhooks

# Portal: endereços que o navegador usa
VITE_API_URL=http://localhost:3000/api/v1
VITE_GATEWAY_URL=http://localhost:4000
```

- [ ] **Step 4: README**

`README.md`:
````markdown
# Loja Solidária Mãos da Vila

**Projeto de Extensão V:** Plataformas Digitais e Governança de Serviços de TI para Entidades Comunitárias.

Este repositório contém dois entregáveis do grupo:

| Entregável | Pasta |
|---|---|
| **1. Plataforma/Portal de Negócios Digitais** (aplicação web e móvel) | [`portal/`](portal) |
| **3. Módulo de Integração** (APIs e Web Services) | [`api/`](api), com os sistemas externos simulados em [`simuladores/`](simuladores) |

> A entidade é **fictícia** e os pagamentos são **simulados**. Nenhum dinheiro de verdade é movimentado.

## A entidade

A **Cooperativa de Artesãs Mãos da Vila** (bairro Vila Esperança, desde 2018) reúne 22 artesãs que produzem crochê, bordado, cerâmica, bolsas de tecido reaproveitado e sabonetes artesanais.

Antes, a cooperativa vendia só na feira de sábado e pelo WhatsApp, controlava pedidos e estoque num caderno e conferia cada PIX na mão. A **Loja Solidária** leva a cooperativa para a internet:

- uma loja online com pagamento por PIX, confirmado automaticamente;
- doação opcional no checkout, e 10% de cada venda vão para o fundo da cooperativa;
- uma API para que lojas parceiras (por exemplo, o *Café Raízes*) revendam os produtos.

## Arquitetura

```mermaid
flowchart LR
  C["Cliente e coordenação<br/>(navegador ou celular)"] -->|HTTP| P["Portal React<br/>:5173"]
  P -->|"REST /api/v1"| A["API Node.js + Express<br/>:3000 · SQLite"]
  A -->|"POST /cobrancas"| G["Gateway PIX simulado<br/>:4000"]
  G -->|"webhook assinado (HMAC)"| A
  L["Loja parceira simulada<br/>Café Raízes · :4100"] -->|"X-API-Key"| A
  A -->|"webhooks assinados + reenvio"| L
```

| Serviço | Pasta | Papel |
|---|---|---|
| Portal | `portal/` | Loja (vitrine, carrinho, checkout, PIX, acompanhamento) e área da coordenação. React + Vite, instalável no celular (PWA). |
| API | `api/` | Regras de negócio, banco SQLite, autenticação, integração com o gateway e com os parceiros. Documentação Swagger em `/docs`. |
| Gateway PIX | `simuladores/gateway-pix/` | Banco falso: cria cobranças, tem um botão "Pagar" e avisa a API por webhook assinado. |
| Loja parceira | `simuladores/loja-parceira/` | Sistema falso de uma loja parceira: consulta o catálogo, cria pedidos e recebe avisos. |
| Código comum | `pacotes/comum/` | Assinatura HMAC dos webhooks e utilitários usados por todos. |

## Como rodar

**Requisito:** [Node.js](https://nodejs.org) **22.22 ou mais novo** (recomendado: 24 LTS). Não é preciso instalar banco de dados nem mais nada: o SQLite já vem dentro do Node.

```bash
npm install
npm run dev
```

O `npm run dev` sobe os quatro serviços de uma vez:

| O quê | Endereço |
|---|---|
| **Loja (portal)** | http://localhost:5173 |
| **Área da coordenação** | http://localhost:5173/admin |
| **API: documentação Swagger** | http://localhost:3000/docs |
| Gateway PIX simulado | http://localhost:4000 |
| Loja parceira simulada | http://localhost:4100 |

**Login de teste da coordenação:** `admin@maosdavila.test` / `artesanato123`

Na primeira execução, a API cria o banco (`api/dados/loja.db`) com 15 produtos, o login da coordenação e a loja parceira de demonstração.

## Roteiro de teste (cerca de 10 minutos)

1. **Comprar:** abra http://localhost:5173, escolha produtos, vá ao carrinho e finalize a compra preenchendo seus dados. Se quiser, escolha uma doação.
2. **Pagar:** a tela mostra o QR Code e o "PIX copia e cola". Clique em **Abrir simulador de pagamento** e, no simulador, em **Pagar**.
3. **Ver a confirmação automática:** volte para a loja. Em até 3 segundos, a tela muda para **Pagamento confirmado**. Isso acontece porque o gateway avisou a API por webhook, sem ninguém conferir comprovante.
4. **Acompanhar:** em *Meu pedido*, digite o código (ex.: `LS-7F3K2`) e veja a linha do tempo.
5. **Coordenação:** entre em http://localhost:5173/admin. Veja o painel (vendas, doações, fundo de 10% e estoque baixo) e, em *Pedidos*, marque o pedido como enviado e depois como entregue.
6. **Integração com parceiro:** abra a loja parceira (http://localhost:4100) e clique em **Criar pedido de teste**. Pague esse pedido no gateway (http://localhost:4000). Em até 2 segundos, a loja parceira mostra o webhook `pedido.pago` com a assinatura **válida**.
7. **Resiliência:** na loja parceira, clique em **Simular fora do ar**. No admin, marque o pedido dela como enviado. Em *Admin › Parceiros › Webhooks enviados*, as tentativas falham com HTTP 503 e são refeitas depois de 5 s, 15 s, 45 s… Volte a loja ao ar e veja o aviso ser entregue. Depois de 5 falhas, aparece o botão **Reenviar**.
8. **API direto:** em http://localhost:3000/docs dá para testar todas as rotas pelo navegador (botão *Authorize* para o token JWT ou para a chave de API).

Para voltar os dados ao estado inicial, pare o `npm run dev` e rode `npm run reset`.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Sobe portal, API, gateway e loja parceira |
| `npm test` | Roda todos os testes automatizados (API, gateway, assinatura, portal) |
| `npm run typecheck` | Confere os tipos TypeScript de todos os pacotes |
| `npm run build` | Gera a versão de produção do portal (`portal/dist`), com PWA |
| `npm run reset` | Apaga o banco; ele é recriado com os dados de exemplo no próximo `dev` |

Para instalar o portal como aplicativo no celular ou no computador: `npm run build`, depois `npm run preview -w @loja/portal` (com a API rodando) e use **Instalar app** no navegador.

## Módulo de Integração (API)

A API é REST/JSON, versionada em `/api/v1`, e está documentada no Swagger (`/docs`). Ela tem três tipos de cliente:

| Cliente | Autenticação | Exemplos de rota |
|---|---|---|
| Portal (público) | nenhuma | `GET /produtos`, `POST /pedidos`, `GET /pedidos/{codigo}` |
| Coordenação | JWT (`POST /auth/login`) | `/admin/produtos`, `/admin/pedidos/{id}/status`, `/admin/resumo`, `/admin/parceiros`, `/admin/webhooks` |
| Lojas parceiras | header `X-API-Key` | `GET /parceiros/catalogo`, `POST /parceiros/pedidos`, `GET /parceiros/pedidos/{codigo}` |

**Como a troca de dados distribuída fica segura e confiável:**

- **Webhooks assinados (HMAC-SHA256)** nos dois sentidos (gateway → API e API → parceiro), no header `X-Assinatura: t=<timestamp>,v1=<assinatura>`. Mensagens adulteradas ou com mais de 5 minutos são recusadas.
- **Idempotência:** com o header `Idempotency-Key`, repetir o mesmo pedido (clique duplo, rede instável) devolve o pedido original em vez de criar outro. Para parceiros, o header é obrigatório.
- **Fila de saída (outbox) com reenvio:** os avisos aos parceiros são gravados numa tabela e enviados por um worker. Se o parceiro falhar, o worker tenta de novo depois de 5 s, 15 s, 45 s e 2 min. Depois disso, o aviso fica como "falhou" e pode ser reenviado pelo admin.
- **Timeouts** de 5 s nas chamadas externas. Se o gateway cair, o pedido não é criado e o estoque não fica preso.
- **Rastreio:** toda resposta traz um `X-Request-Id`, repassado ao gateway e registrado nos logs.
- **Chaves de API** guardadas só como hash. **Senhas** com `scrypt`. **Limite de requisições** no login (5/min) e para parceiros (60/min).
- **Preços calculados no servidor:** alterar o preço no navegador não muda o valor cobrado.

Exemplo de pedido feito por um parceiro:

```bash
curl -X POST http://localhost:3000/api/v1/parceiros/pedidos \
  -H "Content-Type: application/json" \
  -H "X-API-Key: ls_demo_cafe_raizes_123456" \
  -H "Idempotency-Key: pedido-cafe-0001" \
  -d '{"cliente":{"nome":"Ana","email":"ana@exemplo.test","telefone":"11999990000","endereco":"Rua A, 10"},"itens":[{"produto_id":7,"quantidade":1}]}'
```

## Como o projeto atende cada disciplina

| Disciplina | Onde aparece no projeto |
|---|---|
| **Negócios Digitais** | Loja online (e-commerce social), PIX, doação no checkout, fundo de 10%, canal de revenda com parceiros e painel de vendas e doações |
| **Sistemas Distribuídos** | API REST versionada, integração com gateway e parceiros por HTTP, webhooks assinados, idempotência, fila com reenvio e espera crescente, timeouts e rastreio por `X-Request-Id` |
| **Gestão de Serviços de TI** | Health check (`/health`) para monitoramento, log de webhooks com reenvio manual, mensagens de erro padronizadas, `reset` para restaurar o serviço. Serve de base para o catálogo e os SLAs do Manual de Governança |
| **Tópicos Avançados em Programação** | TypeScript de ponta a ponta, React 19, Express 5, validação com Zod, testes automatizados (Vitest e Supertest, inclusive um teste de ponta a ponta com os 3 sistemas conversando por HTTP) e documentação OpenAPI |

## Estrutura de pastas

```
api/                    Módulo de Integração
  openapi.yaml          documentação da API (Swagger)
  src/rotas/            rotas públicas, admin, parceiros e webhooks
  src/pedidos/          criação, transições de status e resumo
  src/webhooks/fila.ts  fila de saída com reenvio (outbox)
  src/db/               esquema SQLite e dados de exemplo
  test/                 testes automatizados (inclui ponta a ponta)
portal/                 Plataforma de Negócios Digitais (React)
  src/paginas/          loja: início, vitrine, produto, carrinho, checkout, pagamento, acompanhar
  src/admin/            área da coordenação
simuladores/
  gateway-pix/          banco/gateway PIX falso
  loja-parceira/        sistema falso do Café Raízes
pacotes/comum/          assinatura HMAC e utilitários compartilhados
docs/especificacao.md   especificação e decisões de projeto
```

## Configuração

Funciona sem configuração nenhuma. Para mudar portas, segredos ou o login de teste, copie `.env.example` para `.env` e edite.

## Limitações conhecidas

- O pagamento é simulado. Para usar um provedor real, basta trocar a implementação da interface `Gateway` (`api/src/gateway/gateway.ts`).
- O SQLite local atende ao volume da cooperativa. Para vários servidores, seria preciso trocar por um banco como o PostgreSQL.
- Não há envio de e-mails nem cálculo de frete: a entrega é combinada pela cooperativa.
````

- [ ] **Step 5: Verificação completa**

Rode, a partir de uma instalação limpa:

```bash
git clone . "$SCRATCH/loja-clone" && cd "$SCRATCH/loja-clone" && npm install && npm test && npm run typecheck && npm run build
```
(use o diretório de scratchpad da sessão em `$SCRATCH`.)
Expected: a instalação funciona, todos os testes passam, o typecheck não acusa erros e o build sai sem erros. Corrija qualquer erro de tipo que aparecer no typecheck e faça um commit separado com essas correções.

Depois, no repositório, rode `npm run dev` em background e faça o **roteiro de teste do README inteiro** no navegador (Browser pane), passos 1 a 8. Repita os passos 1 a 3 em largura de celular (375 px) e confira que não há rolagem horizontal. Pare os servidores ao final.

- [ ] **Step 6: Commit**

```bash
git add .
git commit -m "feat: PWA, comando único para subir tudo e README para avaliação" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
