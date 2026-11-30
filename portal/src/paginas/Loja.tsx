import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { chamarApi } from '../api/cliente.ts';
import { CATEGORIAS, type Produto } from '../api/tipos.ts';
import { useDados } from '../api/useDados.ts';
import { Carregando, Erro } from '../componentes/Aviso.tsx';
import { CartaoProduto } from '../componentes/CartaoProduto.tsx';

export function Loja() {
  const [parametros, setParametros] = useSearchParams();
  const busca = parametros.get('busca') ?? '';
  const categoria = parametros.get('categoria') ?? '';
  const [texto, setTexto] = useState(busca);

  const { dados, erro, carregando, recarregar } = useDados(() => {
    const consulta = new URLSearchParams();
    if (busca) consulta.set('busca', busca);
    if (categoria) consulta.set('categoria', categoria);
    const sufixo = consulta.toString();
    return chamarApi<Produto[]>(`/produtos${sufixo ? `?${sufixo}` : ''}`);
  }, [busca, categoria]);

  function mudar(chave: string, valor: string) {
    const novos = new URLSearchParams(parametros);
    if (valor) novos.set(chave, valor);
    else novos.delete(chave);
    setParametros(novos, { replace: true });
  }

  return (
    <>
      <h1>Loja</h1>
      <form
        className="filtros"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          mudar('busca', texto.trim());
        }}
      >
        <label className="campo">
          <span>Buscar</span>
          <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nome, material ou artesã" />
        </label>
        <button className="botao">Buscar</button>
      </form>

      <div className="chips" role="group" aria-label="Filtrar por categoria">
        <button type="button" className={!categoria ? 'chip ativo' : 'chip'} aria-pressed={!categoria} onClick={() => mudar('categoria', '')}>
          Todas
        </button>
        {CATEGORIAS.map((c) => (
          <button
            type="button"
            key={c.valor}
            className={categoria === c.valor ? 'chip ativo' : 'chip'}
            aria-pressed={categoria === c.valor}
            onClick={() => mudar('categoria', c.valor)}
          >
            {c.rotulo}
          </button>
        ))}
      </div>

      {carregando && !dados && <Carregando />}
      {erro && <Erro mensagem={erro} aoTentarDeNovo={recarregar} />}
      {dados &&
        (dados.length === 0 ? (
          <p>Nenhum produto encontrado. Tente outra busca.</p>
        ) : (
          <div className="grade">
            {dados.map((p) => (
              <CartaoProduto key={p.id} produto={p} />
            ))}
          </div>
        ))}
    </>
  );
}
