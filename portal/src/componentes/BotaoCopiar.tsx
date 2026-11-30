import { useState } from 'react';

export function BotaoCopiar({ texto, rotulo = 'Copiar' }: { texto: string; rotulo?: string }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      window.prompt('Copie o texto abaixo:', texto);
    }
  }

  return (
    <button type="button" className="botao botao-secundario" onClick={copiar}>
      {copiado ? 'Copiado!' : rotulo}
    </button>
  );
}
