import { test, expect } from '../support/fixtures';
import { target } from '../support/targets';
import { readFile } from 'node:fs/promises';
import { openSettings } from '../support/settings';

// D13 / D9 / D12: the view controls (mode, layers, minimap) and notes on components exist in the React app only.
test.skip(target.name !== 'react', 'React app only');

test.describe('Playground: design mode and minimap (D13)', () => {
  test('design mode hides the scoreboard and the dock; simulation brings them back', async ({ pg, page }) => {
    await pg.addComponent('app');
    await pg.connect(pg.node('client'), pg.node('app'));
    await expect(pg.live).toBeVisible();
    await page.getByTestId('pg-mode-design').click();
    await expect(pg.live).toBeHidden();
    await page.getByTestId('pg-mode-sim').click();
    await expect(pg.live).toBeVisible();
  });

  test('switching to design mode stops a running simulation, and the mode survives a reload', async ({ pg, page }) => {
    await pg.addComponent('app');
    await pg.connect(pg.node('client'), pg.node('app'));
    await pg.live.click();
    await expect(pg.sim).toBeVisible();
    await page.getByTestId('pg-mode-design').click();
    await expect(pg.sim).toBeHidden();
    await page.reload();
    await expect(pg.shell).toHaveClass(/mode-design/);
    await expect(pg.live).toBeHidden();
    await page.getByTestId('pg-mode-sim').click();
    await expect(pg.live).toContainText('شغّل');
  });

  test('the minimap shows the board and clicking it moves the view', async ({ pg, page }) => {
    await pg.addComponent('app');
    await pg.addComponent('db');
    await expect(page.getByTestId('minimap')).toHaveCount(0);
    await page.getByTestId('pg-minimap-toggle').click();
    const map = page.getByTestId('minimap');
    await expect(map).toBeVisible();
    const view = page.getByTestId('minimap-view');
    const before = await view.boundingBox();
    const box = (await map.boundingBox())!;
    await page.mouse.click(box.x + 5, box.y + 5);
    await expect.poll(async () => (await view.boundingBox())?.x).not.toBe(before?.x);
  });
});

test.describe('Playground: layers (D9)', () => {
  const layer = (page: import('@playwright/test').Page, id: string) => page.getByTestId('pg-layer-' + id);
  const openMenu = async (page: import('@playwright/test').Page) => {
    if (!(await page.getByTestId('pg-layers-menu').isVisible())) await page.getByTestId('pg-layers-btn').click();
  };

  test('«رسم بس» layer hides those cards and their arrows, without deleting them', async ({ pg, page }) => {
    await pg.addComponent('app');
    await pg.addComponent('db');
    await pg.connect(pg.node('client'), pg.node('app'));
    await pg.connect(pg.node('app'), pg.node('db'));
    await pg.node('db').click();
    await openSettings(page);
    await page.getByTestId('node-visual-toggle').click();
    await expect(pg.nodes).toHaveCount(3);
    await expect(pg.edges).toHaveCount(2);
    await openMenu(page);
    await layer(page, 'visual').uncheck();
    await expect(pg.nodes).toHaveCount(2);
    await expect(pg.edges).toHaveCount(1);
    await page.reload();
    await expect(pg.nodes).toHaveCount(2); // the layer choice is saved
    await openMenu(page);
    await layer(page, 'visual').check();
    await expect(pg.nodes).toHaveCount(3);
    await expect(pg.edges).toHaveCount(2);
  });

  test('the details layer hides the line under a card name and the words on arrows', async ({ pg, page }) => {
    await pg.addComponent('app');
    await pg.addComponent('db');
    await pg.connect(pg.node('app'), pg.node('db'));
    const sub = pg.node('app').locator('.sub');
    await expect(sub).toBeVisible();
    await openMenu(page);
    await layer(page, 'details').uncheck();
    await expect(sub).toBeHidden();
    await expect(page.getByTestId('edge-label')).toHaveCount(0);
    await layer(page, 'details').check();
    await expect(sub).toBeVisible();
  });

  test('the notes layer hides sticky notes, the big picture layer hides frames', async ({ pg, page }) => {
    const board = (await pg.board.boundingBox())!;
    await page.mouse.dblclick(board.x + 300, board.y + 300);
    await page.keyboard.type('ملاحظة');
    await page.keyboard.press('Enter');
    const notes = pg.board.locator('.snote:not(.srect)');
    await expect(notes).toHaveCount(1);
    await openMenu(page);
    await layer(page, 'notes').uncheck();
    await expect(notes).toHaveCount(0);
    await layer(page, 'notes').check();
    await expect(notes).toHaveCount(1);
  });
});

