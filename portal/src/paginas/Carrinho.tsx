import { Link } from 'react-router';
import { useCarrinho } from '../carrinho/ContextoCarrinho.tsx';
import { MAX_POR_ITEM } from '../carrinho/logica.ts';
import { Ilustracao } from '../componentes/Ilustracao.tsx';
import { formatarReais } from '../util/formatar.ts';

export function Carrinho() {
  const { itens, alterar, remover, subtotal } = useCarrinho();

  if (itens.length === 0) {
    return (
      <div className="vazio">
        <h1>Seu carrinho está vazio</h1>
        <p>Que tal conhecer as peças das nossas artesãs?</p>
        <Link to="/loja" className="botao">
          Ir para a loja
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1>Carrinho</h1>
      <ul className="lista-carrinho">
        {itens.map((item) => (
          <li key={item.produto_id} className="item-carrinho">
            <Ilustracao categoria={item.categoria} className="item-carrinho-imagem" />
            <div className="item-carrinho-info">
              <Link to={`/produto/${item.produto_id}`}>{item.nome}</Link>
              <span className="suave">{formatarReais(item.preco_centavos)} cada</span>
            </div>
            <div className="item-carrinho-controles">
              <label className="campo campo-quantidade">
                <span className="visualmente-oculto">Quantidade de {item.nome}</span>
                <select value={item.quantidade} onChange={(e) => alterar(item.produto_id, Number(e.target.value))}>
                  {Array.from({ length: Math.min(item.estoque, MAX_POR_ITEM) }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" className="botao-link" onClick={() => remover(item.produto_id)} aria-label={`Remover ${item.nome}`}>
                Remover
              </button>
              <strong className="item-carrinho-total">{formatarReais(item.preco_centavos * item.quantidade)}</strong>
            </div>
          </li>
        ))}
      </ul>
      <div className="resumo-carrinho">
        <p>
          Subtotal: <strong>{formatarReais(subtotal)}</strong>
        </p>
        <p className="suave">Os preços e o estoque são confirmados pela loja ao fechar o pedido.</p>
        <Link to="/checkout" className="botao">
          Finalizar compra
        </Link>
      </div>
    </>
  );
}
