import vite404 from '../packages/ui/vite404.mjs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), vite404()],
  server: { proxy: { '/api': 'http://127.0.0.1:3000' } },
})
