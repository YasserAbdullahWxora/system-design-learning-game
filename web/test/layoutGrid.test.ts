import { describe, expect, it } from 'vitest';
import { tidyLayout } from '@/core/layout.ts';

/* UAT P0.2: cards no arrow reaches are a grid by category, not one tall column. */
const cat = (t: string) => ({ cdn: 'edge', lb: 'edge', gateway: 'edge', app: 'compute', db: 'data', replica: 'data', cache: 'data', queue: 'async', worker: 'async' }[t] || 'other');
const loose = (types: string[]) => types.map((type, i) => ({ id: 'n' + i, type, x: 100, y: i * 80 }));
const O = { w: 160, h: 58, cat };

describe('tidyLayout: loose cards', () => {
  const types = ['db', 'app', 'queue', 'cdn', 'worker', 'lb', 'cache', 'replica', 'gateway'];
  const nodes = loose(types);
  const pos = tidyLayout(nodes, [], O);

  it('spreads over several columns, at most 5 cards tall', () => {
    const cols = new Map<number, number>();
    for (const p of Object.values(pos)) cols.set(p.x, (cols.get(p.x) || 0) + 1);
    expect(cols.size).toBeGreaterThanOrEqual(4);
    expect(Math.max(...cols.values())).toBeLessThanOrEqual(5);
  });

  it('groups by category in the order a request travels: edge, compute, data, async', () => {
    const x = (t: string) => pos[nodes.find((n) => n.type === t)!.id].x;
    expect(Math.max(x('cdn'), x('lb'), x('gateway'))).toBeLessThan(x('app'));
    expect(x('app')).toBeLessThan(Math.min(x('db'), x('cache'), x('replica')));
    expect(Math.max(x('db'), x('cache'), x('replica'))).toBeLessThan(Math.min(x('queue'), x('worker')));
  });

  it('never puts two cards on each other', () => {
    const ps = Object.values(pos);
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      expect(Math.abs(ps[i].x - ps[j].x) >= 160 || Math.abs(ps[i].y - ps[j].y) >= 58).toBe(true);
    }
  });

  it('a long category wraps into the next column', () => {
    const p = tidyLayout(loose(Array(12).fill('db')), [], O);
    const xs = new Set(Object.values(p).map((q) => q.x));
    expect(xs.size).toBe(3); // 5 + 5 + 2
  });

  it('connected cards keep their columns by distance from the user; loose ones go after them', () => {
    const ns = [{ id: 'c', type: 'client', x: 0, y: 0 }, { id: 'a', type: 'app', x: 300, y: 0 }, { id: 'z', type: 'cdn', x: 300, y: 300 }];
    const p = tidyLayout(ns, [{ from: 'c', to: 'a' }], O);
    expect(p.c.x).toBeLessThan(p.a.x);
    expect(p.a.x).toBeLessThan(p.z.x);
  });
});
