/* An arrow the student reshaped (Playground): its middle piece dragged by `bend`, kept between the two ends, saved. */
import { describe, expect, it } from 'vitest';
import { CARD, bendAt, cardRoutes, edgePaths } from '@/features/board/geometry';
import { edgeToSave } from '@/core/edges.ts';
import { fromBoard, fromJSON, toBoard, toJSON } from '@/core/schema.ts';

// a → b side by side (left/right arrow with a vertical middle piece), c under a (up/down arrow, horizontal piece)
const a = { id: 'a', type: 'app', x: 0, y: 0 };
const b = { id: 'b', type: 'db', x: 400, y: 200 };
const c = { id: 'c', type: 'cache', x: 20, y: 400 };

describe('bending an arrow', () => {
  it('without a bend the route is the board\'s own, with the handle on the middle piece', () => {
    const [r] = cardRoutes([a, b], [{ from: 'a', to: 'b' }], CARD);
    const [[x1, y1], [mx], , [x2, y2]] = r.pts;
    expect(mx).toBe((x1 + x2) / 2);
    expect(r.mid).toMatchObject({ axis: 'x', auto: mx, x: mx, y: (y1 + y2) / 2, len: Math.abs(y2 - y1) });
  });

  it('a bend slides the vertical middle piece left/right', () => {
    const [r0] = cardRoutes([a, b], [{ from: 'a', to: 'b' }], CARD);
    const [r] = cardRoutes([a, b], [{ from: 'a', to: 'b', bend: 50 }], CARD);
    expect(r.pts[1][0]).toBe(r0.pts[1][0] + 50);
    expect(r.pts[2][0]).toBe(r0.pts[2][0] + 50);
    // the ends do not move
    expect(r.pts[0]).toEqual(r0.pts[0]);
    expect(r.pts[3]).toEqual(r0.pts[3]);
    expect(r.mid.x).toBe(r0.mid.x + 50);
  });

  it('a bend slides the horizontal middle piece up/down on a stacked arrow', () => {
    const [r0] = cardRoutes([a, c], [{ from: 'a', to: 'c' }], CARD);
    const [r] = cardRoutes([a, c], [{ from: 'a', to: 'c', bend: -40 }], CARD);
    expect(r0.mid.axis).toBe('y');
    expect(r.pts[1][1]).toBe(r0.pts[1][1] - 40);
    expect(r.pts[2][1]).toBe(r0.pts[2][1] - 40);
  });

  it('the middle piece never goes past an end (it would cut through a card)', () => {
    const [r] = cardRoutes([a, b], [{ from: 'a', to: 'b', bend: 9999 }], CARD);
    const [[x1], [mx], , [x2]] = r.pts;
    expect(mx).toBe(Math.max(x1, x2) - 14);
    expect(r.mid.max).toBe(mx);
    const [l] = cardRoutes([a, b], [{ from: 'a', to: 'b', bend: -9999 }], CARD);
    expect(l.pts[1][0]).toBe(Math.min(x1, x2) + 14);
  });

  it('bendAt keeps the board\'s spot reachable even with no room, and ignores junk', () => {
    expect(bendAt(50, 0, 100, 10)).toEqual({ at: 60, min: 14, max: 86 });
    expect(bendAt(5, 0, 10, 30)).toEqual({ at: 5, min: 5, max: 5 });
    expect(bendAt(50, 0, 100, NaN).at).toBe(50);
  });

  it('the hit path, the line and the routes the traffic rides all follow the bend', () => {
    const { paths, routes } = edgePaths([a, b], [{ from: 'a', to: 'b', bend: 30 }], CARD, true);
    const [r] = cardRoutes([a, b], [{ from: 'a', to: 'b', bend: 30 }], CARD);
    expect(routes['a>b']).toEqual(r.pts);
    expect(paths[0].mid).toEqual(r.mid);
    expect(paths[0].hit).toContain(String(r.pts[1][0]));
  });
});

