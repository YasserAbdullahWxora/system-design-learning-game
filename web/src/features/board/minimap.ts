/*
 * The minimap (D13): the whole board in a small corner map with the visible part outlined. Pure geometry so it can
 * be tested: Board.tsx draws what `miniMap` returns, and a click or drag on the map calls `panForMapPoint`.
 */
export interface Rect { x: number; y: number; w: number; h: number }
export interface MiniMap {
  /** map pixels per world unit */
  scale: number
  /** the world point at the map's top-left */
  bx: number
  by: number
  /** every item, in map pixels */
  items: Rect[]
  /** the visible part of the board, in map pixels (it may stick out of the map when the view is far from the design) */
  viewport: Rect
}
export interface MiniView { pan: { x: number; y: number }; z: number; w: number; h: number }

/** Lay `items` (world rects) and the visible part of the board on a map of `mapW` × `mapH` px, centered. */
export function miniMap(items: Rect[], view: MiniView, mapW: number, mapH: number, pad = 6): MiniMap {
  const vp: Rect = { x: -view.pan.x / view.z, y: -view.pan.y / view.z, w: view.w / view.z, h: view.h / view.z }
  const all = [...items, vp]
  const x0 = Math.min(...all.map((r) => r.x)), y0 = Math.min(...all.map((r) => r.y))
  const x1 = Math.max(...all.map((r) => r.x + r.w)), y1 = Math.max(...all.map((r) => r.y + r.h))
  const bw = Math.max(1, x1 - x0), bh = Math.max(1, y1 - y0)
  const scale = Math.min((mapW - pad * 2) / bw, (mapH - pad * 2) / bh)
  const bx = x0 - (mapW / scale - bw) / 2, by = y0 - (mapH / scale - bh) / 2
  const map = (r: Rect): Rect => ({ x: (r.x - bx) * scale, y: (r.y - by) * scale, w: r.w * scale, h: r.h * scale })
  return { scale, bx, by, items: items.map(map), viewport: map(vp) }
}

/** The pan that puts the world point under map pixel (mx, my) at the center of the view. */
export function panForMapPoint(m: MiniMap, view: MiniView, mx: number, my: number): { x: number; y: number } {
  const wx = mx / m.scale + m.bx, wy = my / m.scale + m.by
  return { x: view.w / 2 - wx * view.z, y: view.h / 2 - wy * view.z }
}
