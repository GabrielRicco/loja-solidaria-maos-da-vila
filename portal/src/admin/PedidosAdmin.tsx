import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { STATUS_PEDIDO, type PedidoAdmin, type StatusAdmin } from '../api/tipos.ts';
import { useDados } from '../api/useDados.ts';
import { Carregando, Erro } from '../componentes/Aviso.tsx';
import { EtiquetaStatus } from '../componentes/EtiquetaStatus.tsx';
import { ResumoPedido } from '../componentes/ResumoPedido.tsx';
import { formatarData, formatarReais, ROTULOS_STATUS } from '../util/formatar.ts';
import { useApiAdmin } from './useApiAdmin.ts';

const ROTULOS_ACAO: Record<StatusAdmin, string> = {
  enviado: 'Marcar como enviado',
  entregue: 'Marcar como entregue',
  cancelado: 'Cancelar pedido',
};

export function PedidosAdmin() {
  const api = useApiAdmin();
  const [parametros, setParametros] = useSearchParams();
  const status = parametros.get('status') ?? '';
  const selecionado = Number(parametros.get('id')) || null;
  const lista = useDados(() => api<PedidoAdmin[]>(`/admin/pedidos${status ? `?status=${status}` : ''}`), [status]);

  function selecionar(id: number | null) {
    const novos = new URLSearchParams(parametros);
    if (id) novos.set('id', String(id));
    else novos.delete('id');
    setParametros(novos);
  }

  function filtrar(novoStatus: string) {
    setParametros(novoStatus ? { status: novoStatus } : {});
  }

  return (
    <>
      <div className="cabecalho-admin">
        <h1>Pedidos</h1>
        <label className="campo campo-inline">
          <span>Status</span>
          <select value={status} onChange={(e) => filtrar(e.target.value)}>
            <option value="">Todos</option>
            {STATUS_PEDIDO.map((s) => (
              <option key={s} value={s}>
                {ROTULOS_STATUS[s]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {selecionado && <DetalhePedido key={selecionado} id={selecionado} aoFechar={() => selecionar(null)} aoMudar={lista.recarregar} />}

      {lista.erro && <Erro mensagem={lista.erro} aoTentarDeNovo={lista.recarregar} />}
      {lista.carregando && !lista.dados && <Carregando />}
      {lista.dados &&
        (lista.dados.length === 0 ? (
          <p>Nenhum pedido{status && ' com esse status'}.</p>
        ) : (
          <div className="tabela cartao">
            <table>
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Cliente</th>
                  <th>Origem</th>
                  <th>Status</th>
                  <th>Total</th>
                  <th>Data</th>
                </tr>
              </thead>
              <tbody>
                {lista.dados.map((p) => (
                  <tr key={p.id} className={p.id === selecionado ? 'selecionada' : ''}>
                    <td>
                      <button type="button" className="botao-link" onClick={() => selecionar(p.id)}>
                        {p.codigo}
                      </button>
                    </td>
                    <td>{p.cliente_nome}</td>
                    <td>{p.origem === 'parceiro' ? 'Loja parceira' : 'Portal'}</td>
                    <td>
                      <EtiquetaStatus status={p.status} />
                    </td>
                    <td>{formatarReais(p.total_centavos)}</td>
                    <td>{formatarData(p.criado_em)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
    </>
  );
}

function DetalhePedido({ id, aoFechar, aoMudar }: { id: number; aoFechar: () => void; aoMudar: () => void }) {
  const api = useApiAdmin();
  const detalhe = useDados(() => api<PedidoAdmin>(`/admin/pedidos/${id}`), [id]);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const pedido = detalhe.dados;

  async function mudar(novo: StatusAdmin) {
    if (novo === 'cancelado' && !window.confirm('Cancelar este pedido? O estoque dos itens será devolvido.')) return;
    setOcupado(true);
    setErroAcao(null);
    try {
      await api(`/admin/pedidos/${id}/status`, { metodo: 'PATCH', corpo: { status: novo } });
      detalhe.recarregar();
      aoMudar();
    } catch (e) {
      setErroAcao((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="cartao detalhe-admin" aria-label="Detalhe do pedido">
      <div className="cabecalho-admin">
        <h2>Pedido {pedido?.codigo ?? ''}</h2>
        <button type="button" className="botao-link" onClick={aoFechar}>
          Fechar
        </button>
      </div>
      {detalhe.carregando && !pedido && <Carregando />}
      {detalhe.erro && <Erro mensagem={detalhe.erro} />}
      {pedido && (
        <>
          <p>
            <EtiquetaStatus status={pedido.status} /> · {pedido.origem === 'parceiro' ? 'Pedido de loja parceira' : 'Pedido pelo portal'} · criado em{' '}
            {formatarData(pedido.criado_em)}
            {pedido.pago_em && ` · pago em ${formatarData(pedido.pago_em)}`}
          </p>
          <dl className="dados-cliente">
            <dt>Cliente</dt>
            <dd>{pedido.cliente_nome}</dd>
            <dt>E-mail</dt>
            <dd>{pedido.cliente_email}</dd>
            <dt>Telefone</dt>
            <dd>{pedido.cliente_telefone}</dd>
            <dt>Endereço</dt>
            <dd>{pedido.endereco}</dd>
          </dl>
          <ResumoPedido pedido={pedido} />
          {erroAcao && <Erro mensagem={erroAcao} />}
          <div className="acoes">
            {(pedido.transicoes_permitidas ?? []).map((novo) => (
              <button
                key={novo}
                type="button"
                className={novo === 'cancelado' ? 'botao botao-perigo' : 'botao'}
                disabled={ocupado}
                onClick={() => mudar(novo)}
              >
                {ROTULOS_ACAO[novo]}
              </button>
            ))}
          </div>
          {pedido.status === 'aguardando_pagamento' && (
            <p className="suave">O status muda para "Pago" sozinho quando o gateway confirma o PIX.</p>
          )}
        </>
      )}
    </section>
  );
}
