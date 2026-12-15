/* T-083: edges leaving one card get their own exit point and their own bend lane, so they never pile up. */
import { describe, expect, it } from 'vitest';
import { CARD, cardRoutes } from '@/features/board/geometry';
import type { BoardEdge, BoardNode } from '@/features/board/types';

const app: BoardNode = { id: 'app', type: 'app', x: 100, y: 300 };
const targets: BoardNode[] = [0, 1, 2, 3, 4].map((k) => ({ id: 't' + k, type: 'db', x: 500, y: k * 140 }));
const edges: BoardEdge[] = targets.map((t) => ({ from: 'app', to: t.id }));

describe('edge exit points (T-083)', () => {
  it('5 edges from one card leave from 5 different points', () => {
    const rs = cardRoutes([app, ...targets], edges, CARD);
    const starts = rs.map((r) => r.pts[0].join(','));
    expect(new Set(starts).size).toBe(5);
    const ys = rs.map((r) => r.pts[0][1]).sort((p, q) => p - q);
    ys.slice(1).forEach((y, k) => expect(y - ys[k]).toBeGreaterThanOrEqual(8));
  });
  it('no two vertical pieces lie on the same line over the same stretch', () => {
    const rs = cardRoutes([app, ...targets], edges, CARD);
    const v = rs.map((r) => ({ x: r.pts[1][0], lo: Math.min(r.pts[1][1], r.pts[2][1]), hi: Math.max(r.pts[1][1], r.pts[2][1]) })).filter((p) => p.hi > p.lo);
    for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) {
      if (v[i].x === v[j].x) expect(Math.min(v[i].hi, v[j].hi) - Math.max(v[i].lo, v[j].lo)).toBeLessThanOrEqual(0);
    }
  });
  it('10+ edges from one card still get distinct exit points', () => {
    const many = Array.from({ length: 12 }, (_, k) => ({ id: 'm' + k, type: 'db', x: 500, y: k * 100 }));
    const rs = cardRoutes([app, ...many], many.map((t) => ({ from: 'app', to: t.id })), CARD);
    expect(new Set(rs.map((r) => r.pts[0].join(','))).size).toBe(12);
  });
  it('an edge from a card to itself does not throw', () => {
    expect(() => cardRoutes([app], [{ from: 'app', to: 'app' }], CARD)).not.toThrow();
  });
  it('a pinned edge (fromSide + fromAt) keeps its exact spot', () => {
    const pinned: BoardEdge = { from: 'app', to: 't0', fromSide: 'r', fromAt: 0.3 };
    const rs = cardRoutes([app, ...targets], [pinned, ...edges.slice(1)], CARD);
    expect(rs[0].pts[0]).toEqual([app.x + CARD.w, app.y + 0.3 * CARD.h]);
  });
});
