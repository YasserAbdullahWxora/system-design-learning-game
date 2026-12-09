import { readFile } from 'node:fs/promises';
import { expect, test } from '../support/fixtures';
import { target } from '../support/targets';

/* The Playground as a real tool (docs/plan-react-migration.md, R1–R9). New in React only: legacy is frozen. */
test.describe('Real tool: the design as a JSON file (R1)', () => {
  test.skip(target.name !== 'react', 'the real-tool features are React only');

  test('export then import gives back the same board, with the kind of every arrow', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('shortener');
    const nodes = await pg.nodes.count();
    const edges = await pg.edges.count();

    const [download] = await Promise.all([page.waitForEvent('download'), pg.exportJson.click()]);
    expect(download.suggestedFilename()).toMatch(/^system-design-\d{4}-\d{2}-\d{2}\.json$/);
    const text = await readFile(await download.path(), 'utf8');
    const file = JSON.parse(text);
    expect(file.schema).toBe('sd-design');
    expect(file.nodes).toHaveLength(nodes);
    expect(file.edges).toHaveLength(edges);
    expect(file.edges.every((e: { kind: string; protocol: string }) => e.kind && e.protocol)).toBe(true);

    await pg.clear.click();
    await expect(pg.nodes).toHaveCount(1);
    await pg.importFile.setInputFiles({ name: 'design.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await expect(pg.nodes).toHaveCount(nodes);
    await expect(pg.edges).toHaveCount(edges);
    await expect(pg.toasts.last()).toContainText('اتفتح الملف');
  });

  test('a broken file is refused with the reason, and the board stays', async ({ pg }) => {
    await pg.open();
    await pg.addComponent('app');
    await pg.importFile.setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{nope') });
    await expect(pg.toasts.last()).toContainText('الملف مش JSON سليم');
    await expect(pg.nodes).toHaveCount(2);
  });
});

test.describe('Real tool: frames', () => {
  test.skip(target.name !== 'react', 'the real-tool features are React only');

  test('a drawn frame resizes from any corner, and the corner shows a resize cursor', async ({ pg, page }) => {
    await pg.open();
    const box = (await pg.board.boundingBox())!;
    await page.keyboard.press('r');
    await page.mouse.move(box.x + 300, box.y + box.height - 250);
    await page.mouse.down();
    await page.mouse.move(box.x + 500, box.y + box.height - 150, { steps: 5 });
    await page.mouse.up();
    const frame = pg.board.locator('.srect');
    await expect(frame).toHaveCount(1);
    const before = (await frame.boundingBox())!;

    // after drawing, click away: the corners still work on a frame that isn't selected
    await page.mouse.click(box.x + box.width / 2, box.y + 140);
    const nw = frame.locator('.rz.nw');
    await expect(nw).toHaveCSS('cursor', 'nwse-resize');
    await expect(frame.locator('.rz.ne')).toHaveCSS('cursor', 'nesw-resize');

    const c = (await nw.boundingBox())!;
    await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
    await page.mouse.down();
    await page.mouse.move(c.x - 60, c.y - 40, { steps: 5 });
    await page.mouse.up();
    const after = (await frame.boundingBox())!;
    expect(after.x).toBeLessThan(before.x - 30);
    expect(after.y).toBeLessThan(before.y - 20);
    // the opposite corner stayed put
    expect(Math.abs(after.x + after.width - (before.x + before.width))).toBeLessThan(2);
    expect(Math.abs(after.y + after.height - (before.y + before.height))).toBeLessThan(2);
  });
});

test.describe('Real tool: live cards, hover card, tidy', () => {
  test.skip(target.name !== 'react', 'the real-tool features are React only');

  test('an analyzed design shows req/s and percent inside each card', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    const live = page.getByTestId('node-live');
    await expect(live.first()).toBeVisible();
    await expect(pg.node('db').getByTestId('node-live')).toHaveText(/^\d+(\.\d)?K? req\/s · \d+%$/);
    await expect(pg.node('client').getByTestId('node-live')).toContainText('req/s');
    await expect(pg.node('db').locator('.meter i')).toBeVisible();
  });

  test('hovering a component shows its diagram symbol and what it does', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    const tip = page.getByTestId('component-tip');
    await expect(tip).toHaveCount(0);
    await pg.node('db').hover();
    await expect(tip).toBeVisible();
    await expect(tip).toContainText('Database');
    await expect(tip.locator('svg.sym')).toBeVisible();
    await page.mouse.move(5, 5);
    await expect(tip).toHaveCount(0);
    // the drawer's palette items too
    await pg.showComponents();
    await pg.paletteItem('cache').hover();
    await expect(tip).toContainText('Cache');
  });

  test('«رتّب البورد» puts every arrow one column further, and Ctrl+Z brings the old layout back', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('shortener');
    const xs = () => pg.nodes.evaluateAll((els) => els.map((e) => [e.getAttribute('data-id'), (e as HTMLElement).style.left] as const));
    const before = await xs();
    await page.locator('[data-act="tidy"]').click();
    await expect.poll(xs).not.toEqual(before);
    const left = Object.fromEntries((await xs()).map(([id, l]) => [id, parseFloat(l)]));
    const edges = await pg.board.locator('.edge').evaluateAll((els) => els.map((e) => [e.getAttribute('data-from'), e.getAttribute('data-to')]));
    for (const [from, to] of edges) expect(left[to!], `${from} → ${to}`).toBeGreaterThan(left[from!]);
    await page.keyboard.press('Control+z');
    await expect.poll(xs).toEqual(before);
  });
});