describe('a bend is saved', () => {
  it('edgeToSave keeps a bend, drops 0 and junk', () => {
    expect(edgeToSave({ from: 'a', to: 'b', bend: 30 })).toEqual({ from: 'a', to: 'b', bend: 30 });
    expect(edgeToSave({ from: 'a', to: 'b', bend: 0 })).toEqual({ from: 'a', to: 'b' });
    expect(edgeToSave({ from: 'a', to: 'b', bend: NaN })).toEqual({ from: 'a', to: 'b' });
    expect(edgeToSave({ from: 'a', to: 'b', kind: 'async', protocol: 'Event', auto: false, bend: -20 }))
      .toEqual({ from: 'a', to: 'b', kind: 'async', protocol: 'Event', auto: false, bend: -20 });
  });

  it('goes into the design file and back onto the board', () => {
    const d = fromBoard({ nodes: [a, b], edges: [{ from: 'a', to: 'b', bend: 30 }] });
    expect(d.edges[0].bend).toBe(30);
    const back = fromJSON(toJSON(d));
    expect(back.ok).toBe(true);
    if (back.ok) expect(toBoard(back.design).edges[0].bend).toBe(30);
    // an unbent arrow saves exactly as before
    expect(fromBoard({ nodes: [a, b], edges: [{ from: 'a', to: 'b' }] }).edges[0]).not.toHaveProperty('bend');
  });

  it('a file with a bend that is not a number is refused', () => {
    const d = fromBoard({ nodes: [a, b], edges: [{ from: 'a', to: 'b' }] });
    const bad = JSON.parse(toJSON(d));
    bad.edges[0].bend = 'far';
    const out = fromJSON(JSON.stringify(bad));
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.errors.join(' ')).toContain('bend');
  });
});

describe('every arrow can be curved', () => {
  const rightAngles = (pts: [number, number][]) => pts.every((p, k) => k === 0 || p[0] === pts[k - 1][0] || p[1] === pts[k - 1][1]);
  // side by side at the same height: a straight arrow
  const s1 = { id: 's1', type: 'app', x: 0, y: 0 };
  const s2 = { id: 's2', type: 'db', x: 400, y: 0 };

  it('a straight arrow stays straight with no bend, and its handle pulls up/down', () => {
    const [r] = cardRoutes([s1, s2], [{ from: 's1', to: 's2' }], CARD);
    expect(new Set(r.pts.map((p) => p[1])).size).toBe(1);
    expect(r.mid.axis).toBe('y');
    expect(r.mid.len).toBeGreaterThan(100);
  });

  it('a bend pulls a straight arrow into a detour above or below, right angles only', () => {
    const [up] = cardRoutes([s1, s2], [{ from: 's1', to: 's2', bend: -80 }], CARD);
    const y0 = CARD.h / 2;
    expect(Math.min(...up.pts.map((p) => p[1]))).toBe(y0 - 80);
    expect(up.pts[0]).toEqual([CARD.w, y0]);
    expect(rightAngles(up.pts)).toBe(true);
    expect(up.mid.y).toBe(y0 - 80);
    const [down] = cardRoutes([s1, s2], [{ from: 's1', to: 's2', bend: 60 }], CARD);
    expect(Math.max(...down.pts.map((p) => p[1]))).toBe(y0 + 60);
  });

  it('an L (an end moved to a top side) has a handle too: it lifts the piece that runs across', () => {
    const t = { id: 't', type: 'db', x: 400, y: 300 };
    const flat = cardRoutes([s1, t], [{ from: 's1', to: 't', toSide: 't' }], CARD)[0];
    expect(flat.pts).toHaveLength(3);
    expect(flat.mid).toMatchObject({ axis: 'y', y: CARD.h / 2 });
    const lifted = cardRoutes([s1, t], [{ from: 's1', to: 't', toSide: 't', bend: -40 }], CARD)[0];
    expect(lifted.pts).toHaveLength(5);
    expect(rightAngles(lifted.pts)).toBe(true);
    expect(lifted.mid.y).toBe(CARD.h / 2 - 40);
    // it can't drop into the target: it stops a stub above its top
    const low = cardRoutes([s1, t], [{ from: 's1', to: 't', toSide: 't', bend: 999 }], CARD)[0];
    expect(low.mid.y).toBe(t.y - 3 - 24);
  });
});

