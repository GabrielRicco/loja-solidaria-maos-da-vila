import type { ErrorRequestHandler, RequestHandler } from 'express';

export type CodigoErro =
  | 'VALIDACAO'
  | 'NAO_AUTENTICADO'
  | 'ASSINATURA_INVALIDA'
  | 'PROIBIDO'
  | 'NAO_ENCONTRADO'
  | 'ESTOQUE_INSUFICIENTE'
  | 'TRANSICAO_INVALIDA'
  | 'MUITAS_REQUISICOES'
  | 'GATEWAY_INDISPONIVEL'
  | 'ERRO_INTERNO';

/** Erro de negócio que vira uma resposta HTTP no formato padrão. */
export class ErroApi extends Error {
  status: number;
  codigo: CodigoErro;
  detalhes?: unknown;

  constructor(status: number, codigo: CodigoErro, mensagem: string, detalhes?: unknown) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
    this.detalhes = detalhes;
  }
}

export const naoEncontrado = (oQue = 'Recurso') => new ErroApi(404, 'NAO_ENCONTRADO', `${oQue} não encontrado.`);

export const rotaInexistente: RequestHandler = (req, _res, next) => {
  next(new ErroApi(404, 'NAO_ENCONTRADO', `A rota ${req.method} ${req.path} não existe.`));
};

export const tratarErros: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ErroApi) {
    res.status(err.status).json({
      erro: { codigo: err.codigo, mensagem: err.message, ...(err.detalhes !== undefined && { detalhes: err.detalhes }) },
    });
    return;
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ erro: { codigo: 'VALIDACAO', mensagem: 'O corpo da requisição não é um JSON válido.' } });
    return;
  }
  if (err?.type === 'entity.too.large') {
    res.status(413).json({ erro: { codigo: 'VALIDACAO', mensagem: 'O corpo da requisição é grande demais (máx. 100 kB).' } });
    return;
  }
  console.error(`[${req.requestId}] erro inesperado:`, err);
  res.status(500).json({ erro: { codigo: 'ERRO_INTERNO', mensagem: 'Erro interno. Tente novamente mais tarde.' } });
};
