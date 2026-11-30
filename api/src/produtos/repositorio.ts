import type { SQLInputValue } from 'node:sqlite';
import { agoraIso, todos, um, type Banco } from '../db/banco.ts';

export const CATEGORIAS = ['croche', 'bordado', 'ceramica', 'bolsas', 'sabonetes'] as const;
export type Categoria = (typeof CATEGORIAS)[number];

export type Produto = {
  id: number;
  nome: string;
  descricao: string;
  categoria: Categoria;
  artesa: string;
  preco_centavos: number;
  estoque: number;
  ativo: boolean;
  criado_em: string;
  atualizado_em: string;
};
export type DadosProduto = Omit<Produto, 'id' | 'criado_em' | 'atualizado_em'>;
type LinhaProduto = Omit<Produto, 'ativo'> & { ativo: number };

const paraProduto = (linha: LinhaProduto): Produto => ({ ...linha, ativo: linha.ativo === 1 });

export type FiltroProdutos = {
  busca?: string;
  categoria?: Categoria;
  incluirInativos?: boolean;
  somenteComEstoque?: boolean;
};

export function listarProdutos(db: Banco, filtro: FiltroProdutos = {}): Produto[] {
  const condicoes: string[] = [];
  const params: SQLInputValue[] = [];
  if (!filtro.incluirInativos) condicoes.push('ativo = 1');
  if (filtro.somenteComEstoque) condicoes.push('estoque > 0');
  if (filtro.categoria) {
    condicoes.push('categoria = ?');
    params.push(filtro.categoria);
  }
  if (filtro.busca) {
    condicoes.push('(nome LIKE ? OR descricao LIKE ? OR artesa LIKE ?)');
    const termo = `%${filtro.busca}%`;
    params.push(termo, termo, termo);
  }
  const where = condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : '';
  return todos<LinhaProduto>(db, `SELECT * FROM produtos ${where} ORDER BY id`, ...params).map(paraProduto);
}

export function buscarProduto(db: Banco, id: number): Produto | undefined {
  const linha = um<LinhaProduto>(db, 'SELECT * FROM produtos WHERE id = ?', id);
  return linha && paraProduto(linha);
}

export function criarProduto(db: Banco, dados: DadosProduto): Produto {
  const agora = agoraIso();
  const resultado = db
    .prepare(
      `INSERT INTO produtos (nome, descricao, categoria, artesa, preco_centavos, estoque, ativo, criado_em, atualizado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(dados.nome, dados.descricao, dados.categoria, dados.artesa, dados.preco_centavos, dados.estoque, dados.ativo ? 1 : 0, agora, agora);
  return buscarProduto(db, Number(resultado.lastInsertRowid))!;
}

export function atualizarProduto(db: Banco, id: number, dados: DadosProduto): Produto | undefined {
  const resultado = db
    .prepare(
      `UPDATE produtos SET nome = ?, descricao = ?, categoria = ?, artesa = ?, preco_centavos = ?, estoque = ?, ativo = ?, atualizado_em = ?
       WHERE id = ?`,
    )
    .run(dados.nome, dados.descricao, dados.categoria, dados.artesa, dados.preco_centavos, dados.estoque, dados.ativo ? 1 : 0, agoraIso(), id);
  return resultado.changes > 0 ? buscarProduto(db, id) : undefined;
}
