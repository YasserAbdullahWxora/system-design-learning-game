import { expect, test } from '../support/fixtures';
import { target } from '../support/targets';
import { openSettings } from '../support/settings';

/* «سيستم حقيقي» (docs/plan-playground-product.md, C12 / C15 – C20). New in React only: legacy is frozen. */
test.describe('Real system', () => {
  test.skip(target.name !== 'react', 'the real-system tasks are React only');

  test('C16: Auto turns a card into min..max instances, the panel says what the spike asks for, and it is saved', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    await pg.node('app').first().click({ force: true });
    await openSettings(page);
    await page.getByTestId('cfg-more').click();
    await page.getByTestId('cfg-autoscale').click();
    await expect(page.getByTestId('cfg-instances')).toHaveCount(0);
    await page.getByTestId('cfg-as-max').fill('30');
    await page.getByTestId('cfg-as-max').press('Enter');
    await page.getByTestId('cfg-as-warmup').fill('45');
    await page.getByTestId('cfg-as-warmup').press('Enter');
    await expect(pg.node('app').first().getByTestId('node-instances')).toHaveText(/×1–30/);
    const saved = await pg.savedBoard();
    expect(saved.nodes.find((n: { type: string }) => n.type === 'app')).toMatchObject({ autoscale: { min: 1, max: 30, warmup: 45 } });
    await pg.live.click();
    const row = page.getByTestId('pg-scaling-row');
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('45');
    await page.reload();
    await expect(pg.node('app').first().getByTestId('node-instances')).toHaveText(/×1–30/);
    // turning it off goes back to plain instances
    await pg.node('app').first().click({ force: true });
    await openSettings(page);
    await page.getByTestId('cfg-autoscale').click();
    await expect(page.getByTestId('cfg-instances')).toBeVisible();
    expect((await pg.savedBoard()).nodes.find((n: { type: string }) => n.type === 'app').autoscale).toBeUndefined();
  });

  test('C17: retries on a card say a retry storm, a Rate Limiter and a Circuit Breaker show their effect, all saved', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    await pg.node('app').first().click({ force: true });
    await openSettings(page);
    await page.getByTestId('cfg-more').click();
    await page.getByTestId('cfg-retries').fill('5');
    await page.getByTestId('cfg-retries').press('Enter');
    await page.getByTestId('cfg-timeout').fill('800');
    await page.getByTestId('cfg-timeout').press('Enter');
    await page.getByTestId('cfg-ratelimit').fill('500');
    await page.getByTestId('cfg-ratelimit').press('Enter');
    await page.getByTestId('cfg-breaker').click();
    await expect(pg.node('app').first().getByTestId('node-resilience')).toContainText('↻5');
    const saved = await pg.savedBoard();
    expect(saved.nodes.find((n: { type: string }) => n.type === 'app')).toMatchObject({ retries: 5, timeoutMs: 800, rateLimit: 500, breaker: true });
    await pg.live.click();
    const row = page.getByTestId('pg-resilience-row');
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('Rate Limiter');
    await expect(row).toContainText('Circuit Breaker');
    await page.reload();
    await expect(pg.node('app').first().getByTestId('node-resilience')).toContainText('CB');
  });

  test('C15: pick a traffic shape and the panel draws how the design lives through it', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    await pg.live.click();
    const block = page.getByTestId('pg-timeline');
    await expect(block).toBeVisible();
    await expect(page.getByTestId('pg-timeline-chart')).toHaveCount(0);
    for (const id of ['spike', 'ramp', 'day', 'herd']) {
      await block.locator(`[data-testid="pg-timeline-profile"][data-id="${id}"]`).click();
      await expect(page.getByTestId('pg-timeline-chart')).toBeVisible();
      await expect(page.getByTestId('pg-timeline-sum')).toContainText('نجاح');
    }
    // the day is told in clock time when it fails, in seconds otherwise: either way a sentence
    await block.locator('[data-testid="pg-timeline-profile"][data-id="day"]').click();
    await expect(page.getByTestId('pg-timeline-sum')).toHaveText(/%/);
  });

  test('C12: pick faults, run the experiment, read «نجاح وقت الفشل … ورجع؟», combine and cancel', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    await pg.node('app').first().click({ force: true });
    await openSettings(page);
    await page.getByTestId('cfg-more').click();
    await page.getByTestId('cfg-region').fill('us-east');
    await page.getByTestId('cfg-region').press('Enter');
    expect((await pg.savedBoard()).nodes.find((n: { type: string }) => n.type === 'app')).toMatchObject({ region: 'us-east' });
    await pg.live.click();
    const run = page.getByTestId('pg-faults-run');
    await expect(run).toBeDisabled();
    await page.locator('[data-testid="pg-fault"][data-kind="region:us-east"]').click();
    await run.click();
    await expect(page.getByTestId('pg-faults-chart')).toBeVisible();
    await expect(page.getByTestId('pg-faults-result')).toContainText('نجاح وقت الفشل 0%');
    await expect(page.getByTestId('pg-faults-result')).toContainText('ورجع؟ آه');
    // several together, then cancel one: the result follows
    await page.locator('[data-testid="pg-fault"][data-kind="surge"]').click();
    await expect(page.getByTestId('pg-faults-result')).toContainText('نجاح وقت الفشل');
    await page.locator('[data-testid="pg-fault"][data-kind="region:us-east"]').click();
    await expect(page.getByTestId('pg-faults-result')).toContainText('%');
    await page.getByTestId('pg-faults-cancel').click();
    await expect(page.getByTestId('pg-faults-chart')).toHaveCount(0);
    await expect(run).toBeDisabled();
  });

  test('C18: a Cache picks its write mode; write-behind warns about lost writes, and it is saved', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('shop');
    const cache = pg.node('cache').first();
    await cache.click({ force: true });
    await openSettings(page);
    await page.getByTestId('cfg-more').click();
    await expect(page.getByTestId('cfg-cachemode')).toHaveValue('aside');
    await page.getByTestId('cfg-cachemode').selectOption('behind');
    await expect(cache.getByTestId('node-resilience')).toContainText('WB');
    expect((await pg.savedBoard()).nodes.find((n: { type: string }) => n.type === 'cache')).toMatchObject({ cacheMode: 'behind' });
    await pg.live.click();
    await page.getByTestId('pg-sim-toggle').click();
    await expect(page.getByTestId('pg-warnings')).toContainText('Write-behind');
    await page.reload();
    await expect(pg.node('cache').first().getByTestId('node-resilience')).toContainText('WB');
    await pg.node('cache').first().click({ force: true });
    await openSettings(page);
    await page.getByTestId('cfg-cachemode').selectOption('aside');
    expect((await pg.savedBoard()).nodes.find((n: { type: string }) => n.type === 'cache').cacheMode).toBeUndefined();
  });

  test('C19: a Queue says what comes in and what its Workers take, how many Workers it needs, and the backlog on a spike', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('video');
    await pg.live.click();
    const row = page.getByTestId('pg-queue-row');
    await expect(row.first()).toBeVisible();
    await expect(page.getByTestId('pg-queue-need').first()).toContainText('Worker');
    await page.locator('[data-testid="pg-timeline-profile"][data-id="spike"]').click();
    await expect(page.getByTestId('pg-timeline-sum')).toBeVisible();
  });

  test('C20: a call to another region adds its distance (us-east ← Asia 180ms), it is listed and warned about', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    await pg.live.click();
    await expect(page.getByTestId('pg-regions')).toHaveCount(0);
    const lat = async () => Number((await pg.metric('Latency').textContent())!.replace('ms', ''));
    const before = await lat();
    await pg.stopSim();
    const setRegion = async (type: string, r: string) => {
      await pg.node(type).first().click({ force: true });
      await openSettings(page);
      const more = page.getByTestId('cfg-region');
      if (!(await more.isVisible())) await page.getByTestId('cfg-more').click();
      await more.fill(r);
      await more.press('Enter');
    };
    await setRegion('app', 'us-east');
    await setRegion('db', 'asia');
    await pg.live.click();
    await expect(page.getByTestId('pg-region-hop')).toContainText('180ms');
    await expect.poll(lat).toBeGreaterThanOrEqual(before + 100); // only the requests that reach the database pay the 180ms
    await page.getByTestId('pg-sim-toggle').click();
    await expect(page.getByTestId('pg-warnings')).toContainText('+180ms');
  });
});
