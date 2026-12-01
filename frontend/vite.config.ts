import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

import { cloudflare } from "@cloudflare/vite-plugin";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), cloudflare()],
  server: {
    // Para compartir el entorno local por un túnel (ngrok): el navegador remoto llama a /api
    // en el mismo dominio y Vite lo reenvía al Django local. Solo aplica al servidor de desarrollo.
    proxy: {
      '/api': { target: 'http://127.0.0.1:8000', changeOrigin: true },
    },
  },
})
