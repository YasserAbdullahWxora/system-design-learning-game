/* C20: latency between regions: the table, what a cross-region call adds, and the warning. */
import { describe, expect, it } from 'vitest';
import { analyze, crossRegionHops, evaluate, OTHER_REGION, regionChoice, regionRtt, type Graph } from '@/core';
import { randomGraph } from './randomGraph.ts';

const G = (appR?: string, dbR?: string): Graph => ({
  nodes: [{ id: 'c', type: 'client' }, { id: 'a', type: 'app', ...(appR ? { region: appR } : {}) }, { id: 'd', type: 'db', ...(dbR ? { region: dbR } : {}) }],
  edges: [{ from: 'c', to: 'a' }, { from: 'a', to: 'd' }],
  traffic: { static: 0, read: 50, write: 0, upload: 0 },
});

describe('C20 regions', () => {
  it('the table: us-east ← Europe 80ms, us-east ← Asia 180ms, either way round', () => {
    expect(regionRtt('us-east', 'eu-west')).toBe(80);
    expect(regionRtt('eu-west', 'us-east')).toBe(80);
    expect(regionRtt('us-east', 'asia')).toBe(180);
    expect(regionRtt('asia', 'eu-west')).toBe(220);
    expect(regionRtt('asia', 'asia')).toBe(0);
    expect(regionRtt('asia')).toBe(0);
    expect(regionRtt('mars', 'asia')).toBe(100);
  });
  it('a call to another region adds the distance to latency and p95; the same region adds nothing', () => {
    const none = analyze(G());
    const same = analyze(G('us-east', 'us-east'));
    const eu = analyze(G('us-east', 'eu-west'));
    const asia = analyze(G('us-east', 'asia'));
    expect(same.latency).toBe(none.latency);
    expect(eu.latency - none.latency).toBeCloseTo(80, 6);
    expect(asia.latency - none.latency).toBeCloseTo(180, 6);
    expect(asia.p95 - none.p95).toBeCloseTo(180, 6);
    expect(eu.success).toBe(none.success);
  });
  it('a card without a region costs nothing (old boards are unchanged)', () => {
    expect(analyze(G('us-east')).latency).toBe(analyze(G()).latency);
  });
  it('the arrows that cross regions are listed, the user is not counted', () => {
    const g = G('us-east', 'asia');
    g.nodes[0] = { id: 'c', type: 'client', region: 'eu-west' };
    expect(crossRegionHops(g)).toEqual([{ from: 'a', to: 'd', ms: 180 }]);
  });
  it('says it in a warning once it is 80ms or more', () => {
    const w = (g: Graph) => evaluate(g, { goals: [], stars: [], spike: 1 }).warnings.map((x) => x.text).join('|');
    expect(w(G('us-east', 'asia'))).toMatch(/\+180ms/);
    expect(w(G('us-east', 'us-east'))).not.toMatch(/ms في كل طلب/);
  });
  it('a timeout shorter than the trip fails the call', () => {
    const g = G('us-east', 'asia');
    g.nodes[1] = { ...g.nodes[1], timeoutMs: 150 };
    expect(analyze(g).success).toBe(0);
    g.nodes[1] = { ...g.nodes[1], timeoutMs: 600 };
    expect(analyze(g).success).toBeCloseTo(1, 6);
  });
  it('stays sane on random graphs with random regions', () => {
    for (let seed = 1; seed <= 150; seed++) {
      const g = randomGraph(seed);
      const R = ['us-east', 'eu-west', 'asia', 'mars', undefined];
      g.nodes.forEach((n, i) => { const r = R[(seed + i * 7) % R.length]; if (r) n.region = r; });
      const a = analyze(g);
      expect(Number.isFinite(a.success) && a.success >= 0 && a.success <= 1 + 1e-9).toBe(true);
      expect(Number.isNaN(a.latency) || Number.isNaN(a.p95)).toBe(false);
    }
  });
});

describe('T-080 region picker choice', () => {
  it('a known region selects its list entry; none selects the empty entry', () => {
    expect(regionChoice('us-east')).toEqual({ select: 'us-east', custom: '' });
    expect(regionChoice(undefined)).toEqual({ select: '', custom: '' });
    expect(regionChoice('')).toEqual({ select: '', custom: '' });
  });
  it('an old free-text region is kept and shown under «other» (TDR-0003: the saved string is untouched)', () => {
    expect(regionChoice('mars-north-9')).toEqual({ select: OTHER_REGION, custom: 'mars-north-9' });
    expect(regionChoice('us-east-1')).toEqual({ select: OTHER_REGION, custom: 'us-east-1' });
  });
});
