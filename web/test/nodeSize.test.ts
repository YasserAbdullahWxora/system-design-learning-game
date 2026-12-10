/* A card the student resized (Playground): its own w, h drive the arrows, frames, tidy, the file and the SVG. */
import { describe, expect, it } from 'vitest';
import { CARD, NODE_MAX, NODE_MIN, cardRoutes, center, resizeBox, sizeOf } from '@/features/board/geometry';
import { fromBoard, fromJSON, toBoard } from '@/core/schema.ts';
import { ownership } from '@/core/frames.ts';
import { tidyLayout } from '@/core/layout.ts';
import { toSVG } from '@/core/exportSvg.ts';

const wide = { id: 'a', type: 'app', x: 0, y: 0, w: 300, h: 100 };
const plain: { id: string; type: string; x: number; y: number; w?: number; h?: number } = { id: 'b', type: 'db', x: 500, y: 0 };

describe('a resized card', () => {
  it('has its own size and center; an unsized card keeps the default', () => {
    expect(sizeOf(wide, CARD)).toEqual({ w: 300, h: 100 });
    expect(sizeOf(plain, CARD)).toEqual(CARD);
    expect(center(wide, CARD)).toEqual({ x: 150, y: 50 });
  });

  it('arrows leave from its real right edge, at its real middle', () => {
    const [r] = cardRoutes([wide, plain], [{ from: 'a', to: 'b' }], CARD);
    expect(r.pts[0]).toEqual([300, 50]);
    expect(r.pts[r.pts.length - 1][0]).toBe(497); // stops just off the plain card's left side
  });

  it('a side handle moves one edge, a corner two, inside NODE_MIN..NODE_MAX', () => {
    const b = { x: 100, y: 100, w: 160, h: 58 };
    expect(resizeBox(b, 'e', 140, 0, NODE_MIN, NODE_MAX)).toEqual({ x: 100, y: 100, w: 300, h: 58 });
    expect(resizeBox(b, 'w', -100, 0, NODE_MIN, NODE_MAX)).toEqual({ x: 0, y: 100, w: 260, h: 58 });
    expect(resizeBox(b, 'se', 1000, 1000, NODE_MIN, NODE_MAX)).toMatchObject({ w: NODE_MAX.w, h: NODE_MAX.h });
    expect(resizeBox(b, 'n', 0, 500, NODE_MIN, NODE_MAX)).toMatchObject({ h: NODE_MIN.h, y: 158 - NODE_MIN.h });
  });

  it('a frame owns it by its real center', () => {
    // the default center (80, 29) is outside the frame, the resized one (150, 50) inside
    const own = ownership([{ id: 'f', x: 120, y: 40, w: 100, h: 40 }], [wide]);
    expect(own.f).toEqual(['a']);
  });

  it('tidy gives a wide card a wide column, so the next column does not overlap it', () => {
    const pos = tidyLayout(
      [{ id: 'client', type: 'client', x: 0, y: 0 }, { ...wide, x: 200 }, plain],
      [{ from: 'client', to: 'a' }, { from: 'a', to: 'b' }],
      { ...CARD, gapX: 90, gapY: 40 },
    );
    expect(pos.b.x - pos.a.x).toBeGreaterThanOrEqual(300 + 90);
  });

  it('the size survives the design file, and a bad size is refused', () => {
    const d = fromBoard({ nodes: [wide, plain], edges: [] });
    expect(d.nodes[0]).toMatchObject({ w: 300, h: 100 });
    expect(d.nodes[1].w).toBeUndefined();
    expect(toBoard(d).nodes[0]).toMatchObject({ w: 300, h: 100 });
    const back = fromJSON(JSON.stringify(d));
    expect(back.ok && back.design.nodes[0]).toMatchObject({ w: 300, h: 100 });
    const bad = fromJSON(JSON.stringify({ ...d, nodes: [{ ...wide, w: -5 }] }));
    expect(bad.ok).toBe(false);
  });

  it('the SVG draws it at its size', () => {
    const svg = toSVG(fromBoard({ nodes: [wide], edges: [] }));
    expect(svg).toContain('width="300" height="100"');
  });
});
