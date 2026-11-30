import { Route, Routes } from 'react-router';
import { Layout } from './componentes/Layout.tsx';
import { Acompanhar } from './paginas/Acompanhar.tsx';
import { Carrinho } from './paginas/Carrinho.tsx';
import { Checkout } from './paginas/Checkout.tsx';
import { Inicio } from './paginas/Inicio.tsx';
import { Loja } from './paginas/Loja.tsx';
import { NaoEncontrada } from './paginas/NaoEncontrada.tsx';
import { Pagamento } from './paginas/Pagamento.tsx';
import { ProdutoPagina } from './paginas/ProdutoPagina.tsx';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="loja" element={<Loja />} />
        <Route path="produto/:id" element={<ProdutoPagina />} />
        <Route path="carrinho" element={<Carrinho />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="pedido/:codigo/pagamento" element={<Pagamento />} />
        <Route path="acompanhar" element={<Acompanhar />} />
        <Route path="acompanhar/:codigo" element={<Acompanhar />} />
        <Route path="*" element={<NaoEncontrada />} />
      </Route>
    </Routes>
  );
}
