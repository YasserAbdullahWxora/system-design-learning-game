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
type Side = 'l' | 'r' | 't' | 'b'

/** id → node, first match wins (like Array.find). */
export function indexById(nodes: BoardNode[]) {
  const m = new Map<string, BoardNode>()
  nodes.forEach((n) => { if (!m.has(n.id)) m.set(n.id, n) })
  return m
}

/** A frame's corner: north-west, north-east, south-west, south-east. */
export type Corner = 'nw' | 'ne' | 'sw' | 'se'
export const CORNERS: readonly Corner[] = ['nw', 'ne', 'sw', 'se']
export const FRAME_MIN = { w: 60, h: 40 }

/**
 * Resize a frame by dragging one corner (dx, dy = how far the mouse moved). The opposite corner stays put,
 * the moving edges snap to the grid, and the frame never gets smaller than FRAME_MIN.
 */
export function resizeBox(b: { x: number; y: number; w: number; h: number }, c: Corner, dx: number, dy: number, min = FRAME_MIN) {
  let { x, y, w, h } = b
  if (c === 'ne' || c === 'se') w = Math.max(min.w, snap(b.w + dx))
  else {
    const right = b.x + b.w
    x = Math.min(snap(b.x + dx), right - min.w)
    w = right - x
  }
  if (c === 'sw' || c === 'se') h = Math.max(min.h, snap(b.h + dy))
  else {
    const bottom = b.y + b.h
    y = Math.min(snap(b.y + dy), bottom - min.h)
    h = bottom - y
  }
  return { x, y, w, h }
}

/** Where an arrow's label sits: the middle of its longest straight piece (room for the text, away from corners). */
export function labelPoint(pts: [number, number][]): { x: number; y: number; along: 'h' | 'v' } {
  let best = 0, at = { x: pts[0][0], y: pts[0][1], along: 'h' as 'h' | 'v' }
  for (let k = 1; k < pts.length; k++) {
    const [ax, ay] = pts[k - 1], [bx, by] = pts[k], len = Math.hypot(bx - ax, by - ay)
    if (len > best) { best = len; at = { x: (ax + bx) / 2, y: (ay + by) / 2, along: Math.abs(bx - ax) >= Math.abs(by - ay) ? 'h' : 'v' } }
  }
  return at
}

export const center = (n: { x: number; y: number }, s: Size) => ({ x: n.x + s.w / 2, y: n.y + s.h / 2 })

/** Tile mode: a straight line between the two boxes, clipped to their borders. */
export function edgeGeom(a: BoardNode, b: BoardNode, s: Size) {
  const ca = center(a, s), cb = center(b, s)
  const dx = cb.x - ca.x, dy = cb.y - ca.y
  const len = Math.hypot(dx, dy) || 1
  const clip = (ux: number, uy: number) => Math.min(Math.abs(ux) > 1e-6 ? s.w / 2 / Math.abs(ux) : 1e9, Math.abs(uy) > 1e-6 ? s.h / 2 / Math.abs(uy) : 1e9)
  const ux = dx / len, uy = dy / len
  const t = clip(ux, uy) + 3
  return { x1: ca.x + ux * t, y1: ca.y + uy * t, x2: cb.x - ux * (t + 4), y2: cb.y - uy * (t + 4) }
}

/** Which sides an edge leaves and enters: left→right flow when the target is ahead, top/bottom when stacked. */
export function edgeSides(a: BoardNode, b: BoardNode, s: Size): [Side, Side] {
  if (b.x >= a.x + s.w * 0.6) return ['r', 'l']
  if (b.x + s.w * 0.6 <= a.x) return ['l', 'r']
  return b.y > a.y ? ['b', 't'] : ['t', 'b']
}

export interface Route { e: BoardEdge; i: number; pts: Pt[]; dir: Pt }

/**
 * Card mode: right-angle routes with rounded corners. Edges sharing a side are spread along it (sorted by the
 * other end) so they never pile into one point, and the bend sits next to the busier end so fan-ins merge into
 * one trunk. `pts` is the polyline from the port to the arrow tip; `dir` is the direction it enters the target.
 */
