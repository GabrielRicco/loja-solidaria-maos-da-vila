import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { chamarApi, descreverErro, type ErroDescrito } from '../api/cliente.ts';
import type { PedidoPublico } from '../api/tipos.ts';
import { useCarrinho } from '../carrinho/ContextoCarrinho.tsx';
import { Erro } from '../componentes/Aviso.tsx';
import { formatarReais, reaisParaCentavos } from '../util/formatar.ts';

const OPCOES_DOACAO = [0, 500, 1000, 2000];
type Cliente = { nome: string; email: string; telefone: string; endereco: string };

export function Checkout() {
  const { itens, subtotal, limpar } = useCarrinho();
  const navegar = useNavigate();
  const [cliente, setCliente] = useState<Cliente>({ nome: '', email: '', telefone: '', endereco: '' });
  const [doacao, setDoacao] = useState<number | 'outro'>(0);
  const [outroValor, setOutroValor] = useState('');
  // Uma chave por visita ao checkout: se o envio for repetido (clique duplo, nova tentativa), a API devolve o MESMO pedido.
  const [chaveIdempotencia] = useState(() => crypto.randomUUID());
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<ErroDescrito | null>(null);

  if (itens.length === 0 && !enviando) return <Navigate to="/carrinho" replace />;

  const doacaoCentavos = doacao === 'outro' ? (reaisParaCentavos(outroValor) ?? 0) : doacao;
  const total = subtotal + doacaoCentavos;
  const mudarCampo = (campo: keyof Cliente) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setCliente((atual) => ({ ...atual, [campo]: e.target.value }));

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setErro(null);
    try {
      const pedido = await chamarApi<PedidoPublico>('/pedidos', {
        metodo: 'POST',
        headers: { 'Idempotency-Key': chaveIdempotencia },
        corpo: {
          cliente,
          itens: itens.map((i) => ({ produto_id: i.produto_id, quantidade: i.quantidade })),
          doacao_centavos: doacaoCentavos,
        },
      });
      navegar(`/pedido/${pedido.codigo}/pagamento`, { replace: true });
      limpar();
    } catch (e) {
      setErro(descreverErro(e));
      setEnviando(false);
    }
  }

  return (
    <>
      <h1>Finalizar compra</h1>
      <div className="checkout">
        <form className="cartao formulario" onSubmit={enviar}>
          <h2>Seus dados</h2>
          <label className="campo">
            <span>Nome completo</span>
            <input required minLength={2} maxLength={100} autoComplete="name" value={cliente.nome} onChange={mudarCampo('nome')} />
          </label>
          <label className="campo">
            <span>E-mail</span>
            <input required type="email" maxLength={150} autoComplete="email" value={cliente.email} onChange={mudarCampo('email')} />
          </label>
          <label className="campo">
            <span>Telefone (WhatsApp)</span>
            <input required type="tel" minLength={8} maxLength={20} autoComplete="tel" value={cliente.telefone} onChange={mudarCampo('telefone')} />
          </label>
          <label className="campo">
            <span>Endereço de entrega</span>
            <textarea
              required
              minLength={5}
              maxLength={300}
              autoComplete="street-address"
              placeholder="Rua, número, bairro e cidade"
              value={cliente.endereco}
              onChange={mudarCampo('endereco')}
            />
          </label>
          <p className="suave">A cooperativa combina a entrega pelo telefone informado.</p>

          <div className="doacao">
            <fieldset>
              <legend>Quer deixar uma doação para a cooperativa?</legend>
              <div className="chips">
                {OPCOES_DOACAO.map((valor) => (
                  <button
                    type="button"
                    key={valor}
                    className={doacao === valor ? 'chip ativo' : 'chip'}
                    aria-pressed={doacao === valor}
                    onClick={() => setDoacao(valor)}
                  >
                    {valor === 0 ? 'Sem doação' : formatarReais(valor)}
                  </button>
                ))}
                <button
                  type="button"
                  className={doacao === 'outro' ? 'chip ativo' : 'chip'}
                  aria-pressed={doacao === 'outro'}
                  onClick={() => setDoacao('outro')}
                >
                  Outro valor
                </button>
              </div>
              {doacao === 'outro' && (
                <label className="campo">
                  <span>Valor da doação (R$)</span>
                  <input inputMode="decimal" placeholder="Ex.: 15,00" value={outroValor} onChange={(e) => setOutroValor(e.target.value)} />
                </label>
              )}
              {doacao === 'outro' && outroValor.trim() !== '' && reaisParaCentavos(outroValor) === null && (
                <p className="suave">Valor inválido: use, por exemplo, 15,00.</p>
              )}
            </fieldset>
          </div>

          {erro && <Erro mensagem={erro.mensagem} detalhes={erro.detalhes} />}
          <button className="botao" disabled={enviando}>
            {enviando ? 'Gerando o PIX…' : `Pagar ${formatarReais(total)} com PIX`}
          </button>
        </form>

        <aside className="cartao" aria-label="Resumo do pedido">
          <h2>Resumo</h2>
          <ul className="linhas-resumo">
            {itens.map((i) => (
              <li key={i.produto_id}>
                <span>
                  {i.quantidade}× {i.nome}
                </span>
                <span>{formatarReais(i.preco_centavos * i.quantidade)}</span>
              </li>
            ))}
            <li>
              <span>Subtotal</span>
              <span>{formatarReais(subtotal)}</span>
            </li>
            {doacaoCentavos > 0 && (
              <li>
                <span>Doação</span>
                <span>{formatarReais(doacaoCentavos)}</span>
              </li>
            )}
            <li className="total">
              <span>Total</span>
              <span>{formatarReais(total)}</span>
            </li>
          </ul>
          <Link to="/carrinho">Alterar o carrinho</Link>
        </aside>
      </div>
    </>
  );
}
