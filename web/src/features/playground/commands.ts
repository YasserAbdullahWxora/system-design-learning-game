/*
 * The command palette's list (D15): every command the Playground has, by name, so Ctrl+K reaches all of them.
 * Pure: `filterCommands` decides what a search shows, so it can be tested without a browser.
 */
export interface Command {
  id: string
  title: string
  /** what kind of command it is (shown small, and searched too) */
  group: string
  /** a shortcut to show, if it has one */
  keys?: string
  /** more words that find it */
  words?: string
  /** a command that cannot run now stays out of the list */
  enabled?: boolean
  run: () => void
}

/** lower case, no Arabic marks, ا for أ إ آ, ي for ى, ه for ة: so a typo of the keyboard layout still finds it */
export const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[ً-ٟـ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')

/** The commands that match every word of `q`, best first (a title that starts with the word, then one that has it, then the rest). */
export function filterCommands(cmds: Command[], q: string, max = 40): Command[] {
  const on = cmds.filter((c) => c.enabled !== false)
  const words = norm(q).split(/\s+/).filter(Boolean)
  if (!words.length) return on.slice(0, max)
  const scored: { c: Command; s: number }[] = []
  for (const c of on) {
    const title = norm(c.title)
    const hay = title + ' ' + norm(c.group) + ' ' + norm(c.words || '')
    if (!words.every((w) => hay.includes(w))) continue
    const s = words.reduce((a, w) => a + (title.startsWith(w) ? 0 : title.includes(w) ? 1 : 2), 0)
    scored.push({ c, s })
  }
  return scored.sort((a, b) => a.s - b.s).slice(0, max).map((x) => x.c)
}
