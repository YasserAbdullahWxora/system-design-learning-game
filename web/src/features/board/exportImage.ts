/*
 * Export the board as a picture: SVG, PNG or PDF, the way it looks on screen.
 *
 * The same idea as tldraw's export: one SVG is the source of truth, and PNG / PDF are made from it.
 *   - SVG: we walk the board's live DOM (cards, frames, notes, arrows, their words) and write each box, line and
 *     line of text as real SVG (rect / path / text, no <foreignObject>), at the exact place the browser laid it
 *     out. So the routes, the icons, the wrapping and the RTL text match the board, and the file opens in Figma,
 *     Illustrator, Inkscape or any browser. The fonts the board uses (Cairo, Space Grotesk) are embedded.
 *   - PNG: that SVG drawn on a <canvas> at 2× (no library needed: the browser renders it).
 *   - PDF: jsPDF (loaded only when asked) with the 3× picture on one page the size of the design. A raster page on
 *     purpose: PDF libraries can't shape Arabic text, the browser can.
 *
 *   const svg = await boardToSVG(board)          // string
 *   const png = await svgToPNG(svg)              // Blob
 *   const pdf = await svgToPDF(svg, 'My board')  // Blob
 */
import { PAGE_H, PAGE_W, docPages } from './exportDoc'
import type { DocSection } from '@/core'

/** The bits of the board's UI that are never part of the picture (handles, buttons, hit areas, the marquee…). */
const SKIP = ['del', 'port', 'nrz', 'rz', 'rb', 'pin', 'eend', 'eside', 'edge-hit', 'edge-bend', 'temp', 'drawing', 'marquee', 'hud', 'empty-hint']
const PAD = 40
const SVG_NS = 'http://www.w3.org/2000/svg'

type Box = { x: number; y: number; w: number; h: number }
function intersect(a: Box, b: Box): Box {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y)
  return { x, y, w: Math.max(0, Math.min(a.x + a.w, b.x + b.w) - x), h: Math.max(0, Math.min(a.y + a.h, b.y + b.h) - y) }
}
const r1 = (n: number) => Math.round(n * 10) / 10
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const attr = (name: string, v: string | number | undefined | null) => (v === undefined || v === null || v === '' ? '' : ` ${name}="${esc(String(v))}"`)
const transparent = (c: string) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)
const skipped = (el: Element) => SKIP.some((c) => el.classList.contains(c))
const RTL_CH = /[֐-ࣿיִ-﷿ﹰ-﻿]/
const STRONG = /[A-Za-zÀ-ɏ֐-ࣿיִ-﷿ﹰ-﻿]/

