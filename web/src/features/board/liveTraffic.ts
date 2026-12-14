/*
 * The animated traffic on the board's canvas: requests (dots) riding the edges and ripples where they end. It draws on
 * a <canvas> every animation frame, outside React (React only owns the canvas element). Ported from the simulation
 * part of legacy/js/board.js; the routing decisions come from the engine (`Analysis.resolve`).
 *
 * Built to stay light on weak and mid-range machines (numbers: a 1024x768 board, 1.5x canvas):
 *  - every dot is one unscaled drawImage of a sprite painted for its color at the current device scale (zoom x dpr),
 *    drawn at whole device pixels: no path, style or shadow work per dot, and no resampling (scaling each sprite cost
 *    2.5x more; per-color batched arcs 5x more);
 *  - an ended request is one fading stroked ring (not 3 to 6 particles), and the rings are capped (a scaled ring sprite
 *    measured 5x slower than the arc);
 *  - frames run at 60 fps at most (a 120 Hz screen doesn't double the work), and an adaptive quality level watches
 *    the real frame interval: when the machine falls behind it shows fewer dots and drops to 30 fps, and climbs back
 *    when it keeps up.
 */
import type { Analysis, TrafficType } from '@/core'
import { clamp } from './geometry'
import { sfx } from './legacyHelpers'
import { registry } from './registry'
import type { BoardEdge, BoardNode } from './types'

/** Who waits for a 3rd-party API it is linked to, on every request it handles (core/engine.ts CALLS_EXTERNAL). */
const CALLS_EXTERNAL = new Set(['app', 'worker'])

/** The CSS token each request kind is drawn in (the dock's legend reads the same map). */
export const TRAFFIC_COLOR_VAR: Record<TrafficType, string> = { read: '--primary', write: '--accent', static: '--muted-foreground', upload: '--success' }
/** Ring tokens: a request served by a cache (CDN or Redis) and a failed one. Not a dot color, so a hit never reads
 * as an upload (green) dot. */
export const RING_COLOR_VAR = { hit: '--foreground', fail: '--destructive' } as const
type Colors = Record<TrafficType | 'fail' | 'hit', string>
type Pt = [number, number]

/** Most dots on screen at full quality; the adaptive level scales it down to MIN_Q of it. */
const MAX_DOTS = 320
const MIN_Q = 0.3
const MAX_RINGS = 48
/** Dot size in world px: the halo radius (the sprite's half size) and the body radius inside it. */
const HALO = 7.5
const BODY = 4.5
const TAU = Math.PI * 2

/** What the animation reads from the board. */
export interface TrafficHost {
  nodes: BoardNode[]
  edges: BoardEdge[]
  cards: boolean
  routes: Record<string, Pt[]>
  pan: { x: number; y: number }
  z: number
  canvas: HTMLCanvasElement | null
  dpr: number
  nodeById(id: string): BoardNode | undefined
  center(n: BoardNode): { x: number; y: number }
}

interface Path { pts: Pt[]; segs: number[]; len: number }
interface Dot {
  type: TrafficType
  async: boolean
  /** a call out to a 3rd-party API, beside the request (it ends there); `fails` = the API didn't answer it */
  side?: 'ok' | 'fails'
  from: { x: number; y: number }
  to: { x: number; y: number }
  toId: string
  parentId: string
  t: number
  path: Path | null
  /** the path segment the dot is on, and the path length before it (t only grows, so we never rescan) */
  k: number
  before: number
  speed: number
  wait: number
  jit: { x: number; y: number }
}
interface Ring { x: number; y: number; color: string; life: number; max: number; r: number; w: number }
interface Request { type: TrafficType; parent: string | null; async: boolean; side?: 'ok' | 'fails' }

function readColors(): Colors {
  const cs = getComputedStyle(document.documentElement)
  const c = {} as Colors
  const v = (name: string) => 'hsl(' + cs.getPropertyValue(name).trim() + ')'
  ;(Object.keys(TRAFFIC_COLOR_VAR) as TrafficType[]).forEach((t) => (c[t] = v(TRAFFIC_COLOR_VAR[t])))
  c.fail = v(RING_COLOR_VAR.fail)
  c.hit = v(RING_COLOR_VAR.hit)
  return c
}