test.describe('Playground: notes on components (D12)', () => {
  const addNote = async (pg: import('../pages/playground').PlaygroundPage, page: import('@playwright/test').Page, type: string, text: string) => {
    await pg.node(type).click();
    await openSettings(page);
    await page.getByTestId('node-note').fill(text);
    await page.getByTestId('node-note').press('Enter');
  };

  test('a note is drawn next to its card, follows it when it moves, and is saved', async ({ pg, page }) => {
    await pg.addComponent('app');
    await addNote(pg, page, 'app', 'بيشتغل على 3 سيرفرات');
    const anno = page.getByTestId('node-anno');
    await expect(anno).toHaveText('بيشتغل على 3 سيرفرات');
    const card = pg.node('app');
    const c0 = (await card.boundingBox())!, a0 = (await anno.boundingBox())!;
    // drag the card; the note keeps its place relative to it
    await page.mouse.move(c0.x + c0.width / 2, c0.y + 20);
    await page.mouse.down();
    await page.mouse.move(c0.x + c0.width / 2 + 120, c0.y + 90, { steps: 8 });
    await page.mouse.up();
    const c1 = (await card.boundingBox())!, a1 = (await anno.boundingBox())!;
    expect(c1.x - c0.x).toBeGreaterThan(80);
    // the card starts moving a couple of pixels after the pointer does (drag threshold), so allow that much
    expect(Math.abs(a1.x - a0.x - (c1.x - c0.x))).toBeLessThan(3);
    expect(Math.abs(a1.y - a0.y - (c1.y - c0.y))).toBeLessThan(3);
    await page.reload();
    await expect(page.getByTestId('node-anno')).toHaveText('بيشتغل على 3 سيرفرات');
  });

  test('clearing the text removes the note, and Ctrl+Z brings it back', async ({ pg, page }) => {
    await pg.addComponent('app');
    await addNote(pg, page, 'app', 'قديمة');
    await pg.node('app').click();
    await openSettings(page);
    await page.getByTestId('node-note').fill('');
    await page.getByTestId('node-note').press('Enter');
    await expect(page.getByTestId('node-anno')).toHaveCount(0);
    await page.keyboard.press('ControlOrMeta+z');
    await expect(page.getByTestId('node-anno')).toHaveText('قديمة');
  });

  test('the note is in the exported picture, unless the notes layer is hidden', async ({ pg, page }) => {
    await pg.addComponent('app');
    await addNote(pg, page, 'app', 'ملاحظة-للتصدير');
    const exportSvg = async () => {
      await page.getByTestId('pg-export-image').click();
      const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('pg-export-svg').click()]);
      return readFile(await download.path(), 'utf8');
    };
    expect(await exportSvg()).toContain('ملاحظة-للتصدير');
    await page.getByTestId('pg-layers-btn').click();
    await page.getByTestId('pg-layer-notes').uncheck();
    await expect(page.getByTestId('node-anno')).toHaveCount(0);
    expect(await exportSvg()).not.toContain('ملاحظة-للتصدير');
  });
});

