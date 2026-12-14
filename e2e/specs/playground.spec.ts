import { test, expect } from '../support/fixtures';
import { COMPONENTS } from '../support/usecases';
import { target } from '../support/targets';

test.describe('Playground: board and library', () => {
  test('opens with an empty board that only has the user (client)', async ({ pg }) => {
    await expect(pg.nodes).toHaveCount(1);
    await expect(pg.node('client')).toBeVisible();
    await expect(pg.edges).toHaveCount(0);
    await expect(pg.library).toBeVisible();
  });

  test('library lists every component', async ({ pg }) => {
    await pg.showComponents();
    for (const c of COMPONENTS) await expect(pg.paletteItem(c.type)).toContainText(c.label);
  });

  test('search filters the components, and an empty result offers to create one', async ({ pg }) => {
    await pg.showComponents();
    await pg.search.fill('redis');
    await expect(pg.paletteItems).toHaveCount(1);
    await expect(pg.paletteItem('cache')).toBeVisible();
    await pg.search.fill('kafka-does-not-exist');
    await expect(pg.paletteItems).toHaveCount(0);
    await expect(pg.library.getByRole('button', { name: 'اعمله؟' })).toBeVisible();
  });

  test('click on a component adds it; drag drops it on the board', async ({ pg }) => {
    await pg.addComponent('app');
    await expect(pg.node('app')).toHaveCount(1);
    await pg.dragComponent('db', { x: 600, y: 400 });
    await expect(pg.node('db')).toHaveCount(1);
  });

  test('connect tool links two components', async ({ pg }) => {
    await pg.addComponent('app');
    await pg.connect(pg.node('client'), pg.node('app'));
    await expect(pg.edges).toHaveCount(1);
  });

  test('clear empties the board and undo brings it back', async ({ pg, page }) => {
    await pg.addComponent('app');
    await pg.connect(pg.node('client'), pg.node('app'));
    await pg.clear.click();
    await expect(pg.node('app')).toHaveCount(0);
    await expect(pg.edges).toHaveCount(0);
    await page.keyboard.press('ControlOrMeta+z');
    await expect(pg.node('app')).toHaveCount(1);
  });

  test('the library panel hides and opens again', async ({ pg, page }) => {
    await page.getByTestId('pg-library-hide').click();
    await expect(page.getByTestId('pg-library-open')).toBeVisible();
    await page.getByTestId('pg-library-open').click();
    await expect(pg.search).toBeVisible();
  });

  test('the board survives a reload (saved locally)', async ({ pg, page }) => {
    await pg.addComponent('app');
    await pg.addComponent('db');
    await pg.connect(pg.node('client'), pg.node('app'));
    await pg.connect(pg.node('app'), pg.node('db'));
    await page.reload();
    await expect(pg.shell).toBeVisible();
    await expect(pg.nodes).toHaveCount(3);
    await expect(pg.edges).toHaveCount(2);
    const saved = await pg.savedBoard();
    expect(saved.nodes.map((n: { type: string }) => n.type).sort()).toEqual(['app', 'client', 'db']);
  });
});

