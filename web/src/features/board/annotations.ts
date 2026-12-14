/*
 * Notes attached to components (D12). The note is saved on the node (`note`), so it moves with the card, is copied
 * with it and is deleted with it. Pure helpers: the text rule and where the note sits next to its card.
 */
export const NOTE_MAX = 200

/** What is kept of what was typed: lines joined, trimmed, cut at NOTE_MAX. Empty = no note. */
export function cleanNote(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX)
}

/** The note's box: under its card, the card's left edge, at least as wide as a note is readable. */
export function annoBox(n: { x: number; y: number }, size: { w: number; h: number }): { x: number; y: number; w: number } {
  return { x: n.x, y: n.y + size.h + 8, w: Math.min(260, Math.max(150, size.w)) }
}
