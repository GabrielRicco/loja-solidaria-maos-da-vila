import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Carrega o .env da raiz do repositório, se existir. Variáveis já definidas não são sobrescritas. */
export function carregarEnvRaiz(): void {
  const arquivo = fileURLToPath(new URL('../../../.env', import.meta.url));
  if (fs.existsSync(arquivo)) process.loadEnvFile(arquivo);
}
