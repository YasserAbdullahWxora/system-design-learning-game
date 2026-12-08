/*
 * Bridge to the legacy board (docs/plan-react-migration.md, step 2).
 *
 * legacy/js/board.js reads a handful of globals off `globalThis.SD`: the component catalog (SD.COMP), the engine
 * (SD.analyze), icons (SD.icon) and sounds (SD.sfx). The catalog and the engine come from the TypeScript core, so
 * the React app has one source of truth for the data; icons and sounds still come from the legacy helpers.
 * Import order matters: SD must hold COMP and analyze before board.js runs.
 */
import { analyze, createCustomRegistry, type AnalyzeOptions, type Graph } from '@/core'

type LegacySD = Record<string, unknown>
const g = globalThis as unknown as { SD?: LegacySD }
const SD: LegacySD = (g.SD = g.SD || {})

/** Built-in + custom components ('sd:custom'), shared by the board and the Playground panels. */
export const registry = createCustomRegistry(typeof localStorage === 'undefined' ? null : localStorage)

SD.COMP = registry.comp
SD.analyze = (G: Graph, opts?: AnalyzeOptions | null) => analyze(G, opts, registry.comp)

export { SD }
