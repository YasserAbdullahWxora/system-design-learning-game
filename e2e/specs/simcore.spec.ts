import { expect, test } from '../support/fixtures';
import { target } from '../support/targets';
import { openSettings } from '../support/settings';

/* The simulation core (docs/plan-playground-product.md, C2 / C3 / C4 / C8). New in React only: legacy is frozen. */
test.describe('Simulation core', () => {
  test.skip(target.name !== 'react', 'the simulation core is React only');

  test('C3: a card has copies, a capacity and (a Cache) a hit rate; they show, save and survive a reload', async ({ pg, page }) => {
    await pg.open();
    await pg.addComponent('app');
    await pg.addComponent('cache');
    await pg.node('app').click({ force: true });
    await openSettings(page);
    await expect(page.getByTestId('cfg-hit')).toHaveCount(0); // an App has no hit rate
    const inst = page.getByTestId('cfg-instances');
    await inst.fill('3');
    await inst.press('Enter');
    await expect(pg.node('app').getByTestId('node-instances')).toHaveText('×3');
    await page.getByTestId('cfg-capacity').fill('200');
    await page.getByTestId('cfg-capacity').press('Enter');

    await pg.node('cache').click({ force: true });
    await openSettings(page);
    const hit = page.getByTestId('cfg-hit');
    await expect(hit).toHaveValue('80');
    await hit.fill('95');
    await hit.press('Enter');

    const saved = await pg.savedBoard();
    expect(saved.design).toBe(2);
    expect(saved.nodes.find((n: { type: string }) => n.type === 'app')).toMatchObject({ instances: 3, capacity: 200 });
    expect(saved.nodes.find((n: { type: string }) => n.type === 'cache')).toMatchObject({ hitRate: 0.95 });

    await page.reload();
    await expect(pg.node('app').getByTestId('node-instances')).toHaveText('×3');
    await pg.node('app').click({ force: true });
    await openSettings(page);
    await expect(page.getByTestId('cfg-capacity')).toHaveValue('200');
    // a bad value goes back to what it was
    await page.getByTestId('cfg-instances').fill('0');
    await page.getByTestId('cfg-instances').press('Enter');
    await expect(page.getByTestId('cfg-instances')).toHaveValue('1');
  });

  test('C3: more copies make the bottleneck go away', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    await pg.live.click();
    const before = await pg.node('app').first().getByTestId('node-live').textContent();
    await pg.stopSim();
    await pg.node('app').first().click({ force: true });
    await openSettings(page);
    await page.getByTestId('cfg-instances').fill('5');
    await page.getByTestId('cfg-instances').press('Enter');
    await pg.live.click();
    const after = await pg.node('app').first().getByTestId('node-live').textContent();
    const pct = (t: string | null) => Number(/(\d+)%/.exec(t || '')?.[1]);
    expect(pct(after)).toBeLessThan(pct(before));
  });

  test('C2: an arrow says what it carries, it shows on the arrow and is saved', async ({ pg, page }) => {
    await pg.open();
    await pg.addComponent('app');
    await pg.addComponent('thirdparty');
    await pg.connect(pg.node('app'), pg.node('thirdparty'));
    const label = page.getByTestId('edge-label');
    await label.click();
    await expect(page.getByTestId('edge-carries')).toBeVisible();
    await page.locator('[data-testid="edge-carries-choice"][data-carries="write"]').click();
    await expect(page.getByTestId('edge-carries-tag')).toHaveText(/كتابة/);
    const saved = await pg.savedBoard();
    expect(saved.edges[0]).toMatchObject({ carries: 'write' });
    await page.reload();
    await expect(page.getByTestId('edge-carries-tag')).toHaveText(/كتابة/);
    // back to everything: nothing is saved for it
    await page.getByTestId('edge-label').click();
    await page.locator('[data-testid="edge-carries-choice"][data-carries="all"]').click();
    await expect(page.getByTestId('edge-carries-tag')).toHaveCount(0);
    expect((await pg.savedBoard()).edges[0].carries).toBeUndefined();
  });

  test('C4: the panel shows p95 next to latency', async ({ pg }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    await pg.openSim();
    await expect(pg.metric('p95')).toHaveText(/^\d+ms$/);
    expect(Number((await pg.metric('p95').textContent())!.replace('ms', ''))).toBeGreaterThanOrEqual(Number((await pg.metric('Latency').textContent())!.replace('ms', '')) * 0.5);
  });

  test('C8: a Queue with no Worker is said before running, and clicking it jumps to the card', async ({ pg, page }) => {
    await pg.open();
    await pg.addComponent('app');
    await pg.addComponent('db');
    await pg.addComponent('queue');
    await pg.connect(pg.board.locator('[data-type="client"]').first(), pg.node('app'));
    await pg.connect(pg.node('app'), pg.node('db'));
    await pg.connect(pg.node('app'), pg.node('queue'));
    const box = page.getByTestId('pg-validation');
    await expect(box).toBeVisible();
    await expect(box.locator('[data-code="queue-no-worker"]')).toContainText('Worker');
    // fix it: the message goes away
    await pg.addComponent('worker');
    await pg.connect(pg.node('queue'), pg.node('worker'));
    await expect(box.locator('[data-code="queue-no-worker"]')).toHaveCount(0);
  });

  test('C8: a sound design has no validation box, and it is gone while traffic runs', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    await expect(page.getByTestId('pg-validation')).toHaveCount(0);
    await pg.addComponent('app'); // an App Server that leads nowhere
    await expect(page.getByTestId('pg-validation')).toBeVisible();
    await pg.live.click();
    await expect(page.getByTestId('pg-validation')).toHaveCount(0);
  });
  test('T-079: a CDN that ends the line is a folded note, not a problem; a Cache with no Database is a problem; notes never block a run', async ({ pg, page }) => {
    await pg.open();
    await pg.addComponent('cdn');
    await pg.connect(pg.board.locator('[data-type="client"]').first(), pg.node('cdn'));
    await expect(page.getByTestId('pg-validation')).toHaveCount(0); // a note is not a problem
    const notes = page.getByTestId('pg-notes');
    await expect(notes).toBeVisible();
    await expect(page.getByTestId('pg-note-item')).toHaveCount(0); // folded
    await page.getByTestId('pg-notes-toggle').click();
    await expect(notes.locator('[data-code="no-exit"]')).toContainText('لأن');
    // the run is not blocked
    await pg.live.click();
    await expect(page.getByTestId('pg-notes')).toHaveCount(0);
    await pg.live.click();
    // a Cache that leads nowhere is a problem and is counted
    await pg.addComponent('cache');
    await pg.connect(pg.board.locator('[data-type="client"]').first(), pg.node('cache'));
    await expect(page.getByTestId('pg-validation').locator('[data-code="no-exit"]')).toContainText('لأن');
    await expect(page.getByTestId('pg-validation').locator('h4')).toContainText('في مشكلة');
  });
});
