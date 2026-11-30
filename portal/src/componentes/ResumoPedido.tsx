import type { ItemPedido } from '../api/tipos.ts';
import { formatarReais } from '../util/formatar.ts';

type ComValores = { itens: ItemPedido[]; subtotal_centavos: number; doacao_centavos: number; total_centavos: number };

export function ResumoPedido({ pedido }: { pedido: ComValores }) {
  return (
    <ul className="linhas-resumo">
      {pedido.itens.map((item) => (
        <li key={item.produto_id}>
          <span>
            {item.quantidade}× {item.nome_produto}
          </span>
          <span>{formatarReais(item.preco_unitario_centavos * item.quantidade)}</span>
        </li>
      ))}
      {pedido.doacao_centavos > 0 && (
        <li>
          <span>Doação para a cooperativa</span>
          <span>{formatarReais(pedido.doacao_centavos)}</span>
        </li>
      )}
      <li className="total">
        <span>Total</span>
        <span>{formatarReais(pedido.total_centavos)}</span>
      </li>
    </ul>
  );
}