test.describe('Playground: simulation', () => {
  test('metrics stay empty until the user reaches a database', async ({ pg }) => {
    test.skip(target.name === 'react', 'React: the panel only shows while traffic runs, and an empty board cannot run it');
    await pg.openSim();
    await expect(pg.verdict).toContainText('ابني تصميم');
    await expect(pg.metric('نجاح الطلبات')).toHaveText('-');
  });

  test('a working design shows success, latency and a verdict', async ({ pg }) => {
    await pg.loadUseCase('blog');
    await pg.openSim();
    await expect(pg.metric('نجاح الطلبات')).toHaveText(/^\d+%$/);
    await expect(pg.metric('Latency')).toHaveText(/^(\d+ms|--)$/);
    await expect(pg.verdict.locator('.pg-verdict')).not.toHaveClass(/none/);
    if (target.name === 'legacy') {
      await expect(pg.metric('التكلفة')).toHaveText(/^\$/);
      await expect(pg.cost).toContainText('الإجمالي / شهر');
    }
  });

  test('React: the side panel only shows while traffic runs, and the board stays clean otherwise', async ({ pg }) => {
    test.skip(target.name !== 'react', 'the run-only panel is React only');
    await pg.loadUseCase('blog');
    await expect(pg.sim).toBeHidden();
    await expect(pg.cost).toHaveCount(0);
    await expect(pg.traffic).toHaveCount(0);
    await expect(pg.board.locator('.pin')).toHaveCount(0);
    await pg.openSim();
    await expect(pg.sim).toBeVisible();
    await pg.stopSim();
    await expect(pg.sim).toBeHidden();
  });

  test('React: each use case says what it has to meet, and the panel checks it with a fix for each miss', async ({ pg, page }) => {
    test.skip(target.name !== 'react', 'requirements are React only');
    await pg.loadUseCase('shortener');
    // the card lists the requirements before anything runs
    await expect(page.getByTestId('pg-usecase-requirements')).toContainText('مفيش SPOF');
    await pg.openSim();
    const reqs = page.getByTestId('pg-requirements');
    await expect(reqs).toContainText('2/3');
    await expect(reqs.locator('[data-testid="pg-requirement"][data-ok="1"]')).toHaveCount(2);
    const spof = reqs.locator('[data-testid="pg-requirement"][data-id="spof"]');
    await expect(spof).toHaveAttribute('data-ok', '0');
    await expect(spof).toContainText('Load Balancer');
    await expect(pg.verdict.locator('.pg-verdict')).toHaveClass(/warn/);
    await pg.stopSim();
    // the blog MVP meets all of its own
    await pg.loadUseCase('blog');
    await pg.openSim();
    await expect(reqs).toContainText('3/3');
    await expect(pg.verdict.locator('.pg-verdict')).toHaveClass(/good/);
  });

  test('React: the «تقدير» tab estimates the size from users, compares it with the board, and can set the load', async ({ pg, page }) => {
    test.skip(target.name !== 'react', 'the estimator is React only');
    await pg.loadUseCase('blog');
    await page.getByTestId('pg-tab-estimate').click();
    const est = page.getByTestId('pg-estimator');
    await expect(est).toBeVisible();
    // 1M users × 10 pages, x3 peak, nothing else → 116/s, 347/s at the peak
    await page.getByTestId('est-dau').fill('1000000');
    await page.getByTestId('est-readsPerUser').fill('10');
    await page.getByTestId('est-writesPerUser').fill('0');
    await page.getByTestId('est-uploadsPerUser').fill('0');
    await page.getByTestId('est-peak').fill('3');
    await expect(est.getByTestId('est-qps')).toContainText('116');
    await expect(est.getByTestId('est-qps')).toContainText('347');
    // the App Server row says how many are needed and how many the board has (the blog has 1)
    const app = est.locator('[data-testid="est-row"][data-type="app"]');
    await expect(app).toContainText('عندك');
    await expect(app).toHaveClass(/miss/);
    // a preset fills the numbers; applying sets the board's load
    await est.locator('[data-testid="est-preset"][data-id="social"]').click();
    await page.getByTestId('est-apply').click();
    await expect(pg.toasts.last()).toContainText('الحمل بقى');
    // 300K users × 30 pages ÷ 86,400 ≈ 104 reads/s, and the preset's x3 peak
    await expect.poll(async () => (await pg.savedBoard())?.spike).toBe(3);
    expect(Math.round((await pg.savedBoard()).traffic.read)).toBe(104);
  });

  test('React: «وافق وابني» adds the missing cards and instances, the board then passes the simulation at the peak (A5), and the estimate sits beside the simulation (A6)', async ({ pg, page }) => {
    test.skip(target.name !== 'react', 'the estimator is React only');
    await pg.loadUseCase('blog');
    await page.getByTestId('pg-tab-estimate').click();
    const est = page.getByTestId('pg-estimator');
    await est.locator('[data-testid="est-preset"][data-id="social"]').click();
    const before = (await pg.savedBoard()).nodes.length;
    const plan = est.getByTestId('est-plan');
    await expect(plan).toBeVisible();
    await expect(plan.getByTestId('est-plan-step').first()).toBeVisible();
    await expect(plan.getByTestId('est-plan-after')).toContainText('بتعدّي الذروة');
    // A6: every row either agrees or explains itself as requirement / assumption / observed
    const cmp = est.getByTestId('est-compare');
    await expect(cmp).toBeVisible();
    await expect(cmp.getByTestId('est-compare-row').first()).toContainText('حسبت');
    // approving builds: more cards, and the load is the estimate's
    await plan.getByTestId('est-build').click();
    await expect.poll(async () => (await pg.savedBoard()).nodes.length).toBeGreaterThan(before);
    const saved = await pg.savedBoard();
    expect(saved.nodes.some((n: { type: string }) => n.type === 'cache')).toBe(true);
    expect(saved.nodes.some((n: { instances?: number }) => (n.instances || 1) > 1)).toBe(true);
    expect(saved.spike).toBe(3);
    // the planned board already passes: nothing left to add
    await expect(plan.getByTestId('est-plan-none')).toContainText('بتعدّي');
    // and the simulation at the peak agrees
    await pg.openSim();
    await expect(pg.metric('نجاح الطلبات')).toHaveText(/^(99|100)%$/);
  });

  test('React: the «تقدير» tab shows storage over the years with the 2 TB warning, and the tiered monthly cost', async ({ pg, page }) => {
    test.skip(target.name !== 'react', 'the estimator is React only');
    await pg.loadUseCase('blog');
    await page.getByTestId('pg-tab-estimate').click();
    const est = page.getByTestId('pg-estimator');
    // 6M users × 2 writes × 1 KB = 12 GB a day; with 3 copies that is 36 GB/day, 13.1 TB a year
    await page.getByTestId('est-dau').fill('6000000');
    await page.getByTestId('est-readsPerUser').fill('10');
    await page.getByTestId('est-writesPerUser').fill('2');
    await page.getByTestId('est-uploadsPerUser').fill('0.01');
    await page.getByTestId('est-more-toggle').click();
    await page.getByTestId('est-writeKB').fill('1');
    await page.getByTestId('est-years').fill('3');
    const storage = est.getByTestId('est-storage');
    await expect(storage.getByTestId('est-db-year')).toHaveText('13.1 TB');
    await expect(storage.locator('[data-testid="est-math"][data-id="dbPerYear"]')).toContainText('36 GB/day × 365 = 13.1 TB/year');
    await expect(storage.getByTestId('est-files-year')).toBeVisible();
    await expect(storage.getByTestId('est-db-limit')).toContainText('2 TB');
    // a small system has no warning
    await page.getByTestId('est-dau').fill('10000');
    await expect(storage.getByTestId('est-db-limit')).toHaveCount(0);
    // cost: count × price, and twice the data costs more than twice (the Database tier steps up)
    await page.getByTestId('est-dau').fill('1000000');
    await page.getByTestId('est-years').fill('1');
    await page.getByTestId('est-writesPerUser').fill('1');
    const cost = est.getByTestId('est-cost');
    await expect(cost.locator('[data-testid="est-cost-row"][data-type="db"]')).toContainText('$130');
    const dbCost = async () => +(((await cost.locator('[data-testid="est-cost-row"][data-type="db"] dd').textContent()) || '').replace(/[$,]/g, ''));
    const one = await dbCost();
    await expect(cost.getByTestId('est-cost-total')).toContainText('$');
    await page.getByTestId('est-dau').fill('2000000');
    await expect(cost.locator('[data-testid="est-cost-row"][data-type="db"]')).toContainText('$390');
    expect(await dbCost()).toBeGreaterThan(2 * one); // 2× the data, 3× the Database bill
  });

  test('more traffic makes a single server choke', async ({ pg }) => {
    test.skip(target.name === 'react', 'React has no load controls in the Playground any more');
    await pg.loadUseCase('blog');
    await pg.openSim();
    const before = await pg.metric('نجاح الطلبات').textContent();
    await pg.traffic.locator('input[type="range"]').first().fill('100'); // 10K req/s
    await expect(pg.metric('نجاح الطلبات')).not.toHaveText(before!);
    await expect(pg.verdict.locator('.pg-verdict')).toHaveClass(/bad|warn/);
    await expect(pg.metric('Bottleneck')).not.toHaveText('مفيش');
  });

  test('live traffic needs a design first', async ({ pg }) => {
    await pg.live.click();
    await expect(pg.toasts.last()).toContainText('ابني تصميم الأول');
    await expect(pg.chaos).toBeDisabled();
  });

  test('live traffic starts and stops; Chaos only works while it runs', async ({ pg }) => {
    await pg.loadUseCase('shortener');
    await expect(pg.chaos).toBeDisabled();
    await pg.live.click();
    await expect(pg.live).toContainText('وقّف');
    await expect(pg.chaos).toBeEnabled();
    await pg.chaos.click();
    await expect(pg.toasts.last()).toContainText('Chaos Monkey');
    await pg.live.click();
    await expect(pg.live).toContainText('شغّل');
    await expect(pg.chaos).toBeDisabled();
  });

  test('a legend explains the traffic colors only while it runs', async ({ pg }) => {
    test.skip(target.name !== 'react', 'the legend is new in the React version');
    await pg.loadUseCase('shortener');
    await expect(pg.legend).toHaveCount(0);
    await pg.live.click();
    await expect(pg.legend).toBeVisible();
    for (const kind of ['read', 'write', 'static', 'upload', 'hit', 'fail']) {
      await expect(pg.legend.locator(`[data-kind="${kind}"]`)).toBeVisible();
    }
    await expect(pg.legend).toContainText('اتخدم من الكاش');
    await pg.live.click();
    await expect(pg.legend).toHaveCount(0);
  });
});

test.describe('Playground: custom components', () => {
  test('create a custom component, then find it in the library', async ({ pg, page }) => {
    await pg.showComponents();
    await page.getByTestId('pg-new-component').click();
    const form = page.getByTestId('pg-custom-form');
    await form.locator('#cc-name').fill('Kafka');
    await form.getByRole('button', { name: /ضيف للـ Components/ }).click();
    await expect(form).toBeHidden();
    await pg.search.fill('kafka');
    await expect(pg.paletteItems).toHaveCount(1);
    await expect(pg.paletteItems.first()).toContainText('Kafka');
  });
});
