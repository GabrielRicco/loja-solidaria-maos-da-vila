import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import { chamarApi, ErroDaApi, type OpcoesChamada } from '../api/cliente.ts';
import { encerrarSessao, lerSessao } from './sessao.ts';

/** Chamada à API com o token da coordenação. Se a sessão expirou (401), volta para o login. */
export function useApiAdmin() {
  const navegar = useNavigate();
  return useCallback(
    async <T>(caminho: string, opcoes: OpcoesChamada = {}): Promise<T> => {
      try {
        return await chamarApi<T>(caminho, { ...opcoes, token: lerSessao()?.token });
      } catch (e) {
        if (e instanceof ErroDaApi && e.status === 401) {
          encerrarSessao();
          navegar('/admin/login', { replace: true, state: { expirou: true } });
        }
        throw e;
      }
    },
    [navegar],
  );
}
