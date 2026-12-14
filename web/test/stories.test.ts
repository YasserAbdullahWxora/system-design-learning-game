/*
 * B4 and B6: other solutions of a use case, and miniature incidents, against the engine.
 * Solutions: the cheap one is cheaper and misses what the use case asks, the robust one meets it all.
 * Incidents: the board opens failing, the intended fix makes every requirement hold (and only the fix does).
 */
import { describe, expect, it } from 'vitest';
import {
  INCIDENT_FIXES, INCIDENT_TEMPLATES, SOLUTION_TEMPLATES, TEMPLATES, allTemplates, checkRequirements, compareRuns, evaluate, filterTemplates, siblingsOf,
  simGraph, summarizeRun, type Template,
} from '@/core';

const judge = (t: Template, extra?: { nodes: Template['nodes']; edges: Template['edges'] }) => {
  const G = simGraph({ nodes: [...t.nodes, ...(extra?.nodes || [])], edges: [...t.edges, ...(extra?.edges || [])], traffic: t.traffic, farMs: t.farMs });
  const m = evaluate(G, { goals: [], stars: [], spike: t.spike });
  const r = checkRequirements(m, G, t.requirements);
  return { G, m, missed: r.filter((x) => !x.ok).map((x) => x.id), r };
};

describe('B4: more than one solution', () => {
  it('two solutions for Shortener and for Shop, each with its use case\'s requirements, estimate and a name', () => {
    expect(SOLUTION_TEMPLATES.map((t) => t.id)).toEqual(['shortener-cheap', 'shortener-robust', 'shop-cheap', 'shop-robust']);
    for (const t of SOLUTION_TEMPLATES) {
      const fam = TEMPLATES.find((x) => x.id === t.family)!;
      expect(t.kind).toBe('solution');
      expect(t.requirements).toEqual(fam.requirements);
      expect(t.estimate).toEqual(fam.estimate);
      expect(t.traffic).toEqual(fam.traffic);
      expect(['حل رخيص', 'حل بيستحمل']).toContain(t.variant);
      expect(t.nodes.find((n) => n.type === 'client')).toBeTruthy();
      const have = new Set(t.nodes.map((n) => n.id));
      expect(have.size).toBe(t.nodes.length);
      for (const e of t.edges) { expect(have.has(e.from)).toBe(true); expect(have.has(e.to)).toBe(true); }
    }
  });

  it('the cheap one misses something, the robust one meets everything', () => {
    for (const fam of ['shortener', 'shop']) {
      expect(judge(SOLUTION_TEMPLATES.find((t) => t.id === fam + '-cheap')!).missed.length, fam).toBeGreaterThan(0);
      expect(judge(SOLUTION_TEMPLATES.find((t) => t.id === fam + '-robust')!).missed, fam).toEqual([]);
    }
  });

  it('the robust one costs more, and the before / after says what it bought (C10)', () => {
    for (const fam of ['shortener', 'shop']) {
      const cheap = SOLUTION_TEMPLATES.find((t) => t.id === fam + '-cheap')!;
      const robust = SOLUTION_TEMPLATES.find((t) => t.id === fam + '-robust')!;
      const a = judge(cheap), b = judge(robust);
      expect(b.m.cost, fam).toBeGreaterThan(a.m.cost);
      const cmp = compareRuns(summarizeRun(a.G, a.m, a.m.cost), summarizeRun(b.G, b.m, b.m.cost));
      expect(cmp.deltas.find((d) => d.key === 'spof')?.tone, fam).toBe('good');
      expect(cmp.deltas.find((d) => d.key === 'cost')?.tone, fam).toBe('bad');
    }
  });

  it('each solution lists its siblings, the use case itself among them', () => {
    const all = allTemplates([]);
    const sib = (id: string) => siblingsOf(all.find((t) => t.id === id)!, all).map((t) => t.id);
    expect(sib('shortener')).toEqual(['shortener', 'shortener-cheap', 'shortener-robust']);
    expect(sib('shop-cheap')).toEqual(['shop', 'shop-cheap', 'shop-robust']);
    expect(sib('blog')).toEqual([]);
  });
});

describe('B6: incidents', () => {
  it('three of them, each with a story, its source named, a drawing and requirements', () => {
    expect(INCIDENT_TEMPLATES.map((t) => t.id)).toEqual(['incident-stampede', 'incident-retry', 'incident-region']);
    for (const t of INCIDENT_TEMPLATES) {
      expect(t.kind).toBe('incident');
      expect(t.story!.length).toBeGreaterThan(40);
      expect(t.source).toMatch(/^مستوحى من:/);
      expect(t.requirements.length).toBeGreaterThanOrEqual(3);
      expect(t.nodes.find((n) => n.type === 'client')).toBeTruthy();
      expect(INCIDENT_FIXES[t.id]).toBeTruthy();
      const have = new Set([...t.nodes, ...INCIDENT_FIXES[t.id].nodes].map((n) => n.id));
      expect(have.size).toBe(t.nodes.length + INCIDENT_FIXES[t.id].nodes.length);
      for (const e of [...t.edges, ...INCIDENT_FIXES[t.id].edges]) { expect(have.has(e.from)).toBe(true); expect(have.has(e.to)).toBe(true); }
    }
  });

  // what fails as drawn (the golden verdict of each incident)
  const BROKEN: Record<string, string[]> = {
    'incident-stampede': ['success', 'latency', 'db'],
    'incident-retry': ['success', 'latency', 'background', 'db'],
    'incident-region': ['success', 'spof', 'headroom'],
  };
  for (const t of INCIDENT_TEMPLATES) {
    it(t.id + ': opens failing, and the intended fix makes every requirement hold', () => {
      const before = judge(t);
      expect(before.missed).toEqual(BROKEN[t.id]);
      for (const x of before.r.filter((y) => !y.ok)) expect(x.fix).toBeTruthy();
      const after = judge(t, INCIDENT_FIXES[t.id]);
      expect(after.missed).toEqual([]);
      expect(after.m.peak.success).toBeGreaterThanOrEqual(0.99);
    });
  }

  it('the gallery filters by kind and finds them by their story or source', () => {
    const all = allTemplates([]);
    expect(filterTemplates(all, { kind: 'incident' }).map((t) => t.id)).toEqual(INCIDENT_TEMPLATES.map((t) => t.id));
    expect(filterTemplates(all, { kind: 'solution' })).toHaveLength(4);
    expect(filterTemplates(all, { kind: 'usecase' })).toHaveLength(TEMPLATES.length);
    expect(filterTemplates(all, { q: 'DynamoDB' }).map((t) => t.id)).toEqual([]); // the source is shown, not searched
    expect(filterTemplates(all, { q: 'retry' }).map((t) => t.id)).toContain('incident-retry');
    expect(filterTemplates(all, { q: 'حل رخيص' }).map((t) => t.id)).toEqual(['shortener-cheap', 'shop-cheap']);
  });
});