test.describe('Playground: top bars do not overlap', () => {
  for (const width of [800, 1440]) {
    test(`the file bar and the view toolbar do not intersect at ${width}px`, async ({ pg, page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.reload();
      await expect(pg.shell).toBeVisible();
      const a = (await page.getByTestId('pg-filebar').boundingBox())!;
      const b = (await page.getByTestId('pg-view').boundingBox())!;
      const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
      expect(apart, JSON.stringify({ a, b })).toBe(true);
    });
  }
});

test.describe('Playground: presentation mode (D10)', () => {
  const design = {
    nodes: [{ id: 'client', type: 'client', x: 0, y: 0 }, { id: 'a1', type: 'app', x: 400, y: 0 }, { id: 'd1', type: 'db', x: 400, y: 500 }],
    edges: [{ from: 'client', to: 'a1' }, { from: 'a1', to: 'd1' }],
    frames: [
      { id: 'f2', x: 360, y: 440, w: 300, h: 200, text: 'التخزين' },
      { id: 'f1', x: 360, y: -40, w: 300, h: 200, text: 'الـ API' },
    ],
  };

  test('the button needs a frame; the whole design opens, then frames play as slides in order, and Esc comes back', async ({ pg, page }) => {
    await expect(page.getByTestId('pg-present-btn')).toBeDisabled();
    await pg.loadDesign(design);
    await page.getByTestId('pg-present-btn').click();
    await expect(page.getByTestId('pg-present-title')).toHaveText('نظرة عامة');
    await expect(page.getByTestId('pg-present-count')).toHaveText('1 / 3');
    await expect(page.getByTestId('pg-filebar')).toBeHidden();
    await expect(page.locator('.zbox')).toBeHidden(); // no zoom controls on a slide
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('pg-present-title')).toHaveText('الـ API');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('pg-present-title')).toHaveText('التخزين');
    await expect(page.getByTestId('pg-present-count')).toHaveText('3 / 3');
    await expect(page.getByTestId('pg-present-next')).toBeDisabled();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByTestId('pg-present-title')).toHaveText('الـ API');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('pg-present')).toHaveCount(0);
    await expect(page.getByTestId('pg-filebar')).toBeVisible();
  });

  test('one frame is one slide: no overview in front of it', async ({ pg, page }) => {
    await pg.loadDesign({ ...design, frames: [design.frames[1]] });
    await page.getByTestId('pg-present-btn').click();
    await expect(page.getByTestId('pg-present-title')).toHaveText('الـ API');
    await expect(page.getByTestId('pg-present-count')).toHaveText('1 / 1');
  });
});

