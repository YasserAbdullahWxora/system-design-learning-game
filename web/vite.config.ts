import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The React port of the game. Shared art (companion, story, favicon) stays in ../assets
// and is served at /assets, the same URLs the legacy game uses.
export default defineConfig({
  plugins: [react()],
  server: { fs: { allow: ['..'] } },
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
})
