import { readFile } from 'node:fs/promises';
import { expect, seedReturningLearner, test } from '../support/fixtures';
import { PlaygroundPage } from '../pages/playground';
import { target } from '../support/targets';
import { openSettings } from '../support/settings';

/* The Playground as a real tool (docs/plan-react-migration.md, R1–R9). New in React only: legacy is frozen. */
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

  test('running traffic shows req/s and percent inside each card (and a clean board otherwise)', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    const live = page.getByTestId('node-live');
    await expect(live).toHaveCount(0);
    await pg.live.click();
    await expect(live.first()).toBeVisible();
    await expect(pg.node('db').getByTestId('node-live')).toHaveText(/^\d+(\.\d)?K? req\/s · \d+%$/);
    await expect(pg.node('client').getByTestId('node-live')).toContainText('req/s');
    await expect(pg.node('db').locator('.meter i')).toBeVisible();
  });

  test('the board shows no hover card; the drawer still explains each component', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    const tip = page.getByTestId('component-tip');
    await expect(tip).toHaveCount(0);
    await pg.node('db').hover();
    await page.waitForTimeout(300);
    await expect(tip).toHaveCount(0);
    // the drawer's palette items keep theirs
    await pg.showComponents();
    await pg.paletteItem('lb').hover(); // a card in view: the drawer got longer with T-082's cards
    await expect(tip).toContainText('Load Balancer');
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
    // only what makes sense for User → App: no Event, no Webhook
    await expect(page.locator('[data-testid="edge-choice"][data-protocol="Event"]')).toHaveCount(0);
    await page.locator('[data-testid="edge-choice"][data-protocol="WebSocket"]').click();
    await expect(https).toHaveText('WebSocket · sync');
    await page.getByTestId('edge-reset').click();
    await expect(https).toHaveText('HTTPS');
    await page.keyboard.press('Escape');
    await expect(insp).toHaveCount(0);
  });

  test('T-086: the direction is said in words (no ← that RTL reads backwards) in the toast, the picker and the inspector', async ({ pg, page }) => {
    await pg.open();
    await pg.addComponent('app');
    await pg.addComponent('replica');
    await pg.board.locator('[data-tool="connect"]').first().click();
    await pg.node('app').click({ force: true });
    await pg.node('replica').click({ force: true });
    // the toast: names sit in bidi isolates (FSI / PDI), so match around them
    const toast = pg.toasts.last();
    await expect(toast).toContainText(/App Server\u2069? يبعت لـ \u2068?Read Replica\u2069? \(SQL\)/);
    await expect(toast).not.toContainText('←');

    await pg.addComponent('app');
    await pg.board.locator('[data-tool="connect"]').first().click();
    await pg.node('app').nth(0).click({ force: true });
    await pg.node('app').nth(1).click({ force: true });
    const dir = page.getByTestId('connect-direction');
    await expect(dir).toHaveText('App Server يبعت لـ App Server');
    await expect(page.getByTestId('connect-picker')).not.toContainText('←');
    await page.getByTestId('connect-choice').first().click();

    await page.locator('[data-testid="edge-label"]', { hasText: 'HTTP API' }).click();
    await expect(page.getByTestId('edge-direction')).toHaveText('App Server يبعت لـ App Server');
    await expect(page.getByTestId('edge-inspector')).not.toContainText('←');
  });

  test('service ↔ service is a decision: starts as HTTP API · sync, the choice survives a reload and is saved', async ({ pg, page }) => {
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
    const saved = await pg.savedBoard();
    expect(saved.edges).toContainEqual(expect.objectContaining({ protocol: 'Event' }));
  });

  test('connecting: one fitting type is added at once (with a toast), several open the picker, Esc adds nothing', async ({ pg, page }) => {
    await pg.open();
    await pg.addComponent('app');
    await pg.addComponent('replica');
    await pg.board.locator('[data-tool="connect"]').first().click();
    await pg.node('app').click({ force: true });
    await pg.node('replica').click({ force: true });
    // App → Read Replica: only sync SQL fits, so there is nothing to ask: the arrow is added and the toast says so
    await expect(page.getByTestId('connect-picker')).toHaveCount(0);
    await expect(pg.edges).toHaveCount(1);
    await expect(pg.toasts.last()).toContainText('اتوصّل');

    // App → App is a real decision: the picker opens, nothing is added before a pick, Esc adds nothing
    await pg.addComponent('app');
    await pg.board.locator('[data-tool="connect"]').first().click();
    await pg.node('app').nth(0).click({ force: true });
    await pg.node('app').nth(1).click({ force: true });
    const picker = page.getByTestId('connect-picker');
    await expect(picker).toBeVisible();
    await expect(pg.edges).toHaveCount(1);
    await expect(picker.locator('[data-protocol="Event"]')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(picker).toHaveCount(0);
    await expect(pg.edges).toHaveCount(1);
    // the pick is what the arrow says
    await pg.connect(pg.node('app').nth(0), pg.node('app').nth(1), 'gRPC');
    await expect(page.locator('[data-testid="edge-label"]', { hasText: 'gRPC' })).toHaveText('gRPC · sync');
  });

  test('UAT P0.1: connecting in a row never loses an arrow: the open picker keeps the recommended type, a toast says so, the tool stays', async ({ pg, page }) => {
    await pg.open();
    await pg.addComponent('app');
    await pg.addComponent('app');
    await pg.addComponent('app');
    const [a, b, c] = [pg.node('app').nth(0), pg.node('app').nth(1), pg.node('app').nth(2)];
    await pg.board.locator('[data-tool="connect"]').first().click();
    await a.click({ force: true });
    await b.click({ force: true });
    await expect(page.getByTestId('connect-picker')).toBeVisible();
    // the next click (on another card) is the start of the next connection: it must not throw the first one away
    await c.click({ force: true });
    await expect(page.getByTestId('connect-picker')).toHaveCount(0);
    await expect(pg.edges).toHaveCount(1);
    await expect(pg.toasts.last()).toContainText('اتوصّل');
    // the connect tool is still on: c → a goes on without picking the tool again
    await a.click({ force: true });
    await expect(page.getByTestId('connect-picker')).toBeVisible();
    await page.getByTestId('connect-choice').first().click();
    await expect(pg.edges).toHaveCount(2);
    await expect(pg.toasts.last()).toContainText('اتوصّل');
    // Esc is still the way to say «no»
    await pg.board.locator('[data-tool="connect"]').first().click();
    await b.click({ force: true });
    await c.click({ force: true });
    await page.keyboard.press('Escape');
    await expect(pg.edges).toHaveCount(2);
  });

  test('a component can be renamed, and the name is saved; only the user has no name field', async ({ pg, page }) => {
    await pg.open();
    await pg.addComponent('thirdparty');
    await pg.node('thirdparty').click({ force: true });
    const name = page.getByTestId('node-rename');
    await name.fill('Stripe');
    await name.press('Enter');
    await expect(pg.node('thirdparty')).toContainText('Stripe');
    await page.reload();
    await expect(pg.node('thirdparty')).toContainText('Stripe');
    // any other component can be named for what it is in this design
    await pg.addComponent('app');
    await pg.node('app').click({ force: true });
    await page.getByTestId('node-rename').fill('Wallet API');
    await page.getByTestId('node-rename').press('Enter');
    await expect(pg.node('app')).toContainText('Wallet API');
    // the user is the one fixed card
    await pg.node('client').click({ force: true });
    await expect(page.getByTestId('node-rename')).toHaveCount(0);
  });

  test('clicking the arrow\'s word opens the inspector; clicking the line selects it, Delete removes it', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    await page.locator('[data-testid="edge-label"][data-to="a1"]').click();
    await expect(page.getByTestId('edge-inspector')).toBeVisible();
    await expect(pg.edges).toHaveCount(2);
    await page.keyboard.press('Escape');
    // the line, away from its word: selects the arrow (its two ends show), it is not removed
    const line = pg.board.locator('.edge[data-to="d1"] .edge-hit');
    const box = (await line.boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.25, box.y + box.height / 2);
    await expect(pg.edges).toHaveCount(2);
    await expect(pg.board.locator('.edge[data-to="d1"]')).toHaveClass(/\bsel\b/);
    await expect(page.getByTestId('edge-end-from')).toBeVisible();
    await page.keyboard.press('Delete');
    await expect(pg.edges).toHaveCount(1);
    await expect(page.getByTestId('edge-inspector')).toHaveCount(0);
  });

  test('a selected card shows a quiet bar: «i» opens what it does, the trash removes it', async ({ pg, page }) => {
    await pg.open();
    await pg.addComponent('app');
    await pg.node('app').click({ force: true });
    await expect(page.getByTestId('node-bar')).toBeVisible();
    // no delete badge on the card itself
    await expect(pg.node('app').locator('.del')).toBeHidden();
    await page.getByTestId('node-info').click();
    await expect(page.getByTestId('component-tip')).toContainText('App Server');
    await page.getByTestId('node-info').click();
    await expect(page.getByTestId('component-tip')).toHaveCount(0);
    await page.getByTestId('node-delete').click();
    await expect(pg.node('app')).toHaveCount(0);
  });

  test('a selected arrow keeps the focus, and the toolbox delete removes it', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    const del = pg.board.locator('.tbox [data-act="del"]');
    await expect(del).toBeDisabled();
    const line = pg.board.locator('.edge[data-to="d1"] .edge-hit');
    const box = (await line.boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.25, box.y + box.height / 2);
    // the pointer moves off the arrow and over a card: the arrow and its two ends stay in focus
    await pg.node('client').hover({ force: true });
    await expect(pg.board.locator('.board')).toHaveClass(/\bfocus\b/);
    await expect(pg.node('client')).not.toHaveClass(/\bnear\b/);
    await expect(pg.node('db')).toHaveClass(/\bnear\b/);
    await expect(del).toBeEnabled();
    await del.click();
    await expect(pg.edges).toHaveCount(1);
  });

  test('an arrow end dragged anywhere on another side of its card stays there; double-click puts it back; Ctrl+Z undoes', async ({ pg, page }) => {
    await pg.open();
    await pg.loadUseCase('blog');
    const edge = pg.board.locator('.edge[data-to="d1"]');
    const before = await edge.locator('.edge-line').getAttribute('d');
    // App → Database has no word (SQL is obvious): select it by its line
    const hit = (await edge.locator('.edge-hit').boundingBox())!;
    await page.mouse.click(hit.x + hit.width * 0.25, hit.y + hit.height / 2);
    const end = page.getByTestId('edge-end-to');
    await expect(end).toBeVisible();
    // drag the arrow's tip to just under the Database card, a quarter of the way along: it arrives right there
    const db = (await pg.node('db').boundingBox())!;
    const e0 = (await end.boundingBox())!;
    await page.mouse.move(e0.x + e0.width / 2, e0.y + e0.height / 2);
    await page.mouse.down();
    await page.mouse.move(db.x + db.width * 0.25, db.y + db.height + 6, { steps: 6 });
    await expect(pg.board.locator('.eside.on')).toHaveCount(1);
    await page.mouse.up();
    await expect(end).toHaveClass(/pinned/);
    const bottom = (await end.boundingBox())!;
    expect(Math.abs(bottom.y + bottom.height / 2 - (db.y + db.height))).toBeLessThan(10);
    expect(Math.abs(bottom.x + bottom.width / 2 - (db.x + db.width * 0.25))).toBeLessThan(6);
    expect(await edge.locator('.edge-line').getAttribute('d')).not.toBe(before);
    await end.dblclick();
    await expect(end).not.toHaveClass(/pinned/);
    expect(await edge.locator('.edge-line').getAttribute('d')).toBe(before);
    await page.keyboard.press('Control+z');
    await expect(end).toHaveClass(/pinned/);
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

  /** A design: the user → App → Database, the App waits for a 3rd party, and a Scheduler feeds a Queue → Worker. */
  const design = {
    frames: [], notes: [],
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

  test('«شغّل الـ cron دلوقتي» floods what comes after it; a 3rd party gets traffic and has no take-down button', async ({ pg, page }) => {
    await pg.open();
    await pg.loadDesign(design);
    await expect(pg.nodes).toHaveCount(7);
    const cron = page.getByTestId('pg-run-cron');
    await expect(cron).toBeDisabled(); // only while the traffic runs
    await pg.live.click();

    await expect(pg.node('worker').getByTestId('node-live')).toContainText('10 req/s');
    await cron.click();
    await expect(pg.node('worker').getByTestId('node-live')).toContainText('300 req/s');
    await expect(pg.node('cron').getByTestId('node-live')).toHaveText('300 req/s');

    await expect(pg.node('thirdparty').getByTestId('node-live')).toContainText('req/s');
    await expect(page.getByTestId('pg-drop-external')).toHaveCount(0);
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
    notes: [],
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
    await pg.loadDesign(design);
    await expect(pg.nodes).toHaveCount(4);
    await pg.openSim();
    await expect(pg.warnings).toContainText('Queue');
    await pg.stopSim(); // the board is locked while traffic runs

    // select the Queue: its bar offers «رسم بس»
    await pg.node('queue').locator('.nl').click();
    await openSettings(page);
    const toggle = page.getByTestId('node-visual-toggle');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');

    await expect(pg.nodes).toHaveCount(4);
    await expect(pg.node('queue')).toHaveAttribute('data-visual', '1');
    await expect(pg.node('queue').getByTestId('node-visual')).toHaveText('رسم بس');
    await pg.openSim();
    await expect(pg.warnings).not.toContainText('Queue');
    await pg.stopSim();
    const saved = await pg.savedBoard();
    expect(saved.nodes.find((n: { id: string }) => n.id === 'q')).toMatchObject({ visualOnly: true });

    // Ctrl+Z brings it back into the simulation
    await page.keyboard.press('Control+z');
    await expect(pg.node('queue')).not.toHaveAttribute('data-visual', '1');
    await pg.openSim();
    await expect(pg.warnings).toContainText('Queue');
  });

  test('a card resizes from its side so a long name shows whole; double-click resets, Ctrl+Z undoes', async ({ pg, page }) => {
    await pg.open();
    const named = { ...design, nodes: design.nodes.map((n) => (n.id === 'd' ? { ...n, label: 'Cloud SQL Postgres (+ outbox)' } : n)) };
    await pg.loadDesign(named);
    const db = pg.node('db');
    const nl = db.locator('.nl');
    const cut = () => nl.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
    expect(await cut()).toBe(true); // the default card cuts the name with …
    const w0 = (await db.boundingBox())!.width;

    // drag the right side 200px
    const h = (await db.locator('.nrz.e').boundingBox())!;
    await page.mouse.move(h.x + h.width / 2, h.y + 4);
    await page.mouse.down();
    await page.mouse.move(h.x + 100, h.y + 4, { steps: 4 });
    await page.mouse.move(h.x + 200, h.y + 4, { steps: 4 });
    await page.mouse.up();
    expect((await db.boundingBox())!.width).toBeGreaterThan(w0 + 120);
    expect(await cut()).toBe(false);
    const saved = await pg.savedBoard();
    expect(saved.nodes.find((n: { id: string }) => n.id === 'd').w).toBeGreaterThan(200);
    await expect(db).toHaveClass(/sized/);

    // double-click a handle: back to the default card; Ctrl+Z brings the size back
    await db.locator('.nrz.e').dblclick({ position: { x: 4, y: 3 } });
    await expect(db).not.toHaveClass(/sized/);
    await page.keyboard.press('Control+z');
    await expect(db).toHaveClass(/sized/);
  });

  test('a frame says which components are inside it', async ({ pg }) => {
    await pg.open();
    await pg.loadDesign(design);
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

  test('Export SVG downloads a picture of the board, drawn like the board', async ({ pg, page }) => {
    await pg.loadUseCase('shortener');
    await page.getByTestId('pg-export-image').click();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('pg-export-svg').click()]);
    expect(download.suggestedFilename()).toBe('بورد-1.svg');
    const svg = await readFile(await download.path(), 'utf8');
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg).not.toContain('foreignObject');
    expect((svg.match(/<g class="sd-node/g) || []).length).toBe(await pg.nodes.count());
    expect((svg.match(/class="sd-edge"/g) || []).length).toBe(await pg.edges.count());
  });

  test('Export PNG and PDF download real files', async ({ pg, page }) => {
    await pg.loadUseCase('shortener');
    for (const [f, magic] of [['png', '\x89PNG'], ['pdf', '%PDF']] as const) {
      await page.getByTestId('pg-export-image').click();
      const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('pg-export-' + f).click()]);
      expect(download.suggestedFilename()).toBe('بورد-1.' + f);
      expect((await readFile(await download.path())).subarray(0, 4).toString('latin1')).toBe(magic);
    }
  });
});

test.describe('Real tool: estimation (docs/plan-playground-product.md, A1)', () => {
  test.skip(target.name !== 'react', 'the estimator is React only');

  test('every number shows the math behind it, and the math follows the inputs', async ({ pg, page }) => {
    await pg.open();
    await pg.openTab('pg-tab-estimate');
    const est = page.getByTestId('pg-estimator');
    const math = (id: string) => est.locator(`[data-testid="est-math"][data-id="${id}"]`);

    for (const id of ['read', 'avg', 'peak', 'dbPerDay', 'storageTotal', 'cacheBytes', 'bwOut', 'bwIn', 'need-app']) {
      await expect(math(id)).toBeVisible();
    }
    // the per-second line ends in the big number above it
    const avg = (await est.getByTestId('est-qps').locator('.est-big b').first().textContent())!.trim();
    await expect(math('avg')).toHaveText(new RegExp('= ' + avg + '/s$'));

    await page.getByTestId('est-dau').fill('1000000');
    await expect(math('read')).toContainText('1M users ×');
  });

  test('each board keeps its own numbers, through a board switch and a reload (A2)', async ({ pg, page }) => {
    const dau = page.getByTestId('est-dau');
    const rows = page.getByTestId('pg-board-row');
    await pg.openTab('pg-tab-estimate');
    await dau.fill('5000');

    // a new board starts from the usual numbers
    await page.getByTestId('pg-boards').click();
    await page.getByTestId('pg-board-new').click();
    await expect(page.getByTestId('pg-board-name')).toHaveText('بورد 2');
    await pg.openTab('pg-tab-estimate');
    await expect(dau).toHaveValue('100000');
    await dau.fill('777');

    // back to the first board: its own numbers
    await page.getByTestId('pg-boards').click();
    await rows.filter({ hasText: 'بورد 1' }).locator('.fb-open').click();
    await expect(page.getByTestId('pg-board-name')).toHaveText('بورد 1');
    await pg.openTab('pg-tab-estimate');
    await expect(dau).toHaveValue('5000');

    await page.reload();
    await pg.openTab('pg-tab-estimate');
    await expect(dau).toHaveValue('5000');
    await page.getByTestId('pg-boards').click();
    await rows.filter({ hasText: 'بورد 2' }).locator('.fb-open').click();
    await pg.openTab('pg-tab-estimate');
    await expect(dau).toHaveValue('777');
  });

  test('a board saved before A2 opens with the numbers every board shared then', async ({ page }) => {
    await seedReturningLearner(page, { 'sd3:estimate': { dau: 4242, peak: 4 } });
    const pg = new PlaygroundPage(page);
    await pg.open();
    await pg.openTab('pg-tab-estimate');
    await expect(page.getByTestId('est-dau')).toHaveValue('4242');
    await expect(page.getByTestId('est-peak')).toHaveValue('4');
  });
});

test.describe('Real tool: share link and design doc (docs/plan-playground-product.md, D3 and D2)', () => {
  test.skip(target.name !== 'react', 'share and the design doc are React only');

  test('a share link opens the board read-only, with its numbers, and forks into the reader\'s boards (D3)', async ({ pg, page, browser, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await pg.loadUseCase('shortener');
    await pg.openTab('pg-tab-estimate');
    await page.getByTestId('est-dau').fill('4321');
    const nodes = await pg.nodes.count();
    const edges = await pg.edges.count();
    await page.getByTestId('pg-boards').click();
    await page.getByTestId('pg-board-rename').first().click();
    await page.getByTestId('pg-board-rename-input').fill('Shop v2');
    await page.getByTestId('pg-board-rename-input').press('Enter');

    await page.getByTestId('pg-export-image').click();
    await expect(page.getByTestId('pg-share-link')).toBeEnabled();
    await page.getByTestId('pg-share-link').click();
    const link = await page.evaluate(() => navigator.clipboard.readText());
    expect(link).toContain('#/playground/s1.');

    // a fresh browser context: nothing saved there, so everything on screen comes from the link
    const other = await browser.newContext({ locale: 'ar-EG', viewport: { width: 1440, height: 900 } });
    try {
      const p = await other.newPage();
      await p.goto(link);
      await expect(p.getByTestId('pg-shared')).toBeVisible();
      await expect(p.getByTestId('pg-shared-name')).toHaveText('Shop v2');
      const shown = new PlaygroundPage(p);
      await expect(shown.nodes).toHaveCount(nodes);
      await expect(shown.edges).toHaveCount(edges);
      // read-only: no editing chrome, and Delete on a selected card does nothing
      await expect(p.getByTestId('pg-filebar')).toHaveCount(0);
      await expect(p.getByTestId('pg-library')).toHaveCount(0);
      await shown.nodes.nth(1).click({ force: true });
      await p.keyboard.press('Delete');
      await expect(shown.nodes).toHaveCount(nodes);

      await p.getByTestId('pg-shared-fork').click();
      await expect(p.getByTestId('pg-shell')).toBeVisible();
      expect(p.url()).not.toContain('s1.');
      await expect(p.getByTestId('pg-board-name')).toHaveText('Shop v2');
      await expect(shown.nodes).toHaveCount(nodes);
      await shown.openTab('pg-tab-estimate');
      await expect(p.getByTestId('est-dau')).toHaveValue('4321');
      // it is theirs now: editable
      await p.getByTestId('pg-clear').click();
      await expect(shown.nodes).toHaveCount(1);
    } finally {
      await other.close();
    }
  });

  test('a broken share link says so and offers the way back (D3)', async ({ page }) => {
    await seedReturningLearner(page);
    await page.goto(target.paths.playground + '/s1.not-a-real-board');
    await expect(page.getByTestId('pg-shared-bad')).toBeVisible();
    await page.getByTestId('pg-shared-bad').getByRole('button').click();
    await expect(page.getByTestId('pg-shell')).toBeVisible();
  });

  test('Export PDF is a design doc: the drawing, then more pages (D2)', async ({ pg, page }) => {
    await pg.loadUseCase('shortener');
    await page.getByTestId('pg-export-image').click();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('pg-export-pdf').click()]);
    const pdf = (await readFile(await download.path())).toString('latin1');
    expect(pdf.startsWith('%PDF')).toBe(true);
    expect((pdf.match(/\/Type\s*\/Page\b/g) || []).length).toBeGreaterThanOrEqual(2);
  });
});
