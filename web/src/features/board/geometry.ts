/*
 * Board geometry: sizes, snapping and the edge routes. Pure functions (no DOM, no React), ported from
 * legacy/js/board.js and checked against it by test/parity.board.test.ts (same routes, same SVG path strings).
 */
import type { BoardEdge, BoardNode } from './types'

/** Classic small tiles (Build levels, lessons). */
export const TILE = { w: 98, h: 70 }
/** Wide Ink & Paper cards (the Playground). */
export const CARD = { w: 160, h: 58 }
export const ZOOM_MIN = 0.25
export const ZOOM_MAX = 2

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const snap = (v: number) => Math.round(v / 10) * 10

export interface Size { w: number; h: number }
type Pt = [number, number]
export type Side = 'l' | 'r' | 't' | 'b'

/** id → node, first match wins (like Array.find). */
export function indexById(nodes: BoardNode[]) {
  const m = new Map<string, BoardNode>()
  nodes.forEach((n) => { if (!m.has(n.id)) m.set(n.id, n) })
  return m
}

/** A frame's corner: north-west, north-east, south-west, south-east. */
export type Corner = 'nw' | 'ne' | 'sw' | 'se'
/** A card's resize handle: a side (n, s, e, w) or a corner. */
export type Handle = Corner | 'n' | 's' | 'e' | 'w'
export const HANDLES: readonly Handle[] = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se']
export const CORNERS: readonly Corner[] = ['nw', 'ne', 'sw', 'se']
export const FRAME_MIN = { w: 60, h: 40 }

/**
 * Resize a frame by dragging one corner (dx, dy = how far the mouse moved). The opposite corner stays put,
 * the moving edges snap to the grid, and the frame never gets smaller than FRAME_MIN.
 */
export function resizeBox(b: { x: number; y: number; w: number; h: number }, c: Handle, dx: number, dy: number, min = FRAME_MIN, max = { w: Infinity, h: Infinity }) {
  let { x, y, w, h } = b
  // a side handle moves one edge; a corner moves two
  if (c.includes('e')) w = clamp(snap(b.w + dx), min.w, max.w)
  else if (c.includes('w')) {
    const right = b.x + b.w
    x = clamp(snap(b.x + dx), right - max.w, right - min.w)
    w = right - x
  }
  if (c.includes('s')) h = clamp(snap(b.h + dy), min.h, max.h)
  else if (c.includes('n')) {
    const bottom = b.y + b.h
    y = clamp(snap(b.y + dy), bottom - max.h, bottom - min.h)
    h = bottom - y
  }
  return { x, y, w, h }
}

/**
 * Where an arrow's label sits: the middle of its longest straight piece (room for the text, away from corners).
 * With `avoid` (the cards' boxes), a spot over a card is skipped: a wire can run behind a card, and its word would
 * then sit on the card's name. It tries other spots along the long pieces first, longest first; if every spot is
 * over a card, the plain middle of the longest piece stays.
 */
