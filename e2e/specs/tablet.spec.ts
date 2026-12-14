import { test, expect } from '../support/fixtures';
import { target } from '../support/targets';

// UX audit 2026-12-14: on a tablet the bars and the dock stay on screen, and the side panels take turns.
test.skip(target.name !== 'react', 'React app only');

/** What a player does after adding a component: close the drawer to see the board. */
async function closeDrawer(page: import('@playwright/test').Page) {
  const hide = page.getByTestId('pg-library-hide');
  if (await hide.isVisible()) await hide.click();
}

const SIZES = [
  { name: 'large tablet landscape', width: 1180, height: 820 },
  { name: 'tablet landscape', width: 1024, height: 768 },
  { name: 'tablet portrait', width: 768, height: 1024 },
  { name: 'small tablet', width: 600, height: 960 },
];

for (const s of SIZES) {
  test.describe(`Playground on a ${s.name} (${s.width}×${s.height})`, () => {
    test.use({ viewport: { width: s.width, height: s.height } });

    test('the file bar, the view bar and the dock are fully on screen, and the page does not scroll sideways', async ({ pg, page }) => {
      await pg.addComponent('app');
      await closeDrawer(page);
      await pg.connect(pg.node('client'), pg.node('app'));
      for (const sel of ['.pg-filebar', '.pg-view', '.pg-dock']) {
        const box = await page.locator(sel).first().boundingBox();
        expect(box, sel).not.toBeNull();
        expect(box!.x, `${sel} left edge`).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width, `${sel} right edge`).toBeLessThanOrEqual(s.width + 1);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    });

    test('Run is reachable and the results panel stays inside the screen while traffic runs', async ({ pg, page }) => {
      await pg.addComponent('app');
      await closeDrawer(page);
      await pg.connect(pg.node('client'), pg.node('app'));
      await pg.live.click();
      await expect(pg.sim).toBeVisible();
      const stop = await pg.live.boundingBox();
      expect(stop!.x).toBeGreaterThanOrEqual(0);
      expect(stop!.x + stop!.width).toBeLessThanOrEqual(s.width);
      const run = await pg.sim.boundingBox();
      expect(run!.x).toBeGreaterThanOrEqual(0);
      expect(run!.x + run!.width).toBeLessThanOrEqual(s.width);
      // the results start under the two top bars, never over them
      const bars = await page.evaluate(() => Math.max(...['.pg-filebar', '.pg-view'].map((q) => document.querySelector(q)!.getBoundingClientRect().bottom)));
      expect(run!.y).toBeGreaterThanOrEqual(bars - 1);
    });
  });
}

test.describe('Playground on a tablet: one side panel at a time', () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test('opening the drawer hides the results, closing it brings them back, and starting traffic closes the drawer', async ({ pg, page }) => {
    await pg.addComponent('app');
    await page.getByTestId('pg-library-hide').click();
    await pg.connect(pg.node('client'), pg.node('app'));
    await pg.live.click();
    await expect(pg.sim).toBeVisible();
    await expect(pg.library).toBeHidden(); // starting traffic closed it
    await page.getByTestId('pg-library-open').click();
    await expect(pg.library).toBeVisible();
    await expect(pg.sim).toBeHidden();
    await page.getByTestId('pg-library-hide').click();
    await expect(pg.sim).toBeVisible();
  });
});

test.describe('Playground on a desktop: both panels can stay open', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('the drawer and the results sit side by side', async ({ pg }) => {
    await pg.addComponent('app');
    await pg.connect(pg.node('client'), pg.node('app'));
    await pg.showComponents(); // the drawer is open
    await expect(pg.library).toBeVisible();
    await pg.live.click();
    await expect(pg.sim).toBeVisible();
    await expect(pg.library).toBeVisible();
  });
});
