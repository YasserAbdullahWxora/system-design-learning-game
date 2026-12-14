/*
 * Presentation mode (D10): the frames are the slides. The chrome hides (`presenting` on the shell), the board flies
 * from frame to frame, and a small bar under it says which slide this is. Arrows, space and Esc work.
 */
import { useEffect, useRef, useState } from 'react'
import type { BoardApi } from '@/features/board/types'
import { slidesOf, viewFor, type SlideBox } from '@/features/board/slides'

type Props = { board: BoardApi; onExit: () => void }

export function Presenter({ board, onExit }: Props) {
  const slides = useRef<SlideBox[]>(slidesOf(board.getGraph().stickies || []))
  const before = useRef<{ x: number; y: number; z: number } | null>(null)
  const [i, setI] = useState(0)
  const n = slides.current.length

  useEffect(() => {
    const b = board as BoardApi & { pan?: { x: number; y: number } }
    before.current = { x: b.pan?.x ?? 0, y: b.pan?.y ?? 0, z: b.z }
    board.world?.classList.add('present-glide')
    return () => {
      board.world?.classList.remove('present-glide')
      const v = before.current
      if (v) board.setView(v.x, v.y, v.z)
    }
  }, [board])

  useEffect(() => {
    const go = () => {
      const s = slides.current[i]
      if (!s) return
      const v = viewFor(s, board.el.clientWidth, board.el.clientHeight)
      board.setView(v.x, v.y, v.z)
    }
    go()
    window.addEventListener('resize', go)
    return () => window.removeEventListener('resize', go)
  }, [board, i])

  useEffect(() => {
    const step = (d: number) => setI((c) => Math.max(0, Math.min(n - 1, c + d)))
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const k = e.key
      let used = true
      if (k === 'Escape') onExit()
      else if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown' || k === ' ' || k === 'Enter') step(1)
      else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp') step(-1)
      else if (k === 'Home') setI(0)
      else if (k === 'End') setI(n - 1)
      else used = false
      if (used) {
        e.preventDefault()
        e.stopImmediatePropagation()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [n, onExit])

  const cur = slides.current[i]
  return (
    <div className="pg-present fl" data-testid="pg-present" role="region" aria-label="العرض">
      <button className="pp-btn" data-testid="pg-present-prev" aria-label="السلايد اللي قبله" disabled={i === 0} onClick={() => setI(i - 1)}>
        ›
      </button>
      <span className="pp-count latin" data-testid="pg-present-count" aria-live="polite">{i + 1} / {n}</span>
      <b className="pp-title" data-testid="pg-present-title" dir="auto">{cur?.text || 'سلايد ' + (i + 1)}</b>
      <button className="pp-btn" data-testid="pg-present-next" aria-label="السلايد اللي بعده" disabled={i === n - 1} onClick={() => setI(i + 1)}>
        ‹
      </button>
      <button className="pp-exit" data-testid="pg-present-exit" onClick={onExit}>خروج (Esc)</button>
    </div>
  )
}
