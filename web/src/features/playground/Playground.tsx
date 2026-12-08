/**
 * Playground (React port). Plan: docs/plan-react-migration.md
 *   step 2 (this file): the board (legacy adapter), the rail and the Components drawer.
 *   next: Use cases + help tabs (3), simulation scoreboard + dock (4), custom components + saving (5).
 * Contract: render the same data-testids as legacy/js/playground.js (see e2e/pages/playground.ts)
 * and read/write the same localStorage keys (see e2e/support/fixtures.ts → STORAGE).
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Board } from '@/features/board/Board'
import { Icon } from '@/features/board/Icon'
import { paletteDrag, sfx, type LegacyBoard } from '@/features/board/legacyBoard'
import { Library } from './Library'

const EMPTY_TEXT =
  '<div class="pg-empty"><b>البورد فاضية</b><span>اسحب components من الدرج اللي على اليمين ووصّلها بالمستخدم</span><span>أو افتح <b>Use case</b> جاهزة</span></div>'
const START = { nodes: [{ id: 'client', type: 'client', x: 40, y: 240 }], edges: [] }

export function Playground() {
  // the board is an imperative handle (a ref); `ready` re-runs the layout once it exists
  const board = useRef<LegacyBoard | null>(null)
  const [ready, setReady] = useState(false)
  // the drawer starts open (you need components), except on phones
  const [libOpen, setLibOpen] = useState(() => window.innerWidth >= 600)
  const [tip, setTip] = useState<string | null>(null)
  const shell = useRef<HTMLDivElement>(null)
  const rail = useRef<HTMLElement>(null)
  const lib = useRef<HTMLElement>(null)

  useEffect(() => {
    document.body.classList.add('pg-app')
    return () => document.body.classList.remove('pg-app')
  }, [])

  const onReady = useCallback((b: LegacyBoard | null) => {
    if (b) {
      b.setGraph(START)
      requestAnimationFrame(() => b.fit())
    }
    board.current = b
    setReady(!!b)
  }, [])

  /* Fit the design into the free area: right of the tools, left of the rail (+ drawer). */
  useLayoutEffect(() => {
    const b = board.current
    if (!ready || !b) return
    const layout = () => {
      const right = rail.current!.offsetWidth + 20 + (libOpen ? lib.current!.offsetWidth + 12 : 0)
      b.fitPad = { top: 56, right, left: 64, bottom: 30 }
      shell.current!.style.setProperty('--freeR', right + 'px')
      // keep the empty-board hint in the free area, to the right of the user (client)
      b.hint.style.padding = `0 ${right}px 0 ${64 + 200}px`
      b.sizeCanvas()
    }
    layout()
    window.addEventListener('resize', layout)
    return () => window.removeEventListener('resize', layout)
  }, [ready, libOpen])

  const toggleComps = () => {
    sfx('click')
    setLibOpen((o) => !o)
  }
  const clear = () => {
    const b = board.current
    if (!b || b.running) return
    b.clear()
  }

  return (
    <div ref={shell} className={'pg-shell' + (libOpen ? '' : ' lib-closed')} style={{ top: 0 }} data-testid="pg-shell">
      <Board
        className="pg-canvas"
        testId="pg-board"
        mode="edit"
        tools="full"
        wheelPan
        cards
        emptyText={EMPTY_TEXT}
        onReady={onReady}
        onSelect={(n) => n && n.type !== 'client' && setTip(n.type)}
      />

      <nav ref={rail} className="pg-rail fl" aria-label="Playground">
        <button className={'rb' + (libOpen ? ' on' : '')} aria-pressed={libOpen} data-testid="pg-tab-comps" onClick={toggleComps}>
          <Icon name="app" size={20} />
          <span>Components</span>
        </button>
        <span className="grow" />
        <button className="rb sm danger" data-testid="pg-clear" title="امسح البورد (Ctrl+Z يرجّعها)" aria-label="امسح البورد" onClick={clear}>
          <Icon name="trash" size={18} />
        </button>
        <button className="rb sm" data-testid="pg-library-open" title="افتح / اقفل الدرج" aria-label="افتح / اقفل الدرج" onClick={() => setLibOpen((o) => !o)}>
          <Icon name="panel" size={18} />
        </button>
      </nav>

      <aside ref={lib} className="pg-lib fl" data-testid="pg-library">
        <header className="lib-head">
          <b>Components</b>
          <span className="lib-hint">اسحب على البورد أو دوس</span>
          <button className="lib-hide" data-testid="pg-library-hide" title="اقفل" aria-label="اقفل" onClick={() => setLibOpen(false)}>
            <Icon name="x" size={16} />
          </button>
        </header>
        <Library
          tip={tip}
          onTip={setTip}
          onPick={(e, type) => {
            const b = board.current
            if (b && !b.running) paletteDrag(e, type, b)
          }}
        />
      </aside>
    </div>
  )
}
