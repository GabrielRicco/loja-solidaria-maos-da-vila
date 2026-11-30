export type DadosCobranca = { valor_centavos: number; referencia: string; webhook_url: string };
export type Cobranca = { id: string; pix_copia_e_cola: string };

/** Contrato com o gateway de pagamento. Nos testes é substituído por um objeto falso. */
export interface Gateway {
  criarCobranca(dados: DadosCobranca, requestId?: string): Promise<Cobranca>;
}

/** Implementação real: chama o gateway por HTTP com timeout de 5 s. */
export function criarGatewayHttp(url: string, token: string): Gateway {
  return {
    async criarCobranca(dados, requestId) {
      const resposta = await fetch(`${url}/cobrancas`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Gateway-Token': token,
          ...(requestId && { 'X-Request-Id': requestId }),
        },
        body: JSON.stringify(dados),
        signal: AbortSignal.timeout(5000),
      });
      if (!resposta.ok) throw new Error(`gateway respondeu HTTP ${resposta.status}`);
      const corpo = (await resposta.json()) as Cobranca;
      return { id: corpo.id, pix_copia_e_cola: corpo.pix_copia_e_cola };
    },
  };
}
