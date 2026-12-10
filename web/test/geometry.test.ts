/* Resizing a frame from any corner (features/board/geometry.ts → resizeBox). */
import { describe, expect, it } from 'vitest';
import { FRAME_MIN, resizeBox } from '@/features/board/geometry.ts';

const box = { x: 100, y: 100, w: 200, h: 120 };

describe('resizeBox', () => {
  it('south-east grows right and down; the top-left stays', () => {
    expect(resizeBox(box, 'se', 40, 30)).toEqual({ x: 100, y: 100, w: 240, h: 150 });
  });
  it('north-west moves the top-left; the bottom-right stays', () => {
    expect(resizeBox(box, 'nw', -40, -30)).toEqual({ x: 60, y: 70, w: 240, h: 150 });
  });
  it('north-east: right edge and top edge move', () => {
    expect(resizeBox(box, 'ne', 20, 20)).toEqual({ x: 100, y: 120, w: 220, h: 100 });
  });
  it('south-west: left edge and bottom edge move', () => {
    expect(resizeBox(box, 'sw', 50, -20)).toEqual({ x: 150, y: 100, w: 150, h: 100 });
  });
  it('snaps the moving edges to the 10px grid', () => {
    expect(resizeBox(box, 'se', 13, 7)).toEqual({ x: 100, y: 100, w: 210, h: 130 });
    expect(resizeBox(box, 'nw', 13, 7)).toEqual({ x: 110, y: 110, w: 190, h: 110 });
  });
  it('never gets smaller than the minimum, and the opposite corner never moves', () => {
    expect(resizeBox(box, 'se', -500, -500)).toEqual({ x: 100, y: 100, ...FRAME_MIN });
    const nw = resizeBox(box, 'nw', 500, 500);
    expect(nw).toEqual({ x: 300 - FRAME_MIN.w, y: 220 - FRAME_MIN.h, ...FRAME_MIN });
    expect(nw.x + nw.w).toBe(300);
    expect(nw.y + nw.h).toBe(220);
  });
});

describe('labelPoint', () => {
  it('sits in the middle of the longest straight piece of the arrow', async () => {
    const { labelPoint } = await import('@/features/board/geometry.ts');
    expect(labelPoint([[0, 0], [30, 0], [30, 100], [200, 100]])).toEqual({ x: 115, y: 100, along: 'h' });
    expect(labelPoint([[0, 0], [10, 0], [10, 300], [20, 300]])).toEqual({ x: 10, y: 150, along: 'v' });
    // a card over the middle of the long piece: the word moves along it to a clear spot
    const card = { x: 100, y: 70, w: 40, h: 50 };
    expect(labelPoint([[0, 0], [30, 0], [30, 100], [300, 100]], [card])).toEqual({ x: 205.5, y: 100, along: 'h' });
    // the whole long piece under a card: the next piece takes the word
    expect(labelPoint([[0, 0], [30, 0], [30, 100], [200, 100]], [{ x: 30, y: 80, w: 180, h: 40 }])).toEqual({ x: 30, y: 50, along: 'v' });
    // nowhere clear: the plain middle of the longest piece
    expect(labelPoint([[0, 0], [100, 0]], [{ x: -50, y: -50, w: 200, h: 100 }])).toEqual({ x: 50, y: 0, along: 'h' });
  });
});
