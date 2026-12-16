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

/* T-088: an interview-sized board (16 nodes) with the simulation (live traffic) running, on a simulated device.
   PERF_PROFILE picks the tier from the performance-audit ladder (CPU throttle relative to the M1 Pro host, viewport,
   software rendering for T3). Default T2 (a common office laptop, 4x): the gate is >= 30 fps average while traffic runs
   (T-088 assumed threshold), plus the drag/pan budgets of the audit (p95 frame <= 33 ms on T2, read as two 60 Hz frames = 34 ms since frames come in 16.7 ms steps; <= 50 ms on T3).
   Measure with one worker against a production build (`npm run build && npm run preview`), the page visible. */
type Profile = { rate: number; viewport: { width: number; height: number }; gpu: boolean; minFps: number; p95: number };
const PROFILES: Record<string, Profile> = {
  T0: { rate: 1, viewport: { width: 1440, height: 900 }, gpu: true, minFps: 45, p95: 34 },
  T1: { rate: 2, viewport: { width: 1536, height: 864 }, gpu: true, minFps: 45, p95: 34 },
  T2: { rate: 4, viewport: { width: 1366, height: 768 }, gpu: true, minFps: 30, p95: 34 },
  T3: { rate: 6, viewport: { width: 1366, height: 768 }, gpu: false, minFps: 20, p95: 50 },
};
// opt-in: the tier budgets hold on a production build, not on the dev server the normal suite runs on (dev React made
// drag p95 50 ms on T2), so this test runs only when PERF_PROFILE is set
const profileName = process.env.PERF_PROFILE || 'T2';
const profile = PROFILES[profileName];
if (!profile) throw new Error(`Unknown PERF_PROFILE "${profileName}". Use one of: ${Object.keys(PROFILES).join(', ')}`);
// T3 software rendering is a browser launch flag, so it is file-wide (Playwright starts the browser per worker)
if (!profile.gpu) test.use({ launchOptions: { args: ['--disable-gpu', '--disable-gpu-compositing'] } });

/** A chat-system-like board: client → CDN/gateway → LB → 4 apps → cache, db + replica, queue → 2 workers, storage, search, push. */
function interviewDesign() {
  const N = (id: string, type: string, x: number, y: number) => ({ id, type, x, y });
  const nodes = [
    N('client', 'client', 40, 300), N('cdn', 'cdn', 280, 120), N('gw', 'gateway', 280, 300), N('lb', 'lb', 520, 300),
    N('app1', 'app', 760, 120), N('app2', 'app', 760, 240), N('app3', 'app', 760, 360), N('app4', 'app', 760, 480),
    N('cache', 'cache', 1020, 120), N('db', 'db', 1020, 300), N('replica', 'replica', 1260, 300), N('queue', 'queue', 1020, 480),
    N('w1', 'worker', 1260, 420), N('w2', 'worker', 1260, 540), N('storage', 'storage', 1500, 480), N('push', 'push', 1500, 600),
  ];
  const pairs: [string, string][] = [
    ['client', 'cdn'], ['client', 'gw'], ['gw', 'lb'], ['lb', 'app1'], ['lb', 'app2'], ['lb', 'app3'], ['lb', 'app4'],
    ['app1', 'cache'], ['app2', 'cache'], ['app1', 'db'], ['app2', 'db'], ['app3', 'db'], ['app4', 'db'], ['db', 'replica'],
    ['app3', 'queue'], ['app4', 'queue'], ['queue', 'w1'], ['queue', 'w2'], ['w1', 'storage'], ['w2', 'push'],
  ];
  return { nodes, edges: pairs.map(([from, to], i) => ({ id: 'e' + i, from, to, protocol: 'http' })) };
}

