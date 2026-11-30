import { useEffect, useState } from 'react';

type Estado<T> = { dados: T | null; erro: string | null; carregando: boolean };

/** Carrega dados ao montar e sempre que `deps` mudar. `recarregar()` busca de novo mantendo os dados atuais na tela. */
export function useDados<T>(carregar: () => Promise<T>, deps: unknown[]) {
  const [estado, setEstado] = useState<Estado<T>>({ dados: null, erro: null, carregando: true });
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let ativo = true;
    setEstado((atual) => ({ ...atual, carregando: true, erro: null }));
    carregar().then(
      (dados) => {
        if (ativo) setEstado({ dados, erro: null, carregando: false });
      },
      (erro: unknown) => {
        if (ativo) setEstado((atual) => ({ ...atual, erro: erro instanceof Error ? erro.message : 'Erro inesperado.', carregando: false }));
      },
    );
    return () => {
      ativo = false;
    };
    // `carregar` muda a cada render; quem decide quando recarregar são `deps` e `versao`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, versao]);

  return { ...estado, recarregar: () => setVersao((v) => v + 1) };
}
