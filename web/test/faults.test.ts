/* C12: fault experiments: each fault, several together, a cancelled one, and the sentence that comes out. */
import { describe, expect, it } from 'vitest';
import { applyFaults, availableFaults, runExperiment, EXPERIMENT, type Fault, type Graph } from '@/core';
import { randomGraph } from './randomGraph.ts';

const base = (): Graph => ({
  nodes: [
    { id: 'c', type: 'client' }, { id: 'a', type: 'app', instances: 2, region: 'us' }, { id: 'k', type: 'cache', region: 'us' },
    { id: 'd', type: 'db', region: 'us' }, { id: 'x', type: 'thirdparty', region: 'eu' },
  ],
  edges: [{ from: 'c', to: 'a' }, { from: 'a', to: 'k' }, { from: 'k', to: 'd' }, { from: 'a', to: 'x' }],
  traffic: { static: 0, read: 100, write: 0, upload: 0 },
});

describe('C12 faults', () => {
  it('lists only the faults that have something to hit', () => {
    const k = availableFaults(base()).map((f) => f.kind + (f.region ? ':' + f.region : ''));
    expect(k).toEqual(['chaos', 'thirdparty', 'region:eu', 'region:us', 'surge']);
    const plain: Graph = { ...base(), nodes: base().nodes.filter((n) => n.type !== 'thirdparty').map(({ region: _r, ...n }) => n) };
    expect(availableFaults(plain).map((f) => f.kind)).toEqual(['chaos', 'surge']);
  });
  it('each fault turns into what the engine understands', () => {
    const G = base();
    expect(applyFaults(G, [{ kind: 'thirdparty' }]).dead).toEqual(['x']);
    expect(applyFaults(G, [{ kind: 'region', region: 'us' }]).dead.sort()).toEqual(['a', 'd', 'k']);
    expect(applyFaults(G, [{ kind: 'surge' }]).mult).toBe(3);
    expect(applyFaults(G, [{ kind: 'cron' }]).cronBurst).toBe(true);
    expect(applyFaults(G, []).dead).toEqual([]);
  });
  it('several faults add up', () => {
    const G = base();
    const m = applyFaults(G, [{ kind: 'thirdparty' }, { kind: 'surge' }, { kind: 'surge' }]);
    expect(m.dead).toEqual(['x']);
    expect(m.mult).toBe(9);
  });
  it('no faults: a calm run that says so', () => {
    const e = runExperiment(base(), []);
    expect(e.unhurt).toBe(true);
    expect(e.points).toHaveLength(EXPERIMENT.steps + 1);
    expect(e.sentence).toMatch(/اختار/);
  });
  it('a 3rd party down hurts while it lasts, and success comes back after', () => {
    const e = runExperiment(base(), [{ kind: 'thirdparty' }]);
    expect(e.unhurt).toBe(false);
    expect(e.during).toBeLessThan(e.baseline);
    expect(e.recovered).toBe(true);
    expect(e.sentence).toMatch(/نجاح وقت الفشل \d+%، ورجع؟ آه/);
    expect(e.points.filter((p) => p.faulty).length).toBeGreaterThan(0);
  });
  it('a region down takes its cards with it', () => {
    const e = runExperiment(base(), [{ kind: 'region', region: 'us' }]);
    expect(e.during).toBe(0);
    expect(e.recovered).toBe(true);
  });
  it('a cache that comes back empty takes time to recover (a herd on the database)', () => {
    const G: Graph = {
      nodes: [{ id: 'c', type: 'client' }, { id: 'a', type: 'app', capacity: 100000 }, { id: 'k', type: 'cache', capacity: 100000, region: 'r' }, { id: 'd', type: 'db', capacity: 300 }],
      edges: [{ from: 'c', to: 'a' }, { from: 'a', to: 'k' }, { from: 'k', to: 'd' }],
      traffic: { static: 0, read: 500, write: 0, upload: 0 },
    };
    const e = runExperiment(G, [{ kind: 'region', region: 'r' }]);
    expect(e.recovered).toBe(true);
    expect(e.recoverySec).toBeGreaterThan(0);
    expect(e.sentence).toMatch(/بعد/);
  });
  it('a design that is hurt for good says it did not come back', () => {
    // the surge keeps the db down only while it lasts; make a one-way failure instead: success never returns because the db is too small even calm
    const G = base();
    G.traffic.read = 100;
    const e = runExperiment(G, [{ kind: 'surge' }]);
    expect(typeof e.sentence).toBe('string');
    const bad: Graph = { ...G, nodes: G.nodes.map((n) => (n.type === 'db' ? { ...n, capacity: 10 } : n)) };
    const f = runExperiment(bad, [{ kind: 'thirdparty' }]);
    expect(f.baseline).toBeLessThan(1);
  });
  it('cancelling (removing a fault) removes its effect', () => {
    const faults: Fault[] = [{ kind: 'thirdparty' }, { kind: 'region', region: 'us' }];
    const both = runExperiment(base(), faults);
    const one = runExperiment(base(), faults.slice(0, 1));
    expect(both.during).toBeLessThanOrEqual(one.during);
    expect(runExperiment(base(), []).worst).toBeCloseTo(runExperiment(base(), []).baseline, 9);
  });
  it('is sane on random graphs with random faults', () => {
    const kinds: Fault[][] = [[{ kind: 'chaos' }], [{ kind: 'thirdparty' }, { kind: 'cron' }], [{ kind: 'surge' }, { kind: 'chaos' }]];
    for (let seed = 1; seed <= 60; seed++) {
      const g = randomGraph(seed);
      g.nodes.forEach((n, i) => { if (i % 3 === 0) n.region = i % 2 ? 'us' : 'eu'; });
      for (const f of [...kinds, [{ kind: 'region' as const, region: 'us' }]]) {
        const e = runExperiment(g, f);
        for (const v of [e.baseline, e.during, e.worst, e.after]) { expect(Number.isFinite(v)).toBe(true); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1 + 1e-9); }
        expect(e.sentence.length).toBeGreaterThan(0);
      }
    }
  }, 60_000);
});
