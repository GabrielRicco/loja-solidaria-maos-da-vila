import { Router } from 'express';
import { z } from 'zod';
import { verificarAssinatura } from '@loja/comum';
import type { Contexto } from '../app.ts';
import { ErroApi } from '../erros.ts';
import { confirmarPagamento } from '../pedidos/transicoes.ts';
import { validar } from '../validacao.ts';

const esquemaWebhookPagamento = z.object({
  evento: z.literal('cobranca.paga'),
  cobranca_id: z.string().min(1).max(100),
  valor_centavos: z.number().int().positive().optional(),
});

export function rotasWebhooks(ctx: Contexto): Router {
  const r = Router();

  r.post('/webhooks/pagamentos', (req, res) => {
    // A assinatura é conferida sobre o corpo BRUTO, exatamente como o gateway enviou.
    if (!verificarAssinatura(ctx.config.gatewayWebhookSegredo, req.corpoBruto ?? '', req.header('x-assinatura'))) {
      throw new ErroApi(401, 'ASSINATURA_INVALIDA', 'Assinatura do webhook inválida ou expirada.');
    }
    const dados = validar(esquemaWebhookPagamento, req.body);
    const { pedido, alterado } = confirmarPagamento(ctx.db, dados.cobranca_id, dados.valor_centavos);
    res.json({ recebido: true, codigo: pedido.codigo, status: pedido.status, alterado });
  });

  return r;
}
