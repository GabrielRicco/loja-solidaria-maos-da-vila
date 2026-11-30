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
