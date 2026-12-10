/*
 * The two legacy helpers the React app still shares with the vanilla game: the inline-SVG icon set
 * (legacy/js/icons.js) and the sound effects (legacy/js/sound.js). The board itself is React now (step 6);
 * these stay shared so both versions look and sound the same, until the other screens move over.
 */
import '@legacy/js/icons.js'
import '@legacy/js/sound.js'

const SD = (globalThis as unknown as { SD: Record<string, unknown> }).SD

const legacyIcon = SD.icon as (name: string, size?: number, cls?: string) => string

/** Icons the legacy set doesn't have (the Advanced block, R3), drawn the same way (24×24, 2px square strokes). */
const EXTRA: Record<string, string> = {
  gateway: '<path d="M3 21V9l9-6 9 6v12"/><path d="M9 21v-7h6v7M3 21h18"/>',
  frontend: '<rect x="3" y="4" width="18" height="16"/><path d="M3 9h18M6 6.5h.01M9 6.5h.01M10 13l-2 2 2 2M14 13l2 2-2 2"/>',
  topic: '<circle cx="5" cy="12" r="2"/><path d="M7 12h4M11 12l8-6M11 12h8M11 12l8 6"/>',
  plug: '<path d="M9 3v5M15 3v5M6 8h12v4a6 6 0 0 1-12 0zM12 18v3"/>',
  // the Playground's «تقدير» tab (back-of-the-envelope calculator)
  calc: '<rect x="5" y="3" width="14" height="18"/><path d="M8 7h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15v3M8 18h.01M12 18h.01"/>',
}

/** Inline SVG icon markup from the legacy icon set (plus the few icons it doesn't have). */
export const iconHtml = (name: string, size?: number, cls?: string): string =>
  EXTRA[name] ? legacyIcon('', size, cls).replace('</svg>', EXTRA[name] + '</svg>') : legacyIcon(name, size, cls)
export const sfx = SD.sfx as (name: string, arg?: unknown) => void
