/*
 * Presentation mode (D10): the frames of a board are its slides. Pure geometry so it can be tested: `slidesOf` picks
 * the frames in reading order, `viewFor` says where to pan and zoom so one slide fills the screen.
 */
import { clamp, ZOOM_MAX, ZOOM_MIN } from './geometry'

export interface SlideBox { id: string; text: string; x: number; y: number; w: number; h: number }

/**
 * The slides, in reading order: rows from top to bottom, and inside a row from left to right. Two frames are in
 * the same row when their tops are closer than half the shorter one's height. Notes (no w/h) are not slides.
 */
export function slidesOf(stickies: { id: string; kind?: string; x: number; y: number; w?: number; h?: number; text: string }[]): SlideBox[] {
  const frames = stickies
    .filter((s): s is typeof s & { w: number; h: number } => s.kind === 'rect' && (s.w || 0) > 0 && (s.h || 0) > 0)
    .map((s) => ({ id: s.id, text: (s.text || '').trim(), x: s.x, y: s.y, w: s.w, h: s.h }))
    .sort((a, b) => a.y - b.y || a.x - b.x)
  const out: SlideBox[] = []
  let row: SlideBox[] = []
  const flush = () => { out.push(...row.sort((a, b) => a.x - b.x)); row = [] }
  for (const f of frames) {
    if (row.length && f.y - row[0].y >= Math.min(f.h, row[0].h) / 2) flush()
    row.push(f)
  }
  flush()
  return out
}

/** The pan and zoom that centers `box` in a W × H view with `pad` px around it (never zoomed past the board's limits). */
export function viewFor(box: { x: number; y: number; w: number; h: number }, W: number, H: number, pad = 48) {
  const z = clamp(Math.min((W - pad * 2) / box.w, (H - pad * 2) / box.h), ZOOM_MIN, ZOOM_MAX)
  return { x: (W - box.w * z) / 2 - box.x * z, y: (H - box.h * z) / 2 - box.y * z, z }
}
