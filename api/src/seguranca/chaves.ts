import { createHash, randomBytes } from 'node:crypto';

/** O banco guarda só o SHA-256 da chave, nunca a chave em si. */
export const hashChave = (chave: string): string => createHash('sha256').update(chave).digest('hex');

export function gerarChaveApi(): { chave: string; hash: string; prefixo: string } {
  const chave = `ls_${randomBytes(32).toString('base64url')}`;
  return { chave, hash: hashChave(chave), prefixo: chave.slice(0, 10) };
}

export const gerarSegredoWebhook = (): string => `whsec_${randomBytes(32).toString('base64url')}`;
