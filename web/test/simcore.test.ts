/*
 * The simulation core (Track C): C2 an arrow decides what it carries, C3 per-node config (instances, capacity,
 * hit rate), C4 p95 by queueing with golden numbers at 50 / 80 / 95%.
 */
import { describe, expect, it } from 'vitest';
import { analyze, evaluate, findSpofs, queueFactor, tail, type Graph, type GraphEdge, type GraphNode, type Traffic } from '@/core';
import type { EdgeTraffic } from '@/core/types.ts';

const T = (t: Partial<Traffic>): Traffic => ({ static: 0, read: 0, write: 0, upload: 0, ...t });
type N = [string, string, Partial<GraphNode>?];
type E = [string, string, EdgeTraffic?];
const g = (nodes: N[], edges: E[], traffic: Partial<Traffic>): Graph => ({
  nodes: nodes.map(([id, type, extra]): GraphNode => ({ id, type, ...extra })),
  edges: edges.map(([from, to, carries]): GraphEdge => ({ from, to, ...(carries ? { carries } : {}) })),
  traffic: T(traffic),
});
const load = (an: ReturnType<typeof analyze>, id: string) => Object.values(an.load[id]).reduce((s, v) => s + v, 0);
const near = (a: number, b: number, d = 6) => expect(a).toBeCloseTo(b, d);
const ev = (G: Graph, spike = 1) => evaluate(G, { goals: [], stars: [], spike });

describe('C2: the arrow decides what it carries', () => {
  const nodes: N[] = [['c', 'client'], ['a', 'app'], ['db', 'db'], ['x', 'thirdparty']];
  const mixed = { read: 80, write: 20 };

  it('an arrow with no choice carries everything (the Stripe bug: reads waited for Stripe too)', () => {
    const an = analyze(g(nodes, [['c', 'a'], ['a', 'db'], ['a', 'x']], mixed));
    near(load(an, 'x'), 100);
  });
  it('a write-only arrow to the 3rd party: only the writes call it', () => {
    const G = g(nodes, [['c', 'a'], ['a', 'db'], ['a', 'x', 'write']], mixed);
    const an = analyze(G);
    near(load(an, 'x'), 20);
    near(an.load.x.read, 0);
    // reads are no longer slowed by it, and it going down fails only the writes
    expect(analyze(G).latency).toBeLessThan(analyze(g(nodes, [['c', 'a'], ['a', 'db'], ['a', 'x']], mixed)).latency);
    const down = analyze(G, { dead: new Set(['x']) });
    near(down.typeSuccess.read, 1);
    near(down.typeSuccess.write, 0);
  });
  it('an arrow that carries reads only never gets a write', () => {
    const G = g([['c', 'client'], ['a', 'app'], ['c1', 'cache'], ['db', 'db']], [['c', 'a'], ['a', 'c1', 'read'], ['a', 'db']], mixed);
    const an = analyze(G);
    near(an.load.c1.write, 0);
    expect(an.load.c1.read).toBeGreaterThan(0);
    near(an.typeSuccess.write, 1); // the write still finds the Database
  });
  it('when the only arrow refuses the kind, that kind fails', () => {
    const G = g([['c', 'client'], ['a', 'app'], ['db', 'db']], [['c', 'a'], ['a', 'db', 'read']], mixed);
    const an = analyze(G);
    near(an.typeSuccess.write, 0);
    near(an.typeSuccess.read, 1);
    expect(an.fails['no-db']).toBeGreaterThan(0);
  });
  it('an upload-only arrow to a Queue, a read/write one to the Database', () => {
    const G = g([['c', 'client'], ['a', 'app'], ['q', 'queue'], ['w', 'worker'], ['db', 'db']],
      [['c', 'a'], ['a', 'q', 'upload'], ['q', 'w'], ['w', 'db'], ['a', 'db', 'write']], { write: 10, upload: 10, read: 0 });
    const an = analyze(G);
    near(an.load.q.upload, 10);
    near(an.load.q.write, 0);
    near(an.success, 1);
  });
  it('an async arrow carries only background work: the Worker → 3rd party hop yes, the App → 3rd party hop no', () => {
    const G = g([['c', 'client'], ['a', 'app'], ['q', 'queue'], ['w', 'worker'], ['x', 'thirdparty']],
      [['c', 'a'], ['a', 'q'], ['q', 'w'], ['w', 'x', 'async'], ['a', 'x', 'async']], { upload: 10 });
    const an = analyze(G);
    // the App is on the request path: its 'async' arrow to x does nothing; the Worker's does
    near(load(an, 'x'), 10);
    near(an.success, 1);
  });
  it('the sampler can ask resolve() about background work', () => {
    const G = g(nodes, [['c', 'a'], ['a', 'db'], ['a', 'x', 'async']], mixed);
    const an = analyze(G);
    expect(an.resolve({ id: 'a' }, 'write', null, false).some((f) => f.act === 'fwd' && f.to === 'db')).toBe(true);
  });
  it('a graph with no `carries` anywhere gives the same numbers as before', () => {
    const a = analyze(g(nodes, [['c', 'a'], ['a', 'db'], ['a', 'x']], mixed));
    const b = analyze(g(nodes, [['c', 'a', 'all'], ['a', 'db', 'all'], ['a', 'x', 'all']], mixed));
    expect(b.success).toBe(a.success);
    expect(b.latency).toBe(a.latency);
    expect(b.p95).toBe(a.p95);
  });
});

