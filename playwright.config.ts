import { defineConfig, devices } from '@playwright/test';
import { target } from './e2e/support/targets';

/**
 * One e2e suite, two targets:
 *   E2E_TARGET=legacy (default) → the current vanilla-JS game, served as static files.
 *   E2E_TARGET=react            → the React port (Vite dev server), once it exists.
 * The specs never change during the migration: a React screen is "done" when its specs pass on both targets.
 */
export default defineConfig({
  testDir: './e2e/specs',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: target.baseURL,
    locale: 'ar-EG',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: `chromium-${target.name}`, use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    command: target.serve,
    url: target.baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    stdout: 'ignore',
    stderr: 'ignore',
  },
});
