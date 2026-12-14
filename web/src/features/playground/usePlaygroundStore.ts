/*
 * Playground saving and restoring (React migration step 5), ported from render() / save() in legacy/js/playground.js.
 * Same keys and same shapes as the legacy game, so a student's board survives the switch both ways:
 *   sd2:playground      the board (nodes, edges, stickies) + the load settings + the open use case
 *   sd2:playground:ui   drawer / scoreboard state ({ lib, sim, tab })
 *   sd2:graph:playground + sd2:pg:settings   the old v2 Playground: opened once when there is no new save
 * R5: the student has many boards (core/boards.ts, `sd3:boards`). The first time, the board above becomes the first
 * one. The board being edited is still written to `sd2:playground` too, so that key keeps holding it (the shared e2e
 * contract and the frozen legacy game read it).
 * A2: each board keeps its own «تقدير» numbers (`estimate`). Before A2 there was one set for every board under
 * `sd3:estimate`; a board saved before A2 opens with that set, and keeps its own from its next save on.
 */
import { useEffect, useState } from 'react'
import { DEFAULT_ESTIMATE, DESIGN_VERSION, migrateDesign, openBoards, readEstimate, parseCloud, type BoardData, type Boards, type CloudId, type ComponentCatalog, type EstimateInput, type GraphEdge, type GraphNode, type Traffic } from '@/core'
import { readJSON, usePersistedState, writeJSON } from '@/app/usePersistedState'
import { setStorageStatus } from '@/app/storageStatus'
import { spread } from './cards'
import { DEFAULT_SIM, DEFAULT_TRAFFIC, MIXES, mixTraffic, type MixId, type SimSettings } from './traffic'
import type { Sticky } from '@/features/board/types'

export const KEY = 'sd2:playground'
export const UI_KEY = 'sd2:playground:ui'
const OLD_KEY = 'sd2:graph:playground'
const OLD_SETTINGS_KEY = 'sd2:pg:settings'
/** Before A2: one «تقدير» for every board. Only read, for boards saved before each board had its own. */
export const OLD_ESTIMATE_KEY = 'sd3:estimate'

/** Notes and frames on the board (features/board owns their shape). */
export type { Sticky }
export interface BoardDesign {
  nodes: GraphNode[]
  edges: GraphEdge[]
  stickies?: Sticky[]
  /** D11: the cloud whose names the board shows; missing = the generic names (a board saved before it) */
  cloud?: CloudId
}
interface Saved extends Partial<BoardDesign> {
  layout?: 'cards'
  traffic?: Partial<Traffic>
  farMs?: number
  spike?: number
  uc?: string | null
  mix?: string
  v?: number
  /** shape of the saved design (core/nodeConfig.ts DESIGN_VERSION): missing = saved before C2 / C3 */
  design?: number
  estimate?: Partial<EstimateInput>
}

export const START: BoardDesign = { nodes: [{ id: 'client', type: 'client', x: 40, y: 240 }], edges: [] }

/** Drop nodes whose component no longer exists (a deleted custom one) and the edges that touched them. */
export function known(g: Partial<BoardDesign>, comp: ComponentCatalog): BoardDesign {
  const nodes = (g.nodes || []).filter((n) => comp[n.type])
  const ids = new Set(nodes.map((n) => n.id))
  // C3 / C2: a board saved before them has no instances / capacity / hit rate / carries (nothing to add: the defaults
  // apply); a bad value in a hand-edited one is dropped
  const { nodes: ns, edges } = migrateDesign({ nodes, edges: (g.edges || []).filter((e) => ids.has(e.from) && ids.has(e.to)) })
  return { nodes: ns, edges, stickies: g.stickies || [], ...(g.cloud && parseCloud(g.cloud) !== 'generic' ? { cloud: parseCloud(g.cloud) } : {}) }
}

const isMix = (m: unknown): m is MixId => typeof m === 'string' && m in MIXES

export interface Opened {
  design: BoardDesign
  sim: SimSettings
  uc: string | null
  /** the board's «تقدير» numbers */
  estimate: EstimateInput
}

/** One saved board (the `sd2:playground` shape, also what each board in `sd3:boards` holds) → what the Playground opens. */
export function fromSaved(saved: Saved | null, comp: ComponentCatalog): Opened {
  return readSaved(saved, comp, false)
}

/** What the Playground opens with: the saved board (or the old v2 one, or just the user) and its load. */
export function readPlayground(comp: ComponentCatalog): Opened {
  return readSaved(readJSON<Saved>(KEY), comp, true)
}

