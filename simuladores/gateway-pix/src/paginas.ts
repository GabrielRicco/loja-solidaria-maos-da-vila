import { escaparHtml as esc, formatarDataHora, formatarReais } from '@loja/comum';
import type { Cobranca } from './app.ts';

const CSS = `
  :root { color-scheme: light; --azul: #1d4ed8; --azul-escuro: #1e3a8a; --fundo: #f1f5f9; --texto: #0f172a; --suave: #64748b; --ok: #15803d; --erro: #b91c1c; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; background: var(--fundo); color: var(--texto); }
  header { background: var(--azul-escuro); color: #fff; padding: 14px 16px; }
  header small { opacity: .8; margin-left: 8px; }
  main { max-width: 760px; margin: 24px auto; padding: 0 16px; }
  .cartao { background: #fff; border-radius: 12px; padding: 20px; box-shadow: 0 1px 3px rgba(15,23,42,.12); margin-bottom: 16px; }
  h1 { font-size: 1.3rem; margin: 0 0 12px; }
  .valor { font-size: 2rem; font-weight: 700; margin: 8px 0; }
  .etiqueta { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: .85rem; font-weight: 600; }
  .pendente { background: #fef3c7; color: #92400e; }
  .paga { background: #dcfce7; color: var(--ok); }
  button { background: var(--azul); color: #fff; border: 0; border-radius: 8px; padding: 10px 18px; font-size: 1rem; font-weight: 600; cursor: pointer; }
  button.secundario { background: #e2e8f0; color: var(--texto); }
  table { width: 100%; border-collapse: collapse; font-size: .92rem; }
  th, td { text-align: left; padding: 8px 6px; border-bottom: 1px solid #e2e8f0; vertical-align: middle; }
  .tabela { overflow-x: auto; }
  .suave { color: var(--suave); font-size: .9rem; }
  .ok { color: var(--ok); }
  .erro { color: var(--erro); }
  code { word-break: break-all; font-size: .8rem; background: #f8fafc; padding: 8px; display: block; border-radius: 6px; }
  footer { text-align: center; color: var(--suave); font-size: .8rem; padding: 24px 16px; }
`;

function layout(titulo: string, conteudo: string, atualizar = false): string {
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
${atualizar ? '<meta http-equiv="refresh" content="5">' : ''}<title>${esc(titulo)}</title><style>${CSS}</style></head>
<body><header><strong>Banco Simulado</strong><small>Gateway PIX de testes</small></header>
<main>${conteudo}</main>
<footer>Ambiente de simulação: nenhum dinheiro de verdade é movimentado.</footer></body></html>`;
}

function situacaoWebhook(c: Cobranca): string {
  if (!c.webhook) return '<span class="suave">Loja ainda não avisada</span>';
  if (!c.webhook.erro) return `<span class="ok">Loja avisada (HTTP ${c.webhook.status_http})</span>`;
  return `<span class="erro">${esc(c.webhook.erro)}</span>`;
}

function botao(c: Cobranca, voltar: string): string {
  const destino = encodeURIComponent(voltar);
  if (c.status === 'pendente') {
    return `<form method="post" action="/cobrancas/${esc(c.id)}/pagar?voltar=${destino}"><button>Pagar</button></form>`;
  }
  if (c.webhook?.erro) {
    return `<form method="post" action="/cobrancas/${esc(c.id)}/reenviar-webhook?voltar=${destino}"><button class="secundario">Reenviar webhook</button></form>`;
  }
  return '';
}

export function paginaCobranca(c: Cobranca | undefined): string {
  if (!c) {
    return layout(
      'Cobrança não encontrada',
      `<div class="cartao"><h1>Cobrança não encontrada</h1>
       <p>O simulador guarda as cobranças só na memória. Se ele foi reiniciado, faça um pedido novo no portal.</p>
       <p><a href="/">Ver todas as cobranças</a></p></div>`,
    );
  }
  const paga = c.status === 'paga';
  return layout(
    `Pagar ${c.referencia}`,
    `<div class="cartao">
       <h1>Pagamento PIX</h1>
       <p class="suave">Pedido ${esc(c.referencia)} · Cooperativa Mãos da Vila</p>
       <p class="valor">${formatarReais(c.valor_centavos)}</p>
       <p><span class="etiqueta ${c.status}">${paga ? 'Paga' : 'Aguardando pagamento'}</span></p>
       ${
         paga
           ? `<p>Pago em ${formatarDataHora(c.pago_em)}. ${situacaoWebhook(c)}</p>
              <p class="suave">Pode voltar para a aba da loja: a tela do pedido se atualiza sozinha.</p>`
           : '<p class="suave">Clique em <strong>Pagar</strong> para simular que o cliente pagou o PIX no app do banco.</p>'
       }
       ${botao(c, `/pagar/${c.id}`)}
     </div>
     <div class="cartao"><p class="suave">PIX copia e cola (fictício):</p><code>${esc(c.pix_copia_e_cola)}</code></div>
     <p><a href="/">Ver todas as cobranças</a></p>`,
  );
}

export function paginaLista(cobrancas: Cobranca[]): string {
  const linhas = cobrancas
    .map(
      (c) => `<tr>
        <td><a href="/pagar/${esc(c.id)}">${esc(c.referencia)}</a><br><span class="suave">${esc(c.id)}</span></td>
        <td>${formatarReais(c.valor_centavos)}</td>
        <td><span class="etiqueta ${c.status}">${c.status === 'paga' ? 'Paga' : 'Pendente'}</span></td>
        <td>${situacaoWebhook(c)}</td>
        <td>${botao(c, '/')}</td>
      </tr>`,
    )
    .join('');
  return layout(
    'Gateway PIX simulado',
    `<div class="cartao">
       <h1>Cobranças recebidas</h1>
       <p class="suave">Cada pedido feito na loja cria uma cobrança aqui. Esta página se atualiza a cada 5 segundos.</p>
       ${
         cobrancas.length === 0
           ? '<p>Nenhuma cobrança ainda. Faça um pedido no portal: <a href="http://localhost:5173">http://localhost:5173</a></p>'
           : `<div class="tabela"><table><thead><tr><th>Pedido</th><th>Valor</th><th>Status</th><th>Webhook</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>`
       }
     </div>`,
    true,
  );
}
