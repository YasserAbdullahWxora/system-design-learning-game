/**
 * Playground (React port). Plan: docs/plan-react-migration.md
 *   step 2: the board (legacy adapter), the rail and the Components drawer.
 *   step 3: the Use cases and Help tabs, «بورد فاضية», full screen, toasts.
 *   step 4: the simulation side panel (verdict, metrics, notes; only while traffic runs) and dock (live traffic, Chaos).
 *   step 5: saving and restoring (sd2:playground, sd2:playground:ui), custom components (create, edit, delete).
 *   step 6: the board itself is React (features/board), no legacy adapter any more.
 *   R1 (real tool): Export / Import the design as a JSON file (core/schema.ts decides, app/files.ts touches the browser).
 *   R5: many boards and their versions (core/boards.ts) in the file bar, and Export as SVG / PNG / PDF, drawn from the board itself (features/board/exportImage.ts).
 *   «تقدير»: a back-of-the-envelope calculator in the drawer (core/estimate.ts); it can set the board's load.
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
import { blankBoard, fromSaved, usePlaygroundStore, type BoardDesign, type Opened } from './usePlaygroundStore'
import { FileBar, type ExportFormat } from './FileBar'
import { Estimator } from './Estimator'
import { Help } from './Help'
import { Library } from './Library'
import { SimPanel } from './SimPanel'
import { type SimSettings } from './traffic'
import { CATS, fileSlug, type Traffic, fromBoard, fromJSON, missingCustom, toBoard, toJSON, type BoardData, type BoardLike, type Graph } from '@/core'
import { datedName, downloadBlob, downloadText, readText } from '@/app/files'
import { boardToSVG, svgToPDF, svgToPNG } from '@/features/board/exportImage'
import { UseCases } from './UseCases'
import { spread } from './cards'
import { toast } from './toast'

/** The empty board: a small faded «+» mark, no sentence (the drawer and Use cases are right there). */
const EMPTY_TEXT =
  '<div class="pg-empty-icon" role="img" aria-label="البورد فاضية"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></div>'
const TOUR_KEY = 'sd2:tour:pg:v2'

