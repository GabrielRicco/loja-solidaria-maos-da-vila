import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import QRCode from 'qrcode';
import { chamarApi, ErroDaApi, GATEWAY_URL } from '../api/cliente.ts';
import type { PedidoPublico } from '../api/tipos.ts';
import { Carregando, Erro, Sucesso } from '../componentes/Aviso.tsx';
import { BotaoCopiar } from '../componentes/BotaoCopiar.tsx';
import { LinhaDoTempo } from '../componentes/LinhaDoTempo.tsx';
import { ResumoPedido } from '../componentes/ResumoPedido.tsx';

const INTERVALO_CONSULTA_MS = 3000;

export function Pagamento() {
  const { codigo = '' } = useParams();
  const [pedido, setPedido] = useState<PedidoPublico | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);

  // Consulta o pedido a cada 3 s enquanto ele aguarda pagamento (o webhook do gateway muda o status na API).
  useEffect(() => {
    let ativo = true;
    let temporizador: number | undefined;
    async function consultar() {
      try {
        const atual = await chamarApi<PedidoPublico>(`/pedidos/${codigo}`);
        if (!ativo) return;
        setPedido(atual);
        setErro(null);
        if (atual.status === 'aguardando_pagamento') temporizador = window.setTimeout(consultar, INTERVALO_CONSULTA_MS);
      } catch (e) {
        if (!ativo) return;
        setErro((e as Error).message);
        if (!(e instanceof ErroDaApi && e.status === 404)) temporizador = window.setTimeout(consultar, INTERVALO_CONSULTA_MS);
      }
    }
    consultar();
    return () => {
      ativo = false;
      window.clearTimeout(temporizador);
    };
  }, [codigo]);

  const pix = pedido?.pix_copia_e_cola ?? null;
  useEffect(() => {
    if (!pix) return;
    QRCode.toDataURL(pix, { width: 240, margin: 1 }).then(setQrCode, () => setQrCode(null));
  }, [pix]);

  if (!pedido && erro) return <Erro mensagem={erro} />;
  if (!pedido) return <Carregando texto="Carregando o pedido…" />;

  const aguardando = pedido.status === 'aguardando_pagamento';

  return (
    <>
      <h1>Pedido {pedido.codigo}</h1>
      {aguardando ? (
        <section className="cartao">
          <h2>Pague com PIX</h2>
          <div className="pix">
            {qrCode ? <img className="pix-qr" src={qrCode} alt="QR Code do PIX" width={240} height={240} /> : <Carregando texto="Gerando QR Code…" />}
            <div>
              <p>Abra o app do seu banco, escolha pagar com PIX e leia o QR Code, ou use o código copia e cola:</p>
              <textarea className="pix-codigo" readOnly value={pix ?? ''} aria-label="PIX copia e cola" onFocus={(e) => e.target.select()} />
              <div className="acoes">
                {pix && <BotaoCopiar texto={pix} rotulo="Copiar código PIX" />}
                {pedido.cobranca_id && (
                  <a className="botao" href={`${GATEWAY_URL}/pagar/${pedido.cobranca_id}`} target="_blank" rel="noopener noreferrer">
                    Abrir simulador de pagamento
                  </a>
                )}
              </div>
              <p className="aguardando" aria-live="polite">
                <span className="girando" aria-hidden="true" />
                Aguardando a confirmação do pagamento…
              </p>
              <p className="suave">
                Este é um ambiente de demonstração: o PIX é fictício. Use o simulador para "pagar" e esta tela se atualiza sozinha.
              </p>
            </div>
          </div>
          {erro && <Erro mensagem={`Não consegui atualizar agora: ${erro}`} />}
        </section>
      ) : pedido.status === 'cancelado' ? (
        <LinhaDoTempo pedido={pedido} />
      ) : (
        <>
          <Sucesso>
            <strong>Pagamento confirmado!</strong> Obrigada por apoiar as artesãs da Vila Esperança. Guarde o código{' '}
            <strong>{pedido.codigo}</strong> para acompanhar a entrega.
          </Sucesso>
          <LinhaDoTempo pedido={pedido} />
        </>
      )}

      <section className="cartao">
        <h2>Resumo</h2>
        <ResumoPedido pedido={pedido} />
        <Link to={`/acompanhar/${pedido.codigo}`}>Acompanhar este pedido</Link>
      </section>
    </>
  );
}