test.describe('Real tool: arrows (R2)', () => {
  test.skip(target.name !== 'react', 'the real-tool features are React only');

  test('a known pair gets its kind on its own (faded label), and «غيّرها برضه» opens the choices', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    // App → Database is obvious: no word on it
    await expect(page.locator('[data-testid="edge-label"][data-from="a1"][data-to="d1"]')).toHaveCount(0);
    const https = page.locator('[data-testid="edge-label"][data-to="a1"]');
    await expect(https).toHaveText('HTTPS');
    await expect(https).toHaveClass(/auto/);
    await https.click();
    const insp = page.getByTestId('edge-inspector');
    await expect(insp).toBeVisible();
    await expect(page.getByTestId('edge-choice')).toHaveCount(0);
    await page.getByTestId('edge-override').click();
    await page.locator('[data-testid="edge-choice"][data-protocol="gRPC"]').click();
    await expect(https).toHaveText('gRPC · sync');
    await page.getByTestId('edge-reset').click();
    await expect(https).toHaveText('HTTPS');
    await page.keyboard.press('Escape');
    await expect(insp).toHaveCount(0);
  });

  test('service ↔ service is a decision: starts as HTTP API · sync, the choice survives a reload and goes in the export', async ({ pg, page }) => {
    await pg.open();
    await pg.addComponent('app');
    await pg.addComponent('app');
    await pg.connect(pg.node('app').nth(0), pg.node('app').nth(1));
    const label = page.getByTestId('edge-label');
    await expect(label).toHaveText('HTTP API · sync');
    await label.click();
    await expect(page.getByTestId('edge-choice')).toHaveCount(4); // the choices show right away
    await page.locator('[data-testid="edge-choice"][data-protocol="Event"]').click();
    await expect(label).toHaveText('Event · async');

    await page.reload();
    await expect(page.getByTestId('edge-label')).toHaveText('Event · async');
    const [download] = await Promise.all([page.waitForEvent('download'), pg.exportJson.click()]);
    const file = JSON.parse(await readFile(await download.path(), 'utf8'));
    expect(file.edges).toContainEqual(expect.objectContaining({ kind: 'async', protocol: 'Event', auto: false }));
  });

  test('clicking the arrow\'s word opens the inspector; clicking the line itself deletes the arrow', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    await page.locator('[data-testid="edge-label"][data-to="a1"]').click();
    await expect(page.getByTestId('edge-inspector')).toBeVisible();
    await expect(pg.edges).toHaveCount(2);
    await page.keyboard.press('Escape');
    // the line, away from its word
    const line = pg.board.locator('.edge[data-to="d1"] .edge-hit');
    const box = (await line.boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.25, box.y + box.height / 2);
    await expect(pg.edges).toHaveCount(1);
    await expect(page.getByTestId('edge-inspector')).toHaveCount(0);
  });

  test('a Cache → Database arrow says read-through and that cache-aside is the usual way', async ({ pg, page }) => {
    await pg.open();
    await pg.addComponent('cache');
    await pg.addComponent('db');
    await pg.connect(pg.node('cache'), pg.node('db'));
    const label = page.getByTestId('edge-label');
    await expect(label).toHaveText('Read-through');
    await label.click();
    await expect(page.getByTestId('edge-note')).toContainText('cache-aside');
  });

  test('the inspector deletes an arrow; Ctrl+Z brings it back', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    await expect(pg.edges).toHaveCount(2);
    await page.locator('[data-testid="edge-label"][data-to="a1"]').click();
    await page.getByTestId('edge-delete').click();
    await expect(pg.edges).toHaveCount(1);
    await page.keyboard.press('Control+z');
    await expect(pg.edges).toHaveCount(2);
  });
});

