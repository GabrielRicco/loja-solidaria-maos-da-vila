import { Link, Navigate, NavLink, Outlet, useNavigate } from 'react-router';
import { encerrarSessao, lerSessao } from './sessao.ts';
import './admin.css';

export function LayoutAdmin() {
  const navegar = useNavigate();
  const sessao = lerSessao();
  if (!sessao) return <Navigate to="/admin/login" replace />;

  return (
    <div className="admin">
      <header className="admin-topo">
        <Link to="/admin" className="marca">
          <img src="/icone.svg" alt="" width="30" height="30" />
          <span>
            Coordenação<small>Mãos da Vila</small>
          </span>
        </Link>
        <nav className="admin-menu" aria-label="Administração">
          <NavLink to="/admin" end>
            Painel
          </NavLink>
          <NavLink to="/admin/pedidos">Pedidos</NavLink>
          <NavLink to="/admin/produtos">Produtos</NavLink>
          <NavLink to="/admin/parceiros">Parceiros</NavLink>
        </nav>
        <div className="admin-usuario">
          <span>{sessao.nome}</span>
          <Link to="/">Ver loja</Link>
          <button
            type="button"
            className="botao-link"
            onClick={() => {
              encerrarSessao();
              navegar('/admin/login');
            }}
          >
            Sair
          </button>
        </div>
      </header>
      <main className="admin-conteudo">
        <Outlet />
      </main>
    </div>
  );
}
