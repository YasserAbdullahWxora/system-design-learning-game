/*
 * The two legacy helpers the React app still shares with the vanilla game: the inline-SVG icon set
 * (legacy/js/icons.js) and the sound effects (legacy/js/sound.js). The board itself is React now (step 6);
 * these stay shared so both versions look and sound the same, until the other screens move over.
 */
import '@legacy/js/icons.js'
import '@legacy/js/sound.js'

const SD = (globalThis as unknown as { SD: Record<string, unknown> }).SD

/** Inline SVG icon markup from the legacy icon set. */
export const iconHtml = SD.icon as (name: string, size?: number, cls?: string) => string
export const sfx = SD.sfx as (name: string, arg?: unknown) => void
