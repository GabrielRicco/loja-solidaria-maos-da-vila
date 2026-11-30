import type { ReactNode } from 'react';
import { rotuloCategoria, type Categoria } from '../api/tipos.ts';

const CORES: Record<Categoria, { fundo: string; traco: string }> = {
  croche: { fundo: '#f4dcc3', traco: '#b5523b' },
  bordado: { fundo: '#e3ecd6', traco: '#5b6b2f' },
  ceramica: { fundo: '#f0dfd2', traco: '#8a4b2f' },
  bolsas: { fundo: '#dde7ee', traco: '#33607a' },
  sabonetes: { fundo: '#efe6f5', traco: '#7a4f93' },
};

const FORMAS: Record<Categoria, ReactNode> = {
  croche: (
    <>
      <circle cx="60" cy="45" r="22" />
      <path d="M42 33c10 6 26 6 36 0M39 46c12 6 30 6 42 0M44 60c9 4 23 4 32 0" />
      <path d="M80 58c10 6 18 8 26 4" />
    </>
  ),
  bordado: (
    <>
      <circle cx="60" cy="45" r="26" />
      <circle cx="60" cy="45" r="21" />
      <circle cx="60" cy="39" r="5" />
      <path d="M60 44v15M60 52c-6-2-9-6-9-6M60 55c6-2 9-6 9-6" />
    </>
  ),
  ceramica: (
    <>
      <path d="M45 24h30l-3 8c8 6 8 26-3 34H51c-11-8-11-28-3-34z" />
      <path d="M49 40h22" />
    </>
  ),
  bolsas: (
    <>
      <path d="M36 38h48l-5 32H41z" />
      <path d="M48 38c0-14 24-14 24 0" />
    </>
  ),
  sabonetes: (
    <>
      <rect x="38" y="40" width="44" height="26" rx="8" />
      <circle cx="50" cy="28" r="5" />
      <circle cx="64" cy="22" r="3.5" />
      <circle cx="74" cy="30" r="4" />
    </>
  ),
};

/** Ilustração SVG por categoria (o projeto não usa fotos baixadas da internet). */
export function Ilustracao({ categoria, className }: { categoria: Categoria; className?: string }) {
  const { fundo, traco } = CORES[categoria];
  return (
    <svg viewBox="0 0 120 90" className={className} role="img" aria-label={`Ilustração de ${rotuloCategoria(categoria).toLowerCase()}`}>
      <rect width="120" height="90" fill={fundo} />
      <g fill="none" stroke={traco} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        {FORMAS[categoria]}
      </g>
    </svg>
  );
}