/** Split a CSS list on its top-level commas (not the ones inside rgb(…)). */
function splitTop(s: string): string[] {
  const out: string[] = []
  let depth = 0, cur = ''
  for (const ch of s) {
    if (ch === '(') depth++
    if (ch === ')') depth--
    if (ch === ',' && !depth) { out.push(cur.trim()); cur = '' } else cur += ch
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

/** "rgb(0, 0, 0) 0px 4px 0px 0px" → its color and numbers (inset shadows are left out). */
function shadows(v: string) {
  if (!v || v === 'none') return []
  return splitTop(v).flatMap((s) => {
    if (/\binset\b/.test(s)) return []
    const color = s.match(/(rgba?|hsla?)\([^)]*\)|#[0-9a-f]+/i)?.[0] || 'rgb(0, 0, 0)'
    const [x = 0, y = 0, blur = 0, spread = 0] = (s.replace(color, '').match(/-?[\d.]+px/g) || []).map(parseFloat)
    return [{ color, x, y, blur, spread }]
  })
}

/** A border radius in px for a box of this size ("50%" works too). */
function radius(v: string, b: Box) {
  const first = v.split(' ')[0] || '0'
  const r = first.endsWith('%') ? (parseFloat(first) / 100) * Math.min(b.w, b.h) : parseFloat(first) || 0
  return Math.min(r, b.w / 2, b.h / 2)
}

/** The writing direction of a line: the first strong letter decides (like dir="auto"), else the element's. */
function lineDir(text: string, fallback: string) {
  const m = text.match(STRONG)
  return m ? (RTL_CH.test(m[0]) ? 'rtl' : 'ltr') : fallback
}

let measure: CanvasRenderingContext2D | null = null
/** How far the baseline sits from the top of a text box, as a share of its height, for this font. */
function ascentShare(cs: CSSStyleDeclaration) {
  measure ??= document.createElement('canvas').getContext('2d')
  if (!measure) return 0.8
  measure.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
  const m = measure.measureText('Hgال')
  const a = m.fontBoundingBoxAscent, d = m.fontBoundingBoxDescent
  return a && d ? a / (a + d) : 0.8
}

/** Walks the board and writes SVG. Every position is in board ("world") units, whatever the zoom. */
class Writer {
  out: string[] = []
  defs: string[] = []
  bounds: Box | null = null
  /** every character that ends up in the picture, per font family (to embed only the font files it needs) */
  used = new Map<string, { weights: Set<number>; chars: Set<string> }>()
  private ids = 0
  private filters = new Map<string, string>()
  private markers = new Map<string, string>()
  private origin: { x: number; y: number }
  private scale: number
  /** the box that hides overflow around what is being written now (text past it is cut, with … if CSS says so) */
  private clip: { box: Box; ellipsis: boolean } | null = null

  constructor(world: HTMLElement) {
    const r = world.getBoundingClientRect()
    this.origin = { x: r.left, y: r.top }
    // the world is scaled by the zoom (and maybe mid-glide): measure the real factor
    this.scale = world.offsetWidth ? r.width / world.offsetWidth : 1
  }

  /** A screen rect in world units. */
  box(r: DOMRect | { left: number; top: number; width: number; height: number }): Box {
    const s = this.scale
    return { x: (r.left - this.origin.x) / s, y: (r.top - this.origin.y) / s, w: r.width / s, h: r.height / s }
  }
  grow(b: Box) {
    if (b.w <= 0 && b.h <= 0) return
    if (!this.bounds) return void (this.bounds = { ...b })
    const x = Math.min(this.bounds.x, b.x), y = Math.min(this.bounds.y, b.y)
    this.bounds = { x, y, w: Math.max(this.bounds.x + this.bounds.w, b.x + b.w) - x, h: Math.max(this.bounds.y + this.bounds.h, b.y + b.h) - y }
  }
  id(p: string) { return p + ++this.ids }

  blurFilter(sd: number) {
    const k = String(r1(sd))
    if (!this.filters.has('b' + k)) {
      const id = this.id('blur')
      this.defs.push(`<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${k}"/></filter>`)
      this.filters.set('b' + k, id)
    }
    return this.filters.get('b' + k)!
  }
  grayFilter(amount: number) {
    const k = String(r1(1 - amount))
    if (!this.filters.has('g' + k)) {
      const id = this.id('gray')
      this.defs.push(`<filter id="${id}"><feColorMatrix type="saturate" values="${k}"/></filter>`)
      this.filters.set('g' + k, id)
    }
    return this.filters.get('g' + k)!
  }
  arrowMarker(color: string) {
    if (!this.markers.has(color)) {
      const id = this.id('ah')
      this.defs.push(`<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${esc(color)}"/></marker>`)
      this.markers.set(color, id)
    }
    return this.markers.get(color)!
  }

  /* ---------- HTML ---------- */

  element(el: HTMLElement) {
    if (skipped(el)) return
    const cs = getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden') return
    const b = this.box(el.getBoundingClientRect())

    const opacity = parseFloat(cs.opacity)
    const gray = cs.filter.match(/grayscale\(([\d.]+)\)/)
    const g = (opacity < 1 ? attr('opacity', r1(opacity * 100) / 100) : '') + (gray ? attr('filter', `url(#${this.grayFilter(parseFloat(gray[1]))})`) : '')
    const cls = el.classList.contains('node') ? 'sd-node' : el.classList.contains('srect') ? 'sd-frame' : el.classList.contains('snote') ? 'sd-note' : el.classList.contains('elab') ? 'sd-label' : el.classList.contains('anno') ? 'sd-anno' : ''
    const open = g || cls
    if (open) this.out.push(`<g${attr('class', cls)}${g}>`)

    this.paintBox(cs, b)
    this.pseudo(el, cs, b)

    // children: clipped to this box when it hides its overflow (a long name ends at the card's edge)
    const clip = cs.overflow !== 'visible' && el.childNodes.length
    const outer = this.clip
    if (clip) {
      const id = this.id('clip')
      const bt = parseFloat(cs.borderTopWidth) || 0, bl = parseFloat(cs.borderLeftWidth) || 0
      const cb = { x: b.x + bl, y: b.y + bt, w: Math.max(0, b.w - bl * 2), h: Math.max(0, b.h - bt * 2) }
      this.defs.push(`<clipPath id="${id}"><rect x="${r1(cb.x)}" y="${r1(cb.y)}" width="${r1(cb.w)}" height="${r1(cb.h)}"/></clipPath>`)
      this.out.push(`<g clip-path="url(#${id})">`)
      this.clip = { box: outer ? intersect(outer.box, cb) : cb, ellipsis: cs.textOverflow === 'ellipsis' }
    }
    for (const c of el.childNodes) {
      if (c.nodeType === Node.TEXT_NODE) this.text(c as Text, el, cs)
      else if (c instanceof SVGSVGElement) this.icon(c, getComputedStyle(c))
      else if (c instanceof HTMLElement) this.element(c)
    }
    this.clip = outer
    if (clip) this.out.push(`</g>`)
    if (open) this.out.push(`</g>`)
  }

  /** Shadow(s), background and border of one box. */
  paintBox(cs: CSSStyleDeclaration, b: Box) {
    if (b.w <= 0 || b.h <= 0) return
    const rx = radius(cs.borderTopLeftRadius, b)
    const rr = (x: Box, r: number) => `x="${r1(x.x)}" y="${r1(x.y)}" width="${r1(x.w)}" height="${r1(x.h)}"${r ? ` rx="${r1(r)}"` : ''}`
    for (const s of shadows(cs.boxShadow).reverse()) {
      const sb = { x: b.x + s.x - s.spread, y: b.y + s.y - s.spread, w: b.w + s.spread * 2, h: b.h + s.spread * 2 }
      const f = s.blur ? attr('filter', `url(#${this.blurFilter(s.blur / 2)})`) : ''
      this.out.push(`<rect ${rr(sb, rx ? rx + s.spread : 0)} fill="${esc(s.color)}"${f}/>`)
      this.grow({ ...sb, w: sb.w + s.blur, h: sb.h + s.blur })
    }
    if (!transparent(cs.backgroundColor)) this.out.push(`<rect ${rr(b, rx)} fill="${esc(cs.backgroundColor)}"/>`)

    const sides = (['Top', 'Right', 'Bottom', 'Left'] as const).map((s) => ({
      w: cs[`border${s}Style`] === 'none' ? 0 : parseFloat(cs[`border${s}Width`]) || 0,
      color: cs[`border${s}Color`],
      style: cs[`border${s}Style`],
    }))
    const dash = (w: number, style: string) => (style === 'dashed' ? attr('stroke-dasharray', `${r1(w * 4)} ${r1(w * 3)}`) : style === 'dotted' ? attr('stroke-dasharray', `0 ${r1(w * 2)}`) + ' stroke-linecap="round"' : '')
    const same = sides.every((s) => s.w === sides[0].w && s.color === sides[0].color && s.style === sides[0].style)
    if (same && sides[0].w && !transparent(sides[0].color)) {
      const w = sides[0].w
      const inner = { x: b.x + w / 2, y: b.y + w / 2, w: b.w - w, h: b.h - w }
      this.out.push(`<rect ${rr(inner, Math.max(0, rx - w / 2))} fill="none" stroke="${esc(sides[0].color)}" stroke-width="${r1(w)}"${dash(w, sides[0].style)}/>`)
    } else if (!same) {
      const [t, r, bo, l] = sides
      const line = (s: typeof t, x1: number, y1: number, x2: number, y2: number) =>
        s.w && !transparent(s.color) && this.out.push(`<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke="${esc(s.color)}" stroke-width="${r1(s.w)}"${dash(s.w, s.style)}/>`)
      line(t, b.x, b.y + t.w / 2, b.x + b.w, b.y + t.w / 2)
      line(bo, b.x, b.y + b.h - bo.w / 2, b.x + b.w, b.y + b.h - bo.w / 2)
      line(l, b.x + l.w / 2, b.y, b.x + l.w / 2, b.y + b.h)
      line(r, b.x + b.w - r.w / 2, b.y, b.x + b.w - r.w / 2, b.y + b.h)
    }
    this.grow(b)
  }

  /** A ::before dot that leads a flex row (the colored dot on an arrow's word). */
  pseudo(el: HTMLElement, cs: CSSStyleDeclaration, b: Box) {
    if (!cs.display.includes('flex')) return
    const p = getComputedStyle(el, '::before')
    if (p.content === 'none' || p.content === 'normal' || p.position !== 'static' || p.display === 'none') return
    const w = parseFloat(p.width), h = parseFloat(p.height)
    if (!w || !h || transparent(p.backgroundColor)) return
    const x = b.x + (parseFloat(cs.borderLeftWidth) || 0) + (parseFloat(cs.paddingLeft) || 0)
    const y = b.y + (b.h - h) / 2
    this.out.push(`<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${r1(radius(p.borderTopLeftRadius, { x, y, w, h }))}" fill="${esc(p.backgroundColor)}"/>`)
  }

  /** A text node, line by line exactly where the browser broke and placed it. */
  text(t: Text, parent: HTMLElement, cs: CSSStyleDeclaration) {
    const data = t.data
    if (!data.trim()) return
    const range = document.createRange()
    type Word = { end: number; box: Box }
    type Line = { start: number; end: number; box: Box; words: Word[] }
    const lines: Line[] = []
    for (const m of data.matchAll(/\S+/g)) {
      range.setStart(t, m.index!)
      range.setEnd(t, m.index! + m[0].length)
      const rects = [...range.getClientRects()].filter((r) => r.width > 0)
      if (!rects.length) continue
      // a word the bidi order splits in two (Arabic next to «) has two boxes on one line: take them all
      const end = m.index! + m[0].length
      for (const r of rects) {
        const wb = this.box(r)
        const last = lines[lines.length - 1]
        // same line when the word's middle sits inside the current line's height
        if (last && Math.abs(wb.y + wb.h / 2 - (last.box.y + last.box.h / 2)) < wb.h / 2) {
          last.end = end
          if (r === rects[0]) last.words.push({ end, box: wb })
          const x = Math.min(last.box.x, wb.x)
          last.box = { x, y: Math.min(last.box.y, wb.y), w: Math.max(last.box.x + last.box.w, wb.x + wb.w) - x, h: Math.max(last.box.h, wb.h) }
        } else if (r === rects[0]) lines.push({ start: m.index!, end, box: wb, words: [{ end, box: wb }] })
      }
    }
    if (!lines.length) return

    const upper = cs.textTransform === 'uppercase'
    const fam = cs.fontFamily, weight = parseInt(cs.fontWeight) || 400
    const share = ascentShare(cs)
    const ls = cs.letterSpacing !== 'normal' ? parseFloat(cs.letterSpacing) : 0
    const align = cs.textAlign
    // the paragraph's direction: dir="auto" text goes by its first letter, other text by its box
    const para = parent.getAttribute('dir') === 'auto' || cs.unicodeBidi === 'plaintext' ? lineDir(data, cs.direction) : cs.direction
    const font = `font-family="${esc(fam)}" font-size="${r1(parseFloat(cs.fontSize))}" font-weight="${weight}"${cs.fontStyle !== 'normal' ? attr('font-style', cs.fontStyle) : ''}${ls ? attr('letter-spacing', r1(ls)) : ''}`
    const fill = attr('fill', cs.color)
    const u = this.used.get(fam) || { weights: new Set<number>(), chars: new Set<string>() }
    u.weights.add(weight)
    this.used.set(fam, u)
    const put = (str: string, box: Box, dir: string, side: 'left' | 'right' | 'mid') => {
      const x = side === 'mid' ? box.x + box.w / 2 : side === 'right' ? box.x + box.w : box.x
      const anchor = side === 'mid' ? 'middle' : (side === 'right') === (dir === 'rtl') ? 'start' : 'end'
      this.out.push(
        `<text x="${r1(x)}" y="${r1(box.y + box.h * share)}" ${font}${fill}${anchor !== 'start' ? attr('text-anchor', anchor) : ''}${dir === 'rtl' ? ' direction="rtl" unicode-bidi="embed"' : ''}>${esc(str)}</text>`,
      )
      for (const ch of str) u.chars.add(ch)
    }
    const up = (x: string) => (upper ? x.toUpperCase() : x)

    const c = this.clip?.box
    for (const ln of lines) {
      let raw = data.slice(ln.start, ln.end), box = ln.box
      if (c) {
        // hidden by a box that clips its overflow: left out (it must not grow the picture either)
        if (box.x >= c.x + c.w || box.x + box.w <= c.x || box.y >= c.y + c.h || box.y + box.h <= c.y) continue
        if (box.x + box.w > c.x + c.w + 0.5 || box.x < c.x - 0.5) {
          // cut where the board cuts it: the words that fit, then … when the CSS says text-overflow: ellipsis
          const room = this.clip!.ellipsis ? parseFloat(cs.fontSize) * 0.9 : 0
          let last = -1
          for (const w of ln.words) {
            if (w.box.x < c.x - 0.5 || w.box.x + w.box.w > c.x + c.w - room + 0.5) break
            last = w.end
          }
          raw = (last > 0 ? data.slice(ln.start, last) : '') + (this.clip!.ellipsis ? '…' : '')
          box = intersect(box, c)
          if (!raw.trim()) continue
        }
      }
      const s = up(raw.replace(/\s+/g, ' '))
      const hasR = RTL_CH.test(s), hasL = /[A-Za-z0-9]/.test(s)
      // one <text> per line (stays one editable line in Figma). A line with no Arabic reads left to right even in
      // an RTL box: the browser resolves "(+ outbox)" over the whole paragraph, and a line cut in two must not flip
      // it. A mixed line takes its paragraph's direction, like the browser.
      const dir = hasR && !hasL ? 'rtl' : hasL && !hasR ? 'ltr' : para
      // anchored on the side it is aligned to, so a slightly different font width never pushes it off its box
      const right = align === 'right' || (align === 'end' && cs.direction === 'ltr') || ((align === 'start' || align === 'end') && dir === 'rtl')
      put(s, box, dir, align === 'center' ? 'mid' : right ? 'right' : 'left')
      this.grow(box)
    }
  }

  /** An inline SVG icon (the card's tile): copied as is, sized and colored like on screen. */
  icon(svg: SVGSVGElement, cs: CSSStyleDeclaration) {
    if (cs.display === 'none') return
    const b = this.box(svg.getBoundingClientRect())
    if (!b.w || !b.h) return
    const c = svg.cloneNode(true) as SVGSVGElement
    c.removeAttribute('class')
    c.removeAttribute('style')
    c.setAttribute('x', String(r1(b.x)))
    c.setAttribute('y', String(r1(b.y)))
    c.setAttribute('width', String(r1(b.w)))
    c.setAttribute('height', String(r1(b.h)))
    c.setAttribute('color', cs.color)
    if (!c.getAttribute('viewBox')) c.setAttribute('viewBox', `0 0 ${svg.width.baseVal.value || b.w} ${svg.height.baseVal.value || b.h}`)
    this.out.push(new XMLSerializer().serializeToString(c).replace(/ xmlns="[^"]*"/, ''))
  }

  /* ---------- the arrows (already SVG on the board) ---------- */

  edges(svg: SVGSVGElement) {
    const base = this.box(svg.getBoundingClientRect())
    this.out.push(`<g class="sd-edges" transform="translate(${r1(base.x)} ${r1(base.y)})">`)
    const walk = (el: Element) => {
      for (const c of el.children) {
        if (skipped(c) || c.tagName === 'defs' || c.tagName === 'title') continue
        const cs = getComputedStyle(c)
        if (cs.display === 'none' || cs.visibility === 'hidden') continue
        const op = parseFloat(cs.opacity) < 1 ? attr('opacity', r1(parseFloat(cs.opacity) * 100) / 100) : ''
        if (c.tagName === 'g') {
          this.out.push(`<g${op}>`)
          walk(c)
          this.out.push(`</g>`)
          continue
        }
        if (!['path', 'line', 'polyline', 'polygon', 'rect', 'circle', 'ellipse'].includes(c.tagName)) continue
        const geo = ['d', 'x', 'y', 'width', 'height', 'rx', 'ry', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'points'].map((a) => attr(a, c.getAttribute(a))).join('')
        const stroke = transparent(cs.stroke) || cs.stroke === 'none' ? ' stroke="none"' : attr('stroke', cs.stroke) + attr('stroke-width', r1(parseFloat(cs.strokeWidth)))
        const fill = transparent(cs.fill) || cs.fill === 'none' ? ' fill="none"' : attr('fill', cs.fill)
        const da = cs.strokeDasharray && cs.strokeDasharray !== 'none' ? attr('stroke-dasharray', cs.strokeDasharray.replace(/px/g, '').replace(/,/g, ' ')) : ''
        const join = cs.strokeLinejoin !== 'miter' ? attr('stroke-linejoin', cs.strokeLinejoin) : ''
        const cap = cs.strokeLinecap !== 'butt' ? attr('stroke-linecap', cs.strokeLinecap) : ''
        const me = c.getAttribute('marker-end') ? attr('marker-end', `url(#${this.arrowMarker(cs.stroke)})`) : ''
        const cls = c.classList.contains('edge-line') ? ' class="sd-edge"' : c.classList.contains('edge-head') ? ' class="sd-head"' : ''
        this.out.push(`<${c.tagName}${cls}${geo}${stroke}${fill}${da}${join}${cap}${op}${me}/>`)
        // a path's extent (its bounding box in the svg's own units, which are world units)
        try {
          const bb = (c as SVGGraphicsElement).getBBox()
          const sw = parseFloat(cs.strokeWidth) || 0
          this.grow({ x: base.x + bb.x - sw - 6, y: base.y + bb.y - sw - 6, w: bb.width + sw * 2 + 12, h: bb.height + sw * 2 + 12 })
        } catch { /* not rendered */ }
      }
    }
    walk(svg)
    this.out.push(`</g>`)
  }
}

/* ---------- fonts ---------- */

const fontCache = new Map<string, Promise<string>>()
const fetchDataUrl = (url: string) => {
  if (!fontCache.has(url)) {
    fontCache.set(
      url,
      fetch(url)
        .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
        .then((b) => new Promise<string>((res, rej) => {
          const fr = new FileReader()
          fr.onload = () => res(String(fr.result))
          fr.onerror = () => rej(fr.error)
          fr.readAsDataURL(b)
        })),
    )
  }
  return fontCache.get(url)!
}
const cssCache = new Map<string, Promise<string>>()

/** "U+0600-06FF, U+200C" → does any of these characters fall in it? */
function inRange(range: string | undefined, chars: Set<string>) {
  if (!range) return true
  const parts = range.split(',').map((p) => {
    const [a, b] = p.trim().replace(/^U\+/i, '').split('-')
    if (a.includes('?')) return [parseInt(a.replace(/\?/g, '0'), 16), parseInt(a.replace(/\?/g, 'F'), 16)]
    return [parseInt(a, 16), parseInt(b || a, 16)]
  })
  for (const ch of chars) {
    const cp = ch.codePointAt(0)!
    if (parts.some(([lo, hi]) => cp >= lo && cp <= hi)) return true
  }
  return false
}

/**
 * @font-face rules for the web fonts in the picture, with the font files inlined, so the SVG (and the PNG drawn
 * from it, where outside fonts never load) shows the board's fonts. Only the weights and the character ranges
 * the picture uses. A font that can't be fetched is left out: the picture falls back to a system font.
 */
async function embeddedFonts(used: Writer['used']): Promise<string> {
  const links = [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href*="fonts.googleapis.com"]')].map((l) => l.href)
  const out: string[] = []
  for (const href of links) {
    if (!cssCache.has(href)) cssCache.set(href, fetch(href).then((r) => (r.ok ? r.text() : '')).catch(() => ''))
    const css = await cssCache.get(href)!
    for (const face of css.match(/@font-face\s*{[^}]*}/g) || []) {
      const family = face.match(/font-family:\s*['"]?([^;'"]+)['"]?;/)?.[1]
      const weight = parseInt(face.match(/font-weight:\s*(\d+)/)?.[1] || '400')
      const url = face.match(/url\(([^)]+)\)/)?.[1]?.replace(/['"]/g, '')
      if (!family || !url) continue
      // the families the picture asked for (first match in each font-family list wins)
      const hits = [...used].filter(([fam]) => splitTop(fam).map((f) => f.replace(/['"]/g, ''))[0] === family)
      if (!hits.length) continue
      const chars = new Set<string>(), weights = new Set<number>()
      hits.forEach(([, u]) => { u.chars.forEach((c) => chars.add(c)); u.weights.forEach((w) => weights.add(w)) })
      // the nearest weight the browser would pick: keep a face when it is the closest one to a used weight
      const avail = [...new Set([...css.matchAll(new RegExp(`font-family:\\s*['"]?${family}['"]?;[^}]*font-weight:\\s*(\\d+)`, 'g'))].map((m) => parseInt(m[1])))]
      const want = [...weights].some((w) => avail.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a), avail[0]) === weight)
      if (!want || !inRange(face.match(/unicode-range:\s*([^;]+);/)?.[1], chars)) continue
      try {
        const data = await fetchDataUrl(url)
        out.push(face.replace(/url\([^)]+\)/, `url(${data})`).replace(/\s+/g, ' '))
      } catch { /* offline: no embedded font */ }
    }
  }
  return out.join('\n')
}

/* ---------- the board → SVG ---------- */

export interface ExportableBoard {
  el: HTMLElement
  world: HTMLElement | null
  setSelection(nodeIds: string[], stickyIds: string[]): void
  selectEdge?(key: string | null): void
}

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))

/** The board as it looks now (minus selection and handles), as a standalone SVG document. */
export async function boardToSVG(board: ExportableBoard, title = 'System design'): Promise<string> {
  const world = board.world
  if (!world) throw new Error('board not ready')
  // nothing selected in the picture: let the board draw itself clean first
  board.setSelection([], [])
  board.selectEdge?.(null)
  await frame()
  await frame()
  await document.fonts?.ready

  const w = new Writer(world)
  // paint order = the board's stacking: frames (z 0) under the arrows (z 1) under cards, notes and words
  const svg = world.querySelector<SVGSVGElement>(':scope > svg.edges')
  const layer = world.querySelector<HTMLElement>(':scope > .layer')
  const items: { z: number; i: number; run: () => void }[] = []
  if (svg) items.push({ z: parseInt(getComputedStyle(svg).zIndex) || 0, i: 0, run: () => w.edges(svg) })
  if (layer) {
    ;[...layer.children].forEach((c, i) => {
      if (!(c instanceof HTMLElement)) return
      const z = parseInt(getComputedStyle(c).zIndex)
      items.push({ z: Number.isFinite(z) ? z : 0, i: i + 1, run: () => w.element(c) })
    })
  }
  items.sort((a, b) => a.z - b.z || a.i - b.i).forEach((it) => it.run())

  const b = w.bounds || { x: 0, y: 0, w: 200, h: 100 }
  const x = Math.floor(b.x - PAD), y = Math.floor(b.y - PAD)
  const W = Math.ceil(b.w + PAD * 2), H = Math.ceil(b.h + PAD * 2)
  const bcs = getComputedStyle(board.el)
  const paper = transparent(bcs.backgroundColor) ? '#fbf7ec' : bcs.backgroundColor
  const fonts = await embeddedFonts(w.used)
  return [
    `<svg xmlns="${SVG_NS}" width="${W}" height="${H}" viewBox="${x} ${y} ${W} ${H}">`,
    `<title>${esc(title)}</title>`,
    `<defs>${fonts ? `<style>${fonts}</style>` : ''}${w.defs.join('')}</defs>`,
    `<rect x="${x}" y="${y}" width="${W}" height="${H}" fill="${esc(paper)}"/>`,
    ...w.out,
    `</svg>`,
  ].join('\n')
}

/* ---------- SVG → PNG / PDF ---------- */

const MAX_PIXELS = 36e6 // browsers refuse bigger canvases (Safari ~ 16k×16k area limits)

/** The SVG drawn on a canvas at `scale` (2× by default, less if the board is huge). */
export async function svgToCanvas(svg: string, scale = 2): Promise<HTMLCanvasElement> {
  const W = parseFloat(svg.match(/width="([\d.]+)"/)?.[1] || '0')
  const H = parseFloat(svg.match(/height="([\d.]+)"/)?.[1] || '0')
  const k = Math.min(scale, Math.sqrt(MAX_PIXELS / Math.max(1, W * H)))
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const img = new Image()
    img.decoding = 'sync'
    img.src = url
    await img.decode()
    // Safari decodes an SVG before its embedded fonts are ready: give them a moment
    if (/^((?!chrome|android).)*safari/i.test(navigator.userAgent)) await new Promise((r) => setTimeout(r, 250))
    const c = document.createElement('canvas')
    c.width = Math.round(W * k)
    c.height = Math.round(H * k)
    const ctx = c.getContext('2d')!
    ctx.drawImage(img, 0, 0, c.width, c.height)
    return c
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function svgToPNG(svg: string, scale = 2): Promise<Blob> {
  const c = await svgToCanvas(svg, scale)
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('PNG failed'))), 'image/png'))
}

