/*
 * The board's public surface: the options <Board> takes and the imperative handle (`BoardApi`) the Playground
 * panels call. Step 2 of the migration defined this surface around the legacy board; step 6 rebuilt the board in
 * React behind the same surface, so the Playground did not change.
 */
import type { Analysis, Autoscale, CacheMode, CloudId, EdgeTraffic, Evaluation, Graph, Traffic } from '@/core'

export interface BoardOptions {
  mode?: 'edit' | 'mini'
  /** 'full' = tldraw-style toolbox with shortcuts (the Playground) */
  tools?: 'full' | 'basic'
  /** a board to look at: drag to pan, wheel to zoom, nothing to edit (shared links) */
  readOnly?: boolean
  /** plain wheel pans (full-screen canvas); otherwise only Ctrl+wheel zooms */
  wheelPan?: boolean
  /** wide Ink & Paper cards with rounded right-angle arrows (the Playground) */
  cards?: boolean
  /** hovering a card shows what the component is (default on; the Playground turns it off for a clean board) */
  tips?: boolean
  traffic?: Traffic
  farMs?: number
  /** HTML shown while the board only has the user (client) */
  emptyText?: string
  onChange?: (g: Graph) => void
  onSelect?: (node: BoardNode | null) => void
  onToast?: (text: string, kind?: string) => void
}

export interface BoardNode {
  id: string
  type: string
  x: number
  y: number
  label?: string
  /** the card's own size when the student resized it (Playground cards); missing = the default card */
  w?: number
  h?: number
  /** «رسم بس» (R4): drawn on the board, left out of the simulation */
  visualOnly?: boolean
  /** C3: how many copies run (missing = 1), what one copy handles, and a CDN / Cache's own hit rate (0..1) */
  instances?: number
  capacity?: number
  hitRate?: number
  /** C16: it adds and removes instances by itself (min..max) */
  autoscale?: Autoscale
  /** C17: retries, timeout (ms), Rate Limiter (req/s), Circuit Breaker */
  retries?: number
  timeoutMs?: number
  rateLimit?: number
  breaker?: boolean
  /** C12 / C20: the region it runs in */
  region?: string
  /** C18: how a Cache takes writes (missing = cache-aside) */
  cacheMode?: CacheMode
  /** a note attached to the card (D12): it moves with the card and is drawn in the exported picture */
  note?: string
}
/**
 * An arrow. `kind` / `protocol` / `auto: false` only when the student chose (core/edges.ts). `bend` (card mode):
 * how far the student dragged the arrow's middle piece from where the board puts it (px); missing = not moved.
 */
export interface BoardEdge {
  from: string
  to: string
  kind?: 'sync' | 'async' | 'replication'
  protocol?: string
  auto?: boolean
  bend?: number
  /** the side of the card the arrow leaves from / arrives at, when the student picked one (missing = the board decides) */
  fromSide?: EdgeSide
  toSide?: EdgeSide
  /** where along that side (0 = its start: left or top, 1 = its end) the student put the end; missing = the board spreads it */
  fromAt?: number
  toAt?: number
  /** what the arrow carries (C2); missing = everything */
  carries?: EdgeTraffic
}
/** A card's side: left, right, top, bottom. */
export type EdgeSide = 'l' | 'r' | 't' | 'b'
/** A note (text) or, with kind 'rect', a frame. */
export interface Sticky { id: string; kind?: 'rect'; x: number; y: number; w?: number; h?: number; text: string }
/** A read-only label placed on the board by a level (not editable). */
export interface BoardLabel { x: number; y: number; text: string }
export interface BoardPad { top: number; right: number; bottom: number; left: number; x?: number }
export interface BoardGraph { nodes: BoardNode[]; edges: BoardEdge[]; stickies?: Sticky[]; notes?: BoardLabel[] }
/** What setGraph accepts: saved designs and use cases may lack positions (they default to 0). */
export interface BoardInput {
  nodes?: (Omit<BoardNode, 'x' | 'y'> & { x?: number; y?: number })[]
  edges?: BoardEdge[]
  stickies?: Sticky[]
  notes?: BoardLabel[]
  cloud?: CloudId
}
export type Pins = Record<string, { n: number; sev: string }>

/** What the Playground calls on the board. */
export interface BoardApi {
  el: HTMLElement
  hint: HTMLElement
  nodes: BoardNode[]
  running: boolean
  cards: boolean
  traffic: Traffic
  farMs: number
  fitPad: BoardPad | null
  /** the .world layer that pans and zooms (glides while jumping to a note) */
  world: HTMLElement | null
  z: number
  getGraph(): Graph & { stickies?: Sticky[]; cloud?: CloudId }
  /** D11: the cloud whose names the cards show, and a way to change it */
  cloud: CloudId
  setCloud(c: CloudId): void
  nodeById(id: string): BoardNode | undefined
  center(n: BoardNode): { x: number; y: number }
  setView(x: number, y: number, z?: number): void
  burst(x: number, y: number, color: string, n: number): void
  /** `keepHistory` = keep the undo stack; the caller calls changed() so the previous design is one Ctrl+Z away */
  setGraph(g: BoardInput, keepHistory?: boolean): void
  convertTo(id: string, type: string): void
  changed(): void
  clear(): void
  setSelection(nodeIds: string[], stickyIds: string[]): void
  /** select an arrow by its "from>to" key (null = none) */
  selectEdge(key: string | null): void
  deleteSelected(): void
  fit(): void
  undo(): void
  redo(): void
  /** «رتّب البورد» */
  tidy(): void
  sizeCanvas(): void
  render(): void
  addNode(type: string, x?: number, y?: number): void
  /** null clears the marks (the Playground keeps the board clean while traffic is off) */
  paint(m: Evaluation | null): void
  setPins(pins: Pins): void
  highlight(ids: string[]): void
  startLive(an: Analysis): void
  stopLive(): void
  setScenario(an: Analysis): void
  toggleKeys(on?: boolean): void
  /** hide these layers (D9: 'big' | 'details' | 'notes' | 'visual') */
  setLayers(hidden: readonly string[]): void
  /** show or hide the minimap (D13) */
  setMinimap(on: boolean): void
  destroy(): void
}
