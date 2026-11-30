import type { StatusPedido } from '../api/tipos.ts';
import { ROTULOS_STATUS } from '../util/formatar.ts';

export function EtiquetaStatus({ status }: { status: StatusPedido }) {
  return <span className={`status status-${status}`}>{ROTULOS_STATUS[status]}</span>;
}
