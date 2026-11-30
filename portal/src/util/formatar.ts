import type { StatusPedido } from '../api/tipos.ts';

export const formatarReais = (centavos: number): string =>
  (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const formatarData = (iso: string | null): string =>
  iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';

export const ROTULOS_STATUS: Record<StatusPedido, string> = {
  aguardando_pagamento: 'Aguardando pagamento',
  pago: 'Pago',
  enviado: 'Enviado',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
};

/**
 * "1.234,56" -> 123456; "25.90" -> 2590. Devolve null para texto vazio, inválido, negativo ou ambíguo.
 * Com vírgula, os pontos são separadores de milhar. Sem vírgula, um único ponto seguido de 1 ou 2
 * dígitos no fim é decimal; nos demais casos os pontos são separadores de milhar.
 */
export function reaisParaCentavos(texto: string): number | null {
  const t = texto.trim();
  if (!t) return null;
  let limpo: string;
  if (t.includes(',')) {
    if (/,\d{3,}$/.test(t)) return null;
    limpo = t.replace(/\./g, '').replace(',', '.');
  } else if (/^\d+\.\d{1,2}$/.test(t)) {
    limpo = t;
  } else {
    limpo = t.replace(/\./g, '');
  }
  const valor = Number(limpo);
  return Number.isFinite(valor) && valor >= 0 ? Math.round(valor * 100) : null;
}

/** 2590 -> "25,90" (para preencher campos de formulário). */
export const centavosParaTexto = (centavos: number): string => (centavos / 100).toFixed(2).replace('.', ',');
