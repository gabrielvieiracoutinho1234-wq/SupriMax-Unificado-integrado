import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Em desenvolvimento, /api é encaminhado para o backend (porta 3001).
export default defineConfig({
  // Caminho base do repositório no GitHub Pages.
  base: '/SupriMax-Unificado-integrado/',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:3001' },
  },
});