export function cardRoutes(nodes: BoardNode[], edges: BoardEdge[], s: Size): Route[] {
  const W = s.w, H = s.h
  const byId = indexById(nodes)
  type R = { e: BoardEdge; i: number; a: BoardNode; b: BoardNode; sa: Side; sb: Side; ap?: Pt; bp?: Pt }
  const groups: Record<string, [R, 'a' | 'b'][]> = {}
  const list: R[] = []
  const inDeg: Record<string, number> = {}, outDeg: Record<string, number> = {}
  edges.forEach((e, i) => {
    const a = byId.get(e.from), b = byId.get(e.to)
    if (!a || !b) return
    const [sa, sb] = edgeSides(a, b, s)
    const r: R = { e, i, a, b, sa, sb }
    list.push(r)
    ;(groups[e.from + sa] ||= []).push([r, 'a'])
    ;(groups[e.to + sb] ||= []).push([r, 'b'])
    inDeg[e.to] = (inDeg[e.to] || 0) + 1
    outDeg[e.from] = (outDeg[e.from] || 0) + 1
  })
  Object.values(groups).forEach((g) => {
    const side = g[0][1] === 'a' ? g[0][0].sa : g[0][0].sb, vert = side === 'l' || side === 'r'
    const other = ([r, end]: [R, 'a' | 'b']) => (end === 'a' ? r.b : r.a)
    g.sort((p, q) => (vert ? other(p).y - other(q).y : other(p).x - other(q).x))
    const span = (vert ? H : W) * 0.56, step = g.length > 1 ? span / (g.length - 1) : 0
    g.forEach(([r, end], k) => {
      const off = g.length > 1 ? -span / 2 + k * step : 0, n = end === 'a' ? r.a : r.b
      const p: Pt = side === 'r' ? [n.x + W, n.y + H / 2 + off] : side === 'l' ? [n.x, n.y + H / 2 + off]
        : side === 'b' ? [n.x + W / 2 + off, n.y + H] : [n.x + W / 2 + off, n.y]
      if (end === 'a') r.ap = p; else r.bp = p
    })
  })
  const DIR: Record<Side, Pt> = { r: [1, 0], l: [-1, 0], b: [0, 1], t: [0, -1] }
  return list.map((r) => {
    const [x1, y1] = r.ap!, din = DIR[r.sb]
    const x2 = r.bp![0] + din[0] * 3, y2 = r.bp![1] + din[1] * 3 // the arrow tip stops just off the card
    let pts: Pt[]
    if (r.sa === 'l' || r.sa === 'r') {
      const dir = Math.sign(x2 - x1) || 1, ind = inDeg[r.e.to], outd = outDeg[r.e.from]
      const room = Math.abs(x2 - x1), near = Math.min(34, room / 2)
      const mx = ind > 1 && ind >= outd ? x2 - dir * near : outd > 1 ? x1 + dir * near : (x1 + x2) / 2
      pts = [[x1, y1], [mx, y1], [mx, y2], [x2, y2]]
    } else {
      const my = (y1 + y2) / 2
      pts = [[x1, y1], [x1, my], [x2, my], [x2, y2]]
    }
    return { e: r.e, i: r.i, pts, dir: din }
  })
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

export interface EdgePaths { key: string; i: number; from: string; to: string; hit: string; line: string; head?: string }

/** The SVG paths for every edge: hit area, visible line and (card mode) the arrow head. Also returns the routes. */
export function edgePaths(nodes: BoardNode[], edges: BoardEdge[], s: Size, cards: boolean): { paths: EdgePaths[]; routes: Record<string, Pt[]> } {
  const routes: Record<string, Pt[]> = {}
  const paths: EdgePaths[] = []
  if (cards) {
    cardRoutes(nodes, edges, s).forEach(({ e, i, pts, dir }) => {
      routes[e.from + '>' + e.to] = pts
      const [x, y] = pts[pts.length - 1], ux = -dir[0], uy = -dir[1], L = 9, Wd = 5
      const bx = x - ux * L, by = y - uy * L
      const head = 'M' + x + ' ' + y + 'L' + (bx - uy * Wd) + ' ' + (by + ux * Wd) + 'L' + (bx + uy * Wd) + ' ' + (by - ux * Wd) + 'Z'
      // the line stops at the arrow's base so its end doesn't poke through the tip
      const line = pts.slice(0, -1).concat([[bx + ux * 1, by + uy * 1]])
      paths.push({ key: i + ':' + e.from + '>' + e.to, i, from: e.from, to: e.to, hit: orthoPath(pts), line: orthoPath(line), head })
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
