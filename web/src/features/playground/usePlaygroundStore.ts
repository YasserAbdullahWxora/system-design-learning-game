/*
 * Playground saving and restoring (React migration step 5), ported from render() / save() in legacy/js/playground.js.
 * Same keys and same shapes as the legacy game, so a student's board survives the switch both ways:
 *   sd2:playground      the board (nodes, edges, stickies) + the load settings + the open use case
 *   sd2:playground:ui   drawer / scoreboard state ({ lib, sim, tab })
 *   sd2:graph:playground + sd2:pg:settings   the old v2 Playground: opened once when there is no new save
 */
import { useState } from 'react'
import type { ComponentCatalog, GraphEdge, GraphNode, Traffic } from '@/core'
import { readJSON, usePersistedState, writeJSON } from '@/app/usePersistedState'
import { spread } from './cards'
import { DEFAULT_SIM, DEFAULT_TRAFFIC, MIXES, mixTraffic, type MixId, type SimSettings } from './traffic'
import type { Sticky } from '@/features/board/types'

export const KEY = 'sd2:playground'
export const UI_KEY = 'sd2:playground:ui'
const OLD_KEY = 'sd2:graph:playground'
const OLD_SETTINGS_KEY = 'sd2:pg:settings'

/** Notes and frames on the board (features/board owns their shape). */
export type { Sticky }
export interface BoardDesign {
  nodes: GraphNode[]
  edges: GraphEdge[]
  stickies?: Sticky[]
}
interface Saved extends Partial<BoardDesign> {
  layout?: 'cards'
  traffic?: Partial<Traffic>
  farMs?: number
  spike?: number
  uc?: string | null
  mix?: string
  v?: number
}

export const START: BoardDesign = { nodes: [{ id: 'client', type: 'client', x: 40, y: 240 }], edges: [] }

/** Drop nodes whose component no longer exists (a deleted custom one) and the edges that touched them. */
export function known(g: Partial<BoardDesign>, comp: ComponentCatalog): BoardDesign {
  const nodes = (g.nodes || []).filter((n) => comp[n.type])
  const ids = new Set(nodes.map((n) => n.id))
  return { nodes, edges: (g.edges || []).filter((e) => ids.has(e.from) && ids.has(e.to)), stickies: g.stickies || [] }
}

const isMix = (m: unknown): m is MixId => typeof m === 'string' && m in MIXES

/** What the Playground opens with: the saved board (or the old v2 one, or just the user) and its load. */
export function readPlayground(comp: ComponentCatalog) {
  let saved = readJSON<Saved>(KEY)
  const sim: SimSettings = { ...DEFAULT_SIM, traffic: { ...DEFAULT_SIM.traffic } }
  let uc: string | null = null
  if (saved) {
    sim.traffic = { ...DEFAULT_TRAFFIC, ...saved.traffic }
    sim.farMs = saved.farMs || 0
    sim.spike = saved.spike || 1.3
    sim.mix = isMix(saved.mix) ? saved.mix : 'custom'
    sim.v = saved.v != null ? saved.v : 50
    uc = saved.uc || null
  } else {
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
  return { design, sim, uc }
}

export function writePlayground(g: BoardDesign, sim: SimSettings, uc: string | null) {
  writeJSON(KEY, {
    layout: 'cards',
    nodes: g.nodes,
    edges: g.edges,
    stickies: g.stickies,
    traffic: sim.traffic,
    farMs: sim.farMs,
    spike: sim.spike,
    uc,
    mix: sim.mix,
    v: sim.v,
  })
}

export interface PlaygroundUi {
  lib: boolean
  sim: boolean
  tab: 'comps' | 'uc' | 'help'
}

/**
 * The Playground's saved state, read once on open. `save` writes the board and load; `ui` / `setUi` keep the
 * scoreboard open or closed between visits (the drawer and tab are decided on open, like the legacy game).
 */
export function usePlaygroundStore(comp: ComponentCatalog) {
  const [initial] = useState(() => readPlayground(comp))
  const [ui, setUi] = usePersistedState<PlaygroundUi>(
    UI_KEY,
    () => ({ lib: window.innerWidth >= 900, sim: false, tab: 'comps' }),
    (s, init) => ({ ...init, ...(s && typeof s === 'object' ? (s as Partial<PlaygroundUi>) : {}), tab: 'comps' }),
  )
  return { initial, save: writePlayground, ui, setUi }
}
