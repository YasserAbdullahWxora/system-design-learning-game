/*
 * Design mode and simulation mode (D13). In design mode the scoreboard and the dock are gone, so the board is only
 * for drawing; simulation mode is the Playground as it always was. Saved with the drawer state, not with a board.
 */
import { parseHidden, type LayerId } from '@/features/board/layers'

export type ViewMode = 'design' | 'sim'

/** An old save has no mode: it opens as the Playground always did. */
export const parseMode = (v: unknown): ViewMode => (v === 'design' ? 'design' : 'sim')

/** The view settings saved in `sd2:playground:ui`: the mode, the hidden layers, the minimap. */
export interface ViewPrefs { mode: ViewMode; hidden: LayerId[]; minimap: boolean }
export const DEFAULT_VIEW: ViewPrefs = { mode: 'sim', hidden: [], minimap: false }

export function parseView(s: unknown): ViewPrefs {
  const o = s && typeof s === 'object' ? (s as Record<string, unknown>) : {}
  return { mode: parseMode(o.mode), hidden: parseHidden(o.hidden), minimap: o.minimap === true }
}
