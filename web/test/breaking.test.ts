/* C11: the breaking point: how far the load can grow, and who falls first. */
import { describe, expect, it } from 'vitest';
import { TEMPLATES, analyze, breakingPoint, fmtFactor, type Graph } from '@/core';

const G = (nodes: [string, string][], edges: [string, string][], read = 100): Graph => ({
  nodes: nodes.map(([id, type]) => ({ id, type })), edges: edges.map(([from, to]) => ({ from, to })), traffic: { static: 0, read, write: 0, upload: 0 }, farMs: 0,
});
const one = G([['c', 'client'], ['a', 'app'], ['d', 'db']], [['c', 'a'], ['a', 'd']]);

describe('breakingPoint', () => {
  it('one App Server: it holds up to its capacity and falls first', () => {
    const b = breakingPoint(one);
    expect(b.first).toBe('a');
    expect(b.broken).toBe(false);
    // 100 req/s on an App of 120: a bit above ×1
    expect(b.factor).toBeGreaterThan(0.9);
    expect(b.factor).toBeLessThan(1.4);
  });
  it('the factor is where success crosses 95%: at it the design holds, a little past it does not', () => {
    const b = breakingPoint(one);
    expect(analyze(one, { mult: b.factor }).success).toBeGreaterThanOrEqual(0.95);
    expect(analyze(one, { mult: b.factor * 1.1 }).success).toBeLessThan(0.95);
  });
  it('more copies push the point out (until the Database becomes the one that falls)', () => {
    const big: Graph = { ...one, nodes: one.nodes.map((n) => (n.id === 'a' ? { ...n, instances: 4 } : n)) };
    expect(breakingPoint(big).factor).toBeGreaterThan(breakingPoint(one).factor * 1.2);
    expect(breakingPoint(big).first).toBe('d');
  });
  it('already failing at today\'s load: a factor under 1', () => {
    const b = breakingPoint(G([['c', 'client'], ['a', 'app'], ['d', 'db']], [['c', 'a'], ['a', 'd']], 500));
    expect(b.factor).toBeLessThan(1);
    expect(b.broken).toBe(false);
  });
  it('a wire that leads nowhere is not a load problem', () => {
    const b = breakingPoint(G([['c', 'client'], ['a', 'app']], [['c', 'a']]));
    expect(b).toMatchObject({ broken: true, first: null, factor: 0 });
  });
  it('every use case holds today and falls at some bigger load, with a name', () => {
    for (const t of TEMPLATES) {
      const b = breakingPoint({ nodes: t.nodes, edges: t.edges, traffic: t.traffic, farMs: t.farMs });
      expect(b.broken, t.id).toBe(false);
      expect(b.factor, t.id).toBeGreaterThan(1);
      if (!b.unbreakable) expect(b.first, t.id).toBeTruthy();
    }
  });
  it('formats as ×3.4 / ×12', () => {
    expect(fmtFactor(3.44)).toBe('×3.4');
    expect(fmtFactor(12.4)).toBe('×12');
    expect(fmtFactor(1)).toBe('×1');
  });
});