function readSaved(saved: Saved | null, comp: ComponentCatalog, oldToo: boolean): Opened {
  const sim: SimSettings = { ...DEFAULT_SIM, traffic: { ...DEFAULT_SIM.traffic } }
  let uc: string | null = null
  // a board saved before A2 has no numbers of its own: it opens with the ones every board shared then
  const estimate = readEstimate(saved && typeof saved === 'object' && saved.estimate ? saved.estimate : readJSON(OLD_ESTIMATE_KEY))
  if (saved && typeof saved === 'object') {
    sim.traffic = { ...DEFAULT_TRAFFIC, ...saved.traffic }
    sim.farMs = saved.farMs || 0
    sim.spike = saved.spike || 1.3
    sim.mix = isMix(saved.mix) ? saved.mix : 'custom'
    sim.v = saved.v != null ? saved.v : 50
    uc = saved.uc || null
  } else if (oldToo) {
    // first visit after the redesign: bring over the old Playground's board and load settings
    const old = readJSON<Partial<BoardDesign>>(OLD_KEY)
    const os = readJSON<{ mix?: string; v?: number }>(OLD_SETTINGS_KEY) || {}
    if (old && old.nodes) saved = { nodes: old.nodes, edges: old.edges }
    if (isMix(os.mix) && os.mix !== 'custom') sim.mix = os.mix
    if (os.v != null) sim.v = os.v
  }
  if (sim.mix !== 'custom') sim.traffic = mixTraffic(sim.mix, sim.v)
  let design = START
  if (saved && saved.nodes) {
    // boards saved before the card redesign were laid out for the small tiles: spread them once
    design = known({ ...saved, nodes: saved.layout === 'cards' ? saved.nodes : spread(saved.nodes) }, comp)
  }
  return { design, sim, uc, estimate }
}

/** One board as it is saved. */
export function toSaved(g: BoardDesign, sim: SimSettings, uc: string | null, estimate: EstimateInput = DEFAULT_ESTIMATE) {
  return {
    layout: 'cards' as const,
    design: DESIGN_VERSION,
    nodes: g.nodes,
    edges: g.edges,
    stickies: g.stickies,
    ...(g.cloud && g.cloud !== 'generic' ? { cloud: g.cloud } : {}),
    traffic: sim.traffic,
    farMs: sim.farMs,
    spike: sim.spike,
    uc,
    mix: sim.mix,
    v: sim.v,
    estimate,
  }
}

export function writePlayground(g: BoardDesign, sim: SimSettings, uc: string | null, estimate?: EstimateInput) {
  writeJSON(KEY, toSaved(g, sim, uc, estimate))
}

/** A new board: just the user, with the usual load and the usual «تقدير» numbers. */
export const blankBoard = (): BoardData => toSaved(START, DEFAULT_SIM, null, DEFAULT_ESTIMATE) as unknown as BoardData

/** The student's boards. The first time, the board saved under `sd2:playground` (or the old v2 one) becomes the first. */
export function openPlaygroundBoards(comp: ComponentCatalog): Boards {
  // D6: a refused write turns the «not saved» banner on; the next write that goes through turns it off
  const onWrite = (ok: boolean) => setStorageStatus({ full: !ok })
  let storage: Storage | null = null
  try {
    storage = localStorage
  } catch {
    /* no storage: the boards live in memory */
  }
  return openBoards(storage, () => {
    const p = readPlayground(comp)
    return toSaved(p.design, p.sim, p.uc, p.estimate) as unknown as BoardData
  }, { onWrite })
}

export interface PlaygroundUi {
  lib: boolean
  sim: boolean
  tab: 'comps' | 'uc' | 'help'
  /** D13 / D9: design or simulation mode, the hidden layers, the minimap (features/playground/viewMode.ts reads them) */
  mode?: string
  hidden?: string[]
  minimap?: boolean
}

/**
 * The Playground's saved state, read once on open. `save` writes the board and load; `ui` / `setUi` keep the
 * scoreboard open or closed between visits (the drawer and tab are decided on open, like the legacy game).
 */
export function usePlaygroundStore(comp: ComponentCatalog) {
  const [boards] = useState(() => openPlaygroundBoards(comp))
  const [initial] = useState(() => fromSaved(boards.load() as Saved, comp))
  /** Save the board being edited (in its board and in `sd2:playground`). Returns false when nothing changed. */
  const [save] = useState(() => (g: BoardDesign, sim: SimSettings, uc: string | null, estimate: EstimateInput) => {
    // D6: while another tab owns the board, this one writes nothing (not even the `sd2:playground` copy)
    if (boards.conflicted()) {
      setStorageStatus({ conflict: true })
      return false
    }
    writePlayground(g, sim, uc, estimate)
    return boards.save(toSaved(g, sim, uc, estimate) as unknown as BoardData)
  })
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key.startsWith('sd3:board')) setStorageStatus({ conflict: boards.conflicted() })
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [boards])
  const [ui, setUi] = usePersistedState<PlaygroundUi>(
    UI_KEY,
    () => ({ lib: window.innerWidth >= 900, sim: false, tab: 'comps' }),
    (s, init) => ({ ...init, ...(s && typeof s === 'object' ? (s as Partial<PlaygroundUi>) : {}), tab: 'comps' }),
  )
  return { initial, boards, save, ui, setUi }
}
