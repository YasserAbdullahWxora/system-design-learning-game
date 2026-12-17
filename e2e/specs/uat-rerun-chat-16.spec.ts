import { test, expect } from '../support/fixtures';
import { target } from '../support/targets';

// T-092: re-run of the 2026-12-15 UAT (WhatsApp-like chat, 16 cards) as a repeatable proof of its three blockers:
// 16 cards connected through the UI, 0 connections lost, every presentation slide shows its whole frame.
// Prints `UAT92 {json}` with the numbers the report uses.
test.skip(target.name !== 'react', 'React app only');

/** The cards in the order a user adds them from the palette; the app names them n1..n15 (the client is already there). */
const ADD = ['cdn', 'lb', 'gateway', 'wsgateway', 'app', 'app', 'push', 'db', 'replica', 'search', 'cache', 'queue', 'worker', 'topic', 'storage'];
/** The 18 connections of the UAT design; a protocol only where the user picked one that is not the first choice. */
const WIRES: [string, string, string?][] = [
  ['client', 'n1'], ['client', 'n3'], ['client', 'n4', 'WebSocket'], ['n3', 'n2'], ['n2', 'n5'], ['n4', 'n6'],
  ['n5', 'n11'], ['n5', 'n8'], ['n8', 'n9'], ['n5', 'n10'], ['n5', 'n12'], ['n12', 'n13'],
  ['n13', 'n15'], ['n1', 'n15'], ['n6', 'n11'], ['n14', 'n7'], ['n13', 'n14'], ['n6', 'n12'],
];

/** The board the UAT ended with (after «رتّب البورد» and four frames), for the slide check. */
const UAT_BOARD = {
  nodes: [
    { id: 'client', type: 'client', x: 40, y: -130 }, { id: 'n1', type: 'cdn', x: 290, y: -30 }, { id: 'n2', type: 'lb', x: 540, y: -130 },
    { id: 'n3', type: 'gateway', x: 290, y: -130 }, { id: 'n4', type: 'wsgateway', x: 290, y: 70 }, { id: 'n5', type: 'app', x: 790, y: -130 },
    { id: 'n6', type: 'app', x: 540, y: 70, instances: 4, region: 'eu-west' }, { id: 'n7', type: 'push', x: 40, y: 510 },
    { id: 'n8', type: 'db', x: 790, y: 410 }, { id: 'n9', type: 'replica', x: 540, y: 410 }, { id: 'n10', type: 'search', x: 790, y: 210 },
    { id: 'n11', type: 'cache', x: 790, y: 610 }, { id: 'n12', type: 'queue', x: 790, y: 510 }, { id: 'n13', type: 'worker', x: 540, y: 510 },
    { id: 'n14', type: 'topic', x: 290, y: 510 }, { id: 'n15', type: 'storage', x: 290, y: 310 },
  ],
  edges: [...WIRES.map(([from, to, protocol]) => ({ from, to, ...(protocol ? { protocol } : {}) })), { from: 'n11', to: 'n8' }],
  frames: [
    { id: 's1', x: 20, y: -150, w: 500, h: 280, text: 'Edge' },
    { id: 's2', x: 530, y: -50, w: 430, h: 190, text: 'Core' },
    { id: 's3', x: 270, y: 190, w: 690, h: 280, text: 'Data' },
    { id: 's4', x: 30, y: 490, w: 930, h: 100, text: 'Async' },
  ],
};

