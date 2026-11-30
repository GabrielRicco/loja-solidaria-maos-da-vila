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
