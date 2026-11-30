import { z } from 'zod';
import { CATEGORIAS } from './repositorio.ts';

export const esquemaProduto = z.object({
  nome: z.string().trim().min(2).max(100),
  descricao: z.string().trim().max(1000).default(''),
  categoria: z.enum(CATEGORIAS),
  artesa: z.string().trim().min(2).max(100),
  preco_centavos: z.number().int().positive().max(1_000_000),
  estoque: z.number().int().min(0).max(10_000),
  ativo: z.boolean().default(true),
});

export const esquemaFiltroProdutos = z.object({
  busca: z.string().trim().max(100).optional(),
  categoria: z.enum(CATEGORIAS).optional(),
});
