import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // O .env (opcional) fica na raiz do repositório, junto com o dos outros serviços.
  envDir: '..',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icone.svg'],
      manifest: {
        name: 'Loja Solidária Mãos da Vila',
        short_name: 'Mãos da Vila',
        description: 'Artesanato da Cooperativa de Artesãs Mãos da Vila, com pagamento por PIX.',
        lang: 'pt-BR',
        start_url: '/',
        display: 'standalone',
        background_color: '#fbf6ee',
        theme_color: '#b5523b',
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
