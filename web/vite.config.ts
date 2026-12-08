import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url))

// The React port of the game. Shared art (companion, story, favicon) lives in public/assets and is served at
// /assets, the same URLs the legacy game uses (legacy/assets is a symlink to it).
//
// Migration bridge (docs/plan-react-migration.md, step 2): until the board is rewritten in React (step 6), the
// Playground wraps the legacy board. `@legacy` reaches exactly two folders outside web/: the legacy board script
// (and the icon/sound helpers it calls) and its stylesheet. One copy of that code, so the two versions never drift.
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
