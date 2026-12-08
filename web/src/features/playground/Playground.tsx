/**
 * Playground (React port). Plan: docs/plan-react-migration.md
 *   step 2: the board (legacy adapter), the rail and the Components drawer.
 *   step 3: the Use cases and Help tabs, «بورد فاضية», full screen, toasts.
 *   next: simulation scoreboard + dock (4), custom components + saving (5).
 * Contract: render the same data-testids as legacy/js/playground.js (see e2e/pages/playground.ts)
 * and read/write the same localStorage keys (see e2e/support/fixtures.ts → STORAGE).
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Board } from '@/features/board/Board'
import { Icon } from '@/features/board/Icon'
import { paletteDrag, sfx, type LegacyBoard } from '@/features/board/legacyBoard'
import type { UseCase } from '@/core'
import { Help } from './Help'
import { Library } from './Library'
import { UseCases } from './UseCases'
import { spread } from './cards'
import { toast } from './toast'

const EMPTY_TEXT =
  '<div class="pg-empty"><b>البورد فاضية</b><span>اسحب components من الدرج اللي على اليمين ووصّلها بالمستخدم</span><span>أو افتح <b>Use case</b> جاهزة</span></div>'
const START = { nodes: [{ id: 'client', type: 'client', x: 40, y: 240 }], edges: [] }
const TOUR_KEY = 'sd2:tour:pg:v2'

type Tab = 'comps' | 'uc' | 'help'
const TABS: Record<Tab, { title: string; hint: string; icon: string; label: string; testId?: string }> = {
  comps: { title: 'Components', hint: 'اسحب على البورد أو دوس', icon: 'app', label: 'Components', testId: 'pg-tab-comps' },
  uc: { title: 'Use cases', hint: 'تصميمات جاهزة', icon: 'layers', label: 'Use cases', testId: 'pg-tab-usecases' },
  help: { title: 'إزاي تلعب', hint: '', icon: 'help', label: 'مساعدة', testId: 'pg-tab-help' },
}
const typing = (t: EventTarget | null) => {
  const el = t as HTMLElement | null
  return !!el && (/INPUT|TEXTAREA|SELECT/.test(el.tagName || '') || el.isContentEditable)
}

export function Playground() {
  // the board is an imperative handle (a ref); `ready` re-runs the layout once it exists
  const board = useRef<LegacyBoard | null>(null)
  const [ready, setReady] = useState(false)
  // the drawer starts open (you need components), except on phones
  const [libOpen, setLibOpen] = useState(() => window.innerWidth >= 600)
  const [tab, setTab] = useState<Tab>('comps')
  const [tip, setTip] = useState<string | null>(null)
  // the use case on the board (null = the student's own design)
  const [uc, setUc] = useState<string | null>(null)
  const [full, setFull] = useState(false)
  // no tour popping up on its own: the Help button carries a dot until it is opened
  const [helpNew, setHelpNew] = useState(() => {
    try {
      return !localStorage.getItem(TOUR_KEY)
    } catch {
      return false
    }
  })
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
  }, [ready, libOpen, full])

  /* Full screen: the shell covers the page (is-full) and the browser goes full screen when it can. */
  const toggleFull = useCallback(() => {
    setFull((on) => {
      const next = !on
      const de = document.documentElement
      if (next && de.requestFullscreen) de.requestFullscreen().catch(() => {})
      if (!next && document.fullscreenElement) document.exitFullscreen().catch(() => {})
      return next
    })
    sfx('click')
  }, [])
  useEffect(() => {
    const onFs = () => !document.fullscreenElement && setFull(false)
    const onKey = (e: KeyboardEvent) => {
      if (typing(e.target) || document.querySelector('.overlay')) return
      if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
        e.preventDefault()
        toggleFull()
      }
      if (e.key === 'Escape' && !document.fullscreenElement) setFull(false)
    }
    document.addEventListener('fullscreenchange', onFs)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('fullscreenchange', onFs)
      window.removeEventListener('keydown', onKey)
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    }
  }, [toggleFull])

  /* A rail button opens its tab; clicking the tab that is already open closes the drawer (so does its X). */
  const openTab = (t: Tab) => {
    sfx('click')
    if (libOpen && tab === t) return setLibOpen(false)
    setTab(t)
    setLibOpen(true)
    if (t === 'help') setHelpNew(false)
  }
  const clear = () => {
    const b = board.current
    if (!b || b.running) return
    b.clear()
    setUc(null)
    toast('اتمسح. Ctrl+Z يرجّعه.')
  }
  const blank = () => {
    const b = board.current
    if (!b || b.running) return
    b.clear()
    setUc(null)
    b.fit()
    toast('بورد فاضية. Ctrl+Z يرجّع اللي كان موجود.', 'good')
  }
  /* Load a prebuilt design with its own traffic; the previous board goes on the undo stack. */
  const loadUc = (u: UseCase) => {
    const b = board.current
    if (!b || b.running) return
    // TODO(step 4): the traffic panel takes over st.traffic / mix / spike
    b.traffic = { ...u.traffic }
    b.farMs = u.farMs || 0
    b.setGraph({ nodes: spread(u.nodes), edges: u.edges }, true)
    b.changed()
    b.fit()
    setUc(u.id)
    sfx('unlock')
    toast('اتفتح: ' + u.title + '. Ctrl+Z يرجّع تصميمك القديم.', 'good')
  }
  const head = TABS[tab]

  return (
    <div ref={shell} className={'pg-shell' + (libOpen ? '' : ' lib-closed') + (full ? ' is-full' : '')} style={{ top: 0 }} data-testid="pg-shell">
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
        onToast={toast}
      />

      <nav ref={rail} className="pg-rail fl" aria-label="Playground">
        {(Object.keys(TABS) as Tab[]).map((t) => {
          const on = libOpen && tab === t
          return (
            <button
              key={t}
              className={'rb' + (on ? ' on' : '') + (t === 'help' && helpNew ? ' new' : '')}
              aria-pressed={on}
              data-testid={TABS[t].testId}
              onClick={() => openTab(t)}
            >
              <Icon name={TABS[t].icon} size={20} />
              <span>{TABS[t].label}</span>
            </button>
          )
        })}
        <span className="grow" />
        <button
          className="rb sm"
          data-testid="pg-fullscreen"
          title={full ? 'اخرج من Full screen (F)' : 'Full screen (F)'}
          aria-label="Full screen"
          aria-pressed={full}
          onClick={toggleFull}
        >
          <Icon name={full ? 'exitfs' : 'fullscreen'} size={18} />
        </button>
        <button className="rb sm danger" data-testid="pg-clear" title="امسح البورد (Ctrl+Z يرجّعها)" aria-label="امسح البورد" onClick={clear}>
          <Icon name="trash" size={18} />
        </button>
        <button className="rb sm" data-testid="pg-library-open" title="افتح / اقفل الدرج" aria-label="افتح / اقفل الدرج" onClick={() => setLibOpen((o) => !o)}>
          <Icon name="panel" size={18} />
        </button>
      </nav>

      <aside ref={lib} className="pg-lib fl" data-testid="pg-library">
        <header className="lib-head">
          <b>{head.title}</b>
          <span className="lib-hint">{head.hint}</span>
          <button className="lib-hide" data-testid="pg-library-hide" title="اقفل" aria-label="اقفل" onClick={() => setLibOpen(false)}>
            <Icon name="x" size={16} />
          </button>
        </header>
        {tab === 'comps' && (
          <Library
            tip={tip}
            onTip={setTip}
            onPick={(e, type) => {
              const b = board.current
              if (b && !b.running) paletteDrag(e, type, b)
            }}
          />
        )}
        {tab === 'uc' && (
          <div className="lib-body">
            <UseCases current={uc} onLoad={loadUc} onBlank={blank} />
          </div>
        )}
        {tab === 'help' && (
          <div className="lib-body">
            <Help onKeys={() => board.current?.toggleKeys(true)} />
          </div>
        )}
      </aside>
    </div>
  )
}
