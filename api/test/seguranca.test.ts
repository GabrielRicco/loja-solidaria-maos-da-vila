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
    expect(conferirSenha('x', 'scrypt$aa$zz')).toBe(false);
    expect(conferirSenha('x', 'scrypt$aa$')).toBe(false);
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
