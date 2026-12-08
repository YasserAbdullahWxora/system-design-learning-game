import { useSyncExternalStore } from 'react'

/* Hash routes (#/playground, #/build/mvp ...) exactly like the legacy game, so old links keep working.
   In the Next.js platform this hook is replaced by the router; screens only receive `view` and `arg`. */
const read = () => {
  const [view = 'home', arg] = (location.hash.replace(/^#\/?/, '') || 'home').split('/')
  return `${view}/${arg ?? ''}`
}
const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}

export function useHashRoute() {
  const [view, arg] = useSyncExternalStore(subscribe, read, () => 'home/').split('/')
  return { view, arg: arg || undefined }
}

/** Go to a route (`'build'`, `'build/t104'`). In Next.js this becomes router.push. */
export function go(path: string) {
  location.hash = '#/' + path
}
