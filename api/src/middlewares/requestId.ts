import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

/** Aceita o X-Request-Id recebido (ou gera um), devolve na resposta e registra uma linha de log. */
export function requestId(logs: boolean): RequestHandler {
  return (req, res, next) => {
    const recebido = req.header('x-request-id');
    req.requestId = recebido && /^[\w-]{1,100}$/.test(recebido) ? recebido : randomUUID();
    res.setHeader('X-Request-Id', req.requestId);
    if (logs) {
      const inicio = performance.now();
      res.on('finish', () => {
        const ms = Math.round(performance.now() - inicio);
        console.log(`${new Date().toISOString()} [${req.requestId}] ${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`);
      });
    }
    next();
  };
}