/**
 * The PDF: page 1 is the design, the size of the design (1 board px = 0.75 pt, like a browser prints), the picture at
 * 3×. With `doc` (D2) the design doc follows on A4 pages: requirements, the simulation's numbers, the estimate.
 */
export async function svgToPDF(svg: string, title = 'System design', doc?: DocSection[]): Promise<Blob> {
  const [{ jsPDF }, c, extra] = await Promise.all([import('jspdf'), svgToCanvas(svg, 3), doc ? docPages(title, doc) : Promise.resolve([])])
  const W = parseFloat(svg.match(/width="([\d.]+)"/)?.[1] || '0') * 0.75
  const H = parseFloat(svg.match(/height="([\d.]+)"/)?.[1] || '0') * 0.75
  const pdf = new jsPDF({ orientation: W > H ? 'landscape' : 'portrait', unit: 'pt', format: [W, H], compress: true })
  pdf.setProperties({ title, creator: 'System Design Learning Game' })
  pdf.addImage(c, 'PNG', 0, 0, W, H, undefined, 'FAST')
  for (const p of extra) {
    pdf.addPage([PAGE_W, PAGE_H], 'portrait')
    pdf.addImage(p, 'PNG', 0, 0, PAGE_W, PAGE_H, undefined, 'FAST')
  }
  return pdf.output('blob')
}
