import { describe, it, expect } from 'vitest';
import type { Produto } from '../src/api/tipos.ts';
import {
  adicionarItem,
  alterarQuantidade,
  calcularSubtotal,
  contarItens,
  lerCarrinhoSalvo,
  removerItem,
} from '../src/carrinho/logica.ts';

const produto = (id: number, preco: number, estoque: number): Produto => ({
  id,
  nome: `Produto ${id}`,
  descricao: '',
  categoria: 'croche',
  artesa: 'Artesã',
  preco_centavos: preco,
  estoque,
  ativo: true,
  criado_em: '',
  atualizado_em: '',
});

describe('lógica do carrinho', () => {
  it('adiciona um produto novo e soma quando ele já existe, sem passar do estoque', () => {
    let itens = adicionarItem([], produto(1, 1000, 3), 2);
    expect(itens).toEqual([expect.objectContaining({ produto_id: 1, quantidade: 2, preco_centavos: 1000 })]);
    itens = adicionarItem(itens, produto(1, 1000, 3), 5);
    expect(itens[0].quantidade).toBe(3);
  });

  it('altera a quantidade e remove quando chega a zero', () => {
    const itens = adicionarItem(adicionarItem([], produto(1, 1000, 10), 1), produto(2, 500, 10), 1);
    expect(alterarQuantidade(itens, 1, 4)[0].quantidade).toBe(4);
    expect(alterarQuantidade(itens, 1, 0)).toHaveLength(1);
    expect(removerItem(itens, 2)).toHaveLength(1);
  });

  it('calcula subtotal e quantidade', () => {
    const itens = adicionarItem(adicionarItem([], produto(1, 1000, 10), 2), produto(2, 500, 10), 3);
    expect(calcularSubtotal(itens)).toBe(3500);
    expect(contarItens(itens)).toBe(5);
  });

  it('ignora carrinho salvo corrompido', () => {
    expect(lerCarrinhoSalvo(null)).toEqual([]);
    expect(lerCarrinhoSalvo('{lixo')).toEqual([]);
    expect(lerCarrinhoSalvo('[{"produto_id":"x"}]')).toEqual([]);
    expect(lerCarrinhoSalvo('[{"produto_id":1,"nome":"x","preco_centavos":100,"quantidade":2}]')).toEqual([]);
    expect(
      lerCarrinhoSalvo('[{"produto_id":1,"nome":"x","categoria":"madeira","preco_centavos":100,"estoque":5,"quantidade":2}]'),
    ).toEqual([]);
    expect(
      lerCarrinhoSalvo('[{"produto_id":1,"nome":"x","categoria":"croche","preco_centavos":100,"estoque":5,"quantidade":9}]'),
    ).toEqual([]);
    expect(
      lerCarrinhoSalvo('[{"produto_id":1,"nome":"x","categoria":"croche","preco_centavos":100,"estoque":5,"quantidade":2}]'),
    ).toHaveLength(1);
  });

  it('limita a 20 unidades por item', () => {
    expect(adicionarItem([], produto(1, 1000, 50), 30)[0].quantidade).toBe(20);
  });
});