function sheet(px: number) {
  const cv = document.createElement('canvas')
  cv.width = cv.height = Math.max(2, Math.ceil(px))
  return { cv, g: cv.getContext('2d')! }
}
/** A request dot at device scale `k` (device px per world px): soft halo, colored body, dark outline, small shine. */
function paintDot(color: string, k: number): HTMLCanvasElement {
  const { cv, g } = sheet(HALO * 2 * k)
  g.scale(k, k)
  const c = HALO
  g.fillStyle = color
  g.globalAlpha = 0.25
  g.beginPath(); g.arc(c, c, HALO - 0.3, 0, TAU); g.fill()
  g.globalAlpha = 1
  g.beginPath(); g.arc(c, c, BODY, 0, TAU); g.fill()
  g.lineWidth = 1.4
  g.strokeStyle = 'hsl(0 0% 6%)'
  g.stroke()
  g.fillStyle = 'rgba(255,255,255,.6)'
  g.beginPath(); g.arc(c - 1.5, c - 1.6, 1.2, 0, TAU); g.fill()
  return cv
}

export class LiveTraffic {
  /** the scenario being animated (null = no live traffic; ripples still play) */
  an: Analysis | null = null
  stats = { done: 0, failed: 0 }
  private host: TrafficHost
  private dots: Dot[] = []
  private rings: Ring[] = []
  private colors: Colors | null = null
  private sprites = new Map<string, HTMLCanvasElement>()
  private raf = 0
  private timer: ReturnType<typeof setTimeout> | 0 = 0
  /** inside frame(): a kick() from a ring the frame itself starts must not open a second loop */
  private drawing = false
  private last = 0
  private acc = 0
  private destroyed = false
  /* adaptive quality: q scales the dot budget and picks the frame rate */
  private q = 1
  private ema = 1000 / 60
  private judged = 0
  private good = 0

  constructor(host: TrafficHost) {
    this.host = host
  }

  start(an: Analysis) {
    this.an = an
    this.stats = { done: 0, failed: 0 }
    this.colors = readColors()
    this.sprites.clear() // the theme may have changed since the last run
    this.kick()
  }
  stop() {
    this.an = null
    this.dots = []
  }
  /** A ring at (x, y); n (how many particles it used to be) sets its size, `bold` draws it thicker (cache hits). */
  burst(x: number, y: number, color: string, n: number, bold = false) {
    // canvas can't read CSS variables: callers outside the animation pass 'hsl(var(--destructive))'
    if (color.includes('var(')) color = this.cols().fail
    if (this.rings.length >= MAX_RINGS) this.rings.shift()
    const max = n > 12 ? 0.9 : 0.45
    this.rings.push({ x, y, color, life: max, max, r: Math.min(90, 10 + n * 2), w: bold ? 3 : 2 })
    this.kick()
  }
  /** Draw a frame soon (the view moved, or something started). */
  kick() {
    // One loop only. The old code let a burst during a frame start a second loop, and every frame under load did it
    // again, so the loops doubled until the page spent ~95% of each second redrawing (350 redraws per frame at 10 s).
    if (!this.raf && !this.timer && !this.drawing && !this.destroyed) {
      this.last = performance.now()
      this.next()
    }
  }
  destroy() {
    cancelAnimationFrame(this.raf)
    clearTimeout(this.timer)
    this.raf = 0
    this.timer = 0
    this.destroyed = true
  }

  private cols() {
    return this.colors || (this.colors = readColors())
  }
  /** The dot sprite for a color at device scale k (quantized, so zooming only paints a handful of sizes). */
  private dotSprite(color: string, k: number, small: boolean) {
    const key = color + '|' + k + (small ? '|s' : '')
    let s = this.sprites.get(key)
    if (!s) {
      if (this.sprites.size > 96) this.sprites.clear()
      this.sprites.set(key, (s = paintDot(color, small ? k * 0.75 : k)))
    }
    return s
  }


