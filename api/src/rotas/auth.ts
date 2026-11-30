import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { Contexto } from '../app.ts';
import { um } from '../db/banco.ts';
import { ErroApi } from '../erros.ts';
import { emitirToken } from '../seguranca/jwt.ts';
import { conferirSenha } from '../seguranca/senha.ts';
import { validar } from '../validacao.ts';

const esquemaLogin = z.object({ email: z.email(), senha: z.string().min(1).max(200) });

export function rotasAuth(ctx: Contexto): Router {
  const r = Router();
  const limitador = rateLimit({
    windowMs: 60_000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new ErroApi(429, 'MUITAS_REQUISICOES', 'Muitas tentativas de login. Aguarde um minuto.')),
  });

  r.post('/auth/login', limitador, async (req, res) => {
    const { email, senha } = validar(esquemaLogin, req.body);
    const admin = um<{ id: number; nome: string; email: string; senha_hash: string }>(
      ctx.db,
      'SELECT id, nome, email, senha_hash FROM admins WHERE email = ?',
      email.toLowerCase(),
    );
    if (!admin || !conferirSenha(senha, admin.senha_hash)) {
      throw new ErroApi(401, 'NAO_AUTENTICADO', 'E-mail ou senha incorretos.');
    }
    const token = await emitirToken({ id: admin.id, nome: admin.nome, email: admin.email }, ctx.config.jwtSegredo);
    res.json({ token, admin: { nome: admin.nome, email: admin.email } });
  });

  return r;
}