test.describe('Real tool: the Advanced block (R3)', () => {
  test.skip(target.name !== 'react', 'the real-tool features are React only');

  /** A design file: the user → App → Database, the App waits for a 3rd party, and a Scheduler feeds a Queue → Worker. */
  const design = {
    schema: 'sd-design', version: 1, frames: [], notes: [], custom: [],
    nodes: [
      { id: 'c', type: 'client', x: 40, y: 200 }, { id: 'a', type: 'app', x: 260, y: 200 }, { id: 'd', type: 'db', x: 480, y: 200 },
      { id: 'x', type: 'thirdparty', x: 480, y: 340 }, { id: 'cr', type: 'cron', x: 40, y: 480 },
      { id: 'q', type: 'queue', x: 260, y: 480 }, { id: 'w', type: 'worker', x: 480, y: 480 },
    ],
    edges: [
      { from: 'c', to: 'a', kind: 'sync', protocol: 'HTTPS', auto: true }, { from: 'a', to: 'd', kind: 'sync', protocol: 'SQL', auto: true },
      { from: 'a', to: 'x', kind: 'sync', protocol: 'HTTP API', auto: false }, { from: 'cr', to: 'q', kind: 'async', protocol: 'Schedule', auto: true },
      { from: 'q', to: 'w', kind: 'async', protocol: 'Consume', auto: true }, { from: 'w', to: 'd', kind: 'sync', protocol: 'SQL', auto: true },
    ],
  };

  test('the drawer lists each Advanced component in its category, and each one goes on the board', async ({ pg, page }) => {
    await pg.open();
    await pg.showComponents();
    await expect(page.getByTestId('pg-advanced')).toHaveCount(0); // no block of their own
    await expect(pg.paletteItem('search').locator('xpath=ancestor::div[contains(@class,"pcat")]')).toContainText('قواعد البيانات');
    for (const t of ['gateway', 'frontend', 'search', 'topic', 'cron', 'thirdparty']) {
      await expect(pg.paletteItem(t)).toBeVisible();
      await pg.addComponent(t);
      await expect(pg.node(t)).toHaveCount(1);
    }
  });

  test('«شغّل الـ cron دلوقتي» floods what comes after it; «وقّع الـ 3rd party» takes down what waits for it', async ({ pg, page }) => {
    await pg.open();
    await pg.importFile.setInputFiles({ name: 'adv.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(design)) });
    await expect(pg.nodes).toHaveCount(7);
    const cron = page.getByTestId('pg-run-cron');
    const drop = page.getByTestId('pg-drop-external');
    await expect(cron).toBeDisabled(); // only while the traffic runs
    await pg.live.click();

    await expect(pg.node('worker').getByTestId('node-live')).toContainText('10 req/s');
    await cron.click();
    await expect(pg.node('worker').getByTestId('node-live')).toContainText('300 req/s');
    await expect(pg.node('cron').getByTestId('node-live')).toHaveText('300 req/s');

    await expect(pg.node('thirdparty').getByTestId('node-live')).toContainText('req/s');
    await drop.click();
    await expect(pg.toasts.last()).toContainText('الـ 3rd-party API وقع');
    await expect(pg.node('thirdparty').getByTestId('node-live')).toHaveText('واقع');
    await drop.click();
    await expect(pg.node('thirdparty').getByTestId('node-live')).toContainText('req/s');
  });

  test('a custom component can behave like an Advanced one («بيتصرف زي إيه؟»)', async ({ pg, page }) => {
    await pg.open();
    await pg.showComponents();
    await page.getByTestId('pg-new-component').click();
    const form = page.getByTestId('pg-custom-form');
    await form.locator('#cc-name').fill('Kafka');
    await form.locator('[data-k="messaging"]').click();
    await form.getByTestId('cc-base').selectOption('topic');
    await expect(form).toContainText('لكل المشتركين');
    await form.getByRole('button', { name: /ضيف للـ Components/ }).click();
    await pg.search.fill('kafka');
    await expect(pg.paletteItems).toHaveCount(1);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('sd:custom') || '[]'));
    expect(saved.at(-1)).toMatchObject({ label: 'Kafka', catId: 'messaging', base: 'topic' });
  });
});

