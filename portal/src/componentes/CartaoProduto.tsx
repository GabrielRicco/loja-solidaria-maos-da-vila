import { Link } from 'react-router';
import { rotuloCategoria, type Produto } from '../api/tipos.ts';
import { formatarReais } from '../util/formatar.ts';
import { Ilustracao } from './Ilustracao.tsx';

export function CartaoProduto({ produto }: { produto: Produto }) {
  return (
    <article className="cartao-produto">
      <Link to={`/produto/${produto.id}`} className="cartao-produto-link">
        <Ilustracao categoria={produto.categoria} className="cartao-produto-imagem" />
        <div className="cartao-produto-corpo">
          <span className="etiqueta">{rotuloCategoria(produto.categoria)}</span>
          <h3>{produto.nome}</h3>
          <p className="suave">por {produto.artesa}</p>
          <p className="preco">{formatarReais(produto.preco_centavos)}</p>
          {produto.estoque === 0 ? (
            <p className="esgotado">Esgotado</p>
          ) : produto.estoque <= 3 ? (
            <p className="ultimas">{produto.estoque === 1 ? 'Última unidade' : `Últimas ${produto.estoque} unidades`}</p>
          ) : null}
        </div>
      </Link>
    </article>
  );
}
