/*
 * D6: what the app knows about saving, so a failed save is never silent.
 *   full      the browser refused a write (storage full / private mode): the last change is NOT saved
 *   conflict  another tab saved the board this tab is showing: this tab stops saving until the student picks a side
 */
export interface StorageStatus {
  full: boolean
  conflict: boolean
}

let status: StorageStatus = { full: false, conflict: false }
const listeners = new Set<() => void>()

export const getStorageStatus = () => status
export const subscribeStorageStatus = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
export function setStorageStatus(patch: Partial<StorageStatus>) {
  const next = { ...status, ...patch }
  if (next.full === status.full && next.conflict === status.conflict) return
  status = next
  listeners.forEach((l) => l())
}
