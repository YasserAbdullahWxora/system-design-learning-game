/*
 * The board's state and behavior, ported from legacy/js/board.js (docs/plan-react-migration.md, step 6).
 *
 * The controller owns the model (nodes, edges, notes and frames, selection, undo history, view, tool) and the
 * pointer/keyboard interactions. It never builds DOM: every change calls `emit()`, and <Board> re-renders from the
 * controller's fields (it subscribes with useSyncExternalStore). The Playground talks to it through `BoardApi`, the
 * same surface the legacy adapter exposed, so the panels did not change.
 *
 * Interactions still find what is under the pointer with `closest()` on the rendered markup (.node[data-id],
 * .snote[data-nid], .edge-hit[data-i]...), exactly like the legacy board, so behavior and CSS stay identical.
 */
import type { CloudId, Evaluation, Analysis, Graph, Traffic } from '@/core'
import { defaultFrameName, cloudName, parseCloud, cleanConfig, configToSave, type NodeConfig, withConfig, chooseEdge, connectedToast, edgeInfo, edgeToSave, edgeWithChoice, optionsFor, resetEdge, setCarries, layeredLayout, toolKeyBlocked, type EdgeChoice, type EdgeTraffic } from '@/core'
import { CARD, NODE_MAX, NODE_MIN, TILE, ZOOM_MAX, ZOOM_MIN, applyTidyHints, center, clamp, edgePaths, labelPoint, nearestSide, resizeBox, sideAt, sizeOf, snap, type Corner, type EdgePaths, type Handle, type Side, type Size } from './geometry'
import { sfx } from './legacyHelpers'
import { LiveTraffic } from './liveTraffic'
import { registry } from './registry'
import { takeRenameHint } from './renameHint'
import type { BoardApi, BoardGraph, BoardInput, BoardLabel, BoardNode, BoardEdge, BoardOptions, BoardPad, Pins, Sticky } from './types'

export type Tool = 'select' | 'hand' | 'connect' | 'rect' | 'note' | 'eraser'
export type Act = 'undo' | 'redo' | 'dup' | 'del' | 'fit' | 'tidy' | 'keys' | 'zin' | 'zout' | 'z100'

/** tldraw-style toolbox: [tool, icon, label, shortcut, key codes] */
export const TOOLS: [Tool, string, string, string, string[]][] = [
  ['select', 'pointer', 'تحديد وتحريك', 'V', ['KeyV', 'Digit1']],
  ['hand', 'hand', 'تحريك الكانفا', 'H', ['KeyH', 'Digit2']],
  ['connect', 'link', 'توصيل: دوس على component وبعدين على التاني', 'C', ['KeyC', 'Digit3']],
  ['rect', 'square', 'مربع / إطار: اسحب علشان ترسمه', 'R', ['KeyR', 'Digit6']],
  ['note', 'note', 'ملاحظة (كتابة)', 'T', ['KeyT', 'Digit4']],
  ['eraser', 'eraser', 'ممحاة', 'E', ['KeyE', 'Digit5']],
]
export const ACTIONS: [Act, string, string, string][] = [
  ['undo', 'undo', 'تراجع', 'Ctrl+Z'],
  ['redo', 'redo', 'إعادة', 'Ctrl+Shift+Z'],
  ['dup', 'copy', 'نسخة تانية من المحدد (Duplicate)', 'Ctrl+D'],
  ['del', 'trash', 'حذف المحدد', 'Del'],
  ['fit', 'center', 'اعرض كل التصميم', 'Shift+1'],
  ['tidy', 'grid', 'رتّب البورد: كل خطوة من المستخدم في عمود', 'Shift+L'],
  ['keys', 'keyboard', 'الاختصارات', '?'],
]
export const KEY_HELP: [string, string][] = [
  ['V / 1', 'تحديد وتحريك'], ['H / 2', 'تحريك الكانفا (أو Space أو ماوس الوسط)'], ['C / 3', 'توصيل: دوس على component وبعدين على التاني'],
  ['R / 6', 'مربع / إطار: اسحب ترسمه، ودوس مرتين على العنوان تكتب'], ['T / 4', 'ملاحظة: دوس في أي مكان فاضي واكتب'], ['E / 5', 'ممحاة: دوس أو اسحب على أي حاجة تمسحها'],
  ['سحب على الفاضي', 'تحديد بمربع (Shift يزوّد)'], ['Shift+click', 'زوّد/شيل من التحديد'], ['Ctrl+A', 'حدد كل حاجة'], ['الأسهم', 'حرّك المحدد (Shift أسرع)'],
  ['Ctrl+Z', 'تراجع'], ['Ctrl+Shift+Z / Ctrl+Y', 'إعادة'], ['Ctrl+D', 'Duplicate: نسخة تانية من المحدد (ومعاها الوصلات اللي بينهم)'], ['Delete', 'حذف المحدد'],
  ['Shift+1', 'اعرض كل التصميم'], ['Shift+L', 'رتّب البورد'], ['Ctrl+Wheel / + -', 'Zoom'], ['Shift+0', 'Zoom 100%'], ['Esc', 'إلغاء / رجوع للتحديد'], ['Ctrl+K', 'كل الأوامر بالاسم'], ['Tab / Enter', 'نقّل بين الكروت واختار كارت'], ['?', 'افتح/اقفل القايمة دي'],
]

const NO_TRAFFIC: Traffic = { static: 0, read: 0, write: 0, upload: 0 }
const typing = (t: EventTarget | null) => {
  const el = t as HTMLElement | null
  return !!el && (/INPUT|TEXTAREA|SELECT/.test(el.tagName || '') || el.isContentEditable)
}
const closest = (t: EventTarget | null, sel: string) => ((t as Element | null)?.closest?.(sel) as HTMLElement | null) ?? null
import { cleanNote } from './annotations'
/** A node as saved: «رسم بس» only when on, so a board without it saves exactly as before. */
const nodeShape = (n: BoardNode) => ({
  id: n.id, type: n.type, x: n.x, y: n.y,
  ...(n.label ? { label: n.label } : {}),
  ...(n.w ? { w: n.w } : {}),
  ...(n.h ? { h: n.h } : {}),
  ...(n.visualOnly ? { visualOnly: true } : {}),
  ...configToSave(n),
  ...(n.note ? { note: n.note } : {}),
})
const stickyShape = (t: Sticky): Sticky =>
  t.kind === 'rect' ? { id: t.id, kind: 'rect', x: t.x, y: t.y, w: t.w, h: t.h, text: t.text } : { id: t.id, x: t.x, y: t.y, text: t.text }
/** Run `mv` on every pointer move until the pointer is released, then `up`. */
function track(mv: (e: PointerEvent) => void, up: (e: PointerEvent) => void) {
  const end = (e: PointerEvent) => {
    window.removeEventListener('pointermove', mv)
    window.removeEventListener('pointerup', end)
    up(e)
  }
  window.addEventListener('pointermove', mv)
  window.addEventListener('pointerup', end)
}

export interface Box { x: number; y: number; w: number; h: number }


/** The bars and panels drawn over the board: a click in them never reaches the board (select, pan, drop a note). */
const BOARD_CHROME = '.btools, .tbox, .zbox, .kbd-panel, .einsp, .nbar, .minimap'

export class BoardController implements BoardApi {
  /* ---------- options (read once) ---------- */
  readonly mode: 'edit' | 'mini'
  readonly tools: 'full' | 'basic'
  readonly cards: boolean
  readonly tips: boolean
  readonly wheelPan: boolean
  readonly emptyText: string
  readonly size: Size
  private opts: BoardOptions

  /* ---------- model ---------- */
  nodes: BoardNode[] = []
  edges: BoardEdge[] = []
  stickies: Sticky[] = []
  labels: BoardLabel[] = []
  /** D11: which cloud's names the cards show (a setting of the board, saved with it, not an undo step) */
  cloud: CloudId = 'generic'
  selN = new Set<string>()
  selS = new Set<string>()
  traffic: Traffic
  farMs: number
  fitPad: BoardPad | null = null
  running = false
  private hist: string[] = []
  private future: string[] = []
  private state: string | null = null
  private mute = false
  private nextNode = 1

