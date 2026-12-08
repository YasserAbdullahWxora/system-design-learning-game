/*
 * The animated traffic on the board's canvas: requests (dots) riding the edges and particle bursts. It draws on a
 * <canvas> every animation frame, outside React (React only owns the canvas element). Ported from the simulation
 * part of legacy/js/board.js; the routing decisions come from the engine (`Analysis.resolve`).
 */
import type { Analysis, TrafficType } from '@/core'
import { clamp } from './geometry'
import { sfx } from './legacyHelpers'
import type { BoardNode } from './types'

const TYPE_VAR: Record<TrafficType, string> = { read: '--primary', write: '--accent', static: '--muted-foreground', upload: '--success' }
type Colors = Record<TrafficType | 'fail' | 'ok', string>
type Pt = [number, number]

/** What the animation reads from the board. */
export interface TrafficHost {
  nodes: BoardNode[]
  cards: boolean
  routes: Record<string, Pt[]>
  pan: { x: number; y: number }
  z: number
  canvas: HTMLCanvasElement | null
  dpr: number
  nodeById(id: string): BoardNode | undefined
  center(n: BoardNode): { x: number; y: number }
}

interface Dot {
  type: TrafficType
  async: boolean
  from: { x: number; y: number }
  to: { x: number; y: number }
  toId: string
  parentId: string
  t: number
  path: { pts: Pt[]; segs: number[]; len: number } | null
  speed: number
  wait: number
  jit: { x: number; y: number }
}
interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; s: number }
interface Request { type: TrafficType; parent: string | null; async: boolean }

function readColors(): Colors {
  const cs = getComputedStyle(document.documentElement)
  const c = {} as Colors
  ;(Object.keys(TYPE_VAR) as TrafficType[]).forEach((t) => (c[t] = 'hsl(' + cs.getPropertyValue(TYPE_VAR[t]).trim() + ')'))
  c.fail = 'hsl(' + cs.getPropertyValue('--destructive').trim() + ')'
  c.ok = 'hsl(' + cs.getPropertyValue('--success').trim() + ')'
  return c
}

export class LiveTraffic {
  /** the scenario being animated (null = no live traffic; bursts still play) */
  an: Analysis | null = null
  stats = { done: 0, failed: 0 }
  private host: TrafficHost
  private dots: Dot[] = []
  private parts: Particle[] = []
  private colors: Colors | null = null
  private raf = 0
  private last = 0
  private acc = 0
  private destroyed = false

  constructor(host: TrafficHost) {
    this.host = host
  }

