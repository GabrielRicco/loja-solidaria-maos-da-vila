import type { RequestHandler } from 'express';
import { ErroApi } from '../erros.ts';
import { verificarToken } from '../seguranca/jwt.ts';

export function autenticarAdmin(segredo: string): RequestHandler {
  return async (req, _res, next) => {
    const [tipo, token] = (req.header('authorization') ?? '').split(' ');
    if (tipo !== 'Bearer' || !token) throw new ErroApi(401, 'NAO_AUTENTICADO', 'Faça login para continuar.');
    try {
      req.admin = await verificarToken(token, segredo);
    } catch {
      throw new ErroApi(401, 'NAO_AUTENTICADO', 'Sessão inválida ou expirada. Faça login novamente.');
    }
    next();
  };
}
