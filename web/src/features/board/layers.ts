/*
 * Layers (D9): what the student can hide on the board without deleting it. Cards and arrows are always there; the
 * layers are the things around them. Pure helpers, so the rules are tested apart from the board.
 */
export type LayerId = 'big' | 'details' | 'notes' | 'visual'

export const LAYERS: { id: LayerId; label: string; hint: string }[] = [
  { id: 'big', label: 'الصورة الكبيرة', hint: 'الإطارات اللي بتجمّع الـ components' },
  { id: 'details', label: 'التفاصيل', hint: 'كلمة كل سهم (الـ protocol) والسطر التاني في الكارت' },
  { id: 'notes', label: 'الـ notes', hint: 'الملاحظات الصفرا وملاحظات الكروت' },
  { id: 'visual', label: 'رسم بس', hint: 'الكروت اللي «رسم بس» ووصلاتها' },
]
const IDS = new Set<string>(LAYERS.map((l) => l.id))

/** The hidden layers from whatever was saved (an old save, a hand-edited one, nothing): unknown ids drop out. */
export function parseHidden(v: unknown): LayerId[] {
  return Array.isArray(v) ? [...new Set(v.filter((x): x is LayerId => typeof x === 'string' && IDS.has(x)))] : []
}

/** `hidden` with `id` flipped, in the order of LAYERS. */
export function toggleLayer(hidden: readonly LayerId[], id: LayerId): LayerId[] {
  const next = new Set(hidden)
  if (!next.delete(id)) next.add(id)
  return LAYERS.map((l) => l.id).filter((l) => next.has(l))
}

/** Is a note or a frame drawn? Frames are the big picture, plain notes are notes. */
export const stickyShown = (s: { kind?: string }, hidden: ReadonlySet<string>) => !hidden.has(s.kind === 'rect' ? 'big' : 'notes')

/** An arrow goes with its cards: it is hidden when either end is a hidden «رسم بس» card. */
export function edgeShown(e: { from: string; to: string }, nodes: readonly { id: string; visualOnly?: boolean }[], hidden: ReadonlySet<string>): boolean {
  if (!hidden.has('visual')) return true
  const vo = new Set(nodes.filter((n) => n.visualOnly).map((n) => n.id))
  return !vo.has(e.from) && !vo.has(e.to)
}
