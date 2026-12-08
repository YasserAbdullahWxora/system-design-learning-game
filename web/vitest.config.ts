import { defineConfig } from 'vitest/config'

// Unit + parity tests for the framework-free core (web/src/core). Runs in Node: no DOM.
export default defineConfig({
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
  test: { include: ['test/**/*.test.ts'], environment: 'node' },
})