export function labelPoint(pts: [number, number][], avoid: { x: number; y: number; w: number; h: number }[] = []): { x: number; y: number; along: 'h' | 'v' } {
  const segs: { ax: number; ay: number; bx: number; by: number; len: number; along: 'h' | 'v' }[] = []
  for (let k = 1; k < pts.length; k++) {
    const [ax, ay] = pts[k - 1], [bx, by] = pts[k]
    segs.push({ ax, ay, bx, by, len: Math.hypot(bx - ax, by - ay), along: (Math.abs(bx - ax) >= Math.abs(by - ay) ? 'h' : 'v') as 'h' | 'v' })
  }
  if (!segs.length) return { x: pts[0][0], y: pts[0][1], along: 'h' }
  // the longest piece first (the first of equals, as before)
  const order = segs.map((_, k) => k).sort((p, q) => segs[q].len - segs[p].len || p - q)
  const first = segs[order[0]], plain = { x: (first.ax + first.bx) / 2, y: (first.ay + first.by) / 2, along: first.along }
  if (!avoid.length) return plain
  // the word sits just above a flat piece (about 14px tall) or just right of an upright one (about 60px wide)
  const clear = (x: number, y: number, along: 'h' | 'v') => avoid.every((b) => {
    const [x0, x1, y0, y1] = along === 'h' ? [x - 24, x + 24, y - 16, y] : [x, x + 60, y - 7, y + 7]
    return x1 < b.x - 4 || x0 > b.x + b.w + 4 || y1 < b.y - 4 || y0 > b.y + b.h + 4
  })
  for (const k of order) {
    const s = segs[k]
    if (s.len < 40) break
    for (const t of [0.5, 0.35, 0.65, 0.2, 0.8, 0.12, 0.88]) {
      const x = s.ax + (s.bx - s.ax) * t, y = s.ay + (s.by - s.ay) * t
      if (clear(x, y, s.along)) return { x, y, along: s.along }
    }
  }
  return plain
}

/** A card's own size: the board's default unless the student resized this card (w, h saved on the node). */
export const sizeOf = (n: { w?: number; h?: number }, s: Size): Size => ({ w: n.w || s.w, h: n.h || s.h })
/** The smallest and largest a resized card can be. */
export const NODE_MIN = { w: 120, h: 50 }
export const NODE_MAX = { w: 520, h: 240 }

export const center = (n: { x: number; y: number; w?: number; h?: number }, s: Size) => {
  const z = sizeOf(n, s)
  return { x: n.x + z.w / 2, y: n.y + z.h / 2 }
}

/** Tile mode: a straight line between the two boxes, clipped to their borders. */
export function edgeGeom(a: BoardNode, b: BoardNode, s: Size) {
  const ca = center(a, s), cb = center(b, s)
  s = sizeOf(a, s)
  const dx = cb.x - ca.x, dy = cb.y - ca.y
  const len = Math.hypot(dx, dy) || 1
  const clip = (ux: number, uy: number) => Math.min(Math.abs(ux) > 1e-6 ? s.w / 2 / Math.abs(ux) : 1e9, Math.abs(uy) > 1e-6 ? s.h / 2 / Math.abs(uy) : 1e9)
  const ux = dx / len, uy = dy / len
  const t = clip(ux, uy) + 3
  return { x1: ca.x + ux * t, y1: ca.y + uy * t, x2: cb.x - ux * (t + 4), y2: cb.y - uy * (t + 4) }
}

/**
 * Which sides an edge leaves and enters: the student's pick (fromSide / toSide) when there is one, else left→right
 * flow when the target is ahead, top/bottom when stacked.
 */
export function edgeSides(a: BoardNode, b: BoardNode, s: Size, e?: Pick<BoardEdge, 'fromSide' | 'toSide'>): [Side, Side] {
  const [sa, sb] = autoSides(a, b, s)
  return [e?.fromSide || sa, e?.toSide || sb]
}
function autoSides(a: BoardNode, b: BoardNode, s: Size): [Side, Side] {
  if (b.x >= a.x + sizeOf(a, s).w * 0.6) return ['r', 'l']
  if (b.x + sizeOf(b, s).w * 0.6 <= a.x) return ['l', 'r']
  return b.y > a.y ? ['b', 't'] : ['t', 'b']
}

/**
 * The handle on an arrow's middle piece (card mode). Dragging it slides that piece along `axis` (x = left/right,
 * y = up/down): the piece sits at `auto + bend`, kept between `min` and `max` so it never crosses past an end.
 * `x, y` = where the handle is drawn; `len` = how long the piece is (a straight arrow has nothing to bend).
 */
export interface BendHandle { x: number; y: number; axis: 'x' | 'y'; auto: number; min: number; max: number; len: number }
export interface Route { e: BoardEdge; i: number; pts: Pt[]; dir: Pt; mid: BendHandle }

