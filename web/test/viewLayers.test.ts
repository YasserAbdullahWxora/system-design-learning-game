/* D13 / D9: the minimap's geometry, the layers' rules and the saved view settings. */
import { describe, expect, it } from 'vitest'
import { miniMap, panForMapPoint } from '@/features/board/minimap'
import { edgeShown, parseHidden, stickyShown, toggleLayer } from '@/features/board/layers'
import { DEFAULT_VIEW, parseMode, parseView } from '@/features/playground/viewMode'

describe('minimap', () => {
  const view = { pan: { x: 0, y: 0 }, z: 1, w: 400, h: 300 }
  it('fits every item and the visible part inside the map', () => {
    const m = miniMap([{ x: 0, y: 0, w: 100, h: 50 }, { x: 1900, y: 1000, w: 100, h: 50 }], view, 180, 120)
    for (const r of [...m.items, m.viewport]) {
      expect(r.x).toBeGreaterThanOrEqual(-0.001)
      expect(r.y).toBeGreaterThanOrEqual(-0.001)
      expect(r.x + r.w).toBeLessThanOrEqual(180.001)
      expect(r.y + r.h).toBeLessThanOrEqual(120.001)
    }
  })
  it('outlines the visible part of the board', () => {
    const m = miniMap([{ x: 0, y: 0, w: 1000, h: 1000 }], { pan: { x: -200, y: -100 }, z: 2, w: 400, h: 300 }, 100, 100, 0)
    // the view shows world x 100..300, y 50..200
    expect(m.viewport.w / m.viewport.h).toBeCloseTo(400 / 300)
    expect(m.viewport.x).toBeCloseTo((100 - m.bx) * m.scale)
  })
  it('a click pans so the clicked point is at the center of the view', () => {
    const items = [{ x: 0, y: 0, w: 1000, h: 500 }]
    const m = miniMap(items, view, 200, 100, 0)
    const pan = panForMapPoint(m, view, 100, 50) // the middle of the map = the middle of the design (500, 250)
    expect(pan.x).toBeCloseTo(200 - 500)
    expect(pan.y).toBeCloseTo(150 - 250)
  })
})

describe('layers', () => {
  it('reads what was saved, dropping what it does not know', () => {
    expect(parseHidden(['notes', 'nope', 'notes', 3])).toEqual(['notes'])
    expect(parseHidden(undefined)).toEqual([])
    expect(parseHidden('notes')).toEqual([])
  })
  it('toggles a layer in a steady order', () => {
    expect(toggleLayer([], 'notes')).toEqual(['notes'])
    expect(toggleLayer(['notes'], 'big')).toEqual(['big', 'notes'])
    expect(toggleLayer(['big', 'notes'], 'big')).toEqual(['notes'])
  })
  it('frames belong to the big picture, notes to notes', () => {
    expect(stickyShown({ kind: 'rect' }, new Set(['big']))).toBe(false)
    expect(stickyShown({}, new Set(['big']))).toBe(true)
    expect(stickyShown({}, new Set(['notes']))).toBe(false)
    expect(stickyShown({ kind: 'rect' }, new Set(['notes']))).toBe(true)
  })
  it('an arrow goes with a hidden «رسم بس» card', () => {
    const nodes = [{ id: 'a' }, { id: 'b', visualOnly: true }, { id: 'c' }]
    expect(edgeShown({ from: 'a', to: 'b' }, nodes, new Set(['visual']))).toBe(false)
    expect(edgeShown({ from: 'b', to: 'c' }, nodes, new Set(['visual']))).toBe(false)
    expect(edgeShown({ from: 'a', to: 'c' }, nodes, new Set(['visual']))).toBe(true)
    expect(edgeShown({ from: 'a', to: 'b' }, nodes, new Set())).toBe(true)
  })
})

describe('saved view settings', () => {
  it('an old save (no view fields) opens as before', () => {
    expect(parseView({ lib: true, sim: false, tab: 'comps' })).toEqual(DEFAULT_VIEW)
    expect(parseView(null)).toEqual(DEFAULT_VIEW)
    expect(parseMode('garbage')).toBe('sim')
  })
  it('keeps mode, layers and the minimap', () => {
    expect(parseView({ mode: 'design', hidden: ['notes'], minimap: true })).toEqual({ mode: 'design', hidden: ['notes'], minimap: true })
  })
})

import { annoBox, cleanNote, NOTE_MAX } from '@/features/board/annotations'
describe('notes on components (D12)', () => {
  it('keeps one trimmed line, cut at the limit; empty means no note', () => {
    expect(cleanNote('  شغّال   على\nأكتر من  سيرفر ')).toBe('شغّال على أكتر من سيرفر')
    expect(cleanNote('   ')).toBe('')
    expect(cleanNote('x'.repeat(NOTE_MAX + 50))).toHaveLength(NOTE_MAX)
  })
  it('sits under its card, at the card left, so it moves with it', () => {
    const size = { w: 200, h: 60 }
    const a = annoBox({ x: 100, y: 50 }, size), b = annoBox({ x: 400, y: 300 }, size)
    expect(a).toEqual({ x: 100, y: 118, w: 200 })
    expect({ dx: b.x - a.x, dy: b.y - a.y }).toEqual({ dx: 300, dy: 250 })
  })
  it('is never narrower than readable or wider than a note should be', () => {
    expect(annoBox({ x: 0, y: 0 }, { w: 80, h: 40 }).w).toBe(150)
    expect(annoBox({ x: 0, y: 0 }, { w: 600, h: 40 }).w).toBe(260)
  })
})