describe('C3: per-node config', () => {
  const base: N[] = [['c', 'client'], ['a', 'app'], ['db', 'db']];
  const E1: E[] = [['c', 'a'], ['a', 'db']];

  it('instances multiply the capacity: 3 App Servers carry what one cannot', () => {
    const one = analyze(g(base, E1, { read: 300 }));
    const three = analyze(g([['c', 'client'], ['a', 'app', { instances: 3 }], ['db', 'db', { instances: 3 }]], E1, { read: 300 }));
    expect(one.success).toBeLessThan(0.7);
    near(three.success, 1);
    near(three.util.a, 300 / (120 * 3));
  });
  it('a capacity of its own replaces the catalog one (per instance)', () => {
    const an = analyze(g([['c', 'client'], ['a', 'app', { capacity: 500 }], ['db', 'db', { capacity: 500 }]], E1, { read: 250 }));
    near(an.util.a, 0.5);
    const both = analyze(g([['c', 'client'], ['a', 'app', { capacity: 500, instances: 2 }], ['db', 'db']], E1, { read: 250 }));
    near(both.util.a, 0.25);
  });
  it('a hit rate of its own: a Cache that answers 95% leaves the Database 5%', () => {
    const mk = (hitRate?: number) => g([['c', 'client'], ['a', 'app'], ['ca', 'cache', hitRate == null ? {} : { hitRate }], ['db', 'db']],
      [['c', 'a'], ['a', 'ca'], ['ca', 'db']], { read: 100 });
    near(analyze(mk()).load.db.read, 20); // the default 80%
    near(analyze(mk(0.95)).load.db.read, 5);
    near(analyze(mk(0)).load.db.read, 100);
    near(analyze(mk(1)).load.db.read, 0);
  });
  it('a CDN hit rate of its own', () => {
    const G = (hitRate?: number) => g([['c', 'client'], ['cd', 'cdn', hitRate == null ? {} : { hitRate }], ['a', 'app']], [['c', 'cd'], ['cd', 'a']], { static: 100 });
    near(analyze(G()).load.a.static, 10);
    near(analyze(G(0.5)).load.a.static, 50);
  });
  it('bad values are ignored, like missing ones', () => {
    const G = g([['c', 'client'], ['a', 'app', { instances: -2, capacity: NaN, hitRate: 7 }], ['db', 'db']], E1, { read: 60 });
    near(analyze(G).util.a, 0.5);
  });
  it('cost counts every instance', () => {
    const a = ev(g(base, E1, { read: 10 })).cost;
    const b = ev(g([['c', 'client'], ['a', 'app', { instances: 3 }], ['db', 'db']], E1, { read: 10 })).cost;
    expect(b - a).toBe(2 * 60);
  });
  it('two instances are not a single point of failure; one is', () => {
    const solo = g([['c', 'client'], ['a', 'app'], ['db', 'db']], E1, { read: 50 });
    const duo = g([['c', 'client'], ['a', 'app', { instances: 2 }], ['db', 'db']], E1, { read: 50 });
    expect(findSpofs(solo, analyze(solo))).toContain('a');
    expect(findSpofs(duo, analyze(duo))).not.toContain('a');
    expect(ev(duo).spofIds).not.toContain('a');
  });
  it('losing one of two instances halves the capacity (it does not kill the node)', () => {
    const duo = g([['c', 'client'], ['a', 'app', { instances: 2 }], ['db', 'db']], E1, { read: 150 });
    near(analyze(duo).util.a, 150 / 240);
    near(analyze(duo, { lose: { a: 1 } }).util.a, 150 / 120);
    expect(analyze(duo, { lose: { a: 1 } }).success).toBeLessThan(1);
    expect(analyze(duo, { lose: { a: 2 } }).success).toBe(0); // every instance is down: the node is down
  });
  it('no instances / capacity fields: exactly the old numbers', () => {
    const plain = analyze(g(base, E1, { read: 90, write: 10 }));
    const explicit = analyze(g([['c', 'client'], ['a', 'app', { instances: 1 }], ['db', 'db', { instances: 1 }]], E1, { read: 90, write: 10 }));
    expect(explicit.util).toEqual(plain.util);
    expect(explicit.latency).toBe(plain.latency);
  });
});

