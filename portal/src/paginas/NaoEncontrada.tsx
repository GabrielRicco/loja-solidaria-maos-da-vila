import { Link } from 'react-router';

export function NaoEncontrada() {
  return (
    <div className="vazio">
      <h1>Página não encontrada</h1>
      <p>O endereço que você abriu não existe.</p>
      <Link to="/" className="botao">
        Voltar para o início
      </Link>
    </div>
  );
}