test.describe(`Performance: 16 nodes with the simulation running (${profileName}, ${profile.rate}x CPU)`, () => {
  test.skip(target.name !== 'react', 'React only');
  test.skip(!process.env.PERF_PROFILE, 'device-tier run: set PERF_PROFILE=T0..T3 and point E2E_PORT at a production build');
  test.setTimeout(120_000);
  test.use({ viewport: profile.viewport });

  test('drag, pan and live traffic stay within the tier budget', async ({ pg, page }) => {
    // a hidden or background page throttles requestAnimationFrame and gives false fps (the old 2 fps reading)
    expect(await page.evaluate(() => document.visibilityState)).toBe('visible');

    const d = interviewDesign();
    await pg.loadDesign(d);
    await expect(pg.nodes).toHaveCount(16);
    await expect(pg.edges).toHaveCount(d.edges.length);

    const cdp = await page.context().newCDPSession(page);
    const loop = () => page.evaluate(() => { const t = performance.now(); let x = 0; for (let i = 0; i < 3e7; i++) x = (x * 31 + i) | 0; return performance.now() - t + (x & 0); });
    const base = await loop();
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: profile.rate });
    const slowed = await loop();
    const ratio = slowed / Math.max(1, base);
    console.log(`PERF16 ${profileName} calibration: 1x=${base.toFixed(0)}ms ${profile.rate}x=${slowed.toFixed(0)}ms ratio=${ratio.toFixed(2)}`);
    if (profile.rate > 1) expect(ratio, 'CPU throttling took effect').toBeGreaterThan(profile.rate * 0.6);

    await page.evaluate(() => {
      const w = window as unknown as { __frames: number[] };
      w.__frames = [];
      let last = performance.now();
      const tick = (t: number) => { w.__frames.push(t - last); last = t; requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    await cdp.send('Performance.enable');
    const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
    const phase = async (name: string, run: () => Promise<void>) => {
      const m0 = await metrics();
      const t0 = Date.now();
      await page.evaluate(() => { (window as unknown as { __frames: number[] }).__frames.length = 0; });
      await run();
      const frames = await page.evaluate(() => (window as unknown as { __frames: number[] }).__frames.slice(1));
      const wall = Date.now() - t0;
      const sorted = [...frames].sort((a, b) => a - b);
      const avg = frames.reduce((a, b) => a + b, 0) / Math.max(1, frames.length);
      const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
      const long = frames.filter((f) => f > 50).length;
      const m1 = await metrics();
      const dm = (k: string) => (((m1[k] ?? 0) - (m0[k] ?? 0)) * 1000).toFixed(0);
      console.log(`PERF16 ${profileName} ${name}: wall=${wall}ms frames=${frames.length} fps=${(1000 / Math.max(1, avg)).toFixed(1)} avg=${avg.toFixed(1)}ms p95=${p95.toFixed(1)}ms max=${(sorted.at(-1) ?? 0).toFixed(1)}ms long>50=${long}`);
      console.log(`PERF16 ${profileName}   ${name} cpu ms: script=${dm('ScriptDuration')} layout=${dm('LayoutDuration')} style=${dm('RecalcStyleDuration')} task=${dm('TaskDuration')} heap=${((m1.JSHeapUsedSize ?? 0) / 1e6).toFixed(1)}MB dom=${m1.Nodes ?? 0}`);
      return { fps: 1000 / Math.max(1, avg), p95, frames: frames.length };
    };

    const box = (await pg.board.boundingBox())!;
    const nb = (await pg.nodes.nth(5).boundingBox())!;
    const drag = await phase('drag', async () => {
      await page.mouse.move(nb.x + nb.width / 2, nb.y + nb.height / 2);
      await page.mouse.down();
      await page.mouse.move(nb.x + nb.width / 2 + 120, nb.y + nb.height / 2 + 60, { steps: 100 });
      await page.mouse.up();
    });
    const pan = await phase('wheel', async () => {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      for (let i = 0; i < 20; i++) await page.mouse.wheel(0, 40);
    });

    const idle = async (name: string) => {
      await page.waitForTimeout(500);
      const a = await metrics();
      await page.waitForTimeout(5000);
      const b = await metrics();
      const script = ((b.ScriptDuration ?? 0) - (a.ScriptDuration ?? 0)) * 1000;
      console.log(`PERF16 ${profileName} idle ${name}: task=${(((b.TaskDuration ?? 0) - (a.TaskDuration ?? 0)) * 1000).toFixed(0)}ms script=${script.toFixed(0)}ms in 5s, dom=${b.Nodes ?? 0}`);
      return script;
    };
    const idleBefore = await idle('before the simulation');

    // the simulation: live traffic on, its panel up, then 10 s of animated requests
    await pg.live.click();
    await expect(pg.metrics).toBeVisible();
    await page.waitForTimeout(1000); // the adaptive quality level settles
    const live = await phase('live', () => page.waitForTimeout(10_000));
    const liveDrag = await phase('pan-while-live', async () => {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      for (let i = 0; i < 20; i++) await page.mouse.wheel(0, -40);
    });
    await pg.stopSim();
    const idleAfter = await idle('after stop');
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

    expect(live.frames, 'the page kept painting (not hidden)').toBeGreaterThan(50);
    expect(live.fps, `live traffic fps on ${profileName}`).toBeGreaterThanOrEqual(profile.minFps);
    expect(drag.p95, `drag p95 frame on ${profileName}`).toBeLessThanOrEqual(profile.p95);
    expect(pan.p95, `pan p95 frame on ${profileName}`).toBeLessThanOrEqual(profile.p95);
    expect(liveDrag.p95, `pan while live p95 frame on ${profileName}`).toBeLessThanOrEqual(profile.p95 * 1.5);
    // a stray loop shows as script time; TaskDuration also counts the rAF recorder and compositor (~150-300 ms per 5 s
    // whatever the tier), so it is printed, not asserted. Budget: 50 ms of script per 10 s, at most what the page used before.
    expect(idleAfter, 'no stray loop after the simulation stops').toBeLessThanOrEqual(Math.max(25, idleBefore));
  });
});
