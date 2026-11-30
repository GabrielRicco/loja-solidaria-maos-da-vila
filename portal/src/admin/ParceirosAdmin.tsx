import { useState, type FormEvent } from 'react';
import { descreverErro, URL_DOCS, type ErroDescrito } from '../api/cliente.ts';
import type { Parceiro, ParceiroCriado, WebhookSaida } from '../api/tipos.ts';
import { useDados } from '../api/useDados.ts';
import { Carregando, Erro, Sucesso } from '../componentes/Aviso.tsx';
import { BotaoCopiar } from '../componentes/BotaoCopiar.tsx';
import { formatarData } from '../util/formatar.ts';
import { useApiAdmin } from './useApiAdmin.ts';

const ROTULO_WEBHOOK: Record<WebhookSaida['status'], { texto: string; classe: string }> = {
  pendente: { texto: 'Pendente', classe: 'status status-aguardando_pagamento' },
  entregue: { texto: 'Entregue', classe: 'status status-entregue' },
  falhou: { texto: 'Falhou', classe: 'status status-cancelado' },
};

export function ParceirosAdmin() {
  const api = useApiAdmin();
  const parceiros = useDados(() => api<Parceiro[]>('/admin/parceiros'), []);
  const webhooks = useDados(() => api<WebhookSaida[]>('/admin/webhooks'), []);
  const [nome, setNome] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [criado, setCriado] = useState<ParceiroCriado | null>(null);
  const [erro, setErro] = useState<ErroDescrito | null>(null);

  async function cadastrar(evento: FormEvent) {
    evento.preventDefault();
    setErro(null);
    try {
      const novo = await api<ParceiroCriado>('/admin/parceiros', { metodo: 'POST', corpo: { nome, webhook_url: webhookUrl } });
      setCriado(novo);
      setNome('');
      setWebhookUrl('');
      parceiros.recarregar();
    } catch (e) {
      setErro(descreverErro(e));
    }
  }

  async function desativar(parceiro: Parceiro) {
    if (!window.confirm(`Desativar ${parceiro.nome}? A chave de API deixa de funcionar na hora.`)) return;
    try {
      await api(`/admin/parceiros/${parceiro.id}`, { metodo: 'DELETE' });
      parceiros.recarregar();
    } catch (e) {
      setErro(descreverErro(e));
    }
  }

  async function reenviar(webhook: WebhookSaida) {
    try {
      await api(`/admin/webhooks/${webhook.id}/reenviar`, { metodo: 'POST' });
      webhooks.recarregar();
    } catch (e) {
      setErro(descreverErro(e));
    }
  }

  return (
    <>
      <h1>Lojas parceiras</h1>
      <p className="suave">
        As lojas parceiras revendem os produtos da cooperativa usando a API (documentação em{' '}
        <a href={URL_DOCS} target="_blank" rel="noopener noreferrer">
          {URL_DOCS}
        </a>
        ). Elas recebem avisos automáticos (webhooks) quando um pedido muda de status.
      </p>

      <form className="cartao formulario-admin" onSubmit={cadastrar}>
        <h2 className="largo">Cadastrar parceiro</h2>
        <label className="campo">
          <span>Nome da loja</span>
          <input required minLength={2} maxLength={100} value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        <label className="campo">
          <span>URL para receber webhooks</span>
          <input required type="url" placeholder="https://loja.exemplo/webhooks" value={webhookUrl} onChange={(e) => setWebhookUrl(e.target.value)} />
        </label>
        <div className="acoes largo">
          <button className="botao">Cadastrar</button>
        </div>
      </form>

      {criado && (
        <Sucesso>
          <p>
            <strong>{criado.nome}</strong> cadastrado. {criado.aviso}
          </p>
          <span>Chave de API (header X-API-Key):</span>
          <code className="segredo">{criado.api_key}</code>
          <BotaoCopiar texto={criado.api_key} rotulo="Copiar chave" />
          <span>Segredo para conferir a assinatura dos webhooks:</span>
          <code className="segredo">{criado.webhook_segredo}</code>
          <BotaoCopiar texto={criado.webhook_segredo} rotulo="Copiar segredo" />
        </Sucesso>
      )}
      {erro && <Erro mensagem={erro.mensagem} detalhes={erro.detalhes} />}

      <section className="cartao">
        <h2>Parceiros</h2>
        {parceiros.carregando && !parceiros.dados && <Carregando />}
        {parceiros.erro && <Erro mensagem={parceiros.erro} aoTentarDeNovo={parceiros.recarregar} />}
        {parceiros.dados && (
          <div className="tabela">
            <table>
              <thead>
                <tr>
                  <th>Loja</th>
                  <th>Chave</th>
                  <th>Webhook</th>
                  <th>Situação</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {parceiros.dados.map((p) => (
                  <tr key={p.id} className={p.ativo ? '' : 'inativo'}>
                    <td>{p.nome}</td>
                    <td>
                      <code>{p.api_key_prefixo}…</code>
                    </td>
                    <td>{p.webhook_url}</td>
                    <td>{p.ativo ? 'Ativo' : 'Desativado'}</td>
                    <td>
                      {p.ativo && (
                        <button type="button" className="botao-link" onClick={() => desativar(p)}>
                          Desativar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="cartao">
        <div className="cabecalho-admin">
          <h2>Webhooks enviados</h2>
          <button type="button" className="botao botao-secundario" onClick={webhooks.recarregar}>
            Atualizar
          </button>
        </div>
        <p className="suave">Se a loja parceira não responder, a API tenta de novo depois de 5 s, 15 s, 45 s e 2 min. Depois disso, o webhook fica como "Falhou" e pode ser reenviado aqui.</p>
        {webhooks.carregando && !webhooks.dados && <Carregando />}
        {webhooks.erro && <Erro mensagem={webhooks.erro} aoTentarDeNovo={webhooks.recarregar} />}
        {webhooks.dados &&
          (webhooks.dados.length === 0 ? (
            <p className="suave">Nenhum webhook enviado ainda.</p>
          ) : (
            <div className="tabela">
              <table>
                <thead>
                  <tr>
                    <th>Criado em</th>
                    <th>Parceiro</th>
                    <th>Pedido</th>
                    <th>Evento</th>
                    <th>Situação</th>
                    <th>Tentativas</th>
                    <th>Último erro</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {webhooks.dados.map((w) => (
                    <tr key={w.id}>
                      <td>{formatarData(w.criado_em)}</td>
                      <td>{w.parceiro_nome}</td>
                      <td>{w.pedido_codigo}</td>
                      <td>{w.evento}</td>
                      <td>
                        <span className={ROTULO_WEBHOOK[w.status].classe}>{ROTULO_WEBHOOK[w.status].texto}</span>
                      </td>
                      <td>{w.tentativas}</td>
                      <td>{w.ultimo_erro ?? '—'}</td>
                      <td>
                        {w.status === 'falhou' && (
                          <button type="button" className="botao-link" onClick={() => reenviar(w)}>
                            Reenviar
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </section>
    </>
  );
}
