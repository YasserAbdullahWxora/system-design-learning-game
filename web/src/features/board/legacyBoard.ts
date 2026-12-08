/*
 * The legacy board (legacy/js/board.js) loaded as-is, plus the typed surface the React code uses.
 * Step 6 of the migration replaces this with a React board that keeps the same surface.
 */
import { SD } from './legacySD'
import type { Analysis, Graph, Traffic } from '@/core'
import '@legacy/js/icons.js'
import '@legacy/js/sound.js'
import '@legacy/js/board.js'

export interface BoardOptions {
  mode?: 'edit' | 'mini'
  /** 'full' = tldraw-style toolbox with shortcuts (the Playground) */
  tools?: 'full' | 'basic'
  /** plain wheel pans (full-screen canvas); otherwise only Ctrl+wheel zooms */
  wheelPan?: boolean
  /** wide Ink & Paper cards with rounded right-angle arrows (the Playground) */
  cards?: boolean
  traffic?: Traffic
  farMs?: number
  /** HTML shown while the board only has the user (client) */
  emptyText?: string
  onChange?: () => void
  onSelect?: (node: BoardNode | null) => void
  onToast?: (text: string, kind?: string) => void
}

export interface BoardNode { id: string; type: string; x: number; y: number }
export interface BoardPad { top: number; right: number; bottom: number; left: number }

/** What React calls on the legacy board. Keep it small: every method here is one step 6 has to rebuild. */
export interface LegacyBoard {
  el: HTMLElement
  hint: HTMLElement
  nodes: BoardNode[]
  running: boolean
  cards: boolean
  traffic: Traffic
  farMs: number
  fitPad: BoardPad | null
  /** the .world layer that pans and zooms (step 4: glide while jumping to a note) */
  world: HTMLElement | null
  z: number
  getGraph(): Graph
  nodeById(id: string): BoardNode | undefined
  center(n: BoardNode): { x: number; y: number }
  setView(x: number, y: number, z?: number): void
  burst(x: number, y: number, color: string, n: number): void
  /** `keepHistory` = push the current graph on the undo stack first */
  setGraph(g: Partial<Graph>, keepHistory?: boolean): void
  changed(): void
  clear(): void
  setSelection(nodeIds: string[], stickyIds: string[]): void
  deleteSelected(): void
  fit(): void
  sizeCanvas(): void
  render(): void
  addNode(type: string, x?: number, y?: number): void
  paint(m: unknown): void
  setPins(pins: Record<string, { n: number; sev: string }>): void
  highlight(ids: string[]): void
  startLive(an: Analysis): void
  stopLive(): void
  setScenario(an: Analysis): void
  toggleKeys(on?: boolean): void
  destroy(): void
}

type BoardCtor = new (host: HTMLElement, opts: BoardOptions) => LegacyBoard
type PaletteDrag = (e: PointerEvent, type: string, board: LegacyBoard) => void

export const LegacyBoardClass = SD.Board as BoardCtor
/** Drag a component from a palette onto the board (a click without moving adds it at a free spot). */
export const paletteDrag = SD.paletteDrag as PaletteDrag
/** Inline SVG icon markup from the legacy icon set. */
export const iconHtml = SD.icon as (name: string, size?: number, cls?: string) => string
export const sfx = SD.sfx as (name: string, arg?: unknown) => void
