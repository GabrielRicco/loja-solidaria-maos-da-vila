import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './App.tsx';
import { ProvedorCarrinho } from './carrinho/ContextoCarrinho.tsx';
import './estilos.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ProvedorCarrinho>
        <App />
      </ProvedorCarrinho>
    </BrowserRouter>
  </StrictMode>,
);