type R = { x: number; y: number; width: number; height: number };
const inside = (a: R, b: R) => a.x >= b.x - 1 && a.y >= b.y - 1 && a.x + a.width <= b.x + b.width + 1 && a.y + a.height <= b.y + b.height + 1;
const overlap = (a: R, b: R) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test.describe('UAT re-run: chat design, 16 cards (T-092)', () => {
  test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1440, height: 900 }); });

  test('16 cards and 18 connections through the UI only: none lost, a toast for each, the tool stays on connect', async ({ pg, page }) => {
    let actions = 0, keys = 0, pickers = 0, covered = 0;
    const t0 = Date.now();
    await pg.showComponents(); actions++;
    for (const t of ADD) { await pg.paletteItem(t).click(); actions++; }
    await expect(pg.nodes).toHaveCount(16);
    const tPlaced = Date.now();
    await page.getByTestId('pg-library-hide').click(); actions++;

    const coveredIds = new Set<string>();
    /** The card, made reachable the way a user does it: if a panel lies on its centre, scroll the board up until it is free. */
    const nodeAt = async (id: string) => {
      const n = pg.board.locator(`.node[data-id="${id}"]`);
      for (let tries = 0; tries < 6; tries++) {
        const b = (await n.boundingBox())!;
        const hit = await page.evaluate(([x, y, nid]) => !!document.elementFromPoint(x, y)?.closest(`.node[data-id="${nid}"]`), [b.x + b.width / 2, b.y + b.height / 2, id] as const);
        if (hit) return n;
        if (!coveredIds.has(id)) { coveredIds.add(id); covered++; }
        const stage = (await pg.board.boundingBox())!;
        await page.mouse.move(stage.x + stage.width * 0.75, stage.y + stage.height * 0.3);
        await page.mouse.wheel(0, b.y > stage.y + stage.height / 2 ? 120 : -120); actions++;
        await page.waitForTimeout(150);
      }
      return n;
    };

    await pg.board.locator('[data-tool="connect"]').first().click(); actions++;
    const picker = page.getByTestId('connect-picker');
    for (const [from, to, protocol] of WIRES) {
      const before = await pg.edges.count();
      await (await nodeAt(from)).click({ force: true }); actions++;
      await (await nodeAt(to)).click({ force: true }); actions++;
      if (await picker.isVisible().catch(() => false)) {
        pickers++;
        const choices = picker.getByTestId('connect-choice');
        const idx = protocol ? await choices.evaluateAll((els, p) => els.findIndex((e) => e.getAttribute('data-protocol') === p), protocol) : 0;
        await page.keyboard.press(String(idx + 1)); keys++;
      }
      await expect(pg.edges, `${from} → ${to} was saved`).toHaveCount(before + 1);
      await expect(pg.board.locator('[data-tool="connect"]').first(), 'the tool stays on connect').toHaveClass(/\bon\b/);
    }
    const tDone = Date.now();
    await expect(pg.edges).toHaveCount(WIRES.length);

    // Keystroke-level model (Card, Moran & Newell): point+click 1.1s, key 0.28s, one mental step 1.35s per card and per wire.
    const klm = Math.round(actions * 1.1 + keys * 0.28 + (ADD.length + WIRES.length) * 1.35);
    console.log('UAT92 ' + JSON.stringify({
      cards: await pg.nodes.count(), wires: await pg.edges.count(), lost: WIRES.length - (await pg.edges.count()),
      actions, keys, pickers, coveredCards: covered, coveredIds: [...coveredIds], scriptedSec: (tDone - t0) / 1000, placeSec: (tPlaced - t0) / 1000, humanEstimateSec: klm,
    }));
    expect(klm, 'a person needs under 2 minutes by the keystroke-level model').toBeLessThan(120);
  });

  test('every slide of the UAT board shows its whole frame, with nothing over it', async ({ pg, page }) => {
    await pg.loadDesign(UAT_BOARD);
    await page.getByTestId('pg-present-btn').click();
    await expect(page.getByTestId('pg-present-title')).toHaveText('نظرة عامة');
    await page.waitForTimeout(800);
    const stage0 = (await pg.board.boundingBox())!;
    for (const n of await pg.nodes.all()) expect(inside((await n.boundingBox())!, stage0), 'the overview shows every card').toBe(true);
    const rows: { slide: string; inside: boolean; fill: number }[] = [];
    for (const name of ['Edge', 'Core', 'Data', 'Async']) {
      await page.getByTestId('pg-present-next').click();
      await expect(page.getByTestId('pg-present-title')).toHaveText(name);
      await page.waitForTimeout(800); // the glide
      const stage = (await pg.board.boundingBox())!;
      const frame = (await pg.board.locator('.srect').filter({ hasText: name }).boundingBox())!;
      const bar = (await page.getByTestId('pg-present').boundingBox())!;
      rows.push({ slide: name, inside: inside(frame, stage), fill: Math.round(Math.max(frame.width / stage.width, frame.height / stage.height) * 100) });
      expect(inside(frame, stage), `${name} is inside the screen`).toBe(true);
      expect(overlap(frame, bar), `the slide bar sits on ${name}`).toBe(false);
    }
    console.log('UAT92 ' + JSON.stringify({ slides: rows }));
  });

  // Found in the re-run (T-092), fixed in T-099: T-074 says a digit with no picker open does nothing, so «1» must not
  // pick the Select tool while connecting (the next clicks would select cards instead of connecting them).
  test('a digit with no picker open keeps the connect tool (T-074)', async ({ pg, page }) => {
    await pg.board.locator('[data-tool="connect"]').first().click();
    await page.keyboard.press('1');
    await expect(pg.board.locator('[data-tool="connect"]').first()).toHaveClass(/\bon\b/);
  });
});
