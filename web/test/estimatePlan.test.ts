/*
 * A5 / A6: the estimate builds the board (adds the missing cards and instances) so it passes the simulation at the
 * peak, and the estimate's counts are shown next to the simulation's with the reason for each difference.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_ESTIMATE, analyze, compareWithSim, estimate, instancesOf, planBuild, type EstimateInput, type Graph } from '@/core';
import { registry } from '../src/features/board/registry';

const comp = registry.comp;
const input = (p: Partial<EstimateInput>): EstimateInput => ({ ...DEFAULT_ESTIMATE, readsPerUser: 0, writesPerUser: 0, uploadsPerUser: 0, staticPerRead: 0, ...p });
const board = (extra: Graph['nodes'] = [], edges: Graph['edges'] = []): Graph => ({
  nodes: [{ id: 'client', type: 'client', x: 0, y: 0 }, { id: 'a', type: 'app', x: 200, y: 0 }, { id: 'd', type: 'db', x: 400, y: 0 }, ...extra],
  edges: [{ from: 'client', to: 'a' }, { from: 'a', to: 'd' }, ...edges],
  traffic: { static: 0, read: 0, write: 0, upload: 0 },
});
const types = (g: Graph) => g.nodes.map((n) => n.type);

describe('planBuild (A5)', () => {
  it('raises instances of the App until the simulation at the peak passes', () => {
    const e = estimate(input({ dau: 2_000_000, readsPerUser: 10, writesPerUser: 0.5, peak: 3 }), comp);
    const g = board();
    const before = analyze({ ...g, traffic: e.avg }, { mult: 3 }, comp);
    expect(before.success).toBeLessThan(0.99);
    const p = planBuild(g, e, comp);
    expect(p.passes).toBe(true);
    expect(p.before.success).toBeLessThan(0.99);
    expect(p.steps.some((s) => s.kind === 'instances' && s.type === 'app')).toBe(true);
    // check it independently: the planned board really passes at the peak
    const a = analyze({ ...p.graph, traffic: e.avg }, { mult: 3 }, comp);
    expect(a.success).toBeGreaterThanOrEqual(0.99);
    expect(a.maxUtil).toBeLessThanOrEqual(1.0001);
  });

  it('adds the CDN, Cache, Queue/Worker/Storage the estimate assumes, wired, and a Load Balancer for several Apps', () => {
    const e = estimate(input({ dau: 1_000_000, readsPerUser: 20, writesPerUser: 1, uploadsPerUser: 0.2, staticPerRead: 3, peak: 3 }), comp);
    const p = planBuild(board(), e, comp);
    const t = types(p.graph);
    for (const x of ['cdn', 'cache', 'queue', 'worker', 'storage', 'lb']) expect(t).toContain(x);
    expect(p.passes).toBe(true);
    const id = (ty: string) => p.graph.nodes.find((n) => n.type === ty)!.id;
    const has = (f: string, to: string) => p.graph.edges.some((x) => x.from === id(f) && x.to === id(to));
    expect(p.graph.edges.some((x) => x.from === 'client' && x.to === id('cdn'))).toBe(true);
    expect(has('lb', 'app')).toBe(true);
    expect(has('app', 'cache')).toBe(true);
    expect(has('cache', 'db')).toBe(true);
    expect(has('queue', 'worker')).toBe(true);
    expect(has('worker', 'storage')).toBe(true);
    // the user no longer points straight at the App (the Load Balancer is the door)
    expect(p.graph.edges.some((x) => x.from === 'client' && x.to === 'a')).toBe(false);
    // new cards have fresh unique ids
    expect(new Set(p.graph.nodes.map((n) => n.id)).size).toBe(p.graph.nodes.length);
  });

  it('only adds: never removes a card, never lowers instances, keeps a card\'s own capacity', () => {
    const g = board([{ id: 'x', type: 'app', instances: 50, capacity: 400 }], [{ from: 'client', to: 'x' }, { from: 'x', to: 'd' }]);
    const e = estimate(input({ dau: 100_000, readsPerUser: 5 }), comp);
    const p = planBuild(g, e, comp);
    const x = p.graph.nodes.find((n) => n.id === 'x')!;
    expect(instancesOf(x)).toBe(50);
    expect(x.capacity).toBe(400);
    g.nodes.forEach((n) => expect(p.graph.nodes.some((m) => m.id === n.id)).toBe(true));
    expect(g.nodes.find((n) => n.id === 'a')!.instances).toBeUndefined(); // the input is not touched
  });

  it('a board that already passes has no steps', () => {
    const e = estimate(input({ dau: 10_000, readsPerUser: 5 }), comp);
    const p = planBuild(board(), e, comp);
    expect(p.steps.filter((s) => s.kind === 'instances')).toHaveLength(0);
    expect(p.passes).toBe(true);
  });

  it('with no App Server it adds nothing and says what to draw first', () => {
    const g: Graph = { nodes: [{ id: 'client', type: 'client' }], edges: [], traffic: { static: 0, read: 0, write: 0, upload: 0 } };
    const p = planBuild(g, estimate(input({ dau: 1_000_000, readsPerUser: 10 }), comp), comp);
    expect(p.steps).toHaveLength(0);
    expect(p.passes).toBe(false);
    expect(p.notes[0]).toContain('App Server');
  });
});

describe('compareWithSim (A6)', () => {
  it('rows where the numbers agree have no reasons; a difference always comes with requirement ← assumption ← observed', () => {
    const e = estimate(input({ dau: 1_000_000, readsPerUser: 20, writesPerUser: 1, uploadsPerUser: 0.2, staticPerRead: 3, peak: 3 }), comp);
    const p = planBuild(board(), e, comp);
    const rows = compareWithSim(e, p.graph, comp);
    expect(rows.length).toBeGreaterThan(0);
    rows.forEach((r) => {
      if (r.estimated === r.simulated) expect(r.reasons).toHaveLength(0);
      else {
        expect(r.reasons.length).toBeGreaterThan(0);
        r.reasons.forEach((x) => { expect(x.requirement && x.assumption && x.observed).toBeTruthy(); });
      }
    });
  });

  it('explains a card whose own capacity differs from the one the estimate assumed', () => {
    const g = board([], []);
    g.nodes[1] = { id: 'a', type: 'app', x: 200, y: 0, capacity: 50 };
    const e = estimate(input({ dau: 1_000_000, readsPerUser: 10, peak: 3 }), comp);
    const p = planBuild(g, e, comp);
    const row = compareWithSim(e, p.graph, comp).find((r) => r.type === 'app')!;
    expect(row.simulated).toBeGreaterThan(row.estimated);
    expect(row.reasons[0].observed).toContain('50');
    expect(row.reasons[0].assumption).toContain('catalog');
  });

  it('the Cache miss: a Cache with a low hit rate sends more reads to the Replica than the estimate assumed', () => {
    const g = board([{ id: 'c', type: 'cache', hitRate: 0.4 }, { id: 'r', type: 'replica' }], [{ from: 'a', to: 'c' }, { from: 'c', to: 'r' }]);
    const e = estimate(input({ dau: 3_000_000, readsPerUser: 20, peak: 3 }), comp);
    const p = planBuild(g, e, comp);
    const row = compareWithSim(e, p.graph, comp).find((r) => r.type === 'replica')!;
    expect(row.simulated).toBeGreaterThan(row.estimated);
    expect(row.reasons.map((x) => x.observed).join(' ')).toMatch(/Cache/);
  });
});