  private spawn() {
    const tr = this.an!.traffic
    const users = tr.static + tr.read + tr.write + tr.upload
    // Schedulers send background work too (a cron run shows as a stream of dots out of it)
    const crons = this.an!.cronRate ? this.host.nodes.filter((n) => !n.visualOnly && (registry.comp[n.type]?.base || n.type) === 'cron') : []
    const cronTotal = crons.length * (this.an!.cronRate || 0)
    const total = users + cronTotal
    if (total <= 0) return
    if (Math.random() * total >= users) {
      const c = crons[Math.floor(Math.random() * crons.length)]
      if (!this.an!.dead.has(c.id)) this.arrive({ type: 'write', parent: null, async: true }, c.id)
      return
    }
    let r = Math.random() * users, type: TrafficType = 'read'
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
    const col = this.cols()
    // a 3rd-party call reached the API: it ends here (the request itself went on, or failed, at the caller)
    if (d.side) {
      if (d.side === 'fails') this.burst(c.x, c.y, col.fail, 6)
      else this.burst(c.x, c.y, col[d.type], 3)
      return
    }
    if (!d.async && Math.random() > (an.nsurv[id] == null ? 1 : an.nsurv[id])) {
      this.burst(c.x, c.y, col.fail, 6)
      this.stats.failed++
      if (Math.random() < 0.15) sfx('drip')
      return
    }
    // an App / Worker calls every 3rd-party API it is linked to on each request (core/engine.ts): a dot goes out to
    // each; when one doesn't answer, the request fails here
    if (d.type !== 'static' && CALLS_EXTERNAL.has(this.baseOf(n))) {
      let lost = false
      for (const x of this.externalsOf(id, d.type, d.async)) {
        const fails = Math.random() > (an.nsurv[x] == null ? 1 : an.nsurv[x])
        this.send({ ...d, side: fails ? 'fails' : 'ok' }, id, x)
        if (fails) lost = true
      }
      if (lost) {
        if (!d.async) { this.stats.failed++; if (Math.random() < 0.15) sfx('drip') }
        return
      }
    }
    const acts = an.resolve(n, d.type, d.parent, d.async)
    let r = Math.random(), s = 0, a = acts[acts.length - 1]
    for (const x of acts) { s += x.f; if (r <= s) { a = x; break } }
    if (a.act === 'fail') {
      if (!d.async) { this.burst(c.x, c.y, col.fail, 6); this.stats.failed++ }
      return
    }
    if (a.act === 'finish') {
      if (!d.async) {
        if (a.hit) this.burst(c.x, c.y, col.hit, 5, true)
        else this.burst(c.x, c.y, col[d.type], 3)
        this.stats.done++
        if (Math.random() < 0.08) sfx('tick')
      }
      if (a.async && !d.async) a.async.forEach((wid) => this.arrive({ type: a.asyncType || 'upload', parent: id, async: true }, wid))
      return
    }
    this.send(d, id, a.to)
  }

  /** The base type a component behaves like (a custom component follows its `base`). */
  private baseOf(n: BoardNode) {
    return registry.comp[n.type]?.base || n.type
  }

  /** The 3rd-party APIs a component is linked to (simulated ones only: not «رسم بس», not down for good). */
  private externalsOf(id: string, type: TrafficType, background: boolean): string[] {
    const out: string[] = []
    for (const e of this.host.edges) {
      if (e.from !== id) continue
      // an arrow that carries only other kinds of request (C2) is not called for this one
      if (e.carries && e.carries !== 'all' && (e.carries === 'async' ? !background : e.carries !== type)) continue
      const t = this.host.nodeById(e.to)
      if (t && !t.visualOnly && this.baseOf(t) === 'thirdparty') out.push(t.id)
    }
    return out
  }

