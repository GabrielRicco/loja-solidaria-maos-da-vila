import { Link } from 'react-router';
import type { Resumo, StatusPedido } from '../api/tipos.ts';
import { useDados } from '../api/useDados.ts';
import { Carregando, Erro } from '../componentes/Aviso.tsx';
import { EtiquetaStatus } from '../componentes/EtiquetaStatus.tsx';
import { formatarData, formatarReais, ROTULOS_STATUS } from '../util/formatar.ts';
import { useApiAdmin } from './useApiAdmin.ts';

function Indicador({ titulo, valor, detalhe }: { titulo: string; valor: string; detalhe?: string }) {
  return (
    <div className="indicador">
      <span>{titulo}</span>
      <strong>{valor}</strong>
      {detalhe && <small>{detalhe}</small>}
    </div>
  );
}

export function Painel() {
  const api = useApiAdmin();
  const { dados: resumo, erro, carregando, recarregar } = useDados(() => api<Resumo>('/admin/resumo'), []);

  if (carregando && !resumo) return <Carregando />;
  if (!resumo) return <Erro mensagem={erro ?? 'Não foi possível carregar o painel.'} aoTentarDeNovo={recarregar} />;

  return (
    <>
      <div className="cabecalho-admin">
        <h1>Painel</h1>
        <button type="button" className="botao botao-secundario" onClick={recarregar}>
          Atualizar
        </button>
      </div>
      <p className="suave">Mês de referência: {resumo.mes}</p>

      <div className="indicadores">
        <Indicador titulo="Vendas do mês" valor={formatarReais(resumo.vendas_mes_centavos)} detalhe={`${resumo.pedidos_pagos_mes} pedidos pagos`} />
        <Indicador titulo="Doações do mês" valor={formatarReais(resumo.doacoes_mes_centavos)} />
        <Indicador titulo="Fundo da cooperativa" valor={formatarReais(resumo.fundo_cooperativa_centavos)} detalhe="10% das vendas do mês" />
        <Indicador titulo="Aguardando envio" valor={String(resumo.pedidos_por_status.pago)} detalhe="pedidos pagos" />
      </div>

      {resumo.webhooks_com_falha > 0 && (
        <div className="aviso aviso-erro" role="alert">
          {resumo.webhooks_com_falha} aviso(s) para lojas parceiras falharam. <Link to="/admin/parceiros">Ver e reenviar</Link>
        </div>
      )}

      <div className="colunas">
        <section className="cartao">
          <h2>Pedidos por status</h2>
          <ul className="lista-simples">
            {(Object.entries(resumo.pedidos_por_status) as [StatusPedido, number][]).map(([status, total]) => (
              <li key={status}>
                <Link to={`/admin/pedidos?status=${status}`}>{ROTULOS_STATUS[status]}</Link>
                <strong>{total}</strong>
              </li>
            ))}
          </ul>
        </section>
        <section className="cartao">
          <h2>Estoque baixo</h2>
          {resumo.estoque_baixo.length === 0 ? (
            <p className="suave">Nenhum produto com estoque baixo.</p>
          ) : (
            <ul className="lista-simples">
              {resumo.estoque_baixo.map((p) => (
                <li key={p.id}>
                  <span>{p.nome}</span>
                  <strong className="estoque-baixo">{p.estoque}</strong>
                </li>
              ))}
            </ul>
          )}
          <Link to="/admin/produtos">Gerenciar produtos</Link>
        </section>
      </div>

      <section className="cartao">
        <h2>Últimos pedidos</h2>
        {resumo.ultimos_pedidos.length === 0 ? (
          <p className="suave">Nenhum pedido ainda.</p>
        ) : (
          <div className="tabela">
            <table>
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Cliente</th>
                  <th>Status</th>
                  <th>Total</th>
                  <th>Data</th>
                </tr>
              </thead>
              <tbody>
                {resumo.ultimos_pedidos.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link to={`/admin/pedidos?id=${p.id}`}>{p.codigo}</Link>
                    </td>
                    <td>{p.cliente_nome}</td>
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
        )}
      </section>
    </>
  );
}
