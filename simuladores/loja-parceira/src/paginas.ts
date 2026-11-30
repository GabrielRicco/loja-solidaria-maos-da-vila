import { escaparHtml as esc, formatarDataHora, formatarReais } from '@loja/comum';
import type { EstadoLoja, ProdutoCatalogo } from './app.ts';

const CSS = `
  :root { color-scheme: light; --cafe: #4a2c1d; --creme: #faf3e8; --verde: #3f6212; --texto: #1c1917; --suave: #78716c; --erro: #b91c1c; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; background: var(--creme); color: var(--texto); }
  header { background: var(--cafe); color: #fff; padding: 14px 16px; }
  header small { opacity: .8; margin-left: 8px; }
  main { max-width: 900px; margin: 24px auto; padding: 0 16px; }
  .cartao { background: #fff; border-radius: 12px; padding: 20px; box-shadow: 0 1px 3px rgba(28,25,23,.12); margin-bottom: 16px; }
  h2 { font-size: 1.1rem; margin: 0 0 12px; }
  .linha { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
  button { background: var(--verde); color: #fff; border: 0; border-radius: 8px; padding: 10px 16px; font-size: .95rem; font-weight: 600; cursor: pointer; }
  button.perigo { background: var(--erro); }
  .etiqueta { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: .85rem; font-weight: 600; }
  .online { background: #dcfce7; color: #166534; }
  .offline { background: #fee2e2; color: var(--erro); }
  table { width: 100%; border-collapse: collapse; font-size: .9rem; }
  th, td { text-align: left; padding: 8px 6px; border-bottom: 1px solid #e7e5e4; }
  .tabela { overflow-x: auto; }
  .suave { color: var(--suave); font-size: .9rem; }
  .erro { color: var(--erro); }
  footer { text-align: center; color: var(--suave); font-size: .8rem; padding: 24px 16px; }
`;

const tabela = (cabecalho: string[], linhas: string[], vazio: string) =>
  linhas.length === 0
    ? `<p class="suave">${vazio}</p>`
    : `<div class="tabela"><table><thead><tr>${cabecalho.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${linhas.join('')}</tbody></table></div>`;

export function paginaInicial(dados: { estado: EstadoLoja; catalogo: ProdutoCatalogo[]; erroCatalogo: string | null }): string {
  const { estado, catalogo, erroCatalogo } = dados;

  const produtos = catalogo.map(
    (p) => `<tr><td>${esc(p.nome)}</td><td>${esc(p.categoria)}</td><td>${formatarReais(p.preco_centavos)}</td><td>${p.estoque}</td></tr>`,
  );
  const pedidos = estado.pedidos.map(
    (p) => `<tr><td><strong>${esc(p.codigo)}</strong></td><td>${esc(p.produto)}</td><td>${formatarReais(p.total_centavos)}</td><td>${esc(p.status)}</td></tr>`,
  );
  const webhooks = estado.webhooks.map(
    (w) => `<tr><td>${formatarDataHora(w.recebido_em)}</td><td>${esc(w.evento)}</td><td>${esc(w.codigo)}</td><td>${esc(w.status)}</td>
            <td>${w.assinatura_valida ? 'válida' : '<span class="erro">inválida</span>'}</td></tr>`,
  );

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="5"><title>Café Raízes · loja parceira</title><style>${CSS}</style></head>
<body><header><strong>Café Raízes</strong><small>Sistema da loja parceira (simulado)</small></header>
<main>
  <div class="cartao">
    <h2>Conexão com a Cooperativa Mãos da Vila</h2>
    <div class="linha">
      <span class="etiqueta ${estado.foraDoAr ? 'offline' : 'online'}">${estado.foraDoAr ? 'Fora do ar (simulação)' : 'Recebendo webhooks'}</span>
      <form method="post" action="/fora-do-ar"><button class="${estado.foraDoAr ? '' : 'perigo'}">${estado.foraDoAr ? 'Voltar ao ar' : 'Simular fora do ar'}</button></form>
    </div>
    <p class="suave">Fora do ar, esta loja responde HTTP 503 aos webhooks. A API da cooperativa tenta de novo depois de 5 s, 15 s, 45 s e 2 min, e o histórico aparece em Admin › Parceiros.</p>
  </div>

  <div class="cartao">
    <h2>Pedidos feitos pelo café</h2>
    <form method="post" action="/criar-pedido"><button>Criar pedido de teste</button></form>
    ${estado.ultimoErro ? `<p class="erro">${esc(estado.ultimoErro)}</p>` : ''}
    <p class="suave">Para pagar um pedido, abra o gateway em <a href="http://localhost:4000">http://localhost:4000</a>.</p>
    ${tabela(['Código', 'Produto', 'Total', 'Status'], pedidos, 'Nenhum pedido ainda.')}
  </div>

  <div class="cartao">
    <h2>Webhooks recebidos</h2>
    ${tabela(['Recebido em', 'Evento', 'Pedido', 'Status', 'Assinatura'], webhooks, 'Nenhum webhook recebido ainda.')}
  </div>

  <div class="cartao">
    <h2>Catálogo da cooperativa (via API)</h2>
    ${erroCatalogo ? `<p class="erro">${esc(erroCatalogo)}</p>` : tabela(['Produto', 'Categoria', 'Preço', 'Estoque'], produtos, 'Catálogo vazio.')}
  </div>
</main>
<footer>Esta página se atualiza a cada 5 segundos.</footer></body></html>`;
}
