import { test as base, expect, type Page } from '@playwright/test';
import { target } from './targets';
import { PlaygroundPage } from '../pages/playground';

/**
 * Saved-state contract: the React port must read and write the same localStorage keys,
 * so a learner's board, profile and progress survive the switch.
 */
export const STORAGE = {
  profile: 'sd2:profile',
  playground: 'sd2:playground',
  playgroundUi: 'sd2:playground:ui',
  playgroundTour: 'sd2:tour:pg:v2',
  custom: 'sd:custom',
} as const;

/** A returning learner: profile chosen (no first-run wizard) and the Playground tour already seen. */
export async function seedReturningLearner(page: Page, extra: Record<string, unknown> = {}) {
  const items: Record<string, string> = {
    [STORAGE.profile]: JSON.stringify({ level: 'free', chosen: true, explore: true }),
    [STORAGE.playgroundTour]: '1',
    'sd3:intro': '1',
  };
  for (const [k, v] of Object.entries(extra)) items[k] = typeof v === 'string' ? v : JSON.stringify(v);
  // runs before any page script, only once per test (so reloads keep what the app saved)
  await page.addInitScript((seed) => {
    if (sessionStorage.getItem('__e2e_seeded')) return;
    localStorage.clear();
    for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
    sessionStorage.setItem('__e2e_seeded', '1');
  }, items);
}

type Fixtures = { pg: PlaygroundPage };

export const test = base.extend<Fixtures>({
  pg: async ({ page }, use) => {
    await seedReturningLearner(page);
    const pg = new PlaygroundPage(page);
    await pg.open();
    await use(pg);
  },
});

export { expect, target };