  /* ---------- view and transient UI state (rendered by <Board>) ---------- */
  pan = { x: 0, y: 0 }
  z = 1
  tool: Tool = 'select'
  space = false
  panning = false
  narrow = false
  keysOpen = false
  linkFrom: string | null = null
  /** the rubber-band line while connecting (world coords) */
  temp: { x1: number; y1: number; x2: number; y2: number } | null = null
  /** the rubber-band selection box (view coords) */
  marquee: Box | null = null
  /** the frame being drawn with the rect tool (world coords) */
  drawing: Box | null = null
  /** the note whose text is being edited; `editRev` remounts its text after each edit */
  editing: string | null = null
  editRev = 0
  private editFresh = false
  /** Escape pressed in the note being edited: finishEdit puts the old text back instead of saving the typed one */
  editCancelled = false
  /** the text a frame had when its edit began (what Escape goes back to) */
  private editBefore = ''
  /** "double-click to rename" shown under the first frame, once (Board.tsx owns whether it was seen before) */
  renameHint: string | null = null
  /** hovered component (card mode): its connections light up */
  focus: string | null = null
  /** hovered arrow (card mode, `from>to`): its two ends stay lit, everything else steps back */
  focusEdge: string | null = null
  hot = new Set<string>()
  pins: Pins = {}
  analysis: Evaluation | null = null
  /** components added since the last full load: they pop in */
  popped = new Set<string>()
  routes: Record<string, [number, number][]> = {}
  /** Arrow labels (cards boards): key `from>to` → where the label sits */
  labelAt: Record<string, { x: number; y: number; along: 'h' | 'v' }> = {}
  /** A connection waiting for its type: the connect picker is open (Playground only); nothing is added until a pick */
  pendingLink: { from: string; to: string } | null = null
  /** The selected arrow (`from>to`), whose inspector is open (Playground only) */
  selEdge: string | null = null
  edgeList: EdgePaths[] = []
  /** The arrow whose middle piece is being dragged (its EdgePaths key), so its handle stays lit */
  bending: string | null = null
  /** An end of the selected arrow being dragged to another side: the card it is on and the side it is over now */
  endDrag: { node: string; side: Side } | null = null
  /** The hidden layers (D9; features/board/layers.ts) and whether the minimap shows (D13): view settings, not part of the design */
  hidden: ReadonlySet<string> = new Set()
  minimap = false

  /* ---------- DOM (set by <Board> on mount) ---------- */
  el!: HTMLElement
  world: HTMLElement | null = null
  hint!: HTMLElement
  canvas: HTMLCanvasElement | null = null
  dpr = 1
  live: LiveTraffic

  private version = 0
  private listeners = new Set<() => void>()
  private hover = false
  private dragging = false
  private detach: (() => void) | null = null
  private pinKey = ''

  constructor(opts: BoardOptions) {
    this.opts = { ...opts }
    this.mode = opts.mode || 'edit'
    this.tools = opts.tools || 'basic'
    this.cards = !!opts.cards
    this.tips = opts.tips !== false
    this.wheelPan = !!opts.wheelPan
    this.emptyText = opts.emptyText || ''
    this.size = this.cards ? CARD : TILE
    this.traffic = opts.traffic || NO_TRAFFIC
    this.farMs = opts.farMs || 0
    this.live = new LiveTraffic(this)
  }