  /** Put a dot on the arrow `id` → `toId`: it rides the drawn route and arrives at `toId`. */
  private send(d: Request, id: string, toId: string) {
    const an = this.an!
    const h = this.host
    const n = h.nodeById(id), to = h.nodeById(toId)
    if (!n || !to) return
    const c = h.center(n)
    const u = an.util[id] || 0
    const wait = u > 1.02 && n.type !== 'client' ? Math.min(1.4, (u - 1) * 1.2) * Math.random() : 0
    const cb = h.center(to)
    // card mode: ride the drawn route (port to arrow tip) instead of a straight line between centers
    const pts = h.cards ? h.routes[id + '>' + toId] : undefined
    let path: Path | null = null, dist = Math.hypot(cb.x - c.x, cb.y - c.y)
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
      type: d.type, async: d.async, side: d.side, from: c, to: cb, toId, parentId: id, t: 0, path, k: 0, before: 0,
      speed: (220 + Math.random() * 60) / Math.max(40, dist), wait, jit: { x: (Math.random() - 0.5) * 30, y: (Math.random() - 0.5) * 30 },
    })
  }

  /** Watch the real frame interval once a second: fall back when the machine can't keep up, climb back when it can. */
  private adapt(now: number, interval: number) {
    this.ema += (interval - this.ema) * 0.1
    if (now - this.judged < 1000) return
    this.judged = now
    const target = this.q < 0.6 ? 1000 / 30 : 1000 / 60
    if (this.ema > target * 1.35) {
      this.q = Math.max(MIN_Q, this.q * 0.75)
      this.good = 0
    } else if (this.ema < target * 1.12 && this.q < 1 && ++this.good >= 3) {
      this.q = Math.min(1, this.q + 0.1)
      this.good = 0
    }
  }

  private next() {
    this.raf = requestAnimationFrame(() => this.frame())
  }

  private frame() {
    this.raf = 0
    const h = this.host
    const cv = h.canvas
    if (this.destroyed || !cv) return
    // never more than 60 fps (30 at low quality): a 120 Hz screen must not double the work. Too early: sleep on a
    // timer until the next allowed frame instead of waking on every vsync.
    const now = performance.now()
    const minGap = (this.q < 0.6 ? 1000 / 30 : 1000 / 60) - 2
    if (now - this.last < minGap) {
      this.timer = setTimeout(() => {
        this.timer = 0
        if (!this.destroyed) this.next()
      }, minGap - (now - this.last))
      return
    }
    const interval = now - this.last
    const dt = Math.min(0.05, Math.max(0, interval / 1000))
    this.drawing = true
    try {
      this.draw(cv, now, interval, dt)
    } finally {
      this.drawing = false
    }
    if (this.an || this.dots.length || this.rings.length) this.next()
  }

  private draw(cv: HTMLCanvasElement, now: number, interval: number, dt: number) {
    const h = this.host
    this.last = now
    if (this.an) this.adapt(now, interval)
    const ctx = cv.getContext('2d')
    if (!ctx) return
    const dpr = h.dpr || 1
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, cv.width, cv.height)
    const cap = Math.round(MAX_DOTS * this.q)
    if (this.an) {
      const tr = this.an.traffic
      const total = tr.static + tr.read + tr.write + tr.upload
      const rate = total > 0 ? clamp(4 + 3.4 * Math.sqrt(total), 0, 70) * this.q : 0
      this.acc += rate * dt
      while (this.acc >= 1 && this.dots.length < cap) { this.acc -= 1; this.spawn() }
      if (this.acc > 5) this.acc = 0
    }
    const col = this.cols()
    // rings under the dots, in world space: one arc each, growing (ease-out) and fading
    if (this.rings.length) {
      ctx.setTransform(dpr * h.z, 0, 0, dpr * h.z, h.pan.x * dpr, h.pan.y * dpr)
      let w = 0
      for (const p of this.rings) {
        p.life -= dt
        if (p.life <= 0) continue
        const k = 1 - p.life / p.max
        const rr = 4 + p.r * (1 - (1 - k) * (1 - k))
        ctx.globalAlpha = 0.85 * (1 - k)
        ctx.strokeStyle = p.color
        ctx.lineWidth = p.w
        ctx.beginPath()
        ctx.arc(p.x, p.y, rr, 0, TAU)
        ctx.stroke()
        this.rings[w++] = p
      }
      this.rings.length = w
      ctx.globalAlpha = 1
      ctx.setTransform(1, 0, 0, 1, 0, 0)
    }
    // dots in device pixels: world -> view (pan, zoom) -> canvas (dpr), at whole pixels so drawImage never resamples
    const sk = Math.round(dpr * h.z * 8) / 8
    const view = { k: dpr * h.z, x: h.pan.x * dpr, y: h.pan.y * dpr, sk }
    // compact in place (no new array per frame); arrive() may push new dots while we walk, the loop picks them up
    let w = 0
    const dots = this.dots
    for (let i = 0; i < dots.length; i++) {
      const d = dots[i]
      if (d.wait > 0) {
        d.wait -= dt
      } else {
        d.t += d.speed * dt
        if (d.t >= 1) {
          if (this.an) this.arrive({ type: d.type, parent: d.parentId, async: d.async, side: d.side }, d.toId)
          continue
        }
      }
      dots[w++] = d
      this.drawDot(ctx, d, col, view)
    }
    dots.length = w
  }

  private drawDot(ctx: CanvasRenderingContext2D, d: Dot, col: Colors, v: { k: number; x: number; y: number; sk: number }) {
    let x: number, y: number
    if (d.wait > 0) {
      // queued at an overloaded component: parked around it
      x = d.from.x + d.jit.x
      y = d.from.y + d.jit.y + 10
    } else if (d.path) {
      const p = d.path
      const at = d.t * p.len
      while (d.k < p.segs.length - 1 && at - d.before > p.segs[d.k]) { d.before += p.segs[d.k]; d.k++ }
      const a = p.pts[d.k], b = p.pts[d.k + 1], sl = p.segs[d.k]
      const f = sl ? Math.min(1, (at - d.before) / sl) : 1
      x = a[0] + (b[0] - a[0]) * f
      y = a[1] + (b[1] - a[1]) * f
    } else {
      x = d.from.x + (d.to.x - d.from.x) * d.t
      y = d.from.y + (d.to.y - d.from.y) * d.t
    }
    const s = this.dotSprite(col[d.type], v.sk, d.async)
    ctx.drawImage(s, Math.round(x * v.k + v.x - s.width / 2), Math.round(y * v.k + v.y - s.height / 2))
  }
}
