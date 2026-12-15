import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Telegram Web App sinovi uchun HTTPS tunnel domenlariga ruxsat
    allowedHosts: ['.trycloudflare.com', '.ngrok-free.app', '.ngrok.app'],
    // Web App → bot ichidagi HTTP server (rasmli shikoyatlar)
    proxy: { '/api': 'http://127.0.0.1:8081' },
  },
})
