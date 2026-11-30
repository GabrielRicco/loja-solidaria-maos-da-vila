import { Link } from 'react-router';
import { chamarApi } from '../api/cliente.ts';
import type { Produto } from '../api/tipos.ts';
import { useDados } from '../api/useDados.ts';
import { Carregando, Erro } from '../componentes/Aviso.tsx';
import { CartaoProduto } from '../componentes/CartaoProduto.tsx';

export function Inicio() {
  const { dados: produtos, erro, carregando, recarregar } = useDados(() => chamarApi<Produto[]>('/produtos'), []);

  return (
    <>
      <section className="destaque">
        <p className="sobretitulo">Cooperativa de Artesãs Mãos da Vila</p>
        <h1>Artesanato feito à mão, renda que fica no bairro.</h1>
        <p>
          Desde 2018, 22 artesãs da Vila Esperança produzem crochê, bordado, cerâmica, bolsas de tecido reaproveitado e
          sabonetes artesanais. Agora você compra direto delas pela internet, com pagamento por PIX.
        </p>
        <div className="acoes">
          <Link to="/loja" className="botao">
            Conhecer a loja
          </Link>
          <Link to="/acompanhar" className="botao botao-secundario">
            Acompanhar pedido
          </Link>
        </div>
      </section>

      <section className="numeros" aria-label="A cooperativa em números">
        <div>
          <strong>22</strong>
          <span>artesãs cooperadas</span>
        </div>
        <div>
          <strong>5</strong>
          <span>tipos de artesanato</span>
        </div>
        <div>
          <strong>10%</strong>
          <span>de cada venda vai para o fundo da cooperativa</span>
        </div>
      </section>

      <section>
        <h2>Feitos com carinho</h2>
        {carregando && !produtos && <Carregando />}
        {erro && <Erro mensagem={erro} aoTentarDeNovo={recarregar} />}
        {produtos && (
          <div className="grade">
            {produtos.slice(0, 4).map((p) => (
              <CartaoProduto key={p.id} produto={p} />
            ))}
          </div>
        )}
      </section>

      <section className="como-funciona">
        <h2>Como funciona</h2>
        <ol>
          <li>
            <strong>Escolha</strong> as peças na loja e, se quiser, deixe uma doação para a cooperativa.
          </li>
          <li>
            <strong>Pague com PIX</strong>: a confirmação chega na hora, sem precisar mandar comprovante.
          </li>
          <li>
            <strong>Acompanhe</strong> o pedido pelo código até a entrega, que é combinada com a cooperativa.
          </li>
        </ol>
      </section>
    </>
  );
}
