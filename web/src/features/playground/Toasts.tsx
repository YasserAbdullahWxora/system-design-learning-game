import { useSyncExternalStore } from 'react'
import { getToasts, subscribe } from './toast'

/** Renders the toasts raised with toast() (same DOM as legacy: .toast-wrap > .toast). */
export function Toasts() {
  const list = useSyncExternalStore(subscribe, getToasts)
  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className={'toast ' + (t.kind || '')}>
          {t.text}
        </div>
      ))}
    </div>
  )
}
