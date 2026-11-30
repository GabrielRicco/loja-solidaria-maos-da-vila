import { useEffect, useRef, useState, type FormEvent } from 'react';
import { descreverErro, type ErroDescrito } from '../api/cliente.ts';
import { CATEGORIAS, rotuloCategoria, type Categoria, type Produto } from '../api/tipos.ts';
import { useDados } from '../api/useDados.ts';
import { Carregando, Erro } from '../componentes/Aviso.tsx';
import { centavosParaTexto, formatarReais, reaisParaCentavos } from '../util/formatar.ts';
import { useApiAdmin } from './useApiAdmin.ts';

type Formulario = { nome: string; descricao: string; categoria: Categoria; artesa: string; preco: string; estoque: string; ativo: boolean };

const VAZIO: Formulario = { nome: '', descricao: '', categoria: 'croche', artesa: '', preco: '', estoque: '0', ativo: true };

const paraFormulario = (p: Produto): Formulario => ({
  nome: p.nome,
  descricao: p.descricao,
  categoria: p.categoria,
  artesa: p.artesa,
  preco: centavosParaTexto(p.preco_centavos),
  estoque: String(p.estoque),
  ativo: p.ativo,
});

const dadosDoProduto = (p: Produto) => ({
  nome: p.nome,
  descricao: p.descricao,
  categoria: p.categoria,
  artesa: p.artesa,
  preco_centavos: p.preco_centavos,
  estoque: p.estoque,
});

export function ProdutosAdmin() {
  const api = useApiAdmin();
  const lista = useDados(() => api<Produto[]>('/admin/produtos'), []);
  const [editando, setEditando] = useState<number | 'novo' | null>(null);
  const [form, setForm] = useState<Formulario>(VAZIO);
  const [erro, setErro] = useState<ErroDescrito | null>(null);
  const [salvando, setSalvando] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (editando !== null) {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      formRef.current?.querySelector('input')?.focus();
    }
  }, [editando]);

  function abrir(produto?: Produto) {
    setEditando(produto ? produto.id : 'novo');
    setForm(produto ? paraFormulario(produto) : VAZIO);
    setErro(null);
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    const preco_centavos = reaisParaCentavos(form.preco);
    if (!preco_centavos) {
      setErro({ mensagem: 'Informe um preço válido, por exemplo 25,90.', detalhes: [] });
      return;
    }
    const corpo = {
      nome: form.nome,
      descricao: form.descricao,
      categoria: form.categoria,
      artesa: form.artesa,
      preco_centavos,
      estoque: Number(form.estoque),
      ativo: form.ativo,
    };
    setSalvando(true);
    setErro(null);
    try {
      if (editando === 'novo') await api('/admin/produtos', { metodo: 'POST', corpo });
      else await api(`/admin/produtos/${editando}`, { metodo: 'PUT', corpo });
      setEditando(null);
      lista.recarregar();
    } catch (e) {
      setErro(descreverErro(e));
    } finally {
      setSalvando(false);
    }
  }

  async function alternarAtivo(produto: Produto) {
    setErro(null);
    try {
      if (produto.ativo) await api(`/admin/produtos/${produto.id}`, { metodo: 'DELETE' });
      else await api(`/admin/produtos/${produto.id}`, { metodo: 'PUT', corpo: { ...dadosDoProduto(produto), ativo: true } });
      lista.recarregar();
    } catch (e) {
      setErro(descreverErro(e));
    }
  }

  const atualizar = (campo: keyof Formulario, valor: string | boolean) => setForm((atual) => ({ ...atual, [campo]: valor }));

  return (
    <>
      <div className="cabecalho-admin">
        <h1>Produtos</h1>
        <button type="button" className="botao" onClick={() => abrir()}>
          Novo produto
        </button>
      </div>

      {editando !== null && (
        <form ref={formRef} className="cartao formulario-admin" onSubmit={salvar}>
          <h2 className="largo">{editando === 'novo' ? 'Novo produto' : 'Editar produto'}</h2>
          <label className="campo">
            <span>Nome</span>
            <input required minLength={2} maxLength={100} value={form.nome} onChange={(e) => atualizar('nome', e.target.value)} />
          </label>
          <label className="campo">
            <span>Artesã</span>
            <input required minLength={2} maxLength={100} value={form.artesa} onChange={(e) => atualizar('artesa', e.target.value)} />
          </label>
          <label className="campo">
            <span>Categoria</span>
            <select value={form.categoria} onChange={(e) => atualizar('categoria', e.target.value)}>
              {CATEGORIAS.map((c) => (
                <option key={c.valor} value={c.valor}>
                  {c.rotulo}
                </option>
              ))}
            </select>
          </label>
          <label className="campo">
            <span>Preço (R$)</span>
            <input required inputMode="decimal" placeholder="25,90" value={form.preco} onChange={(e) => atualizar('preco', e.target.value)} />
          </label>
          <label className="campo">
            <span>Estoque</span>
            <input required type="number" min={0} max={10000} value={form.estoque} onChange={(e) => atualizar('estoque', e.target.value)} />
          </label>
          <label className="campo campo-check">
            <input type="checkbox" checked={form.ativo} onChange={(e) => atualizar('ativo', e.target.checked)} />
            <span>Visível na loja</span>
          </label>
          <label className="campo largo">
            <span>Descrição</span>
            <textarea maxLength={1000} value={form.descricao} onChange={(e) => atualizar('descricao', e.target.value)} />
          </label>
          {erro && (
            <div className="largo">
              <Erro mensagem={erro.mensagem} detalhes={erro.detalhes} />
            </div>
          )}
          <div className="acoes largo">
            <button className="botao" disabled={salvando}>
              {salvando ? 'Salvando…' : 'Salvar'}
            </button>
            <button type="button" className="botao botao-secundario" onClick={() => setEditando(null)}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {editando === null && erro && <Erro mensagem={erro.mensagem} detalhes={erro.detalhes} />}
      {lista.erro && <Erro mensagem={lista.erro} aoTentarDeNovo={lista.recarregar} />}
      {lista.carregando && !lista.dados && <Carregando />}
      {lista.dados && (
        <div className="tabela cartao">
          <table>
            <thead>
              <tr>
                <th>Produto</th>
                <th>Categoria</th>
                <th>Artesã</th>
                <th>Preço</th>
                <th>Estoque</th>
                <th>Situação</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {lista.dados.map((p) => (
                <tr key={p.id} className={p.ativo ? '' : 'inativo'}>
                  <td>{p.nome}</td>
                  <td>{rotuloCategoria(p.categoria)}</td>
                  <td>{p.artesa}</td>
                  <td>{formatarReais(p.preco_centavos)}</td>
                  <td className={p.estoque <= 3 ? 'estoque-baixo' : ''}>{p.estoque}</td>
                  <td>{p.ativo ? 'Na loja' : 'Desativado'}</td>
                  <td>
                    <button type="button" className="botao-link" onClick={() => abrir(p)}>
                      Editar
                    </button>
                    <button type="button" className="botao-link" onClick={() => alternarAtivo(p)}>
                      {p.ativo ? 'Desativar' : 'Reativar'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