  /* ---------- store (useSyncExternalStore) ---------- */
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }
  getVersion = () => this.version
  /** Something visible changed: re-render. */
  private emit() {
    this.version++
    this.listeners.forEach((fn) => fn())
  }
  render() {
    this.redraw()
  }
  /** Recompute the edge paths (and the routes the traffic rides). */
  private reroute() {
    const { paths, routes } = edgePaths(this.nodes, this.edges, this.size, this.cards)
    this.edgeList = paths
    this.routes = routes
    this.labelAt = {}
    if (this.cards) {
      // the cards' boxes, so a word never lands on a card a wire runs behind
      const boxes = this.nodes.map((n) => ({ x: n.x, y: n.y, ...this.sizeOf(n) }))
      for (const k in routes) this.labelAt[k] = labelPoint(routes[k], boxes)
    }
    if (this.selEdge && !this.edgeByKey(this.selEdge)) this.selEdge = null
  }
  /** The model changed shape (nodes/edges moved, added, removed): re-route and re-render. */
  private redraw() {
    this.reroute()
    this.emit()
  }

  /* ---------- lifecycle ---------- */
  /** Wire the rendered DOM (listeners, canvas sizing); destroy() undoes it. */
  attach(el: HTMLElement, world: HTMLElement, hint: HTMLElement, canvas: HTMLCanvasElement) {
    this.el = el
    this.world = world
    this.hint = hint
    this.canvas = canvas
    this.live.destroy()
    this.live = new LiveTraffic(this)
    const offs: (() => void)[] = []
    const on = (t: EventTarget, type: string, fn: (e: never) => void, o?: AddEventListenerOptions) => {
      t.addEventListener(type, fn as EventListener, o)
      offs.push(() => t.removeEventListener(type, fn as EventListener, o))
    }
    if (this.mode === 'edit' && this.opts.readOnly) {
      // read-only: look around (drag to pan, wheel to move or zoom), change nothing
      on(el, 'wheel', (e: WheelEvent) => this.onWheel(e), { passive: false })
      on(el, 'pointerdown', (e: PointerEvent) => {
        if (!closest(e.target, '.btools, .tbox, .zbox, .kbd-panel') && (e.button === 0 || e.button === 1)) this.beginPan(e)
      })
    } else if (this.mode === 'edit') {
      on(window, 'keydown', (e: KeyboardEvent) => this.onKey(e))
      on(window, 'keydown', (e: KeyboardEvent) => this.onKeyPan(e))
      on(window, 'keyup', (e: KeyboardEvent) => this.onKeyPan(e))
      on(el, 'pointerenter', () => { this.hover = true })
      on(el, 'pointerleave', () => { this.hover = false })
      on(el, 'auxclick', (e: MouseEvent) => { if (e.button === 1) e.preventDefault() })
      if (this.tools === 'full') on(el, 'wheel', (e: WheelEvent) => this.onWheel(e), { passive: false })
      on(el, 'dblclick', (e: MouseEvent) => this.onDblClick(e))
      on(el, 'pointerdown', (e: PointerEvent) => this.onPointerDown(e))
      on(el, 'pointermove', (e: PointerEvent) => { if (this.linkFrom && !this.dragging) this.moveTemp(e) })
    }
    if (this.cards) {
      // hover a component: its connections light up and everything else steps back
      // hover an arrow (its line, its middle handle or its word): only its two components stay lit
      on(el, 'mouseover', (e: MouseEvent) => {
        const id = closest(e.target, '.node')?.dataset.id ?? null
        const ed = id ? null : closest(e.target, '.edge, .elab')
        const key = ed ? ed.dataset.from + '>' + ed.dataset.to : null
        if (id !== this.focus || key !== this.focusEdge) this.focusNode(id, key)
      })
      on(el, 'mouseleave', () => this.focusNode(null))
    }
    // the canvas never scrolls (we pan instead); focusing text near an edge must not shift it
    on(el, 'scroll', () => { if (el.scrollTop || el.scrollLeft) { el.scrollTop = 0; el.scrollLeft = 0 } })
    const ro = new ResizeObserver(() => this.sizeCanvas())
    ro.observe(el)
    offs.push(() => ro.disconnect())
    this.detach = () => offs.forEach((f) => f())
    this.sizeCanvas()
  }
  destroy() {
    this.live.destroy()
    this.detach?.()
    this.detach = null
  }
  /** Point the board at the owner's latest callbacks (<Board> calls this on every render). */
  setHandlers(h: Pick<BoardOptions, 'onChange' | 'onSelect' | 'onToast'>) {
    Object.assign(this.opts, h)
  }
  sizeCanvas() {
    if (!this.el || !this.canvas) return
    // the traffic canvas covers the whole board and is cleared every frame: past 1.5x the extra pixels cost more
    // than they show on small round dots
    const dpr = Math.min(1.5, window.devicePixelRatio || 1)
    const w = this.el.clientWidth, h = this.el.clientHeight
    if (!w || !h) return
    this.canvas.width = w * dpr
    this.canvas.height = h * dpr
    this.dpr = dpr
    const narrow = w < 760 // toolbox + zoom don't fit side by side: zoom goes above
    if (narrow !== this.narrow) { this.narrow = narrow; this.emit() }
    this.live.kick()
  }

  /* ---------- graph model ---------- */
  setGraph(g: BoardInput, keepHistory?: boolean) {
    this.nodes = (g.nodes || []).map((n) => ({ ...n, x: n.x ?? 0, y: n.y ?? 0 }))
    this.edges = (g.edges || []).map((e) => ({ ...e }))
    this.labels = g.notes || []
    this.cloud = parseCloud(g.cloud)
    this.stickies = (g.stickies || []).map((t) => ({ ...t }))
    this.selN = new Set()
    this.selS = new Set()
    this.popped = new Set()
    this.setView(0, 0, 1)
    this.nextNode = this.nodes.reduce((m, n) => Math.max(m, parseInt(String(n.id).replace(/\D/g, '') || '0', 10)), 0) + 1
    if (!this.nodes.some((n) => n.type === 'client')) this.nodes.unshift({ id: 'client', type: 'client', x: 24, y: this.mode === 'mini' ? 90 : 225 })
    if (!keepHistory) {
      this.hist = []
      this.future = []
      this.state = this.snapshot()
    }
    this.redraw()
  }
  /** D11: show these names (the choice is saved with the board) */
  setCloud(c: CloudId) {
    if (c === this.cloud) return
    this.cloud = c
    this.redraw()
    this.opts.onChange?.(this.getGraph())
  }
  /** Hide these layers (a hidden thing stays on the board and in the file, it is just not drawn or exported). */
  setLayers(hidden: readonly string[]) {
    this.hidden = new Set(hidden)
    this.emit()
  }
  setMinimap(on: boolean) {
    if (this.minimap === on) return
    this.minimap = on
    this.emit()
  }
  getGraph(): Graph {
    return {
      nodes: this.nodes.map(nodeShape),
      edges: this.edges.map(edgeToSave),
      stickies: this.stickies.map(stickyShape),
      ...(this.cloud !== 'generic' ? { cloud: this.cloud } : {}),
      traffic: this.traffic,
      farMs: this.farMs,
    } as Graph
  }
  nodeById(id: string) { return this.nodes.find((n) => n.id === id) }
  center(n: BoardNode) { return center(n, this.size) }
  /** A card's size on the board: its own when resized, else the default card. */
  sizeOf(n: BoardNode) { return sizeOf(n, this.size) }
  get selected() { return this.selN.size === 1 && !this.selS.size ? [...this.selN][0] : null }
  selCount() { return this.selN.size + this.selS.size }
  get canUndo() { return this.hist.length > 0 }
  get canRedo() { return this.future.length > 0 }
  get hasSelection() { return this.selS.size > 0 || [...this.selN].some((id) => id !== 'client') }

  /* ---------- view: world is translated by pan then scaled by z; world = (view - pan) / z ---------- */
  setView(x: number, y: number, z?: number) {
    this.z = clamp(z == null ? this.z : z, ZOOM_MIN, ZOOM_MAX)
    this.pan = { x: Math.round(x), y: Math.round(y) }
    this.live.kick()
    this.emit()
  }
  private setPan(x: number, y: number) { this.setView(x, y, this.z) }
  /** Zoom keeping the view point (vx, vy) fixed; defaults to the board center. */
  zoomAt(nz: number, vx?: number, vy?: number) {
    if (vx == null || vy == null) { vx = this.el.clientWidth / 2; vy = this.el.clientHeight / 2 }
    nz = clamp(nz, ZOOM_MIN, ZOOM_MAX)
    const wx = (vx - this.pan.x) / this.z, wy = (vy - this.pan.y) / this.z
    this.setView(vx - wx * nz, vy - wy * nz, nz)
  }
  setTool(t: Tool) {
    if (t !== 'connect') this.cancelLink()
    this.tool = t
    this.emit()
  }
  toggleKeys(force?: boolean) {
    if (this.tools !== 'full') return
    this.keysOpen = force == null ? !this.keysOpen : force
    this.emit()
  }
  act(a: Act) {
    if (a === 'undo') this.undo()
    else if (a === 'redo') this.redo()
    else if (a === 'dup') this.duplicate()
    else if (a === 'del') this.deleteSelected()
    else if (a === 'fit') this.fit()
    else if (a === 'tidy') this.tidy()
    else if (a === 'keys') this.toggleKeys()
    else if (a === 'zin') this.zoomAt(this.z * 1.2)
    else if (a === 'zout') this.zoomAt(this.z / 1.2)
    else if (a === 'z100') this.zoomAt(1)
  }
  /** Toolbox / basic tool buttons. */
  clickTool(t: Tool | 'home') {
    if (t === 'home') this.setPan(0, 0)
    else this.setTool(t)
  }
  private beginPan(e: PointerEvent) {
    e.preventDefault()
    const sx = e.clientX, sy = e.clientY, p0 = { ...this.pan }
    this.panning = true
    this.emit()
    track((ev) => this.setPan(p0.x + ev.clientX - sx, p0.y + ev.clientY - sy), () => { this.panning = false; this.emit() })
  }

  private freeSpot() {
    const W = this.el.clientWidth || 700, H = this.el.clientHeight || 500
    const { x: px, y: py } = this.pan, z = this.z, fp = this.fitPad
    const top = fp?.top || 30, right = fp?.right || 0, left = fp?.left || 0
    // never under the bars at the bottom (the dock and what floats over it, T-099)
    const bot = fp?.bottom || 70
    const { w: NW, h: NH } = this.size
    // scan rows nearest to the user (client) first, so new components land on its row, to its right
    const cl = this.nodes.find((n) => n.type === 'client')
    const cy = cl ? py + cl.y * z : H / 2
    const rows = [0, 1, -1, 2, -2, 3, -3, 4, -4].map((k) => cy + k * 100 * z).filter((v) => v >= top)
    for (let col = 0; col < 8; col++) {
      for (const vy of rows) {
        const vx = (cl ? Math.max(left, px + cl.x * z) : left) + (this.cards ? 240 : 170) * z + col * (this.cards ? 220 : 125) * z
        if (vx + NW * z > W - right - 10 || vy + NH * z > H - bot) continue
        const x = snap((vx - px) / z), y = snap((vy - py) / z)
        if (!this.nodes.some((n) => Math.abs(n.x - x) < NW + 8 && Math.abs(n.y - y) < NH + 8)) return { x, y }
      }
    }
    // the roomy spots are taken: pack the open screen tighter, row by row
    const free = (x: number, y: number) => !this.nodes.some((n) => Math.abs(n.x - x) < NW + 8 && Math.abs(n.y - y) < NH + 8)
    const x1 = W - right - 10 - NW * z, y1 = H - bot - NH * z
    for (let vy = top; vy <= y1; vy += (NH + 14) * z) {
      for (let vx = left + 10; vx <= x1; vx += (NW + 16) * z) {
        const x = snap((vx - px) / z), y = snap((vy - py) / z)
        if (free(x, y)) return { x, y }
      }
    }
    // the screen is full: go under everything and zoom out to show it (addNode refits)
    this.refitAfterAdd = true
    const bottom = Math.max(...this.nodes.map((n) => n.y + this.sizeOf(n).h)), x0 = Math.min(...this.nodes.map((n) => n.x))
    return { x: snap(x0), y: snap(bottom + 16) }
  }
  private refitAfterAdd = false

  /** Add a component; x, y (if given) are view-local (relative to the board's top-left). */
  addNode(type: string, x?: number, y?: number, silent?: boolean) {
    const { w: NW, h: NH } = this.size
    const p = x == null || y == null ? this.freeSpot() : { x: snap((x - this.pan.x) / this.z - NW / 2), y: snap((y - this.pan.y) / this.z - NH / 2) }
    const n: BoardNode = { id: 'n' + this.nextNode++, type, x: p.x, y: p.y }
    if (this.mode !== 'edit') {
      const W = this.el.clientWidth || 700, H = this.el.clientHeight || 500
      n.x = clamp(p.x, 4, W - NW - 4)
      n.y = clamp(p.y, 4, H - NH - 4)
    }
    this.nodes.push(n)
    this.popped.add(n.id)
    this.redraw()
    if (this.refitAfterAdd) { this.refitAfterAdd = false; if (this.tools === 'full') this.fit() }
    if (!silent) {
      sfx('drop')
      this.select(n.id)
      this.changed()
    }
    return n
  }
  private removeNode(id: string) {
    const n = this.nodeById(id)
    if (!n || n.type === 'client') return
    const c = this.center(n)
    this.burst(c.x, c.y, 'hsl(var(--destructive))', 14)
    this.nodes = this.nodes.filter((x) => x.id !== id)
    this.edges = this.edges.filter((e) => e.from !== id && e.to !== id)
    this.selN.delete(id)
    sfx('remove')
    this.redraw()
    this.changed()
  }
  private connect(a: string, b: string) {
    if (a === b) return false
    const to = this.nodeById(b)
    if (!to) return false
    if (to.type === 'client') {
      sfx('error')
      this.opts.onToast?.('المستخدم هو اللي بيبدأ الطلب. مينفعش توصّل عليه.', 'bad')
      return false
    }
    if (this.edges.some((e) => e.from === a && e.to === b)) {
      sfx('error')
      this.opts.onToast?.('الوصلة دي موجودة فعلا.', 'bad')
      return false
    }
    // the Playground asks what kind of connection first (the connect picker); other boards connect right away
    if (this.inspectsEdges) {
      this.selEdge = null
      this.pendingLink = { from: a, to: b }
      // only one type makes sense for this pair: no question to ask, the arrow is added right away
      const only = this.pendingOptions()
      if (only.length === 1) { this.confirmLink(only[0]); return true }
      sfx('pick')
      this.emit()
      return true
    }
    this.edges.push({ from: a, to: b })
    sfx('connect')
    this.redraw()
    this.changed()
    return true
  }
  /** The options the connect picker offers for the pending connection, best first. */
  pendingOptions() {
    const p = this.pendingLink
    if (!p) return []
    return optionsFor(this.nodeById(p.from)?.type || '', this.nodeById(p.to)?.type || '', registry.comp)
  }
  /** Add the pending connection with the picked type (null = cancel: nothing is added). One undo step. */
  confirmLink(c: EdgeChoice | null) {
    const p = this.pendingLink
    if (!p) return
    this.pendingLink = null
    const a = this.nodeById(p.from), b = this.nodeById(p.to)
    if (!c || !a || !b || this.running || this.edges.some((e) => e.from === p.from && e.to === p.to)) {
      this.emit()
      return
    }
    this.edges.push(edgeWithChoice({ from: p.from, to: p.to }, c, a.type, b.type, registry.comp))
    sfx('connect')
    this.redraw()
    this.changed()
    // say it: a connection that is added without a visible step must not look like one that was lost
    const name = (n: typeof a) => n.label || registry.comp[n.type]?.label || n.id
    this.opts.onToast?.(connectedToast(name(a), name(b), c.protocol), 'good')
  }
  /** Set a component's instances / capacity / hit rate (null = back to the default). One undo step. */
  setNodeConfig(id: string, patch: { [K in keyof NodeConfig]?: NodeConfig[K] | null }) {
    const i = this.nodes.findIndex((n) => n.id === id)
    if (i < 0 || this.running || this.nodes[i].type === 'client') return
    const next = withConfig(this.nodes[i], patch)
    if (JSON.stringify(nodeShape(next)) === JSON.stringify(nodeShape(this.nodes[i]))) return
    this.nodes[i] = next
    this.redraw()
    this.changed()
  }
  /** Rename a component on the board (empty = back to its catalog name). One undo step. */
  renameNode(id: string, name: string) {
    const n = this.nodeById(id)
    if (!n || this.running) return
    const clean = name.trim().slice(0, 40)
    const def = cloudName(n.type, this.cloud, registry.comp[n.type]?.label)
    const next = clean && clean !== def ? clean : undefined
    if ((n.label || undefined) === next) return
    if (next) n.label = next
    else delete n.label
    this.redraw()
    this.changed()
  }
  /* ---------- arrows: kind and protocol (R2, core/edges.ts decides) ---------- */
  /** Arrows can be selected and inspected (the Playground); elsewhere a click on an arrow removes it. */
  get inspectsEdges() { return this.cards && this.tools === 'full' && this.mode === 'edit' }
  edgeByKey(key: string) { return this.edges.find((e) => e.from + '>' + e.to === key) }
  /** The connection an arrow shows: the student's choice, else the rule for its two components. */
  infoOf(e: BoardEdge) {
    return edgeInfo(e, this.nodeById(e.from)?.type || '', this.nodeById(e.to)?.type || '', registry.comp)
  }
  /** Whether the selected arrow's inspector is open: its word opens it, a click on its line only selects the arrow. */
  edgeInspector = false
  selectEdge(key: string | null, inspect = true) {
    if (key === this.selEdge && (!key || inspect === this.edgeInspector)) return
    if (key) this.setSelection([], [])
    this.selEdge = key
    this.edgeInspector = !!key && inspect
    this.emit()
  }
  /** What an arrow carries (C2): everything, one kind of request, or only background work. One undo step. */
  setEdgeCarries(key: string, c: EdgeTraffic) {
    const i = this.edges.findIndex((e) => e.from + '>' + e.to === key)
    if (i < 0 || this.running) return
    this.edges[i] = setCarries(this.edges[i], c)
    sfx('click')
    this.redraw()
    this.changed()
  }
  /** Save the student's choice on an arrow (null = back to what the rule says). One undo step. */
  setEdgeChoice(key: string, c: EdgeChoice | null) {
    const i = this.edges.findIndex((e) => e.from + '>' + e.to === key)
    if (i < 0 || this.running) return
    this.edges[i] = c ? chooseEdge(this.edges[i], c) : resetEdge(this.edges[i])
    sfx('click')
    this.redraw()
    this.changed()
  }
  /* ---------- «رسم بس» (R4): drawn, not simulated (core/engine.ts simGraph decides) ---------- */
  /** Turn «رسم بس» on or off for a component. One undo step. */
  setVisualOnly(id: string, on: boolean) {
    const n = this.nodeById(id)
    if (!n || n.type === 'client' || this.running || !!n.visualOnly === on) return
    if (on) n.visualOnly = true
    else delete n.visualOnly
    sfx('click')
    this.redraw()
    this.changed()
  }
  /** Attach a note to a component (D12), or clear it with empty text. One undo step. */
  setNote(id: string, text: string) {
    const n = this.nodeById(id)
    const v = cleanNote(text)
    if (!n || (n.note || '') === v) return
    if (v) n.note = v
    else delete n.note
    this.emit()
    this.changed()
  }
  /** Turn a drawn shape (an import's «رسم بس») into a real component of `type`. One undo step. */
  convertTo(id: string, type: string) {
    const n = this.nodeById(id)
    if (!n || n.type === 'client' || type === 'client' || !registry.comp[type] || this.running) return
    n.type = type
    delete n.visualOnly
    sfx('click')
    this.redraw()
    this.changed()
  }
  deleteEdge(key: string) {
    const i = this.edges.findIndex((e) => e.from + '>' + e.to === key)
    if (i >= 0) this.removeEdge(i)
  }
  private removeEdge(i: number) {
    this.edges.splice(i, 1)
    sfx('cut')
    this.redraw()
    this.changed()
  }
  clear() {
    this.nodes = this.nodes.filter((n) => n.type === 'client')
    this.edges = []
    this.stickies = []
    this.selN = new Set()
    this.selS = new Set()
    sfx('remove')
    this.redraw()
    this.changed()
  }

  /* ---------- undo / redo ---------- */
  private snapshot() {
    return JSON.stringify({
      nodes: this.nodes.map(nodeShape),
      edges: this.edges.map(edgeToSave),
      stickies: this.stickies.map(stickyShape),
    })
  }
  /** Record the current design (one undo step if it differs) and tell the owner. */
  changed() {
    if (this.mute) return
    const s = this.snapshot()
    if (this.state != null && s !== this.state) {
      this.hist.push(this.state)
      if (this.hist.length > 100) this.hist.shift()
      this.future = []
    }
    this.state = s
    this.emit()
    this.opts.onChange?.(this.getGraph())
  }
  private restore(s: string) {
    const o = JSON.parse(s) as BoardGraph
    // a custom component may have been deleted since this snapshot
    this.nodes = o.nodes.filter((n) => registry.comp[n.type])
    const ids = new Set(this.nodes.map((n) => n.id))
    this.edges = o.edges.filter((e) => ids.has(e.from) && ids.has(e.to))
    this.stickies = o.stickies || []
    this.selN = new Set()
    this.selS = new Set()
    this.cancelLink()
    this.state = s
    this.redraw()
    this.opts.onSelect?.(null)
    this.opts.onChange?.(this.getGraph())
  }
  undo() {
    if (this.running || !this.hist.length) return
    this.future.push(this.state!)
    this.restore(this.hist.pop()!)
    sfx('cut')
  }
  redo() {
    if (this.running || !this.future.length) return
    this.hist.push(this.state!)
    this.restore(this.future.pop()!)
    sfx('cut')
  }

  /* ---------- selection ---------- */
  /** Replace the selection (node ids, sticky ids). */
  setSelection(nids: string[], sids: string[]) {
    this.selN = new Set((nids || []).filter((id) => this.nodeById(id)))
    this.selS = new Set((sids || []).filter((id) => this.stickies.some((t) => t.id === id)))
    if (this.selN.size || this.selS.size) this.selEdge = null
    this.emit()
    const one = this.selected
    this.opts.onSelect?.(one ? this.nodeById(one) ?? null : null)
  }
  private select(id: string | null) { this.setSelection(id ? [id] : [], []) }
  private selectNote(id: string | null) { this.setSelection([], id ? [id] : []) }
  private selectAll() { this.setSelection(this.nodes.map((n) => n.id), this.stickies.map((t) => t.id)) }
  private duplicate() {
    if (this.running || !this.selCount()) return
    const map: Record<string, string> = {}
    const nn = this.nodes.filter((n) => this.selN.has(n.id) && n.type !== 'client').map((n) => {
      const c: BoardNode = { id: 'n' + this.nextNode++, type: n.type, x: n.x + 30, y: n.y + 30 }
      if (n.visualOnly) c.visualOnly = true
      if (n.label) c.label = n.label
      Object.assign(c, cleanConfig(n))
      if (n.note) c.note = n.note
      map[n.id] = c.id
      return c
    })
    // keep the links between the copied components
    const ne = this.edges.filter((e) => map[e.from] && map[e.to]).map((e) => ({ ...edgeToSave(e), from: map[e.from], to: map[e.to] }))
    const ns = this.stickies.filter((t) => this.selS.has(t.id)).map((t) => ({ ...t, x: t.x + 30, y: t.y + 30 }))
    ns.forEach((t) => { t.id = this.newNoteId(); this.stickies.push(t) })
    if (!nn.length && !ns.length) return
    this.nodes.push(...nn)
    this.edges.push(...ne)
    nn.forEach((c) => this.popped.add(c.id))
    this.redraw()
    sfx('drop')
    this.setSelection(nn.map((c) => c.id), ns.map((t) => t.id))
    this.changed()
  }
  deleteSelected() {
    // nothing else selected but an arrow (the toolbox's delete, Delete key): the arrow goes
    if (!this.running && !this.selCount() && this.selEdge) return this.deleteEdge(this.selEdge)
    if (this.running || !this.selCount()) return
    const nids = [...this.selN].filter((id) => id !== 'client'), sids = [...this.selS]
    if (!nids.length && !sids.length) return
    nids.forEach((id) => {
      const n = this.nodeById(id)
      if (n) { const c = this.center(n); this.burst(c.x, c.y, 'hsl(var(--destructive))', 10) }
    })
    this.nodes = this.nodes.filter((n) => !nids.includes(n.id))
    this.edges = this.edges.filter((e) => !nids.includes(e.from) && !nids.includes(e.to))
    this.stickies = this.stickies.filter((t) => !sids.includes(t.id))
    this.selN = new Set()
    this.selS = new Set()
    sfx('remove')
    this.redraw()
    this.opts.onSelect?.(null)
    this.changed()
  }
  private nudge(dx: number, dy: number) {
    if (this.running || !this.selCount()) return
    this.nodes.forEach((n) => { if (this.selN.has(n.id)) { n.x += dx; n.y += dy } })
    this.stickies.forEach((t) => { if (this.selS.has(t.id)) { t.x += dx; t.y += dy } })
    this.redraw()
    this.changed()
  }
  /** A note's rendered size (notes grow with their text). */
  private noteSize(t: Sticky, fw: number, fh: number) {
    const el = this.el?.querySelector<HTMLElement>('[data-nid="' + t.id + '"]')
    return { w: el ? el.offsetWidth : fw, h: el ? el.offsetHeight : fh }
  }
  private bounds() {
    const items = this.nodes.map((n) => ({ x: n.x, y: n.y, ...this.sizeOf(n) }))
      .concat(this.stickies.map((t) => ({ x: t.x, y: t.y, ...this.noteSize(t, 140, 40) })))
    if (!items.length) return null
    const x0 = Math.min(...items.map((i) => i.x)), y0 = Math.min(...items.map((i) => i.y))
    return { x0, y0, x1: Math.max(...items.map((i) => i.x + i.w)), y1: Math.max(...items.map((i) => i.y + i.h)) }
  }
  /** Zoom (never above 100%) and pan so the whole design is in view; full boards leave room for the toolbox. */
  fit() {
    const b = this.bounds()
    if (!b) return this.setView(0, 0, 1)
    const W = this.el.clientWidth, H = this.el.clientHeight, fp = this.fitPad
    if (this.nodes.length <= 1 && !this.stickies.length) {
      // empty board: the user (client) always starts on the left
      const c = this.nodes[0]
      return this.setView((fp?.left || 0) + 40 - c.x, Math.round((H - this.size.h) / 2) - c.y, 1)
    }
    const full = this.tools === 'full'
    const padX = fp?.x || 30, padTop = fp?.top || 20, padBot = fp?.bottom || (full ? 70 : 20)
    const right = fp?.right || 0, left = fp?.left || 0
    const aw = W - left - right - padX * 2, ah = H - padTop - padBot
    const z = full ? clamp(Math.min(aw / (b.x1 - b.x0), ah / (b.y1 - b.y0), 1), 0.3, 1) : 1
    // left-aligned (not centered): the design reads left to right starting from the user (client)
    const px = full ? left + padX + 10 - b.x0 * z : left + padX + (aw - (b.x1 - b.x0) * z) / 2 - b.x0 * z
    const py = padTop + Math.max(0, (ah - (b.y1 - b.y0) * z) / 2) - b.y0 * z
    this.setView(px, py, z)
  }

  /** «رتّب البورد»: core/layout decides the columns; the cards slide there (one undo step), then the view refits. */
  tidying = false
  tidy() {
    if (this.running || this.tidying || this.nodes.length < 2) return
    const cards = this.cards
    const view = { w: this.el.clientWidth || 1440, h: this.el.clientHeight || 900 }
    const { pos, edges: hints } = layeredLayout(this.nodes, this.edges, { ...this.size, gapX: cards ? 90 : 60, gapY: cards ? 40 : 30, view, cat: (t) => registry.comp[t]?.cat || 'other' })
    if (this.nodes.every((n) => pos[n.id] && pos[n.id].x === n.x && pos[n.id].y === n.y)) {
      this.opts.onToast?.('البورد مترتّبة أصلاً.')
      return
    }
    this.nodes.forEach((n) => { if (pos[n.id]) Object.assign(n, pos[n.id]) })
    // a tidy board starts clean: the arrows go back to the board's own routes, plus the layout's hints (T-098)
    if (cards) applyTidyHints(this.nodes, this.edges, hints, this.size)
    else this.edges.forEach((e) => { delete e.bend })
    this.tidying = true
    this.reroute()
    this.changed()
    setTimeout(() => {
      this.tidying = false
      this.fit()
      this.emit()
    }, 380)
  }

  /* ---------- notes and frames ---------- */
  private newNoteId() {
    let i = this.stickies.length + 1
    while (this.stickies.some((t) => t.id === 's' + i)) i++
    return 's' + i
  }
  private addSticky(x: number, y: number) {
    const t: Sticky = { id: this.newNoteId(), x: snap(x - 10), y: snap(y - 14), text: '' }
    this.stickies.push(t)
    this.selectNote(t.id)
    sfx('drop')
    this.editSticky(t.id, true)
  }
  private removeSticky(id: string) {
    const before = this.stickies.length
    this.stickies = this.stickies.filter((t) => t.id !== id)
    if (this.stickies.length === before) return
    this.selS.delete(id)
    sfx('remove')
    this.emit()
    this.changed()
  }
  /** Start editing a note's text; <Board> focuses it and calls finishEdit on blur. */
  editSticky(id: string, fresh = false) {
    if (!this.stickies.some((t) => t.id === id)) return
    this.editing = id
    this.editFresh = fresh
    this.editCancelled = false
    this.renameHint = null
    this.editBefore = this.stickies.find((t) => t.id === id)!.text
    this.emit()
  }
  finishEdit(raw: string) {
    const id = this.editing
    const t = this.stickies.find((x) => x.id === id)
    this.editing = null
    this.editRev++
    if (!t) return this.emit()
    const cancelled = this.editCancelled
    this.editCancelled = false
    const text = (cancelled ? this.editBefore : raw).trim().slice(0, 280)
    if (t.kind === 'rect') {
      if (!text && this.editFresh) {
        // a new frame never stays untitled
        t.text = defaultFrameName(this.stickies.filter((x) => x.kind === 'rect' && x !== t).map((x) => x.text))
      } else t.text = text
      if (this.editFresh && takeRenameHint()) {
        this.renameHint = t.id
        setTimeout(() => { if (this.renameHint === t.id) { this.renameHint = null; this.emit() } }, 6000)
      }
      this.emit()
      return this.changed()
    }
    if (!text) {
      this.stickies = this.stickies.filter((x) => x !== t)
      this.selS.delete(t.id)
      this.emit()
      if (!this.editFresh) this.changed()
      return
    }
    t.text = text
    this.emit()
    this.changed()
  }
  highlight(ids: string[]) {
    this.hot = new Set(ids || [])
    this.emit()
  }
  /** Numbered problem markers on components: { nodeId: { n, sev: 'bad' | 'warn' } }. */
  setPins(pins: Pins) {
    const key = JSON.stringify(pins || {})
    if (key === this.pinKey) return
    this.pinKey = key
    this.pins = pins || {}
    this.emit()
  }
  private focusNode(id: string | null, edgeKey: string | null = null) {
    const off = this.running || !!this.linkFrom
    this.focus = off ? null : id
    // not while an arrow's middle is being dragged: the pointer may slide off it, the arrow stays the one in focus
    if (!this.bending) this.focusEdge = off ? null : edgeKey
    this.emit()
  }

  /* ---------- metrics on the components ---------- */
  /** Paint the analysis (util bars, SPOF and warning marks). */
  paint(m: Evaluation | null) {
    this.analysis = m
    this.emit()
  }
  /** Per-component marks for <Board>, from the live scenario when traffic runs, else from the last analysis. */
  marks(id: string) {
    const an = this.live.an
    const m = this.analysis
    const util = (an ? an.util : m?.peak.util) || {}
    const u = util[id] || 0
    return {
      u,
      over: u > 1.02 && !(an && an.dead.has(id)),
      dead: !!an && an.dead.has(id),
      spof: !!m && !this.running && (m.spofIds || []).includes(id),
      warnd: !!m && (m.warnings || []).some((w) => w.sev !== 'info' && (w.ids || []).includes(id)),
    }
  }
  /** The analysis the cards show: the live scenario while traffic runs, else the peak of the last analysis. */
  get liveAn() {
    return this.live.an || this.analysis?.peak || null
  }
  get showUtil() {
    return !!this.live.an || !!(this.analysis && this.analysis.base && this.analysis.base.success > 0)
  }

  /* ---------- live traffic ---------- */
  burst(x: number, y: number, color: string, n: number) { this.live.burst(x, y, color, n) }
  startLive(an: Analysis) {
    this.live.start(an)
    this.emit()
  }
  setScenario(an: Analysis) {
    if (!this.live.an) return this.startLive(an)
    this.live.an = an
    this.emit()
  }
  stopLive() {
    this.live.stop()
    this.emit()
  }

  /* ---------- input ---------- */
  private onKey(e: KeyboardEvent) {
    if (typing(e.target)) return
    if (document.querySelector('.overlay, .tour-card')) return
    const full = this.tools === 'full'
    const mod = e.ctrlKey || e.metaKey
    if (e.key === 'Escape') {
      if (this.pendingLink) { this.confirmLink(null); return }
      this.cancelLink()
      this.toggleKeys(false)
      if (full && this.tool !== 'select') this.setTool('select')
      else if (this.selEdge) this.selectEdge(null)
      else if (this.selCount()) this.setSelection([], [])
      return
    }
    if (this.running) return
    if (mod && !e.altKey && e.code === 'KeyZ') { e.preventDefault(); if (e.shiftKey) this.redo(); else this.undo(); return }
    if (mod && !e.altKey && e.code === 'KeyY') { e.preventDefault(); this.redo(); return }
    if (full && mod && e.code === 'KeyD') { e.preventDefault(); this.duplicate(); return }
    if ((e.key === 'Delete' || e.key === 'Backspace') && this.selEdge) { e.preventDefault(); this.deleteEdge(this.selEdge); return }
    if ((e.key === 'Delete' || e.key === 'Backspace') && this.selCount()) { e.preventDefault(); this.deleteSelected(); return }
    if (full && mod && e.code === 'KeyA') { e.preventDefault(); this.selectAll(); return }
    if (full && (e.code === 'Equal' || e.code === 'NumpadAdd')) { e.preventDefault(); this.zoomAt(this.z * 1.2); return }
    if (full && (e.code === 'Minus' || e.code === 'NumpadSubtract')) { e.preventDefault(); this.zoomAt(this.z / 1.2); return }
    if (mod || e.altKey) return
    const ARROW = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key]
    if (full && ARROW && this.selCount()) {
      e.preventDefault()
      const st = e.shiftKey ? 50 : 10
      this.nudge(ARROW[0] * st, ARROW[1] * st)
      return
    }
    // letter shortcuts use e.code so they also work on an Arabic keyboard layout
    if (!full && !this.hover) return
    if (full && e.shiftKey && e.code === 'Digit0') { e.preventDefault(); this.zoomAt(1); return }
    if (full && e.shiftKey && e.code === 'Digit1') { e.preventDefault(); this.fit(); return }
    if (full && e.shiftKey && e.code === 'KeyL') { e.preventDefault(); this.tidy(); return }
    if (full && (e.key === '?' || (e.shiftKey && e.code === 'Slash'))) { e.preventDefault(); this.toggleKeys(); return }
    if (e.shiftKey) return
    // the digits belong to the connect picker: with none open they keep the connect tool (T-074, T-099)
    if (full && toolKeyBlocked(e.code, this.tool)) return
    const t = TOOLS.find((x) => x[4].includes(e.code))
    if (!t || (!full && t[0] !== 'select' && t[0] !== 'hand')) return
    if (full && t[0] !== this.tool && t[0] !== 'select') this.opts.onToast?.('الأداة اتغيّرت: ' + t[2] + '. دوس Esc ترجع للتحديد.')
    this.setTool(t[0])
  }
  private onKeyPan(e: KeyboardEvent) {
    if (!this.hover || typing(e.target) || e.code !== 'Space') return
    if (e.type === 'keydown') e.preventDefault()
    const on = e.type === 'keydown'
    if (on !== this.space) { this.space = on; this.emit() }
  }
  /** Ctrl/Cmd + wheel (and trackpad pinch) zooms around the cursor; plain wheel pans on full-screen canvases. */
  private onWheel(e: WheelEvent) {
    if (closest(e.target, '.kbd-panel, .minimap')) return
    const r = this.el.getBoundingClientRect()
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      this.zoomAt(this.z * Math.exp(-clamp(e.deltaY, -100, 100) * 0.002), e.clientX - r.left, e.clientY - r.top)
    } else if (this.wheelPan) {
      e.preventDefault()
      this.setPan(this.pan.x - e.deltaX, this.pan.y - e.deltaY)
    }
  }
  private onDblClick(e: MouseEvent) {
    // a double/triple click in a bar or panel over the board (e.g. selecting a number in the card's settings) is not a board click (T-087)
    if (closest(e.target, BOARD_CHROME)) return
    const nrz = closest(e.target, '.nrz'), nd = nrz && closest(e.target, '.node')
    if (nd) return this.resetNodeSize(nd.dataset.id!)
    if (this.running) return
    const bg = closest(e.target, '.edge-bend')
    if (bg) return this.resetBend(parseInt(bg.dataset.i!, 10))
    const ee = closest(e.target, '.eend')
    if (ee && this.selEdge) return this.resetSide(this.selEdge, ee.dataset.end as 'from' | 'to')
    const nt = closest(e.target, '.snote')
    if (nt) {
      this.selectNote(nt.dataset.nid!)
      this.editSticky(nt.dataset.nid!)
      return
    }
    // tldraw-like: double click on empty canvas drops a note
    if (this.tools === 'full' && this.tool === 'select' && !closest(e.target, '.node, .tbox, .kbd-panel, .edge-hit, .edge-bend, .eend, .minimap')) {
      const p = this.local(e)
      this.addSticky(p.x, p.y)
    }
  }
  private onPointerDown(e: PointerEvent) {
    const t = e.target
    if (closest(t, BOARD_CHROME)) return
    // anything but an arrow (or its label) closes the arrow inspector
    const onEdge = closest(t, '.edge-hit, .edge-bend, .elab, .eend')
    if (!onEdge && this.selEdge) this.selectEdge(null)
    if (closest(t, '.snote.editing')) return
    if (e.button === 1 || (e.button === 0 && (this.tool === 'hand' || this.space))) return this.beginPan(e)
    if (e.button !== 0 || this.running) return
    if (this.tool === 'eraser') return this.beginErase(e)
    const nodeEl = closest(t, '.node')
    const noteEl = closest(t, '.snote')
    // a frame's corner resizes it, even with the frame tool still on
    const rz = noteEl && closest(t, '.rz')
    if (rz) return this.beginResize(e, noteEl.dataset.nid!, ((rz as HTMLElement).dataset.c || 'se') as Corner)
    // a card's side or corner resizes it (Playground cards), so a long name fits
    const nrz = nodeEl && closest(t, '.nrz')
    if (nrz) return this.beginNodeResize(e, nodeEl.dataset.id!, ((nrz as HTMLElement).dataset.c || 'e') as Handle)
    if (this.tool === 'rect' && !nodeEl) return this.beginRect(e)
    if (this.tool === 'note' && !nodeEl && !noteEl) {
      const p = this.local(e)
      e.preventDefault()
      this.addSticky(p.x, p.y)
      this.setTool('select')
      return
    }
    if (noteEl) {
      if (closest(t, '.del')) return this.removeSticky(noteEl.dataset.nid!)
      this.cancelLink()
      return this.beginMove(e, null, noteEl.dataset.nid!)
    }
    // the handle on an arrow's middle piece slides that piece (the arrow's shape, not what it connects)
    const bg = closest(t, '.edge-bend')
    if (bg) return this.beginBend(e, parseInt(bg.dataset.i!, 10))
    // an end of the selected arrow: drag it to another side of its card
    const ee = closest(t, '.eend')
    if (ee && this.selEdge) return this.beginEndDrag(e, this.selEdge, ee.dataset.end as 'from' | 'to')
    // the arrow's word opens its inspector; the line itself (red on hover) removes the arrow
    const lab = closest(t, '.elab')
    if (lab) {
      const e = this.edges[parseInt(lab.dataset.i!, 10)]
      return e && this.selectEdge(e.from + '>' + e.to)
    }
    const hit = closest(t, '.edge-hit')
    if (hit) {
      const i = parseInt(hit.dataset.i!, 10), ed = this.edges[i]
      // the Playground selects the arrow (its inspector and its two ends show; Delete removes it); elsewhere a click removes it
      if (this.inspectsEdges) return ed && this.selectEdge(ed.from + '>' + ed.to, false)
      return this.removeEdge(i)
    }
    if (closest(t, '.del') && nodeEl) return this.removeNode(nodeEl.dataset.id!)
    if (closest(t, '.port') && nodeEl) return this.beginLink(nodeEl.dataset.id!, e)
    if (this.linkFrom) {
      if (nodeEl && nodeEl.dataset.id !== this.linkFrom) this.connect(this.linkFrom, nodeEl.dataset.id!)
      return this.cancelLink()
    }
    if (this.tool === 'connect') {
      if (nodeEl) {
        this.select(nodeEl.dataset.id!)
        this.beginLink(nodeEl.dataset.id!, e)
      } else this.select(null)
      return
    }
    if (!nodeEl) return this.beginMarquee(e)
    this.beginMove(e, nodeEl.dataset.id!, null)
  }
  private beginErase(e: PointerEvent) {
    e.preventDefault()
    this.mute = true
    let any = false
    const erase = (ev: PointerEvent) => {
      const t = document.elementFromPoint(ev.clientX, ev.clientY)
      if (!t || !this.el.contains(t)) return
      const nd = closest(t, '.node'), nt = closest(t, '.snote'), eh = closest(t, '.edge-hit')
      if (nd && nd.dataset.id !== 'client') { this.removeNode(nd.dataset.id!); any = true }
      else if (nt) { this.removeSticky(nt.dataset.nid!); any = true }
      else if (eh) { this.removeEdge(parseInt(eh.dataset.i!, 10)); any = true }
    }
    erase(e)
    track(erase, () => {
      this.mute = false
      if (any) this.changed()
    })
  }
  /** Rectangle tool: drag to draw a frame (a click drops a default size one). */
  private beginRect(e: PointerEvent) {
    e.preventDefault()
    const p0 = this.local(e)
    const t: Sticky = { id: this.newNoteId(), kind: 'rect', x: snap(p0.x), y: snap(p0.y), w: 0, h: 0, text: '' }
    this.drawing = { x: t.x, y: t.y, w: 0, h: 0 }
    this.emit()
    track((ev) => {
      const p = this.local(ev)
      t.x = snap(Math.min(p0.x, p.x)); t.y = snap(Math.min(p0.y, p.y))
      t.w = snap(Math.abs(p.x - p0.x)); t.h = snap(Math.abs(p.y - p0.y))
      this.drawing = { x: t.x, y: t.y, w: t.w, h: t.h }
      this.emit()
    }, () => {
      this.drawing = null
      if (t.w! < 30 || t.h! < 30) { t.x = snap(p0.x - 120); t.y = snap(p0.y - 80); t.w = 240; t.h = 160 }
      this.stickies.push(t)
      this.setTool('select')
      this.selectNote(t.id)
      sfx('drop')
      this.changed()
      // a new frame opens straight in rename (T-085); Escape or an empty title keeps it as "Frame N"
      this.editSticky(t.id, true)
    })
  }
  /** Drag a card's side or corner: the opposite side stays put, between NODE_MIN and NODE_MAX. */
  private beginNodeResize(e: PointerEvent, id: string, handle: Handle) {
    e.preventDefault()
    e.stopPropagation()
    const n = this.nodeById(id)
    if (!n) return
    this.select(id)
    const p0 = this.local(e), z0 = this.sizeOf(n), b0 = { x: n.x, y: n.y, w: z0.w, h: z0.h }
    let moved = false
    track((ev) => {
      const p = this.local(ev)
      const b = resizeBox(b0, handle, p.x - p0.x, p.y - p0.y, NODE_MIN, NODE_MAX)
      n.x = b.x; n.y = b.y
      // back to the default size = no saved size (the board stays as it was)
      const def = (v: number, d: number) => v === d || v === snap(d)
      if (def(b.w, this.size.w)) delete n.w; else n.w = b.w
      if (def(b.h, this.size.h)) delete n.h; else n.h = b.h
      moved = true
      this.redraw()
    }, () => { if (moved) this.changed() })
  }
  /**
   * Drag an arrow's middle handle: the middle piece slides along its axis (geometry.bendAt keeps it between the two
   * ends). It snaps back to the board's own spot when dropped close to it. One undo step.
   */
  private beginBend(e: PointerEvent, i: number) {
    e.preventDefault()
    e.stopPropagation()
    const edge = this.edges[i], p = this.edgeList.find((x) => x.i === i), mid = p?.mid
    if (!edge || !p || !mid) return
    const p0 = this.local(e), bend0 = edge.bend || 0
    let moved = false
    this.bending = p.key
    this.emit()
    track((ev) => {
      const q = this.local(ev)
      const want = mid.auto + bend0 + (mid.axis === 'x' ? q.x - p0.x : q.y - p0.y)
      const at = Math.abs(want - mid.auto) < 6 ? mid.auto : clamp(Math.round(want), mid.min, mid.max)
      const bend = Math.round(at - mid.auto)
      if (bend === (edge.bend || 0)) return
      if (bend) edge.bend = bend
      else delete edge.bend
      moved = true
      this.redraw()
    }, () => {
      this.bending = null
      if (moved) this.changed()
      else this.emit()
    })
  }
  /**
   * Drag one end of the selected arrow around its card: it follows the pointer smoothly, to any spot on whichever side
   * the pointer is nearest (geometry.nearestSide / sideAt), and the route follows live. Moving to another side drops
   * the old bend (it belonged to the old route). One undo step.
   */
  private beginEndDrag(e: PointerEvent, key: string, end: 'from' | 'to') {
    e.preventDefault()
    e.stopPropagation()
    const edge = this.edgeByKey(key), n = edge && this.nodeById(end === 'from' ? edge.from : edge.to)
    if (!edge || !n || this.running) return
    const sideK = end === 'from' ? 'fromSide' : 'toSide', atK = end === 'from' ? 'fromAt' : 'toAt'
    const before = JSON.stringify([edge[sideK], edge[atK]])
    track((ev) => {
      const p = this.local(ev), side = nearestSide(n, p, this.size), at = sideAt(n, side, p, this.size)
      this.endDrag = { node: n.id, side }
      if (side === edge[sideK] && at === edge[atK]) return this.emit()
      if (side !== edge[sideK]) delete edge.bend
      edge[sideK] = side
      edge[atK] = at
      this.redraw()
    }, () => {
      this.endDrag = null
      if (JSON.stringify([edge[sideK], edge[atK]]) !== before) { sfx('click'); this.changed() }
      else this.emit()
    })
  }
  /** Double-click an end of the selected arrow: that end goes back to the side the board picks. One undo step. */
  resetSide(key: string, end: 'from' | 'to') {
    const edge = this.edgeByKey(key), prop = end === 'from' ? 'fromSide' : 'toSide'
    if (!edge || !edge[prop] || this.running) return
    delete edge[prop]
    delete edge[end === 'from' ? 'fromAt' : 'toAt']
    delete edge.bend
    this.redraw()
    this.changed()
  }
  /** Double-click an arrow's middle handle: the arrow goes back to where the board puts it. One undo step. */
  resetBend(i: number) {
    const edge = this.edges[i]
    if (!edge || edge.bend === undefined || this.running) return
    delete edge.bend
    this.redraw()
    this.changed()
  }
  /** Double-click a card's handle: back to the default size. */
  resetNodeSize(id: string) {
    const n = this.nodeById(id)
    if (!n || (!n.w && !n.h)) return
    delete n.w; delete n.h
    this.redraw()
    this.changed()
  }
  /** Drag a frame's corner: the opposite corner stays put (geometry.resizeBox decides the new box). */
  private beginResize(e: PointerEvent, id: string, corner: Corner) {
    e.preventDefault()
    const t = this.stickies.find((x) => x.id === id)
    if (!t) return
    this.selectNote(id)
    const p0 = this.local(e), b0 = { x: t.x, y: t.y, w: t.w || 0, h: t.h || 0 }
    let moved = false
    track((ev) => {
      const p = this.local(ev)
      Object.assign(t, resizeBox(b0, corner, p.x - p0.x, p.y - p0.y))
      moved = true
      this.emit()
    }, () => { if (moved) this.changed() })
  }
  /** Rubber-band selection: drag on empty canvas draws a box and selects everything it touches (Shift adds). */
  private beginMarquee(e: PointerEvent) {
    e.preventDefault()
    const r = this.el.getBoundingClientRect()
    const sx = e.clientX - r.left, sy = e.clientY - r.top
    const add = e.shiftKey
    const baseN = add ? [...this.selN] : [], baseS = add ? [...this.selS] : []
    let moved = false
    track((ev) => {
      const cx = ev.clientX - r.left, cy = ev.clientY - r.top
      if (!moved && Math.hypot(cx - sx, cy - sy) < 4) return
      moved = true
      const x0 = Math.min(sx, cx), y0 = Math.min(sy, cy), w = Math.abs(cx - sx), h = Math.abs(cy - sy)
      this.marquee = { x: x0, y: y0, w, h }
      // to world coords
      const wx0 = (x0 - this.pan.x) / this.z, wy0 = (y0 - this.pan.y) / this.z, wx1 = wx0 + w / this.z, wy1 = wy0 + h / this.z
      const hit = (x: number, y: number, ww: number, hh: number) => x < wx1 && x + ww > wx0 && y < wy1 && y + hh > wy0
      const ns = this.nodes.filter((n) => { const z = this.sizeOf(n); return hit(n.x, n.y, z.w, z.h) }).map((n) => n.id)
      const ss = this.stickies.filter((t) => {
        if (t.kind === 'rect') return t.x >= wx0 && t.y >= wy0 && t.x + t.w! <= wx1 && t.y + t.h! <= wy1 // frames: only when fully inside
        const s = this.noteSize(t, 120, 36)
        return hit(t.x, t.y, s.w, s.h)
      }).map((t) => t.id)
      this.selN = new Set(baseN.concat(ns))
      this.selS = new Set(baseS.concat(ss))
      this.emit()
    }, () => {
      this.marquee = null
      if (!moved) {
        if (!add) this.setSelection([], [])
        else this.emit()
        return
      }
      this.emit()
      const one = this.selected
      this.opts.onSelect?.(one ? this.nodeById(one) ?? null : null)
      if (this.selCount() > 1) sfx('pick')
    })
  }
  /** Drag a node (nid) or note (sid); everything selected moves together. Shift+click toggles it in the selection. */
  private beginMove(e: PointerEvent, nid: string | null, sid: string | null) {
    const inSel = nid ? this.selN.has(nid) : this.selS.has(sid!)
    if (e.shiftKey) {
      const N = new Set(this.selN), S = new Set(this.selS)
      const set = nid ? N : S, id = (nid || sid)!
      if (set.has(id)) set.delete(id); else set.add(id)
      this.setSelection([...N], [...S])
      if (!(nid ? this.selN.has(nid) : this.selS.has(sid!))) return
    } else if (!inSel) {
      if (nid) this.select(nid); else this.selectNote(sid)
    }
    if (nid) sfx('pick')
    const items = [
      ...this.nodes.filter((n) => this.selN.has(n.id)).map((o) => ({ o, x: o.x, y: o.y })),
      ...this.stickies.filter((t) => this.selS.has(t.id)).map((o) => ({ o, x: o.x, y: o.y })),
    ]
    const hasNodes = this.nodes.some((n) => this.selN.has(n.id))
    const p0 = this.local(e)
    let moved = false, ldx = 0, ldy = 0
    track((ev) => {
      const p = this.local(ev)
      const dx = snap(p.x - p0.x), dy = snap(p.y - p0.y)
      if (dx === ldx && dy === ldy) return
      ldx = dx; ldy = dy; moved = true
      items.forEach((i) => { i.o.x = i.x + dx; i.o.y = i.y + dy })
      if (hasNodes) this.redraw(); else this.emit()
    }, () => {
      if (moved) {
        if (hasNodes) sfx('drop')
        this.changed()
      }
    })
  }
  /** Pointer position in world coords. */
  private local(e: { clientX: number; clientY: number }) {
    const r = this.el.getBoundingClientRect()
    return { x: (e.clientX - r.left - this.pan.x) / this.z, y: (e.clientY - r.top - this.pan.y) / this.z }
  }
  private beginLink(id: string, e: PointerEvent) {
    e.preventDefault()
    this.linkFrom = id
    this.dragging = true
    this.focus = null
    this.focusEdge = null
    sfx('pick')
    this.moveTemp(e)
    let moved = false
    track((ev) => { moved = true; this.moveTemp(ev) }, (ev) => {
      this.dragging = false
      // look through overlays: the first .node of THIS board under the pointer is the target
      const stack = document.elementsFromPoint ? document.elementsFromPoint(ev.clientX, ev.clientY) : [document.elementFromPoint(ev.clientX, ev.clientY)]
      let target: HTMLElement | null = null
      for (const s of stack) {
        const nd = closest(s, '.node')
        if (nd && this.el.contains(nd)) { target = nd; break }
      }
      if (moved && target && target.dataset.id !== id) {
        this.connect(id, target.dataset.id!)
        this.cancelLink()
      } else if (moved) {
        this.cancelLink()
      } // else: click without drag keeps "pick a target" mode
    })
  }
  private moveTemp(e: { clientX: number; clientY: number }) {
    const a = this.linkFrom ? this.nodeById(this.linkFrom) : undefined
    if (!a) return
    const p = this.local(e), c = this.center(a)
    this.temp = { x1: c.x, y1: c.y, x2: p.x, y2: p.y }
    this.emit()
  }
  private cancelLink() {
    if (!this.linkFrom && !this.temp && !this.dragging) return
    this.linkFrom = null
    this.dragging = false
    this.temp = null
    this.emit()
  }
}

