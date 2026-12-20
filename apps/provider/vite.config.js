import vite404 from '../../packages/ui/vite404.mjs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react(), vite404()],
  server: { proxy: { '/api': 'http://localhost:3000' } },
})
