import type { ReactNode } from 'react';

export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  return (
    <p className="carregando" role="status">
      {texto}
    </p>
  );
}

export function Erro({ mensagem, detalhes = [], aoTentarDeNovo }: { mensagem: string; detalhes?: string[]; aoTentarDeNovo?: () => void }) {
  return (
    <div className="aviso aviso-erro" role="alert">
      <p>{mensagem}</p>
      {detalhes.length > 0 && (
        <ul>
          {detalhes.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      )}
      {aoTentarDeNovo && (
        <button type="button" className="botao-link" onClick={aoTentarDeNovo}>
          Tentar de novo
        </button>
      )}
    </div>
  );
}

export function Sucesso({ children }: { children: ReactNode }) {
  return (
    <div className="aviso aviso-sucesso" role="status">
      {children}
    </div>
  );
}
