import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { api } from './server/api.js'

const attach = server => { server.middlewares.use(api) }
export default defineConfig({
  plugins: [react(), { name: 'portfolio-api', configureServer: attach, configurePreviewServer: attach }],
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.portfolio-private/**', '**/admin.sha256', '**/portfolio.json*'] } },
})
