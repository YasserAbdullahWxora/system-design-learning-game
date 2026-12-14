/*
 * C6: golden designs. Every use-case template runs through the engine and its numbers are pinned in a snapshot:
 * a change to the simulation that moves a number has to show up here, and be updated on purpose
 * (`npm --prefix web test -- -u`). The templates are the designs a student starts from, so they are the ones to watch.
 */
import { describe, expect, it } from 'vitest';
import { TEMPLATES, checkRequirements, evaluate, simGraph, type Graph } from '@/core';

const r = (v: number, d = 3) => (Number.isFinite(v) ? Math.round(v * 10 ** d) / 10 ** d : v);
const graphOf = (t: (typeof TEMPLATES)[number]): Graph => simGraph({ nodes: t.nodes, edges: t.edges, traffic: t.traffic, farMs: t.farMs });

describe('golden designs (C6): the numbers of every use case', () => {
  for (const t of TEMPLATES) {
    it(t.id, () => {
      const G = graphOf(t);
      const m = evaluate(G, { goals: [], stars: [], spike: t.spike });
      const util = Object.fromEntries(Object.entries(m.peak.util).filter(([, u]) => u > 0).map(([id, u]) => [id, r(u)]));
      expect({
        success: r(m.base.success),
        latency: r(m.base.latency, 1),
        p95: r(m.base.p95, 1),
        peakSuccess: r(m.peak.success),
        peakLatency: r(m.peak.latency, 1),
        peakP95: r(m.peak.p95, 1),
        bottleneck: m.peak.bottleneck,
        peakUtil: util,
        spof: m.spofIds,
        cost: m.cost,
        buildDays: m.buildDays,
        availability: m.availability,
        warnings: m.warnings.map((w) => w.sev + ':' + w.text),
        requirements: checkRequirements(m, G, t.requirements).map((q) => q.id + '=' + (q.ok ? 'ok' : 'miss')),
      }).toMatchSnapshot();
    });
  }

  it('every template works (success above 95%) and has no NaN', () => {
    for (const t of TEMPLATES) {
      const m = evaluate(graphOf(t), { goals: [], stars: [], spike: t.spike });
      expect(m.base.success, t.id).toBeGreaterThan(0.95);
      expect(Number.isFinite(m.base.p95), t.id).toBe(true);
    }
  });
});
