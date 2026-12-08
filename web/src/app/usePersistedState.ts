/*
 * The one place the React app touches localStorage (docs/plan-react-migration.md → "قواعد").
 * On the Yehia Tech platform these two helpers are what we swap for the platform's storage API.
 */
import { useCallback, useState } from 'react'

export function readJSON<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) as string) as T | null
  } catch {
    return null
  }
}

export function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* quota / private mode */
  }
}

/** useState that starts from `localStorage[key]` (when `restore` accepts it) and writes every change back. */
export function usePersistedState<T>(key: string, init: () => T, restore: (saved: unknown, init: T) => T = (s, i) => (s == null ? i : (s as T))) {
  const [value, set] = useState<T>(() => restore(readJSON(key), init()))
  const setPersisted = useCallback(
    (next: T | ((prev: T) => T)) => {
      set((prev) => {
        const v = typeof next === 'function' ? (next as (p: T) => T)(prev) : next
        writeJSON(key, v)
        return v
      })
    },
    [key],
  )
  return [value, setPersisted] as const
}
