/*
 * Toasts (ported from SD.toast in legacy/js/app.js): same DOM (.toast-wrap > .toast.good|bad), 2.8 s each.
 * `toast()` can be called from anywhere (React handlers or the legacy board's onToast); <Toasts> renders them.
 */
type Toast = { id: number; text: string; kind?: string }

let items: Toast[] = []
export const getToasts = () => items
let nextId = 1
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function toast(text: string, kind?: string) {
  const id = nextId++
  items = [...items, { id, text, kind }]
  emit()
  setTimeout(() => {
    items = items.filter((t) => t.id !== id)
    emit()
  }, 2800)
}

export const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
