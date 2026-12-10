/* The student picks which side of a card an arrow leaves from / arrives at (Playground): routed, and saved. */
import { describe, expect, it } from 'vitest';
import { CARD, SIDE_EDGE, cardRoutes, edgeSides, nearestSide, sideAt, sideMid, sidePoint, type Side } from '@/features/board/geometry';
import type { BoardEdge } from '@/features/board/types';
import { edgeToSave } from '@/core/edges.ts';
import { fromBoard, fromJSON, toBoard, toJSON } from '@/core/schema.ts';

// a (server) on the left, b (database) to the right and a bit lower
const a = { id: 'a', type: 'app', x: 0, y: 0 };
const b = { id: 'b', type: 'db', x: 400, y: 100 };
const route = (e: Partial<BoardEdge>) => cardRoutes([a, b], [{ from: 'a', to: 'b', ...e }], CARD)[0];
/** Every piece of the route is straight across or straight down: no diagonal lines. */
const rightAngles = (pts: [number, number][]) => pts.every((p, k) => k === 0 || p[0] === pts[k - 1][0] || p[1] === pts[k - 1][1]);
/** The port sits on the picked side of the card. */
const onSide = (n: typeof a, side: Side, [x, y]: [number, number]) => {
  const m = sideMid(n, side, CARD);
  return side === 'l' || side === 'r' ? x === m.x && Math.abs(y - m.y) <= CARD.h / 2 : y === m.y && Math.abs(x - m.x) <= CARD.w / 2;
};

describe('picking a side for an arrow end', () => {
  it('no pick: the board picks the sides and the route is the one it always was', () => {
    expect(edgeSides(a, b, CARD)).toEqual(['r', 'l']);
    expect(route({}).pts).toEqual(cardRoutes([a, b], [{ from: 'a', to: 'b' }], CARD)[0].pts);
  });

  it('a pick wins over the board, one end at a time', () => {
    expect(edgeSides(a, b, CARD, { fromSide: 'b' })).toEqual(['b', 'l']);
    expect(edgeSides(a, b, CARD, { toSide: 'r' })).toEqual(['r', 'r']);
  });

  const SIDES: Side[] = ['l', 'r', 't', 'b'];
  for (const fs of SIDES) for (const ts of SIDES) {
    it(`${fs} → ${ts}: leaves from ${fs}, arrives at ${ts}, right angles only`, () => {
      const r = route({ fromSide: fs, toSide: ts });
      expect(onSide(a, fs, r.pts[0])).toBe(true);
      expect(rightAngles(r.pts)).toBe(true);
      // the tip stops 3px off the target side, and the arrow points into the card
      const tip = r.pts[r.pts.length - 1], m = sideMid(b, ts, CARD);
      if (ts === 'l' || ts === 'r') expect(tip[0]).toBe(m.x + (ts === 'r' ? 3 : -3));
      else expect(tip[1]).toBe(m.y + (ts === 'b' ? 3 : -3));
      // the last piece comes straight into that side
      const before = r.pts[r.pts.length - 2];
      if (ts === 'l' || ts === 'r') expect(before[1]).toBe(tip[1]);
      else expect(before[0]).toBe(tip[0]);
    });
  }

  it('right → right goes out past the further card (a U), and can be dragged further out', () => {
    const r = route({ fromSide: 'r', toSide: 'r' });
    const xs = r.pts.map((p) => p[0]);
    expect(Math.max(...xs)).toBeGreaterThan(b.x + CARD.w);
    expect(r.mid.axis).toBe('x');
    const out = route({ fromSide: 'r', toSide: 'r', bend: 60 });
    expect(Math.max(...out.pts.map((p) => p[0]))).toBe(Math.max(...xs) + 60);
    // not further in than the card
    const back = route({ fromSide: 'r', toSide: 'r', bend: -500 });
    expect(Math.max(...back.pts.map((p) => p[0]))).toBe(Math.max(...xs));
  });

  it('bottom → left turns once (an L) when the corner is clear of both cards', () => {
    const lower = { ...b, y: 300 };
    const r = cardRoutes([a, lower], [{ from: 'a', to: 'b', fromSide: 'b', toSide: 'l' }], CARD)[0];
    expect(r.pts).toHaveLength(3);
  });

  it('nearestSide: the side a point is closest to, for a wide card too', () => {
    expect(nearestSide(a, { x: 170, y: 29 }, CARD)).toBe('r');
    expect(nearestSide(a, { x: -10, y: 29 }, CARD)).toBe('l');
    expect(nearestSide(a, { x: 80, y: -10 }, CARD)).toBe('t');
    expect(nearestSide(a, { x: 140, y: 70 }, CARD)).toBe('b');
  });
});