test.describe('Real tool: «رسم بس» and frames that say who is inside (R4)', () => {
  test.skip(target.name !== 'react', 'the real-tool features are React only');

  /** The user → App → Database inside an "Order Service" frame, and a Queue on its own (it warns). */
  const design = {
    schema: 'sd-design', version: 1, notes: [], custom: [],
    nodes: [
      { id: 'c', type: 'client', x: 40, y: 200 }, { id: 'a', type: 'app', x: 300, y: 200 },
      { id: 'd', type: 'db', x: 560, y: 200 }, { id: 'q', type: 'queue', x: 300, y: 420 },
    ],
    edges: [
      { from: 'c', to: 'a', kind: 'sync', protocol: 'HTTPS', auto: true }, { from: 'a', to: 'd', kind: 'sync', protocol: 'SQL', auto: true },
    ],
    frames: [{ id: 's1', x: 270, y: 160, w: 480, h: 140, text: 'Order Service' }],
  };

  test('a «رسم بس» component stays on the board but counts nowhere in the simulation', async ({ pg, page }) => {
    await pg.open();
    await pg.importFile.setInputFiles({ name: 'r4.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(design)) });
    await expect(pg.nodes).toHaveCount(4);
    await pg.openSim();
    const cost = pg.metric('التكلفة');
    const before = await cost.textContent();
    await expect(pg.warnings).toContainText('Queue');

    // select the Queue: its bar offers «رسم بس»
    await pg.node('queue').locator('.nl').click();
    const toggle = page.getByTestId('node-visual-toggle');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');

    await expect(pg.nodes).toHaveCount(4);
    await expect(pg.node('queue')).toHaveAttribute('data-visual', '1');
    await expect(pg.node('queue').getByTestId('node-visual')).toHaveText('رسم بس');
    await expect(pg.warnings).not.toContainText('Queue');
    await expect(cost).not.toHaveText(before!);
    const saved = await pg.savedBoard();
    expect(saved.nodes.find((n: { id: string }) => n.id === 'q')).toMatchObject({ visualOnly: true });

    // Ctrl+Z brings it back into the simulation
    await page.keyboard.press('Control+z');
    await expect(pg.node('queue')).not.toHaveAttribute('data-visual', '1');
    await expect(cost).toHaveText(before!);
  });

  test('a frame says which components are inside it', async ({ pg }) => {
    await pg.open();
    await pg.importFile.setInputFiles({ name: 'r4.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(design)) });
    const owns = pg.board.locator('.srect').getByTestId('frame-owns');
    await expect(owns).toContainText('owns');
    await expect(owns).toContainText('App Server');
    await expect(owns).toContainText('Database');
    await expect(owns).not.toContainText('Queue');
  });
});

test.describe('Real tool: many boards, versions and SVG (R5)', () => {
  test.skip(target.name !== 'react', 'the real-tool features are React only');

  test('a new board, switching between boards, and a reload opens the last one', async ({ pg, page }) => {
    await pg.addComponent('app');
    await expect(pg.nodes).toHaveCount(2);
    const name = page.getByTestId('pg-board-name');
    await expect(name).toHaveText('بورد 1');

    await page.getByTestId('pg-boards').click();
    await page.getByTestId('pg-board-new').click();
    await expect(name).toHaveText('بورد 2');
    await expect(pg.nodes).toHaveCount(1); // just the user
    await pg.addComponent('db');
    await pg.addComponent('cache');
    await expect(pg.nodes).toHaveCount(3);

    // back to the first board: its own design
    await page.getByTestId('pg-boards').click();
    const rows = page.getByTestId('pg-board-row');
    await expect(rows).toHaveCount(2);
    await rows.filter({ hasText: 'بورد 1' }).locator('.fb-open').click();
    await expect(name).toHaveText('بورد 1');
    await expect(pg.nodes).toHaveCount(2);
    await expect(pg.node('app')).toHaveCount(1);

    // rename it, then reload: the last board comes back, with its name
    await page.getByTestId('pg-boards').click();
    await rows.filter({ hasText: 'بورد 1' }).getByTestId('pg-board-rename').click();
    await page.getByTestId('pg-board-rename-input').fill('Shop v2');
    await page.getByTestId('pg-board-rename-input').press('Enter');
    await expect(rows.filter({ hasText: 'Shop v2' })).toHaveCount(1);
    await page.keyboard.press('Escape');
    await page.reload();
    await expect(name).toHaveText('Shop v2');
    await expect(pg.nodes).toHaveCount(2);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('sd3:boards') || 'null'));
    expect(saved.boards.map((b: { name: string }) => b.name).sort()).toEqual(['Shop v2', 'بورد 2']);
  });

  test('a named version brings the board back as it was', async ({ pg, page }) => {
    await pg.addComponent('app');
    await page.getByTestId('pg-boards').click();
    await page.getByTestId('pg-version-name').click();
    await page.getByTestId('pg-version-name-input').fill('قبل الـ DB');
    await page.getByTestId('pg-version-name-input').press('Enter');
    await expect(page.getByTestId('pg-version').filter({ hasText: 'قبل الـ DB' })).toHaveCount(1);
    await page.keyboard.press('Escape');

    await pg.addComponent('db');
    await expect(pg.nodes).toHaveCount(3);
    await page.getByTestId('pg-boards').click();
    await page.getByTestId('pg-version').filter({ hasText: 'قبل الـ DB' }).click();
    await expect(pg.nodes).toHaveCount(2);
    await expect(pg.node('db')).toHaveCount(0);
    await page.keyboard.press('Control+z'); // what was on the board is one Ctrl+Z away
    await expect(pg.nodes).toHaveCount(3);
  });

  test('Export SVG downloads a picture of the board', async ({ pg, page }) => {
    await pg.loadUseCase('shortener');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('pg-export-svg').click()]);
    expect(download.suggestedFilename()).toBe('بورد-1.svg');
    const svg = await readFile(await download.path(), 'utf8');
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect((svg.match(/<g class="sd-node/g) || []).length).toBe(await pg.nodes.count());
    expect((svg.match(/<line class="sd-edge"/g) || []).length).toBe(await pg.edges.count());
  });
});
