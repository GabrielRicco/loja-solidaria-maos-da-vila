import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Produto } from '../api/tipos.ts';
import {
  adicionarItem,
  alterarQuantidade,
  calcularSubtotal,
  contarItens,
  lerCarrinhoSalvo,
  removerItem,
  type ItemCarrinho,
} from './logica.ts';

const CHAVE = 'carrinho-maos-da-vila';

type ValorCarrinho = {
  itens: ItemCarrinho[];
  adicionar: (produto: Produto, quantidade: number) => void;
  alterar: (produtoId: number, quantidade: number) => void;
  remover: (produtoId: number) => void;
  limpar: () => void;
  subtotal: number;
  quantidade: number;
};

const Contexto = createContext<ValorCarrinho | null>(null);

function lerDoNavegador(): ItemCarrinho[] {
  try {
    return lerCarrinhoSalvo(localStorage.getItem(CHAVE));
  } catch {
    return [];
  }
}

export function ProvedorCarrinho({ children }: { children: ReactNode }) {
  const [itens, setItens] = useState<ItemCarrinho[]>(lerDoNavegador);

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(itens));
    } catch {
      // Sem armazenamento (ex.: aba anônima bloqueada): o carrinho vale só enquanto a aba estiver aberta.
    }
  }, [itens]);

  const valor = useMemo<ValorCarrinho>(
    () => ({
      itens,
      adicionar: (produto, quantidade) => setItens((atual) => adicionarItem(atual, produto, quantidade)),
      alterar: (produtoId, quantidade) => setItens((atual) => alterarQuantidade(atual, produtoId, quantidade)),
      remover: (produtoId) => setItens((atual) => removerItem(atual, produtoId)),
      limpar: () => setItens([]),
      subtotal: calcularSubtotal(itens),
      quantidade: contarItens(itens),
    }),
    [itens],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useCarrinho(): ValorCarrinho {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useCarrinho precisa estar dentro de <ProvedorCarrinho>.');
  return valor;
}