describe('C4: p95 by queueing', () => {
  it('the factor is 1 / (1 − ρ): 2× at 50%, 5× at 80%', () => {
    near(queueFactor(0), 1);
    near(queueFactor(0.5), 2);
    near(queueFactor(0.8), 5);
    near(queueFactor(0.9), 10);
  });
  it('soft overload: from 90% it flattens, 95% is 1 / (1 − 0.945), never infinite or decreasing', () => {
    near(queueFactor(0.95), 1 / (1 - 0.945));
    expect(queueFactor(1)).toBeCloseTo(100, 6);
    expect(queueFactor(50)).toBe(queueFactor(1));
    let prev = 0;
    for (let r = 0; r <= 1.5; r += 0.01) { const f = queueFactor(r); expect(f).toBeGreaterThanOrEqual(prev); expect(Number.isFinite(f)).toBe(true); prev = f; }
  });

  // client (20ms) → App (35ms reads) → Database (20ms reads). The App's load sets ρ; the Database stays under it.
  const golden = (appUtil: number) => {
    const read = 120 * appUtil;
    const G = g([['c', 'client'], ['a', 'app'], ['db', 'db']], [['c', 'a'], ['a', 'db']], { read });
    const an = analyze(G);
    return { an, expected: 20 + 35 * queueFactor(appUtil) + 20 * queueFactor(read / 150) };
  };
  it('golden: App at 50% → p95 = 20 + 35×2 + 20×(1/(1−0.4)) ms', () => {
    const { an } = golden(0.5);
    near(an.util.a, 0.5);
    near(an.p95, 20 + 70 + 20 / 0.6);
  });
  it('golden: App at 80%', () => {
    const { an } = golden(0.8);
    near(an.p95, 20 + 35 * 5 + 20 * queueFactor(96 / 150));
    expect(an.p95).toBeGreaterThan(golden(0.5).an.p95);
  });
  it('golden: App at 95% (soft)', () => {
    const { an, expected } = golden(0.95);
    near(an.util.a, 0.95);
    near(an.p95, expected);
    near(an.p95, 20 + 35 / (1 - 0.945) + 20 * queueFactor(114 / 150));
  });
  it('p95 only grows with load, and is never below the mean latency', () => {
    let prev = 0;
    for (let u = 0.1; u <= 1.2; u += 0.1) {
      const { an } = golden(u);
      expect(an.p95).toBeGreaterThanOrEqual(prev);
      expect(an.p95).toBeGreaterThanOrEqual(an.latency - 1e-9);
      prev = an.p95;
    }
  });
  it('more instances lower the p95', () => {
    const mk = (n: number) => analyze(g([['c', 'client'], ['a', 'app', { instances: n }], ['db', 'db']], [['c', 'a'], ['a', 'db']], { read: 100 })).p95;
    expect(mk(2)).toBeLessThan(mk(1));
  });
  it('with nothing finishing, p95 says so like the latency does (9999)', () => {
    expect(analyze(g([['c', 'client']], [], { read: 10 })).p95).toBe(9999);
  });
  it('tail(): the value 95% of the requests stay under', () => {
    expect(tail([[10, 90], [100, 10]], 0.95)).toBe(100);
    expect(tail([[10, 96], [100, 4]], 0.95)).toBe(10);
  });
});

describe('C2: what an arrow carries is saved', () => {
  it('only a narrowing choice is kept, and `all` leaves the arrow exactly as before', async () => {
    const { edgeToSave, setCarries } = await import('@/core');
    const e = { from: 'a', to: 'b' };
    expect(edgeToSave(setCarries(e, 'write'))).toEqual({ from: 'a', to: 'b', carries: 'write' });
    expect(edgeToSave(setCarries(setCarries(e, 'write'), 'all'))).toEqual({ from: 'a', to: 'b' });
    expect(edgeToSave({ ...e, carries: 'bogus' as never })).toEqual({ from: 'a', to: 'b' });
    expect(edgeToSave({ ...e, kind: 'sync', protocol: 'SQL', auto: false, carries: 'read' })).toEqual({ from: 'a', to: 'b', kind: 'sync', protocol: 'SQL', auto: false, carries: 'read' });
  });
});
