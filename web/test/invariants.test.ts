/*
 * C1: invariants of the simulation, checked on ~1000 random graphs (seeded, so a failure reproduces):
 * ok + fail = total, nothing is NaN / negative, utilization ≥ 0, success stays in [0, 1],
 * and a «رسم بس» node has no effect at all.
 */
import { describe, expect, it } from 'vitest';
import { analyze, evaluate, simGraph } from '@/core/engine.ts';
import { randomGraph } from './randomGraph.ts';
import type { Analysis, Graph, GraphNode, TrafficType } from '@/core/types.ts';

const finiteNonNeg = (v: number, what: string) => {
  expect(Number.isFinite(v), what + ' = ' + v).toBe(true);
  expect(v, what).toBeGreaterThanOrEqual(0);
};

function checkAnalysis(a: Analysis, label: string) {
  const st = a.stats;
  const okByType = Object.values(st.typeOk).reduce((x, y) => x + y, 0);
  const totByType = Object.values(st.typeTot).reduce((x, y) => x + y, 0);
  const eps = 1e-6 * Math.max(1, st.total);
  // ok + fail = total
  const failMass = st.total - st.okMass;
  expect(failMass, label + ' fail mass').toBeGreaterThanOrEqual(-eps);
  expect(st.okMass + failMass).toBeCloseTo(st.total, 6);
  expect(Math.abs(totByType - st.total), label + ' total by type').toBeLessThanOrEqual(eps);
  expect(Math.abs(okByType - st.okMass), label + ' ok by type').toBeLessThanOrEqual(eps);
  for (const t of Object.keys(st.typeTot) as TrafficType[]) expect(st.typeOk[t], label + ' ok ≤ total ' + t).toBeLessThanOrEqual(st.typeTot[t] + eps);
  // the named failures never exceed what failed
  const named = Object.values(st.fails).reduce((x, y) => x + y, 0);
  expect(named, label + ' named fails').toBeLessThanOrEqual(failMass + eps + 1e-9 * st.total);
  // no NaN / Infinity, nothing negative
  finiteNonNeg(a.success, 'success');
  expect(a.success).toBeLessThanOrEqual(1 + 1e-9);
  expect(Number.isNaN(a.latency)).toBe(false);
  expect(a.latency).toBeGreaterThanOrEqual(0);
  expect(Number.isNaN(a.p95)).toBe(false);
  expect(a.p95).toBeGreaterThanOrEqual(0);
  finiteNonNeg(a.maxUtil, 'maxUtil');
  expect(Number.isNaN(a.headroom)).toBe(false);
  for (const v of Object.values(a.util)) finiteNonNeg(v, 'util');
  for (const v of Object.values(a.units)) finiteNonNeg(v, 'units');
  for (const v of Object.values(a.nsurv)) { finiteNonNeg(v, 'nsurv'); expect(v).toBeLessThanOrEqual(1); }
  for (const v of Object.values(a.typeSuccess)) { finiteNonNeg(v, 'typeSuccess'); expect(v).toBeLessThanOrEqual(1 + 1e-9); }
  for (const l of Object.values(a.load)) for (const v of Object.values(l)) finiteNonNeg(v, 'load');
}

const N = 1000;

describe('C1 invariants on random graphs', () => {
  it('the generator makes graphs that really carry traffic', () => {
    const ok = Array.from({ length: 200 }, (_, i) => analyze(randomGraph(i + 1)).success > 0).filter(Boolean).length;
    expect(ok).toBeGreaterThan(10);
  });

  it('holds for ' + N + ' graphs at normal load, spike, and with a dead node', () => {
    for (let seed = 1; seed <= N; seed++) {
      const G = randomGraph(seed);
      const base = analyze(G, { mult: 1 });
      checkAnalysis(base, 'seed ' + seed);
      checkAnalysis(analyze(G, { mult: 5 }), 'seed ' + seed + ' ×5');
      const victim = G.nodes.find((n) => n.type !== 'client');
      if (victim) checkAnalysis(analyze(G, { dead: new Set([victim.id]) }), 'seed ' + seed + ' dead');
      const ev = evaluate(G, { goals: [], stars: [], spike: 3 });
      for (const k of ['performance', 'scalability', 'availability', 'soc', 'maintainability', 'cost', 'buildDays'] as const)
        expect(Number.isFinite(ev[k]), `seed ${seed} ${k}`).toBe(true);
      expect(ev.availability).toBeGreaterThanOrEqual(0);
    }
  }, 60_000);

  it('«رسم بس» nodes change nothing', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const G = randomGraph(seed);
      const hidden: GraphNode[] = [{ id: 'v1', type: 'db', visualOnly: true }, { id: 'v2', type: 'app', visualOnly: true }];
      const real = G.nodes.filter((n) => n.type !== 'client');
      const withVisual: Graph = {
        ...G,
        nodes: [...G.nodes, ...hidden],
        edges: [...G.edges, { from: G.nodes[0].id, to: 'v2' }, { from: 'v2', to: 'v1' }, { from: real[0]?.id ?? 'v1', to: 'v1' }],
      };
      expect(simGraph(withVisual).nodes.some((n) => n.visualOnly)).toBe(false);
      const a = analyze(G, { mult: 2 });
      const b = analyze(withVisual, { mult: 2 });
      expect(b.success).toBe(a.success);
      expect(b.latency).toBe(a.latency);
      expect(b.util).toEqual(a.util);
      const ea = evaluate(G, { goals: [], stars: [], spike: 3 });
      const eb = evaluate(withVisual, { goals: [], stars: [], spike: 3 });
      expect(eb.cost).toBe(ea.cost);
      expect(eb.spofIds).toEqual(ea.spofIds);
      expect(eb.warnings).toEqual(ea.warnings);
    }
  }, 60_000);
});