  start(an: Analysis) {
    this.an = an
    this.stats = { done: 0, failed: 0 }
    this.colors = readColors()
    this.kick()
  }
  stop() {
    this.an = null
    this.dots = []
  }
  burst(x: number, y: number, color: string, n: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 120
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.4, max: 0.9, color, s: 3 + Math.random() * 4 })
    }
    this.kick()
  }
  /** Draw a frame soon (the view moved, or something started). */
  kick() {
    if (!this.raf && !this.destroyed) {
      this.last = performance.now()
      this.raf = requestAnimationFrame((t) => this.frame(t))
    }
  }
  destroy() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
    this.destroyed = true
  }

  private spawn() {
    const tr = this.an!.traffic
    const total = tr.static + tr.read + tr.write + tr.upload
    if (total <= 0) return
    let r = Math.random() * total, type: TrafficType = 'read'
    for (const t of ['static', 'read', 'write', 'upload'] as const) {
      if ((r -= tr[t]) <= 0) { type = t; break }
    }
    const cl = this.host.nodes.find((n) => n.type === 'client')
    if (cl) this.arrive({ type, parent: null, async: false }, cl.id)
  }

  private arrive(d: Request, id: string) {
    const an = this.an
    const h = this.host
    const n = h.nodeById(id)
    if (!an || !n) return
    const c = h.center(n)
    const col = this.colors || (this.colors = readColors())
    if (!d.async && Math.random() > (an.nsurv[id] == null ? 1 : an.nsurv[id])) {
      this.burst(c.x, c.y, col.fail, 6)
      this.stats.failed++
      if (Math.random() < 0.15) sfx('drip')
      return
    }
    const acts = an.resolve(n, d.type, d.parent)
    let r = Math.random(), s = 0, a = acts[acts.length - 1]
    for (const x of acts) { s += x.f; if (r <= s) { a = x; break } }
    if (a.act === 'fail') {
      if (!d.async) { this.burst(c.x, c.y, col.fail, 6); this.stats.failed++ }
      return
    }
    if (a.act === 'finish') {
      if (!d.async) {
        this.burst(c.x, c.y, a.hit ? col.ok : col[d.type], a.hit ? 5 : 3)
        this.stats.done++
        if (Math.random() < 0.08) sfx('tick')
      }
      if (a.async && !d.async) a.async.forEach((wid) => this.arrive({ type: 'upload', parent: id, async: true }, wid))
      return
    }
    const to = h.nodeById(a.to)
    if (!to) return
    const u = an.util[id] || 0
    const wait = u > 1.02 && n.type !== 'client' ? Math.min(1.4, (u - 1) * 1.2) * Math.random() : 0
    const cb = h.center(to)
    // card mode: ride the drawn route (port to arrow tip) instead of a straight line between centers
    const pts = h.cards ? h.routes[id + '>' + a.to] : undefined
    let path: Dot['path'] = null, dist = Math.hypot(cb.x - c.x, cb.y - c.y)
    if (pts) {
      const segs: number[] = []
      let len = 0
      for (let k = 1; k < pts.length; k++) {
        const l = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])
        segs.push(l)
        len += l
      }
      path = { pts, segs, len: len || 1 }
      dist = len
    }
    this.dots.push({
      type: d.type, async: d.async, from: c, to: cb, toId: a.to, parentId: id, t: 0, path,
      speed: (220 + Math.random() * 60) / Math.max(40, dist), wait, jit: { x: (Math.random() - 0.5) * 30, y: (Math.random() - 0.5) * 30 },
    })
  }

  private frame(now: number) {
    this.raf = 0
    const h = this.host
    const cv = h.canvas
    if (this.destroyed || !cv) return
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    const ctx = cv.getContext('2d')
    if (!ctx) return
    const dpr = h.dpr || 1
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, cv.width, cv.height)
    ctx.setTransform(dpr * h.z, 0, 0, dpr * h.z, h.pan.x * dpr, h.pan.y * dpr)
    if (this.an) {
      const tr = this.an.traffic
      const total = tr.static + tr.read + tr.write + tr.upload
      const rate = total > 0 ? clamp(4 + 3.4 * Math.sqrt(total), 0, 70) : 0
      this.acc += rate * dt
      while (this.acc >= 1 && this.dots.length < 520) { this.acc -= 1; this.spawn() }
      if (this.acc > 5) this.acc = 0
    }
    const col = this.colors || (this.colors = readColors())
    const alive: Dot[] = []
    for (const d of this.dots) {
      if (d.wait > 0) {
        d.wait -= dt
        alive.push(d)
        this.drawDot(ctx, d, col, true)
        continue
      }
      d.t += d.speed * dt
      if (d.t >= 1) {
        if (this.an) this.arrive({ type: d.type, parent: d.parentId, async: d.async }, d.toId)
        continue
      }
      alive.push(d)
      this.drawDot(ctx, d, col, false)
    }
    this.dots = alive
    const ps: Particle[] = []
    for (const p of this.parts) {
      p.life -= dt
      if (p.life <= 0) continue
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1)
      ctx.fillStyle = p.color
      ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s)
      ps.push(p)
    }
    ctx.globalAlpha = 1
    this.parts = ps
    if (this.an || this.dots.length || this.parts.length) this.raf = requestAnimationFrame((t) => this.frame(t))
  }

  private drawDot(ctx: CanvasRenderingContext2D, d: Dot, col: Colors, waiting: boolean) {
    let x: number, y: number
    if (waiting) {
      // queued at an overloaded component: jitter around it
      x = d.from.x + d.jit.x
      y = d.from.y + d.jit.y + 10
    } else if (d.path) {
      let rest = d.t * d.path.len, k = 0
      while (k < d.path.segs.length - 1 && rest > d.path.segs[k]) { rest -= d.path.segs[k]; k++ }
      const a = d.path.pts[k], b = d.path.pts[k + 1], f = d.path.segs[k] ? Math.min(1, rest / d.path.segs[k]) : 1
      x = a[0] + (b[0] - a[0]) * f
      y = a[1] + (b[1] - a[1]) * f
    } else {
      x = d.from.x + (d.to.x - d.from.x) * d.t
      y = d.from.y + (d.to.y - d.from.y) * d.t
    }
    const s = d.async ? 6 : 8
    ctx.fillStyle = col[d.type]
    ctx.strokeStyle = 'hsl(0 0% 5%)'
    ctx.lineWidth = 1.5
    ctx.fillRect(x - s / 2, y - s / 2, s, s)
    ctx.strokeRect(x - s / 2, y - s / 2, s, s)
  }
}