describe('an end anywhere along a side', () => {
  it('sidePoint / sideAt: a spot along the side and back, kept off the corners, snapping to the middle', () => {
    expect(sidePoint(a, 'r', 0.25, CARD)).toEqual([CARD.w, CARD.h * 0.25]);
    expect(sidePoint(a, 'b', 0.75, CARD)).toEqual([CARD.w * 0.75, CARD.h]);
    expect(sidePoint(a, 't', 0, CARD)).toEqual([CARD.w * SIDE_EDGE, 0]);
    expect(sideAt(a, 'b', { x: CARD.w * 0.3, y: 80 }, CARD)).toBe(0.3);
    expect(sideAt(a, 'l', { x: -5, y: 999 }, CARD)).toBe(1 - SIDE_EDGE);
    expect(sideAt(a, 't', { x: CARD.w * 0.52, y: -5 }, CARD)).toBe(0.5);
  });

  it('the end sits exactly at its spot; right angles still', () => {
    const r = route({ fromSide: 'b', fromAt: 0.2, toSide: 't', toAt: 0.9 });
    expect(r.pts[0]).toEqual([CARD.w * 0.2, CARD.h]);
    const tip = r.pts[r.pts.length - 1];
    expect(tip).toEqual([b.x + CARD.w * 0.9, b.y - 3]);
    expect(rightAngles(r.pts)).toBe(true);
  });

  it('a placed end is left out when the others on that side spread out', () => {
    const c = { id: 'c', type: 'cache', x: 400, y: -200 };
    const edges = [{ from: 'a', to: 'b', fromSide: 'r' as Side, fromAt: 0.9 }, { from: 'a', to: 'c' }];
    const [placed, free] = cardRoutes([a, b, c], edges, CARD);
    expect(placed.pts[0]).toEqual([CARD.w, CARD.h * 0.9]);
    // the other arrow is alone on that side now: it leaves from the middle
    expect(free.pts[0]).toEqual([CARD.w, CARD.h / 2]);
  });

  it('a spot without a side means nothing', () => {
    expect(route({ fromAt: 0.1 }).pts).toEqual(route({}).pts);
  });
});

describe('a picked side is saved', () => {
  it('edgeToSave keeps real sides only', () => {
    expect(edgeToSave({ from: 'a', to: 'b', fromSide: 'b', toSide: 'r' })).toEqual({ from: 'a', to: 'b', fromSide: 'b', toSide: 'r' });
    expect(edgeToSave({ from: 'a', to: 'b', fromSide: 'x' as Side })).toEqual({ from: 'a', to: 'b' });
    expect(edgeToSave({ from: 'a', to: 'b', fromSide: 'b', fromAt: 0.3, toAt: 0.6 })).toEqual({ from: 'a', to: 'b', fromSide: 'b', fromAt: 0.3 });
    expect(edgeToSave({ from: 'a', to: 'b', toSide: 't', toAt: 7 })).toEqual({ from: 'a', to: 'b', toSide: 't' });
  });

  it('goes into the design file and back; a wrong side is refused', () => {
    const d = fromBoard({ nodes: [a, b], edges: [{ from: 'a', to: 'b', toSide: 'r', toAt: 0.25 }] });
    expect(d.edges[0].toSide).toBe('r');
    expect(d.edges[0].toAt).toBe(0.25);
    expect(d.edges[0]).not.toHaveProperty('fromSide');
    const back = fromJSON(toJSON(d));
    expect(back.ok).toBe(true);
    if (back.ok) expect(toBoard(back.design).edges[0]).toMatchObject({ toSide: 'r', toAt: 0.25 });
    const bad = JSON.parse(toJSON(d));
    bad.edges[0].fromSide = 'up';
    const out = fromJSON(JSON.stringify(bad));
    expect(out.ok).toBe(false);
    const far = JSON.parse(toJSON(d));
    far.edges[0].toAt = 3;
    expect(fromJSON(JSON.stringify(far)).ok).toBe(false);
  });
});
