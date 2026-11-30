import type { Request } from 'express';
import { z } from 'zod';
import { ErroApi } from './erros.ts';

// Mensagens de validação do Zod em português.
z.config(z.locales.pt());

/** Valida `dados` com o esquema Zod; lança ErroApi 400 com a lista de campos inválidos. */
export function validar<T extends z.ZodType>(esquema: T, dados: unknown): z.output<T> {
  const resultado = esquema.safeParse(dados);
  if (!resultado.success) {
    throw new ErroApi(
      400,
      'VALIDACAO',
      'Alguns dados enviados são inválidos.',
      resultado.error.issues.map((i) => ({ campo: i.path.join('.'), mensagem: i.message })),
    );
  }
  return resultado.data;
}

/** Converte o parâmetro de rota em id numérico positivo, ou lança 400. */
export function lerId(valor: unknown): number {
  const id = Number(valor);
  if (!Number.isInteger(id) || id <= 0) throw new ErroApi(400, 'VALIDACAO', 'Identificador inválido.');
  return id;
}

/** Lê o header Idempotency-Key (1 a 100 caracteres). */
export function lerChaveIdempotencia(req: Request, obrigatoria: boolean): string | null {
  const chave = req.header('idempotency-key')?.trim();
  if (!chave) {
    if (obrigatoria) throw new ErroApi(400, 'VALIDACAO', 'O header Idempotency-Key é obrigatório.');
    return null;
  }
  if (chave.length > 100) throw new ErroApi(400, 'VALIDACAO', 'O header Idempotency-Key aceita no máximo 100 caracteres.');
  return chave;
}
