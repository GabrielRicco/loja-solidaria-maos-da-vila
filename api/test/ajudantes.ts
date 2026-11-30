import request from 'supertest';
import { lerConfig, type Config } from '../src/config.ts';
import { abrirBanco } from '../src/db/banco.ts';
import { semear } from '../src/db/seed.ts';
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
  semear(db, config);
  const gateway = new GatewayFalso();
  const ctx: Contexto = { config, db, gateway };
  return { config, db, gateway, ctx, app: criarApp(ctx) };
}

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

export async function loginAdmin(app: ReturnType<typeof criarApp>): Promise<string> {
  const res = await request(app).post('/api/v1/auth/login').send({ email: 'admin@maosdavila.test', senha: 'artesanato123' });
  if (res.status !== 200) throw new Error(`login falhou: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.token;
}
