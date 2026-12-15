import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // HTTPS tunnels for Telegram Web App testing
    allowedHosts: ['.trycloudflare.com', '.ngrok-free.app', '.ngrok.app'],
    // Web App reports → bot HTTP server
    proxy: { '/api': 'http://127.0.0.1:8081' },
  },
})
