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
