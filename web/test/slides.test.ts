/* D10: which frames are slides, in what order, and where the view goes for each. */
import { describe, expect, it } from 'vitest'
import { slidesOf, viewFor } from '@/features/board/slides'

const f = (id: string, x: number, y: number, text = id) => ({ id, kind: 'rect', x, y, w: 300, h: 200, text })

describe('slidesOf', () => {
  it('reads rows top to bottom and each row left to right', () => {
    const s = slidesOf([f('d', 400, 420), f('b', 400, 10), f('a', 0, 0), f('c', 0, 400)])
    expect(s.map((x) => x.id)).toEqual(['a', 'b', 'c', 'd'])
  })
  it('ignores notes and empty frames', () => {
    const s = slidesOf([{ id: 'n', x: 0, y: 0, text: 'note' }, { id: 'z', kind: 'rect', x: 0, y: 0, w: 0, h: 0, text: '' }, f('a', 0, 0)])
    expect(s.map((x) => x.id)).toEqual(['a'])
  })
  it('is empty with no frames', () => expect(slidesOf([])).toEqual([]))
})

describe('viewFor', () => {
  it('centers the frame and keeps it fully in view', () => {
    const box = { x: 100, y: 50, w: 400, h: 200 }
    const v = viewFor(box, 1000, 600, 40)
    expect(v.x + box.x * v.z).toBeCloseTo((1000 - box.w * v.z) / 2)
    expect(v.y + box.y * v.z).toBeCloseTo((600 - box.h * v.z) / 2)
    expect(box.w * v.z).toBeLessThanOrEqual(1000 - 80 + 0.001)
    expect(box.h * v.z).toBeLessThanOrEqual(600 - 80 + 0.001)
  })
  it('never zooms past the board limits', () => {
    expect(viewFor({ x: 0, y: 0, w: 10, h: 10 }, 1000, 600).z).toBeLessThanOrEqual(2)
    expect(viewFor({ x: 0, y: 0, w: 99999, h: 99999 }, 1000, 600).z).toBeGreaterThanOrEqual(0.25)
  })
})
