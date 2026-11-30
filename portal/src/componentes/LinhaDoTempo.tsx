import type { StatusPedido } from '../api/tipos.ts';
import { formatarData } from '../util/formatar.ts';

const ETAPAS: { status: StatusPedido; rotulo: string }[] = [
  { status: 'aguardando_pagamento', rotulo: 'Pedido feito' },
  { status: 'pago', rotulo: 'Pagamento confirmado' },
  { status: 'enviado', rotulo: 'Enviado' },
  { status: 'entregue', rotulo: 'Entregue' },
];

export function LinhaDoTempo({ pedido }: { pedido: { status: StatusPedido; criado_em: string; pago_em: string | null } }) {
  if (pedido.status === 'cancelado') {
    return (
      <p className="aviso aviso-erro">
        Este pedido foi cancelado. Se você já pagou, a cooperativa vai entrar em contato para devolver o valor.
      </p>
    );
  }
  const atual = ETAPAS.findIndex((e) => e.status === pedido.status);
  return (
    <ol className="linha-do-tempo">
      {ETAPAS.map((etapa, i) => (
        <li key={etapa.status} className={i < atual ? 'feita' : i === atual ? 'atual' : ''} aria-current={i === atual ? 'step' : undefined}>
          <span className="marcador" aria-hidden="true" />
          <span>
            {etapa.rotulo}
            {etapa.status === 'aguardando_pagamento' && <small>{formatarData(pedido.criado_em)}</small>}
            {etapa.status === 'pago' && pedido.pago_em && <small>{formatarData(pedido.pago_em)}</small>}
          </span>
        </li>
      ))}
    </ol>
  );
}
