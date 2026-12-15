/*
 * Presentation mode (D10): the frames are the slides. The chrome hides (`presenting` on the shell), the board flies
 * from frame to frame, and a small bar under it says which slide this is. Arrows, space and Esc work.
 */
import { useEffect, useRef, useState } from 'react'
import type { BoardApi } from '@/features/board/types'
import { overviewOf, slidesOf, viewFor, type SlideBox } from '@/features/board/slides'

/** the slide bar (36px + its 18px gap) must never sit on a slide */
const BAR = 64

type Props = { board: BoardApi; onExit: () => void }

export function Presenter({ board, onExit }: Props) {
  // the whole design first (when there are two frames or more), then every frame in reading order
  const [slides] = useState<SlideBox[]>(() => {
    const g = board.getGraph()
    const frames = slidesOf(g.stickies || [])
    const all = overviewOf(g.nodes, frames, 'نظرة عامة')
    return all ? [all, ...frames] : frames
  })
  const before = useRef<{ x: number; y: number; z: number } | null>(null)
  const [i, setI] = useState(0)
  const n = slides.length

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
      const s = slides[i]
      if (!s) return
      const v = viewFor(s, board.el.clientWidth, board.el.clientHeight, 48, BAR)
      board.setView(v.x, v.y, v.z)
    }
    go()
    // the board changes size when the panels hide for the show (no window resize): follow the board itself
    const ro = new ResizeObserver(go)
    ro.observe(board.el)
    window.addEventListener('resize', go)
    return () => { ro.disconnect(); window.removeEventListener('resize', go) }
  }, [board, i, slides])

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

  const cur = slides[i]
  return (
    <div className="pg-present fl" data-testid="pg-present" role="region" aria-label="العرض">
      <button className="pp-btn" data-testid="pg-present-prev" aria-label="السلايد اللي قبله" disabled={i === 0} onClick={() => setI(i - 1)}>
        ›
      </button>
      <span className="pp-count latin" data-testid="pg-present-count" aria-live="polite">{i + 1} / {n}</span>
      <b className="pp-title" data-testid="pg-present-title" dir="auto">{cur?.text || 'Frame ' + (i + 1)}</b>
      <button className="pp-btn" data-testid="pg-present-next" aria-label="السلايد اللي بعده" disabled={i === n - 1} onClick={() => setI(i + 1)}>
        ‹
      </button>
      <button className="pp-exit" data-testid="pg-present-exit" onClick={onExit}>خروج (Esc)</button>
    </div>
  )
}
