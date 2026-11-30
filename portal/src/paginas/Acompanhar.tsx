import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { chamarApi } from '../api/cliente.ts';
import type { PedidoPublico } from '../api/tipos.ts';
import { useDados } from '../api/useDados.ts';
import { Carregando, Erro } from '../componentes/Aviso.tsx';
import { EtiquetaStatus } from '../componentes/EtiquetaStatus.tsx';
import { LinhaDoTempo } from '../componentes/LinhaDoTempo.tsx';
import { ResumoPedido } from '../componentes/ResumoPedido.tsx';

export function Acompanhar() {
  const { codigo } = useParams();
  const navegar = useNavigate();
  const [texto, setTexto] = useState(codigo ?? '');

  return (
    <>
      <h1>Acompanhar pedido</h1>
      <form
        className="filtros"
        onSubmit={(e) => {
          e.preventDefault();
          const limpo = texto.trim().toUpperCase();
          if (limpo) navegar(`/acompanhar/${limpo}`);
        }}
      >
        <label className="campo">
          <span>Código do pedido</span>
          <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="LS-XXXXX" autoCapitalize="characters" required />
        </label>
        <button className="botao">Consultar</button>
      </form>
      {codigo && <DetalhePedido key={codigo} codigo={codigo} />}
    </>
  );
}

function DetalhePedido({ codigo }: { codigo: string }) {
  const { dados: pedido, erro, carregando, recarregar } = useDados(() => chamarApi<PedidoPublico>(`/pedidos/${codigo}`), [codigo]);

  if (carregando && !pedido) return <Carregando />;
  if (erro) return <Erro mensagem={erro} />;
  if (!pedido) return null;

  return (
    <section className="cartao">
      <h2>
        Pedido {pedido.codigo} <EtiquetaStatus status={pedido.status} />
      </h2>
      <p className="suave">
        Em nome de {pedido.cliente_nome} ({pedido.cliente_email})
      </p>
      <LinhaDoTempo pedido={pedido} />
      {pedido.status === 'aguardando_pagamento' && (
        <p>
          <Link to={`/pedido/${pedido.codigo}/pagamento`} className="botao">
            Ir para o pagamento
          </Link>
        </p>
      )}
      <ResumoPedido pedido={pedido} />
      <button type="button" className="botao-link" onClick={recarregar}>
        Atualizar
      </button>
    </section>
  );
}