/** How much of a card's side the exits of a crowd spread over (a share of the side). */
const PORT_SPAN = 0.8
/** Bend lanes: the first lane's distance from the card, and the gap between lanes. */
const LANE_BASE = 16
const LANE_STEP = 10
/** How far from each end the middle piece must stay (room for the rounded corners). */
const BEND_MARGIN = 14
/** Where the middle piece sits: the board's spot moved by the student's bend, kept between the two ends. */
export function bendAt(auto: number, a: number, b: number, bend = 0) {
  const lo = Math.min(a, b), hi = Math.max(a, b), m = Math.min(BEND_MARGIN, (hi - lo) / 2)
  const min = Math.min(lo + m, auto), max = Math.max(hi - m, auto)
  return { at: clamp(auto + (Number.isFinite(bend) ? bend : 0), min, max), min, max }
}

/**
 * Card mode: right-angle routes with rounded corners. Edges sharing a side are spread along it (sorted by the
 * other end) so they never pile into one point, and the bend sits next to the busier end so fan-ins merge into
 * one trunk. A crowd on one side also gets a lane of its own each (T-083); `spread = false` is the old single
 * trunk, kept only so the legacy parity test can still compare. `pts` is the polyline from the port to the arrow tip; `dir` is the direction it enters the target.
 */
export function cardRoutes(nodes: BoardNode[], edges: BoardEdge[], s: Size, spread = true): Route[] {
  const byId = indexById(nodes)
  type R = { e: BoardEdge; i: number; a: BoardNode; b: BoardNode; sa: Side; sb: Side; ap?: Pt; bp?: Pt; lane?: { a?: number; b?: number } }
  const groups: Record<string, [R, 'a' | 'b'][]> = {}
  const list: R[] = []
  const inDeg: Record<string, number> = {}, outDeg: Record<string, number> = {}
  edges.forEach((e, i) => {
    const a = byId.get(e.from), b = byId.get(e.to)
    if (!a || !b) return
    const [sa, sb] = edgeSides(a, b, s, e)
    const r: R = { e, i, a, b, sa, sb }
    list.push(r)
    // an end the student put at a spot sits right there; the others on that side spread out as before
    const fa = e.fromSide && sideAtOk(e.fromAt) ? e.fromAt! : null, tb = e.toSide && sideAtOk(e.toAt) ? e.toAt! : null
    if (fa !== null) r.ap = sidePoint(a, sa, fa, s)
    else (groups[e.from + sa] ||= []).push([r, 'a'])
    if (tb !== null) r.bp = sidePoint(b, sb, tb, s)
    else (groups[e.to + sb] ||= []).push([r, 'b'])
    inDeg[e.to] = (inDeg[e.to] || 0) + 1
    outDeg[e.from] = (outDeg[e.from] || 0) + 1
  })
  Object.values(groups).forEach((g) => {
    const side = g[0][1] === 'a' ? g[0][0].sa : g[0][0].sb, vert = side === 'l' || side === 'r'
    const other = ([r, end]: [R, 'a' | 'b']) => (end === 'a' ? r.b : r.a)
    g.sort((p, q) => (vert ? other(p).y - other(q).y : other(p).x - other(q).x))
    const own = g[0][1] === 'a' ? g[0][0].a : g[0][0].b, { w: W, h: H } = sizeOf(own, s)
    const span = (vert ? H : W) * (spread ? PORT_SPAN : 0.56), step = g.length > 1 ? span / (g.length - 1) : 0
    g.forEach(([r, end], k) => {
      const off = g.length > 1 ? -span / 2 + k * step : 0, n = end === 'a' ? r.a : r.b
      const p: Pt = side === 'r' ? [n.x + W, n.y + H / 2 + off] : side === 'l' ? [n.x, n.y + H / 2 + off]
        : side === 'b' ? [n.x + W / 2 + off, n.y + H] : [n.x + W / 2 + off, n.y]
      if (end === 'a') r.ap = p; else r.bp = p
      // each edge of a crowd gets its own bend lane: the ones far from the middle turn first, so nothing crosses
      const c = (g.length - 1) / 2
      if (spread) (r.lane ||= {})[end] = LANE_BASE + LANE_STEP * (Math.floor(c) - Math.floor(Math.abs(k - c)))
    })
  })
  const DIR: Record<Side, Pt> = { r: [1, 0], l: [-1, 0], b: [0, 1], t: [0, -1] }
  return list.map((r) => {
    const [x1, y1] = r.ap!, din = DIR[r.sb]
    const x2 = r.bp![0] + din[0] * 3, y2 = r.bp![1] + din[1] * 3 // the arrow tip stops just off the card
    let pts: Pt[], mid: BendHandle
    if (r.e.fromSide || r.e.toSide) {
      // the student picked a side: any pair of sides can meet, so route it the general way
      ;({ pts, mid } = freeRoute([x1, y1], DIR[r.sa], [x2, y2], din, r.e.bend))
    } else if (r.sa === 'l' || r.sa === 'r') {
      const dir = Math.sign(x2 - x1) || 1, ind = inDeg[r.e.to], outd = outDeg[r.e.from]
      const room = Math.abs(x2 - x1), near = Math.min(34, room / 2)
      const laneB = r.lane?.b, laneA = r.lane?.a
      const nearB = laneB === undefined ? near : Math.min(laneB, room / 2), nearA = laneA === undefined ? near : Math.min(laneA, room / 2)
      const auto = ind > 1 && ind >= outd ? x2 - dir * nearB : outd > 1 ? x1 + dir * nearA : (x1 + x2) / 2
      ;({ pts, mid } = zRoute([x1, y1], [x2, y2], auto, r.e.bend))
    } else {
      ;({ pts, mid } = flipRoute(zRoute([y1, x1], [y2, x2], (y1 + y2) / 2, r.e.bend)))
    }
    return { e: r.e, i: r.i, pts, dir: din, mid }
  })
}

