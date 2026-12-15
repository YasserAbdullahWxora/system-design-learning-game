/** "Double-click to rename" is shown once, the first time a frame is drawn; the flag lives in localStorage. */
const KEY = 'sd:hint:frame-rename'
const store = () => (typeof localStorage === 'undefined' ? null : localStorage)

/** True the first time only: asking marks it as seen. */
export function takeRenameHint(): boolean {
  const s = store()
  try {
    if (s?.getItem(KEY)) return false
    s?.setItem(KEY, '1')
  } catch { /* storage blocked: show it, nothing to remember */ }
  return true
}
