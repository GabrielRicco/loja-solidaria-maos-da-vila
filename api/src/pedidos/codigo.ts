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
