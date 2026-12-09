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
    await expect(pg.node('client').getByTestId('node-live')).toContainText('req/s طالعين');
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
