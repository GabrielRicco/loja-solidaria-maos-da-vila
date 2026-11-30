import type { RequestHandler } from 'express';
import { um, type Banco } from '../db/banco.ts';
import { ErroApi } from '../erros.ts';
import { hashChave } from '../seguranca/chaves.ts';

export function autenticarParceiro(db: Banco): RequestHandler {
  return (req, _res, next) => {
    const chave = req.header('x-api-key');
    if (!chave) throw new ErroApi(401, 'NAO_AUTENTICADO', 'Informe a chave de API no header X-API-Key.');
    const parceiro = um<{ id: number; nome: string; ativo: number }>(
      db,
      'SELECT id, nome, ativo FROM parceiros WHERE api_key_hash = ?',
      hashChave(chave),
    );
    if (!parceiro || parceiro.ativo !== 1) throw new ErroApi(401, 'NAO_AUTENTICADO', 'Chave de API inválida ou desativada.');
    req.parceiro = { id: parceiro.id, nome: parceiro.nome };
    next();
  };
}
