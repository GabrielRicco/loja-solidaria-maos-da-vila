import { Router } from 'express';
import { z } from 'zod';
import type { Contexto } from '../app.ts';
import { agoraIso, todos } from '../db/banco.ts';
import { naoEncontrado } from '../erros.ts';
import { gerarChaveApi, gerarSegredoWebhook } from '../seguranca/chaves.ts';
import { lerId, validar } from '../validacao.ts';
import { listarWebhooks, reenviarWebhook, STATUS_WEBHOOK } from '../webhooks/fila.ts';

const esquemaParceiro = z.object({
  nome: z.string().trim().min(2).max(100),
  webhook_url: z.url().refine((url) => /^https?:\/\//.test(url), { message: 'Use uma URL http ou https.' }),
});

const esquemaFiltroWebhooks = z.object({ status: z.enum(STATUS_WEBHOOK).optional() });

type LinhaParceiro = { id: number; nome: string; api_key_prefixo: string; webhook_url: string; ativo: number; criado_em: string };

/** Montado no router /admin (já autenticado). */
export function rotasAdminParceiros(ctx: Contexto): Router {
  const r = Router();
  const { db } = ctx;

  r.get('/parceiros', (_req, res) => {
    const parceiros = todos<LinhaParceiro>(db, 'SELECT id, nome, api_key_prefixo, webhook_url, ativo, criado_em FROM parceiros ORDER BY id');
    res.json(parceiros.map((p) => ({ ...p, ativo: p.ativo === 1 })));
  });

  r.post('/parceiros', (req, res) => {
    const dados = validar(esquemaParceiro, req.body);
    const { chave, hash, prefixo } = gerarChaveApi();
    const segredo = gerarSegredoWebhook();
    const resultado = db
      .prepare(
        `INSERT INTO parceiros (nome, api_key_hash, api_key_prefixo, webhook_url, webhook_segredo, ativo, criado_em)
         VALUES (?, ?, ?, ?, ?, 1, ?)`,
      )
      .run(dados.nome, hash, prefixo, dados.webhook_url, segredo, agoraIso());
    res.status(201).json({
      id: Number(resultado.lastInsertRowid),
      nome: dados.nome,
      webhook_url: dados.webhook_url,
      ativo: true,
      api_key: chave,
      webhook_segredo: segredo,
      aviso: 'Guarde a chave de API e o segredo do webhook agora: eles não serão exibidos novamente.',
    });
  });

  r.delete('/parceiros/:id', (req, res) => {
    const resultado = db.prepare('UPDATE parceiros SET ativo = 0 WHERE id = ?').run(lerId(req.params.id));
    if (resultado.changes === 0) throw naoEncontrado('Parceiro');
    res.status(204).end();
  });

  r.get('/webhooks', (req, res) => {
    const { status } = validar(esquemaFiltroWebhooks, req.query);
    res.json(listarWebhooks(db, status));
  });

  r.post('/webhooks/:id/reenviar', (req, res) => {
    res.json(reenviarWebhook(db, lerId(req.params.id)));
  });

  return r;
}
