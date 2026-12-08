/**
 * Playground (React port). Plan: docs/plan-react-migration.md
 *   step 2: the board (legacy adapter), the rail and the Components drawer.
 *   step 3: the Use cases and Help tabs, «بورد فاضية», full screen, toasts.
 *   step 4: the simulation scoreboard (metrics, verdict, notes, cost) and dock (load, live traffic, Chaos).
 *   step 5: saving and restoring (sd2:playground, sd2:playground:ui), custom components (create, edit, delete).
 *   step 6: the board itself is React (features/board), no legacy adapter any more.
 * Contract: render the same data-testids as legacy/js/playground.js (see e2e/pages/playground.ts)
 * and read/write the same localStorage keys (see e2e/support/fixtures.ts → STORAGE).
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Board } from '@/features/board/Board'
import { Icon } from '@/features/board/Icon'
import { paletteDrag } from '@/features/board/paletteDrag'
import { sfx } from '@/features/board/legacyHelpers'
import type { BoardApi } from '@/features/board/types'
import type { CustomComponent, UseCase } from '@/core'
import { registry } from '@/features/board/registry'
import { CustomComponentModal } from './CustomComponentModal'
import { usePlaygroundStore, type BoardDesign } from './usePlaygroundStore'
import { Help } from './Help'
import { Library } from './Library'
import { SimPanel } from './SimPanel'
import { type SimSettings } from './traffic'
import { CATS, type Graph } from '@/core'
import { UseCases } from './UseCases'
import { spread } from './cards'
import { toast } from './toast'

const EMPTY_TEXT =
  '<div class="pg-empty"><b>البورد فاضية</b><span>اسحب components من الدرج اللي على اليمين ووصّلها بالمستخدم</span><span>أو افتح <b>Use case</b> جاهزة</span></div>'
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
  const board = useRef<BoardApi | null>(null)
  const [inst, setInst] = useState<BoardApi | null>(null)
  const ready = !!inst
  // the saved board and load (sd2:playground) and the scoreboard's open state (sd2:playground:ui)
  const { initial, save, ui, setUi } = usePlaygroundStore(registry.comp)
  // the drawer starts open on an empty board (you need components), except on phones; a design gets the screen
  const [libOpen, setLibOpen] = useState(() => window.innerWidth >= 600 && initial.design.nodes.length <= 1)
  const [tab, setTab] = useState<Tab>('comps')
  const [tip, setTip] = useState<string | null>(null)
  // the use case on the board (null = the student's own design)
  const [uc, setUc] = useState<string | null>(initial.uc)
  const [full, setFull] = useState(false)
  // the load the student simulates, and the design as of the last board change (both re-run the analysis)
  const [sim, setSim] = useState<SimSettings>(initial.sim)
  const [design, setDesign] = useState<Graph | null>(null)
  const simOpen = ui.sim
  const setSimOpen = useCallback((open: boolean) => setUi((u) => ({ ...u, sim: open })), [setUi])
  // the custom component form (null = closed); `libRev` redraws the drawer after a custom component changes
  const [cc, setCc] = useState<{ existing: CustomComponent | null; name?: string } | null>(null)
  const [libRev, setLibRev] = useState(0)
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
  const score = useRef<HTMLDivElement>(null)
  const simHead = useRef<HTMLButtonElement>(null)
  const dock = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.body.classList.add('pg-app')
    return () => document.body.classList.remove('pg-app')
  }, [])

  const onReady = useCallback((b: BoardApi | null) => {
    if (b) {
      b.setGraph(initial.design)
      requestAnimationFrame(() => b.fit())
    }
    board.current = b
    setInst(b)
    setDesign(b ? b.getGraph() : null)
  }, [initial])

  // every board change, load change and use case switch is saved (same shape as the legacy game)
  useEffect(() => {
    const b = board.current
    if (!ready || !b || !design) return
    save(b.getGraph() as unknown as BoardDesign, sim, uc)
  }, [ready, design, sim, uc, save])

  // the board animates live traffic with the same load the panel analyzes
  useEffect(() => {
    const b = board.current
    if (!ready || !b) return
    b.traffic = sim.traffic
    b.farMs = sim.farMs
  }, [ready, sim.traffic, sim.farMs])

  /* Fit the design into the free area: right of the tools, under the scoreboard, above the dock, left of the rail (+ drawer). */
  useLayoutEffect(() => {
    const b = board.current
    if (!ready || !b) return
    const layout = () => {
      const sh = shell.current!
      const scoreH = score.current!.offsetHeight
      const right = rail.current!.offsetWidth + 20 + (libOpen ? lib.current!.offsetWidth + 12 : 0)
      // the vertical tools sit under the (closed) scoreboard
      sh.style.setProperty('--simH', scoreH + simHead.current!.offsetHeight + 34 + 'px')
      b.fitPad = { top: scoreH + 56, right, left: 64, bottom: dock.current!.offsetHeight + 30 }
      // the dock centers in the free area, never under the drawer
      sh.style.setProperty('--freeR', right + 'px')
      sh.classList.toggle('dock-compact', sh.clientWidth - right - 140 < 800)
      // keep the empty-board hint in the free area, to the right of the user (client)
      b.hint.style.padding = `0 ${right}px 0 ${64 + 200}px`
      b.sizeCanvas()
    }
    layout()
    // the scoreboard grows when a design starts to count; the dock when the load mix changes
    const ro = new ResizeObserver(layout)
    ro.observe(score.current!)
    ro.observe(dock.current!)
    window.addEventListener('resize', layout)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', layout)
    }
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
    // a use case brings its own load (per kind, so the usage mix becomes «مخصص»)
    setSim((s) => ({ ...s, traffic: { ...u.traffic }, mix: 'custom', farMs: u.farMs || 0, spike: u.spike || 1.3 }))
    b.setGraph({ nodes: spread(u.nodes), edges: u.edges }, true)
    b.changed()
    b.fit()
    setUc(u.id)
    sfx('unlock')
    toast('اتفتح: ' + u.title + '. Ctrl+Z يرجّع تصميمك القديم.', 'good')
  }
  /* ---------- custom components ---------- */
  const saveCustom = (c: CustomComponent) => {
    const b = board.current
    const isNew = !c.id
    registry.saveCustom(c)
    setCc(null)
    setLibRev((r) => r + 1)
    setTab('comps')
    setLibOpen(true)
    if (b) {
      b.render()
      setDesign(b.getGraph())
    }
    sfx('unlock')
    toast(isNew ? `${c.label} اتضاف تحت ${catLabel(c.catId)}. اسحبه على الـ board.` : `اتحفظ ${c.label}.`, 'good')
  }
  const deleteCustom = (id: string) => {
    const b = board.current
    const c = registry.comp[id]
    if (!b || !c) return
    const used = b.nodes.filter((n) => n.type === id)
    if (!window.confirm('تمسح "' + c.label + '"؟' + (used.length ? ' هيتمسح كمان من الـ board (' + used.length + ').' : ''))) return
    if (used.length) {
      b.setSelection(used.map((n) => n.id), [])
      b.deleteSelected()
    }
    registry.deleteCustom(id)
    setLibRev((r) => r + 1)
    setTip(null)
  }
  const head = TABS[tab]

  return (
    <div ref={shell} className={'pg-shell' + (libOpen ? '' : ' lib-closed') + (simOpen ? ' sim-open' : '') + (full ? ' is-full' : '')} style={{ top: 0 }} data-testid="pg-shell">
      <Board
        className="pg-canvas"
        testId="pg-board"
        mode="edit"
        tools="full"
        wheelPan
        cards
        emptyText={EMPTY_TEXT}
        onReady={onReady}
        onChange={() => setDesign(board.current!.getGraph())}
        onSelect={(n) => n && n.type !== 'client' && setTip(n.type)}
        onToast={toast}
      />

      <SimPanel
        board={inst}
        design={design}
        sim={sim}
        setSim={setSim}
        open={simOpen}
        setOpen={setSimOpen}
        scoreRef={score}
        headRef={simHead}
        dockRef={dock}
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
            key={libRev}
            tip={tip}
            onTip={setTip}
            onPick={(e, type) => {
              const b = board.current
              if (b && !b.running) paletteDrag(e, type, b)
            }}
            onNew={(name) => setCc({ existing: null, name })}
            onEdit={(id) => setCc({ existing: registry.custom.find((c) => c.id === id) || null })}
            onDelete={deleteCustom}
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

      {cc && <CustomComponentModal existing={cc.existing} presetName={cc.name} onSave={saveCustom} onClose={() => setCc(null)} />}
    </div>
  )
}

const catLabel = (id: string) => CATS.find((k) => k.id === id)?.label ?? ''
