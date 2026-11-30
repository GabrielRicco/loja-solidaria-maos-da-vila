import fs from 'node:fs';
import { carregarEnvRaiz } from '@loja/comum';
import { lerConfig } from './config.ts';

carregarEnvRaiz();
const { caminhoBanco } = lerConfig();
for (const arquivo of [caminhoBanco, `${caminhoBanco}-wal`, `${caminhoBanco}-shm`]) {
  fs.rmSync(arquivo, { force: true });
}
console.log(`Banco apagado (${caminhoBanco}). Ele será recriado com os dados de exemplo quando a API iniciar.`);
