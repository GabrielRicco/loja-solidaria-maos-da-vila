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
  if (!/^[0-9a-f]{32}$/.test(saltHex) || !/^[0-9a-f]{128}$/.test(hashHex)) return false;
  const esperado = Buffer.from(hashHex, 'hex');
  const calculado = scryptSync(senha, Buffer.from(saltHex, 'hex'), esperado.length);
  return timingSafeEqual(calculado, esperado);
}
