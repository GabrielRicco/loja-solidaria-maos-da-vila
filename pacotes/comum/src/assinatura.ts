import { createHmac, timingSafeEqual } from 'node:crypto';

/** Diferença máxima aceita entre o timestamp da assinatura e o relógio local. */
export const TOLERANCIA_SEGUNDOS = 300;

function calcular(segredo: string, timestamp: number, corpo: string): string {
  return createHmac('sha256', segredo).update(`${timestamp}.${corpo}`).digest('hex');
}

/** Gera o valor do header X-Assinatura: "t=<unix>,v1=<hmac-sha256 em hex>". */
export function assinar(segredo: string, corpo: string, agoraSeg = Math.floor(Date.now() / 1000)): string {
  return `t=${agoraSeg},v1=${calcular(segredo, agoraSeg, corpo)}`;
}

/** Confere o header X-Assinatura. Retorna false se faltar, estiver adulterado ou vencido. */
export function verificarAssinatura(
  segredo: string,
  corpo: string,
  header: string | undefined,
  agoraSeg = Math.floor(Date.now() / 1000),
): boolean {
  if (!header) return false;
  const partes = new Map<string, string>();
  for (const parte of header.split(',')) {
    const i = parte.indexOf('=');
    if (i > 0) partes.set(parte.slice(0, i).trim(), parte.slice(i + 1).trim());
  }
  const t = Number(partes.get('t'));
  const v1 = partes.get('v1');
  if (!Number.isInteger(t) || !v1 || !/^[0-9a-f]{64}$/.test(v1)) return false;
  if (Math.abs(agoraSeg - t) > TOLERANCIA_SEGUNDOS) return false;
  const esperado = Buffer.from(calcular(segredo, t, corpo), 'hex');
  return timingSafeEqual(esperado, Buffer.from(v1, 'hex'));
}
