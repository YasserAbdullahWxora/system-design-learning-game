/*
 * <Board>: React adapter around the legacy board (docs/plan-react-migration.md, step 2).
 * The legacy board owns the DOM inside the host div (drag, connect, undo, zoom, simulation); React owns the host.
 * Options are read once on mount; callbacks always call the latest props. The parent talks to the board through
 * `onReady` (it receives the instance, and null on unmount).
 */
import { useEffect, useLayoutEffect, useRef } from 'react'
import { LegacyBoardClass, type BoardOptions, type LegacyBoard } from './legacyBoard'

type Props = BoardOptions & {
  onReady?: (board: LegacyBoard | null) => void
  className?: string
  testId?: string
}

export function Board({ onReady, className, testId, onChange, onSelect, onToast, ...options }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const latest = useRef({ onReady, onChange, onSelect, onToast, options })
  useLayoutEffect(() => {
    latest.current = { onReady, onChange, onSelect, onToast, options }
  })

  useEffect(() => {
    const el = host.current!
    const cb = latest.current
    const board = new LegacyBoardClass(el, {
      ...cb.options,
      onChange: () => latest.current.onChange?.(),
      onSelect: (n) => latest.current.onSelect?.(n),
      onToast: (t, k) => latest.current.onToast?.(t, k),
    })
    cb.onReady?.(board)
    return () => {
      latest.current.onReady?.(null)
      board.destroy()
      el.innerHTML = ''
    }
  }, [])

  return <div ref={host} className={className} data-testid={testId} />
}
