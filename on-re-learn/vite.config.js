import process from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const apiPort = process.env.ONRELEARN_API_PORT || '8080'
if (!/^\d{1,5}$/.test(apiPort) || Number(apiPort) > 65535) {
  throw new Error('ONRELEARN_API_PORT must be a valid port')
}

export default defineConfig({
  // Never load environment files or blindly copy a static directory.
  envDir: false,
  publicDir: false,
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    fs: {
      deny: ['.env', '.env.*', '**/.env*', '**/application.properties', '*.{crt,pem}', '**/.git/**'],
    },
    proxy: { '/api': { target: `http://127.0.0.1:${apiPort}` } },
  },
})
