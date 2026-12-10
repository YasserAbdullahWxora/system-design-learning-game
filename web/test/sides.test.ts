/* The student picks which side of a card an arrow leaves from / arrives at (Playground): routed, and saved. */
import { describe, expect, it } from 'vitest';
import { CARD, cardRoutes, edgeSides, nearestSide, sideMid, type Side } from '@/features/board/geometry';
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

describe('a picked side is saved', () => {
  it('edgeToSave keeps real sides only', () => {
    expect(edgeToSave({ from: 'a', to: 'b', fromSide: 'b', toSide: 'r' })).toEqual({ from: 'a', to: 'b', fromSide: 'b', toSide: 'r' });
    expect(edgeToSave({ from: 'a', to: 'b', fromSide: 'x' as Side })).toEqual({ from: 'a', to: 'b' });
  });

  it('goes into the design file and back; a wrong side is refused', () => {
    const d = fromBoard({ nodes: [a, b], edges: [{ from: 'a', to: 'b', toSide: 'r' }] });
    expect(d.edges[0].toSide).toBe('r');
    expect(d.edges[0]).not.toHaveProperty('fromSide');
    const back = fromJSON(toJSON(d));
    expect(back.ok).toBe(true);
    if (back.ok) expect(toBoard(back.design).edges[0].toSide).toBe('r');
    const bad = JSON.parse(toJSON(d));
    bad.edges[0].fromSide = 'up';
    const out = fromJSON(JSON.stringify(bad));
    expect(out.ok).toBe(false);
  });
});
