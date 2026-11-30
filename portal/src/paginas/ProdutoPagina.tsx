import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { chamarApi } from '../api/cliente.ts';
import { rotuloCategoria, type Produto } from '../api/tipos.ts';
import { useDados } from '../api/useDados.ts';
import { useCarrinho } from '../carrinho/ContextoCarrinho.tsx';
import { MAX_POR_ITEM } from '../carrinho/logica.ts';
import { Carregando, Erro, Sucesso } from '../componentes/Aviso.tsx';
import { Ilustracao } from '../componentes/Ilustracao.tsx';
import { formatarReais } from '../util/formatar.ts';

export function ProdutoPagina() {
  const { id } = useParams();
  return <DetalheProduto key={id} id={id} />;
}

function DetalheProduto({ id }: { id: string | undefined }) {
  const { adicionar, itens } = useCarrinho();
  const { dados: produto, erro, carregando } = useDados(() => chamarApi<Produto>(`/produtos/${id}`), [id]);
  const [quantidade, setQuantidade] = useState(1);
  const [adicionado, setAdicionado] = useState(false);

  if (carregando && !produto) return <Carregando />;
  if (erro || !produto) return <Erro mensagem={erro ?? 'Produto não encontrado.'} />;

  const noCarrinho = itens.find((i) => i.produto_id === produto.id)?.quantidade ?? 0;
  const maximo = Math.max(0, Math.min(produto.estoque, MAX_POR_ITEM) - noCarrinho);

  return (
    <article className="produto">
      <Ilustracao categoria={produto.categoria} className="produto-imagem" />
      <div>
        <Link to="/loja" className="voltar">
          ← Voltar para a loja
        </Link>
        <span className="etiqueta">{rotuloCategoria(produto.categoria)}</span>
        <h1>{produto.nome}</h1>
        <p className="suave">
          Feito por <strong>{produto.artesa}</strong>
        </p>
        <p>{produto.descricao}</p>
        <p className="preco preco-grande">{formatarReais(produto.preco_centavos)}</p>

        {produto.estoque === 0 ? (
          <p className="esgotado">Esgotado no momento.</p>
        ) : (
          <>
            <p className="suave">
              {produto.estoque} em estoque{noCarrinho > 0 && ` · ${noCarrinho} no seu carrinho`}
            </p>
            {maximo > 0 ? (
              <div className="comprar">
                <label className="campo campo-quantidade">
                  <span>Quantidade</span>
                  <select value={Math.min(quantidade, maximo)} onChange={(e) => setQuantidade(Number(e.target.value))}>
                    {Array.from({ length: maximo }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="botao"
                  onClick={() => {
                    adicionar(produto, Math.min(quantidade, maximo));
                    setAdicionado(true);
                    setQuantidade(1);
                  }}
                >
                  Adicionar ao carrinho
                </button>
              </div>
            ) : (
              <p>Você já colocou no carrinho todas as unidades disponíveis.</p>
            )}
            {adicionado && (
              <Sucesso>
                Produto adicionado! <Link to="/carrinho">Ver carrinho</Link>
              </Sucesso>
            )}
          </>
        )}
      </div>
    </article>
  );
}
