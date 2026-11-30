import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { chamarApi } from '../api/cliente.ts';
import { Erro } from '../componentes/Aviso.tsx';
import { lerSessao, salvarSessao } from './sessao.ts';
import './admin.css';

export function LoginAdmin() {
  const navegar = useNavigate();
  const local = useLocation();
  const expirou = (local.state as { expirou?: boolean } | null)?.expirou;
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(expirou ? 'Sua sessão expirou. Entre de novo.' : null);
  const [enviando, setEnviando] = useState(false);

  if (lerSessao()) return <Navigate to="/admin" replace />;

  async function entrar(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setErro(null);
    try {
      const resposta = await chamarApi<{ token: string; admin: { nome: string } }>('/auth/login', { metodo: 'POST', corpo: { email, senha } });
      salvarSessao({ token: resposta.token, nome: resposta.admin.nome });
      navegar('/admin', { replace: true });
    } catch (e) {
      setErro((e as Error).message);
      setEnviando(false);
    }
  }

  return (
    <div className="login">
      <form className="cartao login-cartao" onSubmit={entrar}>
        <img src="/icone.svg" alt="" width="48" height="48" />
        <h1>Área da coordenação</h1>
        <label className="campo">
          <span>E-mail</span>
          <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="campo">
          <span>Senha</span>
          <input type="password" required autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        </label>
        {erro && <Erro mensagem={erro} />}
        <button className="botao" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
        <p className="suave">Ambiente de demonstração: o login de teste está no README do projeto.</p>
        <Link to="/">← Voltar para a loja</Link>
      </form>
    </div>
  );
}
