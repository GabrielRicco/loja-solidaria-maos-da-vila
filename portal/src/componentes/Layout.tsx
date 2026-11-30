import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useCarrinho } from '../carrinho/ContextoCarrinho.tsx';

export function Layout() {
  const { quantidade } = useCarrinho();
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="pagina">
      <a className="pular" href="#conteudo">
        Pular para o conteúdo
      </a>
      <header className="topo">
        <div className="topo-interno">
          <Link to="/" className="marca">
            <img src="/icone.svg" alt="" width="36" height="36" />
            <span>
              Mãos da Vila<small>Loja Solidária</small>
            </span>
          </Link>
          <nav className="menu" aria-label="Principal">
            <NavLink to="/loja">Loja</NavLink>
            <NavLink to="/acompanhar">Meu pedido</NavLink>
            <NavLink to="/carrinho" className="link-carrinho">
              Carrinho
              {quantidade > 0 && (
                <span className="contador" aria-label={`${quantidade} itens`}>
                  {quantidade}
                </span>
              )}
            </NavLink>
          </nav>
        </div>
      </header>
      <main id="conteudo" className="conteudo">
        <Outlet />
      </main>
      <footer className="rodape">
        <p>
          <strong>Cooperativa de Artesãs Mãos da Vila</strong> · Vila Esperança · desde 2018
        </p>
        <p>
          10% de cada venda vai para o fundo da cooperativa. <Link to="/admin">Área da coordenação</Link>
        </p>
        <p className="suave">Projeto de extensão acadêmico: a entidade e os pagamentos são fictícios.</p>
      </footer>
    </div>
  );
}