type Tab = 'comps' | 'uc' | 'calc' | 'help'
const TABS: Record<Tab, { title: string; hint: string; icon: string; label: string; testId?: string }> = {
  comps: { title: 'Components', hint: 'اسحب على البورد أو دوس', icon: 'app', label: 'Components', testId: 'pg-tab-comps' },
  uc: { title: 'Use cases', hint: 'تصميمات جاهزة', icon: 'layers', label: 'Use cases', testId: 'pg-tab-usecases' },
  calc: { title: 'تقدير الحجم', hint: 'Back-of-the-envelope', icon: 'calc', label: 'تقدير', testId: 'pg-tab-estimate' },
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
  const { initial, boards, save, ui, setUi } = usePlaygroundStore(registry.comp)
  // the file bar re-reads the boards after each save or board change (`boardsRev`); `saves` flashes «اتحفظ»
  const [boardsRev, setBoardsRev] = useState(0)
  const [saves, setSaves] = useState(0)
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
  const score = useRef<HTMLElement>(null)
  const panelShown = useRef(false)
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
    if (save(b.getGraph() as unknown as BoardDesign, sim, uc)) {
      setSaves((n) => n + 1)
      setBoardsRev((n) => n + 1)
    }
  }, [ready, design, sim, uc, save])

  // the board animates live traffic with the same load the panel analyzes
  useEffect(() => {
    const b = board.current
    if (!ready || !b) return
    b.traffic = sim.traffic
    b.farMs = sim.farMs
  }, [ready, sim.traffic, sim.farMs])

  /* Fit the design into the free area: right of the tools, under the side panel (only there while traffic runs), above the dock, left of the rail (+ drawer). */
  useLayoutEffect(() => {
    const b = board.current
    if (!ready || !b) return
    const layout = () => {
      const sh = shell.current!
      // the side panel (only while traffic runs) takes the left column; the tools hide meanwhile (editing is locked)
      const scoreW = score.current!.offsetWidth
      const right = rail.current!.offsetWidth + 20 + (libOpen ? lib.current!.offsetWidth + 12 : 0)
      // the vertical tools sit at the top left (tools top = 26px + simH)
      sh.style.setProperty('--simH', '-16px')
      b.fitPad = { top: 64, right, left: scoreW ? scoreW + 30 : 64, bottom: dock.current!.offsetHeight + 30 }
      // the side panel just came or went (traffic started / stopped): glide the design into the free area
      if (!!scoreW !== panelShown.current) {
        panelShown.current = !!scoreW
        b.world?.classList.add('glide')
        b.fit()
        setTimeout(() => b.world?.classList.remove('glide'), 400)
      }
      // the dock centers in the free area, never under the drawer
      sh.style.setProperty('--freeR', right + 'px')
      sh.classList.toggle('dock-compact', sh.clientWidth - right - 140 < 800)
      // keep the empty-board hint in the free area, to the right of the user (client)
      b.hint.style.padding = `0 ${right}px 0 ${64 + 200}px`
      b.sizeCanvas()
    }
    layout()
    // the side panel shows / hides with live traffic and grows with its notes; the dock grows while traffic runs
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
  /* «جرّب الحمل ده على البورد»: the estimate becomes the load (per kind, so the mix is «مخصص») and its peak */
  const applyEstimate = (traffic: Traffic, peak: number) => {
    const round = (v: number) => Math.round(v * 100) / 100
    const t: Traffic = { static: round(traffic.static), read: round(traffic.read), write: round(traffic.write), upload: round(traffic.upload) }
    setSim((s) => ({ ...s, traffic: t, mix: 'custom', spike: peak }))
    sfx('unlock')
    const total = Math.round(t.static + t.read + t.write + t.upload)
    toast('الحمل بقى ' + total + ' req/s، والذروة x' + peak + '. شغّل الـ traffic وشوف التصميم يستحمل؟', 'good')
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
  /* ---------- the design as a file (R1) ---------- */
  const fileInput = useRef<HTMLInputElement>(null)
  const exportJson = () => {
    const b = board.current
    if (!b) return
    const d = fromBoard(b.getGraph() as unknown as BoardLike, registry.comp, registry.custom, boards.current.name)
    downloadText(datedName('system-design', 'json'), toJSON(d))
    toast('اتحفظ الملف (JSON).', 'good')
  }
  const importJson = async (file: File | undefined) => {
    const b = board.current
    if (!b || !file || b.running) return
    const r = fromJSON(await readText(file), registry.comp)
    if (!r.ok) {
      toast('مش قادر أفتح الملف: ' + r.errors[0] + (r.errors.length > 1 ? ` (و${r.errors.length - 1} مشاكل تانية)` : ''), 'bad')
      return
    }
    // custom components from another machine are saved first, so their nodes are known
    const added = missingCustom(r.design, registry.comp)
    added.forEach((c) => registry.saveCustom({ ...c }))
    if (added.length) setLibRev((n) => n + 1)
    b.setGraph(toBoard(r.design), true)
    b.changed()
    b.fit()
    setUc(null)
    toast('اتفتح الملف. Ctrl+Z يرجّع تصميمك القديم.', 'good')
  }
  /* ---------- boards and versions (R5): core/boards.ts keeps them, the board shows the current one ---------- */
  /** Put a saved board on the canvas with its own load and use case. `keepHistory`: one Ctrl+Z brings back what was there. */
  const show = (data: BoardData, keepHistory = false) => {
    const b = board.current
    if (!b) return
    const o: Opened = fromSaved(data as never, registry.comp)
    b.setGraph(o.design, keepHistory)
    if (keepHistory) b.changed()
    setSim(o.sim)
    setUc(o.uc)
    setDesign(b.getGraph())
    setBoardsRev((n) => n + 1)
    requestAnimationFrame(() => b.fit())
  }
  const switchBoard = (id: string) => {
    if (board.current?.running) return
    show(boards.switchTo(id))
    toast('اتفتحت: ' + boards.current.name, 'good')
  }
  const newBoard = () => {
    if (board.current?.running) return
    boards.create(blankBoard())
    show(boards.load())
    toast('بورد جديدة: ' + boards.current.name + '. بورداتك التانية في القايمة فوق.', 'good')
  }
  const copyBoard = () => {
    if (board.current?.running) return
    const from = boards.current.name
    boards.duplicate(boards.current.id)
    show(boards.load())
    toast('اتعملت نسخة من ' + from + '. إنت بتعدّل في النسخة دلوقتي.', 'good')
  }
  const renameBoard = (id: string, name: string) => {
    if (boards.rename(id, name)) setBoardsRev((n) => n + 1)
  }
  const deleteBoard = (id: string) => {
    const b = boards.list().find((x) => x.id === id)
    if (!b || !window.confirm('تمسح البورد "' + b.name + '" ونسخها؟ مش هتقدر ترجّعها.')) return
    const wasCurrent = id === boards.current.id
    if (!boards.remove(id)) return
    if (wasCurrent) show(boards.load())
    else setBoardsRev((n) => n + 1)
    toast('اتمسحت ' + b.name + '.')
  }
  const restoreVersion = (vid: string) => {
    if (board.current?.running) return
    const data = boards.restore(vid)
    if (!data) return
    show(data, true)
    toast('رجعت للنسخة دي. Ctrl+Z يرجّع اللي كان موجود.', 'good')
  }
  const nameVersion = (name: string) => {
    const v = boards.nameVersion(name)
    if (!v) return
    setBoardsRev((n) => n + 1)
    toast('اتحفظت النسخة: ' + v.name, 'good')
  }
  const exporting = useRef(false)
  const exportAs = async (format: ExportFormat) => {
    const b = board.current
    if (!b || exporting.current) return
    exporting.current = true
    const name = boards.current.name
    const file = fileSlug(name) + '.' + format
    if (format === 'pdf') toast('بنجهّز الـ PDF…')
    try {
      // one SVG drawn from the board as it looks; PNG and PDF are made from it (features/board/exportImage.ts)
      const svg = await boardToSVG(b, name)
      if (format === 'svg') downloadText(file, svg, 'image/svg+xml')
      else downloadBlob(file, format === 'png' ? await svgToPNG(svg) : await svgToPDF(svg, name))
      toast('اتحفظت الصورة (' + format.toUpperCase() + ').', 'good')
    } catch (err) {
      console.error(err)
      toast('معرفناش نطلّع الصورة. جرّب تاني.', 'bad')
    } finally {
      exporting.current = false
    }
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
        tips={false}
        emptyText={EMPTY_TEXT}
        onReady={onReady}
        onChange={() => setDesign(board.current!.getGraph())}
        onSelect={(n) => n && n.type !== 'client' && setTip(n.type)}
        onToast={toast}
      />

      <FileBar
        boards={boards}
        rev={boardsRev}
        saves={saves}
        onSwitch={switchBoard}
        onNew={newBoard}
        onCopy={copyBoard}
        onRename={renameBoard}
        onDelete={deleteBoard}
        onRestore={restoreVersion}
        onNameVersion={nameVersion}
        onImport={() => fileInput.current?.click()}
        onExport={exportAs}
      />

      <SimPanel
        board={inst}
        design={design}
        sim={sim}
        useCase={uc}
        open={simOpen}
        setOpen={setSimOpen}
        scoreRef={score}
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
        <button className="rb sm" data-testid="pg-export" title="نزّل التصميم كملف JSON" aria-label="Export JSON" onClick={exportJson}>
          <FileIcon dir="down" />
        </button>
        <button className="rb sm" data-testid="pg-import" title="افتح ملف JSON" aria-label="Import JSON" onClick={() => fileInput.current?.click()}>
          <FileIcon dir="up" />
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          hidden
          data-testid="pg-import-file"
          onChange={(e) => {
            void importJson(e.target.files?.[0])
            e.target.value = ''
          }}
        />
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
        {tab === 'calc' && (
          <div className="lib-body">
            <Estimator design={design} onApply={applyEstimate} />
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

/** Download (down) / open (up) a file. The legacy icon set has neither, and legacy is frozen. */
function FileIcon({ dir }: { dir: 'down' | 'up' }) {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />
      {dir === 'down' ? <path d="M12 4v11m-4-4 4 4 4-4" /> : <path d="M12 15V4m-4 4 4-4 4 4" />}
    </svg>
  )
}

const catLabel = (id: string) => CATS.find((k) => k.id === id)?.label ?? ''