/** How far an arrow goes straight out of a card before it turns (general routes). */
const STUB = 24
/** How far a U-turn or a detour can be dragged out. */
const REACH = 400
const flip = (p: Pt): Pt => [p[1], p[0]]
/** A route solved with x and y swapped, swapped back. */
const flipRoute = (r: { pts: Pt[]; mid: BendHandle }) =>
  ({ pts: r.pts.map(flip), mid: { ...r.mid, x: r.mid.y, y: r.mid.x, axis: r.mid.axis === 'x' ? 'y' as const : 'x' as const } })
/** A middle piece shorter than this is too small to grab: the arrow counts as straight. */
export const STRAIGHT = 16
const fin = (v: number | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

/**
 * Two ends facing each other left/right: the usual Z, its middle (vertical) piece at `auto`, slid left/right by
 * the bend. An arrow that is (almost) straight has no middle piece to slide, so its bend pulls the line up or down
 * instead, a detour into the free space above or below; with no bend it stays the straight line it always was.
 */
function zRoute(p1: Pt, tip: Pt, auto: number, bend = 0): { pts: Pt[]; mid: BendHandle } {
  const [x1, y1] = p1, [x2, y2] = tip
  if (Math.abs(y2 - y1) >= STRAIGHT) {
    const { at, min, max } = bendAt(auto, x1, x2, bend)
    return { pts: [p1, [at, y1], [at, y2], tip], mid: { x: at, y: (y1 + y2) / 2, axis: 'x', auto, min, max, len: Math.abs(y2 - y1) } }
  }
  const dir = Math.sign(x2 - x1) || 1, s = Math.min(STUB, Math.abs(x2 - x1) / 3)
  const xa = x1 + dir * s, xb = x2 - dir * s, base = (y1 + y2) / 2
  const at = clamp(base + fin(bend), base - REACH, base + REACH)
  const mid: BendHandle = { x: (xa + xb) / 2, y: at, axis: 'y', auto: base, min: base - REACH, max: base + REACH, len: Math.abs(xb - xa) }
  if (at === base) {
    // no bend: the board's own route, unchanged
    const { at: mx } = bendAt(auto, x1, x2, 0)
    return { pts: [p1, [mx, y1], [mx, y2], tip], mid }
  }
  return { pts: [p1, [xa, y1], [xa, at], [xb, at], [xb, y2], tip], mid }
}
/**
 * A right-angle route between any two sides (the student picked at least one). `p1` = the port, `nA` = the way out
 * of the source side; `tip` = the arrow tip, `nB` = the way out of the target side (the arrow enters against it).
 */
export function freeRoute(p1: Pt, nA: Pt, tip: Pt, nB: Pt, bend = 0): { pts: Pt[]; mid: BendHandle } {
  const hA = nA[0] !== 0, hB = nB[0] !== 0
  if (hA && hB) return sameAxis(p1, nA, tip, nB, bend)
  // the same thing turned on its side: solve it as left/right, then swap x and y back
  if (!hA && !hB) return flipRoute(sameAxis(flip(p1), flip(nA), flip(tip), flip(nB), bend))
  // one side faces left/right, the other up/down
  return hA ? mixedRoute(p1, nA, tip, nB, bend) : flipRoute(mixedRoute(flip(p1), flip(nA), flip(tip), flip(nB), bend))
}

/**
 * Leaves left/right, arrives up/down. With no bend: an L when its corner is clear of both cards, else out of the
 * source, across, and down into the target through a short stub. The handle sits on the piece that runs across
 * (left/right) and slides it up or down; it stays on the target's outer side so the arrow never cuts through it.
 */
function mixedRoute(p1: Pt, nA: Pt, tip: Pt, nB: Pt, bend = 0): { pts: Pt[]; mid: BendHandle } {
  const [x1, y1] = p1, [x2, y2] = tip, out = nB[1]
  const ok = (x2 - x1) * nA[0] > 0 && (y1 - y2) * out > 0
  const a1: Pt = [x1 + nA[0] * STUB, y1]
  // the across piece: at the source's height for an L, else a stub out of the target
  const base = ok ? y1 : y2 + out * STUB
  // it can go further out, but no closer to the target than a stub (the arrow comes straight into the side)
  const lim = y2 + out * Math.min(STUB, Math.abs(base - y2))
  const min = out < 0 ? base - REACH : lim, max = out < 0 ? lim : base + REACH
  const at = clamp(base + fin(bend), Math.min(min, base), Math.max(max, base))
  if (ok && at === y1) {
    const mid: BendHandle = { x: (x1 + x2) / 2, y: y1, axis: 'y', auto: base, min, max, len: Math.abs(x2 - x1) }
    return { pts: [p1, [x2, y1], tip], mid }
  }
  // out of the source (the bend point halfway when there is room, else a stub), up/down to the across piece, in
  const xa = ok ? (x1 + x2) / 2 : a1[0]
  const mid: BendHandle = { x: (xa + x2) / 2, y: at, axis: 'y', auto: base, min, max, len: Math.abs(x2 - xa) }
  return { pts: [p1, [xa, y1], [xa, at], [x2, at], tip], mid }
}

/** Both sides face left/right: facing each other (Z), the same way (U), or away from each other (S). */
function sameAxis(p1: Pt, nA: Pt, tip: Pt, nB: Pt, bend: number): { pts: Pt[]; mid: BendHandle } {
  const [x1, y1] = p1, [x2, y2] = tip, da = nA[0]
  // facing each other with room between: the board's usual Z (a straight one can be pulled up/down)
  if (da === -nB[0] && (x2 - x1) * da > 0) return zRoute(p1, tip, (x1 + x2) / 2, bend)
  if (da === nB[0]) {
    // both the same way: a U that goes out past the further card; it can be dragged further out, not in
    const auto = da > 0 ? Math.max(x1, x2) + STUB : Math.min(x1, x2) - STUB
    const min = da > 0 ? auto : auto - REACH, max = da > 0 ? auto + REACH : auto
    const at = clamp(auto + (Number.isFinite(bend) ? bend : 0), min, max)
    return { pts: [p1, [at, y1], [at, y2], tip], mid: { x: at, y: (y1 + y2) / 2, axis: 'x', auto, min, max, len: Math.abs(y2 - y1) } }
  }
  // away from each other (or no room): out of each side, then across between them; the cross piece slides up/down
  const a1: Pt = [x1 + da * STUB, y1], b1: Pt = [x2 + nB[0] * STUB, y2]
  const auto = (y1 + y2) / 2, at = clamp(auto + (Number.isFinite(bend) ? bend : 0), auto - REACH, auto + REACH)
  return {
    pts: [p1, a1, [a1[0], at], [b1[0], at], b1, tip],
    mid: { x: (a1[0] + b1[0]) / 2, y: at, axis: 'y', auto, min: auto - REACH, max: auto + REACH, len: Math.abs(b1[0] - a1[0]) },
  }
}

const sideAtOk = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1
/** An end can't sit right in a rounded corner: it stays this far (as a share of the side) from each end. */
export const SIDE_EDGE = 0.08

/** The point `at` (0..1, from the left / top end) along a card's side. */
export function sidePoint(n: { x: number; y: number; w?: number; h?: number }, side: Side, at: number, s: Size): Pt {
  const z = sizeOf(n, s), t = clamp(at, SIDE_EDGE, 1 - SIDE_EDGE)
  return side === 'l' ? [n.x, n.y + t * z.h] : side === 'r' ? [n.x + z.w, n.y + t * z.h]
    : side === 't' ? [n.x + t * z.w, n.y] : [n.x + t * z.w, n.y + z.h]
}
/** Where a point falls along a card's side (0..1), kept off the corners. Near the middle it snaps to the middle. */
export function sideAt(n: { x: number; y: number; w?: number; h?: number }, side: Side, p: { x: number; y: number }, s: Size): number {
  const z = sizeOf(n, s)
  const t = side === 'l' || side === 'r' ? (p.y - n.y) / z.h : (p.x - n.x) / z.w
  const at = clamp(t, SIDE_EDGE, 1 - SIDE_EDGE)
  return Math.abs(at - 0.5) < 0.04 ? 0.5 : Math.round(at * 1000) / 1000
}

/** Which side of a card a point is nearest to (the card's own shape counts: a wide card has wide top and bottom). */
export function nearestSide(n: { x: number; y: number; w?: number; h?: number }, p: { x: number; y: number }, s: Size): Side {
  const z = sizeOf(n, s), c = center(n, s)
  const dx = (p.x - c.x) / (z.w / 2), dy = (p.y - c.y) / (z.h / 2)
  return Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'r' : 'l') : dy >= 0 ? 'b' : 't'
}
/** The middle of a card's side (where the side targets sit while an arrow end is dragged). */
export function sideMid(n: { x: number; y: number; w?: number; h?: number }, side: Side, s: Size): { x: number; y: number } {
  const z = sizeOf(n, s)
  return side === 'l' ? { x: n.x, y: n.y + z.h / 2 } : side === 'r' ? { x: n.x + z.w, y: n.y + z.h / 2 }
    : side === 't' ? { x: n.x + z.w / 2, y: n.y } : { x: n.x + z.w / 2, y: n.y + z.h }
}

