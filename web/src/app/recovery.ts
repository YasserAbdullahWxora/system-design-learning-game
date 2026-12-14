/*
 * D8: what the error screen can do without touching the crashed UI. The board that was open is never deleted:
 * `startFreshBoard` adds an empty one next to it and makes it the current board (the old one stays in the boards list).
 */
import { openBoards, type BoardStorage } from '@/core'

export function startFreshBoard(storage: BoardStorage | null): string | null {
  if (!storage) return null
  try {
    const boards = openBoards(storage, () => ({}))
    boards.create({}, undefined)
    return boards.current.name
  } catch {
    return null
  }
}
