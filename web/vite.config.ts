import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The React port of the game. Shared art (companion, story, favicon) lives in public/assets and is served at
// /assets, the same URLs the legacy game uses (legacy/assets is a symlink to it).
export default defineConfig({
  plugins: [react()],
  build: { assetsDir: 'static' }, // keep bundled JS/CSS apart from the art in public/assets
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
})
