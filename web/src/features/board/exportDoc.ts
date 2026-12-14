/*
 * The design doc's pages (D2): the sections from core/designDoc.ts painted on A4 canvases, which svgToPDF adds after
 * the drawing. Painted with the browser's own text engine (canvas) so Arabic shapes and mixes with English right,
 * which jsPDF's built-in fonts cannot do. The text is a picture (not selectable), like the drawing.
 */
import type { DocSection } from '@/core'

/** A4 in points (the PDF's unit); the canvas is drawn at `K`× that. */
export const PAGE_W = 595
export const PAGE_H = 842
const K = 3
const M = 44 // margin
const INK = '#0d0d0d', MUTED = '#5c5c5c', GOOD = '#12754a', BAD = '#b3261e', PAPER = '#fbf7ec', RULE = '#0d0d0d'
const AR = "Cairo, 'Segoe UI', Tahoma, sans-serif"
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"

/** Lines of `text` that fit in `width` (pt) with the context's current font; a word longer than a line is cut. */
export function wrap(ctx: Pick<CanvasRenderingContext2D, 'measureText'>, text: string, width: number): string[] {
  const lines: string[] = []
  for (const para of text.split('\n')) {
    let line = ''
    for (let word of para.split(/\s+/).filter(Boolean)) {
      for (;;) {
        const t = line ? line + ' ' + word : word
        if (ctx.measureText(t).width <= width) { line = t; break }
        if (line) { lines.push(line); line = ''; continue }
        // one word wider than the line: cut it where it fits
        let n = word.length
        while (n > 1 && ctx.measureText(word.slice(0, n)).width > width) n--
        lines.push(word.slice(0, n))
        word = word.slice(n)
        if (!word) break
      }
    }
    lines.push(line)
  }
  return lines
}

/** The pages of the doc: a title block, then every section, flowing onto new pages as needed. */
export async function docPages(title: string, sections: DocSection[], date = new Date()): Promise<HTMLCanvasElement[]> {
  await Promise.all(['400 12px', '700 12px', '900 12px'].map((f) => document.fonts?.load(f + ' Cairo', 'اختبار abc').catch(() => [])))
  await document.fonts?.ready

  const pages: HTMLCanvasElement[] = []
  let ctx!: CanvasRenderingContext2D
  let y = 0
  const newPage = () => {
    const c = document.createElement('canvas')
    c.width = PAGE_W * K
    c.height = PAGE_H * K
    ctx = c.getContext('2d')!
    ctx.scale(K, K)
    ctx.fillStyle = PAPER
    ctx.fillRect(0, 0, PAGE_W, PAGE_H)
    ctx.textBaseline = 'alphabetic'
    pages.push(c)
    y = M
  }
  const font = (size: number, weight = 400, mono = false) => (ctx.font = `${weight} ${size}px ${mono ? MONO : AR}`)
  const room = (h: number) => { if (y + h > PAGE_H - M - 14) newPage() }
  /** Text on the right edge (Arabic) or left edge (Latin / math). Returns the lines it used. */
  const put = (text: string, o: { size: number; weight?: number; color?: string; ltr?: boolean; mono?: boolean; width?: number; gap?: number; x?: number }) => {
    font(o.size, o.weight, o.mono)
    ctx.fillStyle = o.color || INK
    ctx.direction = o.ltr ? 'ltr' : 'rtl'
    ctx.textAlign = o.ltr ? 'left' : 'right'
    const lh = o.size * 1.5
    const lines = wrap(ctx, text, o.width ?? PAGE_W - M * 2)
    for (const l of lines) {
      room(lh)
      font(o.size, o.weight, o.mono)
      ctx.fillStyle = o.color || INK
      ctx.direction = o.ltr ? 'ltr' : 'rtl'
      ctx.textAlign = o.ltr ? 'left' : 'right'
      ctx.fillText(l, o.x ?? (o.ltr ? M : PAGE_W - M), y + o.size)
      y += lh
    }
    y += o.gap ?? 0
    return lines.length
  }

  newPage()
  put(title, { size: 22, weight: 900, gap: 2 })
  put('Design doc · ' + date.toISOString().slice(0, 10), { size: 10, color: MUTED, ltr: true, gap: 10 })

  for (const s of sections) {
    room(60)
    y += 8
    put(s.title, { size: 14, weight: 900, gap: 1 })
    ctx.fillStyle = RULE
    ctx.fillRect(M, y, PAGE_W - M * 2, 1.5)
    y += 7
    if (s.intro) put(s.intro, { size: 10, color: MUTED, gap: 4 })
    for (const r of s.rows) {
      room(30)
      const top = y
      const valW = r.value ? Math.min(170, (font(11, 800), ctx.measureText(r.value).width) + 4) : 0
      // value on the left, label on the right, both starting on the same line
      if (r.value) {
        const save = y
        put(r.value, { size: 11, weight: 800, ltr: true, color: r.ok === undefined ? INK : r.ok ? GOOD : BAD, width: valW + 4 })
        y = save
      }
      const labelW = PAGE_W - M * 2 - (valW ? valW + 16 : 0)
      put(r.label, { size: 11, weight: 700, width: labelW })
      if (r.formula) put(r.formula, { size: 8, ltr: true, mono: true, color: MUTED })
      if (r.note) put(r.note, { size: 9, color: r.ok === false ? BAD : MUTED })
      y = Math.max(y, top + 17) + 3
      ctx.fillStyle = 'rgba(13,13,13,.12)'
      ctx.fillRect(M, y - 1.5, PAGE_W - M * 2, 0.6)
    }
    y += 6
  }

  // page numbers
  pages.forEach((c, i) => {
    const g = c.getContext('2d')!
    g.save()
    g.setTransform(K, 0, 0, K, 0, 0)
    g.font = `400 8px ${AR}`
    g.fillStyle = MUTED
    g.direction = 'ltr'
    g.textAlign = 'center'
    g.fillText(`${i + 2}`, PAGE_W / 2, PAGE_H - 22)
    g.restore()
  })
  return pages
}