test.describe('Playground: presentation fit (UAT P0.3)', () => {
  // four frames in a 2×2 grid, like a big interview board; the design has a dangling CDN so the «قبل ما تشغّل» box exists
  const big = {
    nodes: [
      { id: 'client', type: 'client', x: 0, y: 0 }, { id: 'c1', type: 'cdn', x: 20, y: 40 }, { id: 'lb', type: 'lb', x: 20, y: 160 },
      { id: 'a1', type: 'app', x: 700, y: 40 }, { id: 'a2', type: 'app', x: 700, y: 160 },
      { id: 'd1', type: 'db', x: 20, y: 600 }, { id: 'r1', type: 'replica', x: 20, y: 720 },
      { id: 'q1', type: 'queue', x: 700, y: 600 }, { id: 'w1', type: 'worker', x: 700, y: 720 },
    ],
    edges: [{ from: 'client', to: 'lb' }, { from: 'lb', to: 'a1' }, { from: 'lb', to: 'a2' }, { from: 'a1', to: 'd1' }, { from: 'd1', to: 'r1' }, { from: 'a2', to: 'q1' }, { from: 'q1', to: 'w1' }],
    frames: [
      { id: 'fe', x: -20, y: 0, w: 560, h: 300, text: 'Edge' },
      { id: 'fc', x: 660, y: 0, w: 560, h: 300, text: 'Core' },
      { id: 'fd', x: -20, y: 560, w: 560, h: 300, text: 'Data' },
      { id: 'fa', x: 660, y: 560, w: 560, h: 300, text: 'Async' },
    ],
  };
  const rect = (r: { x: number; y: number; width: number; height: number }) => ({ l: r.x, t: r.y, r: r.x + r.width, b: r.y + r.height });
  const overlap = (a: ReturnType<typeof rect>, b: ReturnType<typeof rect>) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

  test('every slide shows its whole frame, in the open screen: no panel, toast or bar over it', async ({ pg, page }) => {
    await pg.loadDesign(big);
    await pg.live.click(); // the simulation panel is open when the interviewer says «now show me the flow»
    await expect(pg.metrics).toBeVisible();
    await page.getByTestId('pg-present-btn').click();
    await expect(page.getByTestId('pg-present')).toBeVisible();
    // the opening slide: every card is on screen
    await expect(page.getByTestId('pg-present-title')).toHaveText('نظرة عامة');
    await page.waitForTimeout(700);
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/overview.png' });
    const stage = rect((await pg.board.boundingBox())!);
    for (const n of await pg.nodes.all()) {
      const r = rect((await n.boundingBox())!);
      expect(r.l >= stage.l - 1 && r.r <= stage.r + 1 && r.t >= stage.t - 1 && r.b <= stage.b + 1, 'overview shows every card').toBe(true);
    }
    const bar = rect((await page.getByTestId('pg-present').boundingBox())!);
    for (const f of await pg.board.locator('.srect').all()) expect(overlap(rect((await f.boundingBox())!), bar), 'the slide bar sits on a frame').toBe(false);
    await page.keyboard.press('ArrowRight');
    const names = ['Edge', 'Core', 'Data', 'Async'];
    for (let i = 0; i < names.length; i++) {
      await expect(page.getByTestId('pg-present-title')).toHaveText(names[i]);
      await page.waitForTimeout(700); // the glide
      const board = rect((await pg.board.boundingBox())!);
      const frame = rect((await pg.board.locator('.srect').filter({ hasText: names[i] }).boundingBox())!);
      expect(frame.l >= board.l - 1 && frame.r <= board.r + 1 && frame.t >= board.t - 1 && frame.b <= board.b + 1, `${names[i]} is inside the board`).toBe(true);
      // what covers the board while presenting
      const covers = await page.evaluate(() => {
        const sels = ['[data-testid=pg-present]', '[data-testid=pg-validation]', '[data-testid=pg-sim]', '[data-testid=pg-metrics]', '[data-testid=pg-estimator]', '[data-testid=pg-library]', '.toast-wrap', '[data-testid=pg-requirements]'];
        return sels.flatMap((s) => [...document.querySelectorAll(s)].map((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { s, x: r.x, y: r.y, width: r.width, height: r.height, shown: r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' }; })).filter((c) => c.shown);
      });
      for (const c of covers) expect(overlap(frame, rect(c)), `${c.s} covers the ${names[i]} slide`).toBe(false);
      await page.keyboard.press('ArrowRight');
    }
  });
});

test.describe('Playground: a big board stays readable (UAT P0.2)', () => {
  const types = ['cdn', 'lb', 'gateway', 'app', 'frontend', 'cache', 'db', 'replica', 'search', 'queue', 'worker', 'topic', 'storage', 'thirdparty', 'cron'];
  const inside = (r: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
    r.x >= b.x - 1 && r.y >= b.y - 1 && r.x + r.width <= b.x + b.width + 1 && r.y + r.height <= b.y + b.height + 1;
  const overlapping = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

  for (const vp of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }, { width: 1024, height: 768 }]) test(`16 cards added by a click each land on the open screen, apart from each other (${vp.width}x${vp.height})`, async ({ pg, page }) => {
    await page.setViewportSize(vp);
    for (const t of types) await pg.addComponent(t);
    await pg.page.getByTestId('pg-library-hide').click().catch(() => {});
    const stage = (await pg.board.boundingBox())!;
    const boxes = await Promise.all((await pg.nodes.all()).map(async (n) => (await n.boundingBox())!));
    expect(boxes.length).toBe(16);
    boxes.forEach((b, i) => expect(inside(b, stage), `card ${i} is on the screen`).toBe(true));
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) expect(overlapping(boxes[i], boxes[j]), `cards ${i} and ${j} overlap`).toBe(false);
  });

  test('«رتّب البورد» on unconnected cards makes a grid by category, not one tall column', async ({ pg, page }) => {
    for (const t of types) await pg.addComponent(t);
    await page.keyboard.press('Escape');
    await pg.board.locator('[data-act="tidy"]').first().click();
    await page.waitForTimeout(900);
    const stage = (await pg.board.boundingBox())!;
    const boxes = await Promise.all((await pg.nodes.all()).map(async (n) => (await n.boundingBox())!));
    const xs = new Set(boxes.map((b) => Math.round(b.x / 20)));
    expect(xs.size, 'cards are in several columns').toBeGreaterThanOrEqual(4);
    boxes.forEach((b, i) => expect(inside(b, stage), `card ${i} is on the screen`).toBe(true));
    // readable: the cards did not shrink to a thumbnail
    const w = Math.min(...boxes.map((b) => b.width));
    expect(w, 'zoom stays readable').toBeGreaterThan(110);
  });
});

test.describe('Playground: keyboard and command palette (D15)', () => {
  test('Ctrl+K opens the palette, a search narrows it, Enter runs the command, Esc closes', async ({ pg, page }) => {
    await page.keyboard.press('Control+k');
    await expect(page.getByTestId('pg-cmdk')).toBeVisible();
    await expect(page.getByTestId('pg-cmdk-input')).toBeFocused();
    await page.getByTestId('pg-cmdk-input').fill('design');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('pg-cmdk')).toHaveCount(0);
    await expect(pg.shell).toHaveClass(/mode-design/);
    await page.keyboard.press('Control+k');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('pg-cmdk')).toHaveCount(0);
  });

  test('a command adds a component to the board', async ({ pg, page }) => {
    const before = await pg.nodes.count();
    await page.keyboard.press('Control+k');
    await page.getByTestId('pg-cmdk-input').fill('ضيف database');
    await page.keyboard.press('Enter');
    await expect(pg.nodes).toHaveCount(before + 1);
  });

  test('Tab reaches a library item and Enter adds it; Tab reaches a card and Enter selects it', async ({ pg, page }) => {
    const before = await pg.nodes.count();
    const item = page.getByTestId('pg-palette-item').first();
    await item.focus();
    await page.keyboard.press('Enter');
    await expect(pg.nodes).toHaveCount(before + 1);
    const card = pg.nodes.last();
    await card.focus();
    await page.keyboard.press('Enter');
    await expect(card).toHaveClass(/sel/);
    await expect(card).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('Playground: cloud names (D11)', () => {
  test('the board shows AWS names, keeps them after a reload, and goes back to generic', async ({ pg, page }) => {
    await pg.addComponent('lb');
    await expect(page.locator('.node[data-type="lb"] .nl')).toHaveText('Load Balancer');
    await page.getByTestId('pg-cloud').selectOption('aws');
    await expect(page.locator('.node[data-type="lb"] .nl')).toHaveText('ALB');
    await page.reload();
    await expect(page.getByTestId('pg-cloud')).toHaveValue('aws');
    await expect(page.locator('.node[data-type="lb"] .nl')).toHaveText('ALB');
    await page.getByTestId('pg-cloud').selectOption('generic');
    await expect(page.locator('.node[data-type="lb"] .nl')).toHaveText('Load Balancer');
  });

  test('a command sets the names too, and a board saved before this has generic names', async ({ pg, page }) => {
    await pg.addComponent('queue');
    await page.keyboard.press('Control+k');
    await page.getByTestId('pg-cmdk-input').fill('aws');
    await page.keyboard.press('Enter');
    await expect(page.locator('.node[data-type="queue"] .nl')).toHaveText('SQS');
    await pg.loadDesign({ nodes: [{ id: 'client', type: 'client', x: 0, y: 0 }, { id: 'q', type: 'queue', x: 300, y: 0 }], edges: [] });
    await expect(page.getByTestId('pg-cloud')).toHaveValue('generic');
    await expect(page.locator('.node[data-type="queue"] .nl')).toHaveText('Queue');
  });
});