/** SVG path through right-angle points, each corner rounded (radius up to 12). */
export function orthoPath(pts: Pt[]): string {
  let d = 'M' + pts[0][0] + ' ' + pts[0][1]
  for (let k = 1; k < pts.length - 1; k++) {
    const [px, py] = pts[k - 1], [cx, cy] = pts[k], [nx, ny] = pts[k + 1]
    const l1 = Math.hypot(cx - px, cy - py), l2 = Math.hypot(nx - cx, ny - cy), rr = Math.min(12, l1 / 2, l2 / 2)
    if (rr < 0.5) { d += 'L' + cx + ' ' + cy; continue }
    d += 'L' + (cx - ((cx - px) / l1) * rr) + ' ' + (cy - ((cy - py) / l1) * rr) + 'Q' + cx + ' ' + cy + ' ' + (cx + ((nx - cx) / l2) * rr) + ' ' + (cy + ((ny - cy) / l2) * rr)
  }
  const last = pts[pts.length - 1]
  return d + 'L' + last[0] + ' ' + last[1]
}

export interface EdgePaths { key: string; i: number; from: string; to: string; hit: string; line: string; head?: string; mid?: BendHandle }

/** The SVG paths for every edge: hit area, visible line and (card mode) the arrow head. Also returns the routes. */
export function edgePaths(nodes: BoardNode[], edges: BoardEdge[], s: Size, cards: boolean, spread = true): { paths: EdgePaths[]; routes: Record<string, Pt[]> } {
  const routes: Record<string, Pt[]> = {}
  const paths: EdgePaths[] = []
  if (cards) {
    cardRoutes(nodes, edges, s, spread).forEach(({ e, i, pts, dir, mid }) => {
      routes[e.from + '>' + e.to] = pts
      const [x, y] = pts[pts.length - 1], ux = -dir[0], uy = -dir[1], L = 9, Wd = 5
      const bx = x - ux * L, by = y - uy * L
      const head = 'M' + x + ' ' + y + 'L' + (bx - uy * Wd) + ' ' + (by + ux * Wd) + 'L' + (bx + uy * Wd) + ' ' + (by - ux * Wd) + 'Z'
      // the line stops at the arrow's base so its end doesn't poke through the tip
      const line = pts.slice(0, -1).concat([[bx + ux * 1, by + uy * 1]])
      paths.push({ key: i + ':' + e.from + '>' + e.to, i, from: e.from, to: e.to, hit: orthoPath(pts), line: orthoPath(line), head, mid })
    })
    return { paths, routes }
  }
  const byId = indexById(nodes)
  edges.forEach((e, i) => {
    const a = byId.get(e.from), b = byId.get(e.to)
    if (!a || !b) return
    const g = edgeGeom(a, b, s)
    const d = 'M' + g.x1 + ' ' + g.y1 + 'L' + g.x2 + ' ' + g.y2
    paths.push({ key: i + ':' + e.from + '>' + e.to, i, from: e.from, to: e.to, hit: d, line: d })
  })
  return { paths, routes }
}

/**
 * «رتّب البورد» (T-098): the arrows start clean (no bend, no picked side), then take the layout's hints: the sides of
 * an arrow that turns around the end of the bands, and the bend that puts the up/down piece of an arrow that skips
 * layers in the gap right before its target. Changes the edges in place. Card mode only (tiles are straight lines).
 */
export function applyTidyHints(nodes: BoardNode[], edges: BoardEdge[], hints: ({ fromSide?: Side; toSide?: Side; bendX?: number } | null)[], s: Size) {
  edges.forEach((e, i) => {
    delete e.bend
    delete e.fromSide
    delete e.toSide
    delete e.fromAt
    delete e.toAt
    const h = hints[i]
    if (h?.fromSide) e.fromSide = h.fromSide
    if (h?.toSide) e.toSide = h.toSide
  })
  if (!hints.some((h) => h?.bendX !== undefined)) return
  for (const r of cardRoutes(nodes, edges, s)) {
    const want = hints[r.i]?.bendX
    if (want === undefined || r.mid.axis !== 'x') continue
    const bend = Math.round(want - r.mid.auto)
    if (bend) r.e.bend = bend
  }
}
