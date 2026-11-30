import { Route, Routes } from 'react-router';
import { Layout } from './componentes/Layout.tsx';
import { Carrinho } from './paginas/Carrinho.tsx';
import { Inicio } from './paginas/Inicio.tsx';
import { Loja } from './paginas/Loja.tsx';
import { NaoEncontrada } from './paginas/NaoEncontrada.tsx';
import { ProdutoPagina } from './paginas/ProdutoPagina.tsx';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="loja" element={<Loja />} />
        <Route path="produto/:id" element={<ProdutoPagina />} />
        <Route path="carrinho" element={<Carrinho />} />
        <Route path="*" element={<NaoEncontrada />} />
      </Route>
    </Routes>
  );
}
