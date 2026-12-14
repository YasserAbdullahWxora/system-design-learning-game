import { expect, test } from '../support/fixtures';
import { target } from '../support/targets';

/* The numbers you decide with (docs/plan-playground-product.md, C9 to C13). New in React only: legacy is frozen. */
/** Open the Playground on a design with its own load (the saved board carries the traffic). */
async function openWith(pg: { page: import('@playwright/test').Page; nodes: import('@playwright/test').Locator }, nodes: object[], edges: object[], traffic: object) {
  await pg.page.evaluate((saved) => {
    for (const k of Object.keys(localStorage)) if (k.startsWith('sd3:board')) localStorage.removeItem(k);
    localStorage.setItem('sd2:playground', JSON.stringify(saved));
  }, { layout: 'cards', nodes, edges, stickies: [], traffic, farMs: 0, spike: 1.3, mix: 'custom' });
  await pg.page.reload();
  await expect(pg.nodes).toHaveCount(nodes.length);
}

test.describe('Simulation numbers', () => {
  test.skip(target.name !== 'react', 'the simulation numbers are React only');

  test('C9: a card says why requests fail, in plain words, with the fix on hover', async ({ pg, page }) => {
    await pg.open();
    await openWith(pg, [
      { id: 'u', type: 'client', x: 0, y: 200 },
      { id: 'a', type: 'app', x: 300, y: 200 },
      { id: 'd', type: 'db', x: 600, y: 100 },
      { id: 'q', type: 'queue', x: 600, y: 300 },
    ], [{ from: 'u', to: 'a' }, { from: 'a', to: 'd' }, { from: 'a', to: 'q' }], { static: 0, read: 50, write: 10, upload: 10 });
    await expect(page.getByTestId('node-fail')).toHaveCount(0); // nothing runs yet
    await pg.live.click();
    const why = pg.node('queue').getByTestId('node-fail');
    await expect(why).toHaveText('مفيش Worker');
    await expect(why).toHaveAttribute('title', /Worker/);
    // add the Worker: the reason goes away
    await pg.stopSim();
    await pg.addComponent('worker');
    await pg.connect(pg.node('queue'), pg.node('worker'));
    await pg.live.click();
    await expect(page.getByTestId('node-fail')).toHaveCount(0);
  });
});

test.describe('C10: before and after', () => {
  test.skip(target.name !== 'react', 'React only');

  test('pin a run, add a Cache, and the panel says what it did', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    await pg.live.click();
    await expect(page.getByTestId('pg-compare')).toBeVisible();
    await page.getByTestId('pg-pin').click();
    await expect(page.getByTestId('pg-compare-same')).toBeVisible();
    // edit while stopped: a Cache between the App and the Database
    await pg.stopSim();
    await pg.addComponent('cache');
    await pg.connect(pg.node('app'), pg.node('cache'));
    await pg.connect(pg.node('cache'), pg.node('db'));
    await pg.live.click();
    await expect(page.getByTestId('pg-compare-change')).toHaveText('+ Cache');
    const db = page.locator('[data-testid="pg-compare-delta"][data-key="db"]');
    await expect(db).toHaveText(/DB −\d+%/);
    await expect(page.locator('[data-testid="pg-compare-delta"][data-key="cost"]')).toHaveText(/التكلفة \+\$\d+/);
    await page.getByTestId('pg-unpin').click();
    await expect(page.getByTestId('pg-pin')).toBeVisible();
  });
});

test.describe('C11 and C13: breaking point and a clean panel', () => {
  test.skip(target.name !== 'react', 'React only');

  test('C11: the panel says how far the load can grow and who falls first', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    await pg.live.click();
    const box = page.getByTestId('pg-breaking');
    await expect(box).toContainText('بيستحمل لحد');
    await expect(box).toContainText(/×\d/);
    await expect(page.getByTestId('pg-breaking-first')).toHaveText(/App Server|Database/);
  });

  test('C13: no «التعقيد», no duplicated SPOF tile, and availability is said as downtime', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('shortener'); // it has a SPOF requirement
    await pg.live.click();
    await expect(page.getByTestId('pg-metrics')).not.toContainText('التعقيد');
    await expect(pg.metric('Downtime')).toHaveText(/دقيقة|ساعة|يوم|أقل من دقيقة|الشهر/);
    await expect(page.getByTestId('pg-metrics').locator('.pm', { hasText: 'SPOF' })).toHaveCount(0);
    await expect(page.locator('[data-testid="pg-requirement"][data-id="spof"]')).toBeVisible();
    await pg.stopSim();
    await pg.loadUseCase('blog'); // no SPOF requirement: the tile is back
    await pg.live.click();
    await expect(pg.metric('SPOF')).toBeVisible();
  });
});

test.describe('C7: what the simulation does and does not compute', () => {
  test.skip(target.name !== 'react', 'React only');

  test('the Help tab has the page, with both lists', async ({ pg, page }) => {
    await pg.open();
    await pg.openTab('pg-tab-help');
    const box = page.getByTestId('pg-help-model');
    await expect(box).toBeVisible();
    await box.locator('summary').click();
    await expect(box).toContainText('model مش benchmark');
    await expect(page.getByTestId('pg-help-computes').locator('li').first()).toBeVisible();
    await expect(page.getByTestId('pg-help-skipped')).toContainText('autoscaling');
  });
});
