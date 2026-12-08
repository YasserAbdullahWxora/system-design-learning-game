import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url))

// The React port of the game. Shared art (companion, story, favicon) lives in public/assets and is served at
// /assets, the same URLs the legacy game uses (legacy/assets is a symlink to it).
//
// Migration bridge (docs/plan-react-migration.md): the board is React since step 6, but the icon and sound helpers
// (legacy/js/icons.js, sound.js) and the stylesheet are still shared with the vanilla game. `@legacy` reaches exactly
// those two folders outside web/. One copy of that code, so the two versions never drift.
export default defineConfig({
  plugins: [react()],
  build: { assetsDir: 'static' }, // keep bundled JS/CSS apart from the art in public/assets
  resolve: {
    alias: {
      '@legacy': here('../legacy'),
      '@': here('./src'),
    },
  },
  server: { fs: { allow: [here('.'), here('../legacy/js'), here('../legacy/css')] } },
})
