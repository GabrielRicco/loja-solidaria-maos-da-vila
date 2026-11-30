import { z } from 'zod';

export const esquemaCliente = z.object({
  nome: z.string().trim().min(2).max(100),
  email: z.email().max(150),
  telefone: z.string().trim().min(8).max(20),
  endereco: z.string().trim().min(5).max(300),
});

export const esquemaItens = z
  .array(
    z.object({
      produto_id: z.number().int().positive(),
      quantidade: z.number().int().min(1).max(20),
    }),
  )
  .min(1)
  .max(30)
  .refine((itens) => new Set(itens.map((i) => i.produto_id)).size === itens.length, {
    message: 'O mesmo produto aparece mais de uma vez no pedido.',
  });

export const esquemaPedidoPortal = z.object({
  cliente: esquemaCliente,
  itens: esquemaItens,
  doacao_centavos: z.number().int().min(0).max(100_000).default(0),
});

/** Parceiros não enviam doação. */
export const esquemaPedidoParceiro = z.object({ cliente: esquemaCliente, itens: esquemaItens });

export type EntradaPedido = z.output<typeof esquemaPedidoPortal>;
