import { CATEGORIAS, type Categoria, type Produto } from '../api/tipos.ts';

export type ItemCarrinho = {
  produto_id: number;
  nome: string;
  categoria: Categoria;
  preco_centavos: number;
  estoque: number;
  quantidade: number;
};

/** O mesmo limite por item que a API aceita. */
export const MAX_POR_ITEM = 20;
const limite = (estoque: number) => Math.min(estoque, MAX_POR_ITEM);

export function adicionarItem(itens: ItemCarrinho[], produto: Produto, quantidade: number): ItemCarrinho[] {
  const existente = itens.find((i) => i.produto_id === produto.id);
  if (existente) {
    return itens.map((i) =>
      i.produto_id === produto.id
        ? { ...i, preco_centavos: produto.preco_centavos, estoque: produto.estoque, quantidade: Math.min(i.quantidade + quantidade, limite(produto.estoque)) }
        : i,
    );
  }
  const novo: ItemCarrinho = {
    produto_id: produto.id,
    nome: produto.nome,
    categoria: produto.categoria,
    preco_centavos: produto.preco_centavos,
    estoque: produto.estoque,
    quantidade: Math.min(quantidade, limite(produto.estoque)),
  };
  return novo.quantidade > 0 ? [...itens, novo] : itens;
}

export const removerItem = (itens: ItemCarrinho[], produtoId: number): ItemCarrinho[] =>
  itens.filter((i) => i.produto_id !== produtoId);

export function alterarQuantidade(itens: ItemCarrinho[], produtoId: number, quantidade: number): ItemCarrinho[] {
  if (quantidade <= 0) return removerItem(itens, produtoId);
  return itens.map((i) => (i.produto_id === produtoId ? { ...i, quantidade: Math.min(quantidade, limite(i.estoque)) } : i));
}

export const calcularSubtotal = (itens: ItemCarrinho[]): number => itens.reduce((soma, i) => soma + i.preco_centavos * i.quantidade, 0);

export const contarItens = (itens: ItemCarrinho[]): number => itens.reduce((soma, i) => soma + i.quantidade, 0);

const ehItemValido = (i: unknown): i is ItemCarrinho => {
  if (typeof i !== 'object' || i === null) return false;
  const item = i as Record<string, unknown>;
  const { produto_id, nome, categoria, preco_centavos, estoque, quantidade } = item;
  return (
    Number.isInteger(produto_id) &&
    (produto_id as number) > 0 &&
    typeof nome === 'string' &&
    Number.isInteger(preco_centavos) &&
    (preco_centavos as number) > 0 &&
    CATEGORIAS.some((c) => c.valor === categoria) &&
    Number.isInteger(estoque) &&
    (estoque as number) >= 1 &&
    Number.isInteger(quantidade) &&
    (quantidade as number) >= 1 &&
    (quantidade as number) <= limite(estoque as number)
  );
};

/** Lê o carrinho salvo no navegador, descartando qualquer coisa malformada. */
export function lerCarrinhoSalvo(texto: string | null): ItemCarrinho[] {
  try {
    const dados: unknown = JSON.parse(texto ?? '[]');
    return Array.isArray(dados) ? dados.filter(ehItemValido) : [];
  } catch {
    return [];
  }
}
