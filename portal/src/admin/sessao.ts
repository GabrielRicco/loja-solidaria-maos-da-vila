export type Sessao = { token: string; nome: string };

const CHAVE = 'sessao-admin-maos-da-vila';
// Cópia em memória: o login funciona mesmo quando o navegador bloqueia o localStorage.
let emMemoria: Sessao | null = null;

export function lerSessao(): Sessao | null {
  if (emMemoria) return emMemoria;
  try {
    const salva = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Sessao | null;
    emMemoria = salva && typeof salva.token === 'string' ? salva : null;
  } catch {
    emMemoria = null;
  }
  return emMemoria;
}

export function salvarSessao(sessao: Sessao): void {
  emMemoria = sessao;
  try {
    localStorage.setItem(CHAVE, JSON.stringify(sessao));
  } catch {
    // sem armazenamento: a sessão vale só nesta aba
  }
}

export function encerrarSessao(): void {
  emMemoria = null;
  try {
    localStorage.removeItem(CHAVE);
  } catch {
    // nada a fazer
  }
}
