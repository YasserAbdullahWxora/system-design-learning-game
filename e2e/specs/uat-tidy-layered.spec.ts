import { test, expect } from '../support/fixtures';
import { target } from '../support/targets';

// T-098: «رتّب البورد» on a connected design: layered, wrapped into bands, readable, and stable.
test.skip(target.name !== 'react', 'React app only');

/** A WhatsApp-like chat design (the UAT's use case), 16 connected cards, dropped anywhere. */
const T: Record<string, string> = { c: 'client', cdn: 'cdn', lb: 'lb', ws: 'gateway', chat: 'app', pres: 'app', cache: 'cache', db: 'db', rep: 'replica', q: 'queue', wk: 'worker', push: 'worker', media: 'app', s3: 'storage', meta: 'db', auth: 'app' };
const spec = 'c>cdn c>lb lb>ws lb>auth ws>chat ws>pres chat>cache chat>db chat>q db>rep q>wk wk>push wk>db pres>cache c>media media>s3 media>meta auth>db';
const design = {
  nodes: Object.keys(T).map((id, i) => ({ id, type: T[id], x: 60 + (i * 137) % 900, y: 60 + ((i * 61) % 500) })),
  edges: spec.split(' ').map((p) => { const [from, to] = p.split('>'); return { from, to, protocol: 'http' }; }),
};

test.describe('«رتّب البورد»: layered layout (T-098)', () => {
  test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1440, height: 900 }); });

  test('16 connected cards: all in view, readable zoom, no overlaps, every arrow on its own line', async ({ pg, page }) => {
    await pg.open();
    await pg.loadDesign(design);
    await page.locator('[data-act="tidy"]').first().click();
    await page.waitForTimeout(900);
    const stage = (await pg.board.boundingBox())!;
    const boxes = await Promise.all((await pg.nodes.all()).map(async (n) => (await n.boundingBox())!));
    expect(boxes.length).toBe(16);
    for (const b of boxes) {
      expect(b.x >= stage.x - 1 && b.y >= stage.y - 1 && b.x + b.width <= stage.x + stage.width + 1 && b.y + b.height <= stage.y + stage.height + 1, 'card in view').toBe(true);
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      expect(a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height, `cards ${i} and ${j} overlap`).toBe(false);
    }
    // zoom ≥ 70%: a card is 160px wide at 100%
    expect(Math.min(...boxes.map((b) => b.width)) / 160).toBeGreaterThanOrEqual(0.7);
    // no two arrows share a line: their segments never lie on top of each other
    const segs = await pg.board.locator('.edge').evaluateAll((els) => els.map((e) => {
      const d = (e.querySelector('path') as SVGPathElement | null)?.getAttribute('d') || '';
      const nums = (d.match(/-?\d+(\.\d+)?/g) || []).map(Number);
      const pts: [number, number][] = [];
      for (let k = 0; k + 1 < nums.length; k += 2) pts.push([nums[k], nums[k + 1]]);
      return pts;
    }));
    let shared = 0;
    const seg = segs.flatMap((pts, i) => pts.slice(1).map((p, k) => ({ i, a: pts[k], b: p })));
    for (let x = 0; x < seg.length; x++) for (let y = x + 1; y < seg.length; y++) {
      const s = seg[x], t = seg[y];
      if (s.i === t.i) continue;
      const horiz = (q: typeof s) => Math.abs(q.a[1] - q.b[1]) < 0.5;
      if (horiz(s) && horiz(t) && Math.abs(s.a[1] - t.a[1]) < 3) {
        const lo = Math.max(Math.min(s.a[0], s.b[0]), Math.min(t.a[0], t.b[0])), hi = Math.min(Math.max(s.a[0], s.b[0]), Math.max(t.a[0], t.b[0]));
        if (hi - lo > 30) shared++;
      }
    }
    expect(shared, 'arrows drawn on top of each other').toBe(0);
  });

  test('a second «رتّب البورد» on a tidy board says it is tidy already', async ({ pg, page }) => {
    await pg.open();
    await pg.loadDesign(design);
    await page.locator('[data-act="tidy"]').first().click();
    await page.waitForTimeout(900);
    await page.locator('[data-act="tidy"]').first().click();
    await expect(page.getByText('البورد مترتّبة أصلاً.')).toBeVisible();
  });
});
