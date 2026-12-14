import { expect, test } from '../support/fixtures';
import { target } from '../support/targets';

/* D14: a big board (150 nodes, 300 edges) stays smooth. React only. Run on the dev server in parallel with other specs, so the budget
   (p95 frame under 250 ms) only catches a real regression, not a slow machine; the numbers are printed (PERF …). */
function bigDesign(nodesN = 150, edgesN = 300) {
  const types = ['app', 'db', 'cache', 'lb', 'queue', 'cdn'];
  const nodes: object[] = [{ id: 'client', type: 'client', x: 40, y: 240 }];
  for (let i = 1; i < nodesN; i++) nodes.push({ id: 'n' + i, type: types[i % types.length], x: 300 + (i % 15) * 300, y: 40 + Math.floor(i / 15) * 200 });
  const ids = nodes.map((n) => (n as { id: string }).id);
  const edges: object[] = [];
  const seen = new Set<string>();
  for (let i = 1; edges.length < edgesN && i < 100000; i++) {
    const a = ids[(i * 7) % ids.length];
    const b = ids[(i * 13 + 1 + (i % 11)) % ids.length];
    if (a === b || seen.has(a + b)) continue;
    seen.add(a + b);
    edges.push({ id: 'e' + edges.length, from: a, to: b, protocol: 'http' });
  }
  return { nodes, edges };
}

test.describe('Performance: 150 nodes and 300 edges', () => {
  test.skip(target.name !== 'react', 'React only');
  test.setTimeout(90_000);

  test('opens, drags, pans and animates traffic within budget', async ({ pg, page }) => {
    const d = bigDesign();
    const t0 = Date.now();
    await pg.loadDesign(d);
    await expect(pg.edges).toHaveCount(300);
    const openMs = Date.now() - t0;

    // frame times, per phase: dragging a node, panning with the wheel, live traffic
    const box = (await pg.board.boundingBox())!;
    await page.evaluate(() => {
      const w = window as unknown as { __frames: number[] };
      w.__frames = [];
      let last = performance.now();
      const tick = (t: number) => { w.__frames.push(t - last); last = t; requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
    const phase = async (name: string, run: () => Promise<void>) => {
      const m0 = await metrics();
      await page.evaluate(() => { (window as unknown as { __frames: number[] }).__frames.length = 0; });
      await run();
      const frames = await page.evaluate(() => (window as unknown as { __frames: number[] }).__frames.slice(1));
      const sorted = [...frames].sort((a, b) => a - b);
      const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
      console.log(`PERF ${name}: open=${openMs}ms frames=${frames.length} avg=${(frames.reduce((a, b) => a + b, 0) / Math.max(1, frames.length)).toFixed(1)}ms p95=${p95.toFixed(1)}ms max=${(sorted.at(-1) ?? 0).toFixed(1)}ms`);
      const m1 = await metrics();
      const d = (k: string) => (((m1[k] ?? 0) - (m0[k] ?? 0)) * 1000).toFixed(0);
      console.log(`PERF   ${name} cpu ms: script=${d('ScriptDuration')} layout=${d('LayoutDuration')} style=${d('RecalcStyleDuration')} task=${d('TaskDuration')}`);
      return p95;
    };
    const node = pg.nodes.nth(5);
    const nb = (await node.boundingBox())!;
    const drag = await phase('drag', async () => {
      await page.mouse.move(nb.x + nb.width / 2, nb.y + nb.height / 2);
      await page.mouse.down();
      await page.mouse.move(nb.x + nb.width / 2 + 120, nb.y + nb.height / 2 + 60, { steps: 40 });
      await page.mouse.up();
    });
    const pan = await phase('wheel', async () => {
      await page.mouse.move(box.x + 600, box.y + 400);
      for (let i = 0; i < 20; i++) await page.mouse.wheel(0, 40);
    });
    await pg.live.click();
    const live = await phase('live', () => page.waitForTimeout(1500));
    expect(openMs).toBeLessThan(15_000);
    for (const p95 of [drag, pan, live]) expect(p95).toBeLessThan(250);
  });
});
