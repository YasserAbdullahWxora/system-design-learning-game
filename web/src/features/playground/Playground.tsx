/**
 * Playground (React port). Plan: docs/plan-react-migration.md
 *   step 2: the board (legacy adapter), the rail and the Components drawer.
 *   step 3: the Use cases and Help tabs, «بورد فاضية», full screen, toasts.
 *   step 4: the simulation side panel (verdict, metrics, notes; only while traffic runs) and dock (live traffic, Chaos).
 *   step 5: saving and restoring (sd2:playground, sd2:playground:ui), custom components (create, edit, delete).
 *   step 6: the board itself is React (features/board), no legacy adapter any more.
 *   R5: many boards and their versions (core/boards.ts) in the file bar, and Export as SVG / PNG / PDF, drawn from the board itself (features/board/exportImage.ts).
 *   «تقدير»: a back-of-the-envelope calculator in the drawer (core/estimate.ts); it can set the board's load.
 * Contract: render the same data-testids as legacy/js/playground.js (see e2e/pages/playground.ts)
 * and read/write the same localStorage keys (see e2e/support/fixtures.ts → STORAGE).
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Board } from '@/features/board/Board'
import { Icon } from '@/features/board/Icon'
import { paletteDrag } from '@/features/board/paletteDrag'
import { sfx } from '@/features/board/legacyHelpers'
import type { BoardApi } from '@/features/board/types'
import type { CustomComponent } from '@/core'
import { registry } from '@/features/board/registry'
import { CustomComponentModal } from './CustomComponentModal'
import { blankBoard, fromSaved, toSaved, usePlaygroundStore, type BoardDesign, type Opened } from './usePlaygroundStore'
import { FileBar, type ExportFormat } from './FileBar'
import { Estimator } from './Estimator'
import { Help } from './Help'
import { ImportDialog } from './ImportDialog'
import { useConfirm } from './ConfirmDialog'
import { Library } from './Library'
import { SimPanel } from './SimPanel'
import { type SimSettings } from './traffic'
import { CATS, CLOUDS, USECASES, cloudName, parseCloud, allTemplates, checkRequirements, designDoc, estimate as runEstimate, evaluate, exportFileName, exportToastText, fileSlug, makeTemplate, readTemplates, requirementsFor, shareLink, simGraph, templateRequirements, toMermaid, writeTemplates, type ImportedDiagram, type Traffic, type BoardData, type Graph, type EstimateInput, type DocSection, type Template } from '@/core'
import { downloadBlob, downloadText } from '@/app/files'
import { boardToSVG, svgToPDF, svgToPNG } from '@/features/board/exportImage'
import { UseCases, type SaveTemplateInput } from './UseCases'
import { ViewControls } from './ViewControls'
import { Presenter } from './Presenter'
import { CommandPalette } from './CommandPalette'
import type { Command } from './commands'
import { LAYERS, toggleLayer } from '@/features/board/layers'
import { slidesOf } from '@/features/board/slides'
import { parseView, type ViewMode } from './viewMode'
import type { LayerId } from '@/features/board/layers'
import { spread } from './cards'
import { toast } from './toast'
import { StorageBanner } from './StorageBanner'
import { setStorageStatus } from '@/app/storageStatus'

/** The empty board: a small faded «+» mark, no sentence (the drawer and Use cases are right there). */
const EMPTY_TEXT =
  '<div class="pg-empty-icon" role="img" aria-label="البورد فاضية"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></div>'
const TOUR_KEY = 'sd2:tour:pg:v2'

const safeStorage = (): Storage | null => {
  try {
    return localStorage
  } catch {
    return null
  }
}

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

/** Below this width the side panels take turns (an iPad Pro 11″ in landscape is 1194px). */
const COMPACT_BELOW = 1200

/** The shell's size class: tablets get one side panel at a time, small tablets a bottom rail. */
function breakpointOf(w: number) {
  return w < 700 ? ' compact narrow' : w < COMPACT_BELOW ? ' compact' : ''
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
  const [confirmAsk, confirmNode] = useConfirm()
  const [saves, setSaves] = useState(0)
  // the drawer starts open on an empty board (you need components), except on phones; a design gets the screen
  const [libOpen, setLibOpen] = useState(() => window.innerWidth >= 700 && initial.design.nodes.length <= 1)
  const [tab, setTab] = useState<Tab>('comps')
  // tablets: «compact» (< 1100px) = the side panels take turns; «narrow» (< 700px) = the rail is a bottom row and the drawer a sheet
  const [bp, setBp] = useState(() => breakpointOf(window.innerWidth))
  // live traffic starting on a tablet closes the drawer: the results need the room
  const onLive = useCallback((live: boolean) => { if (live && window.innerWidth < COMPACT_BELOW) setLibOpen(false) }, [])
  const [tip, setTip] = useState<string | null>(null)
  // the use case on the board (null = the student's own design)
  const [uc, setUc] = useState<string | null>(initial.uc)
  const [full, setFull] = useState(false)
  // D10: presenting the frames as slides
  const [presenting, setPresenting] = useState(false)
  // D15: the Ctrl+K command palette
  const [cmdk, setCmdk] = useState(false)
  // the student's own templates (B5), next to the shipped ones in the Use cases tab
  const [mine, setMine] = useState<Template[]>(() => readTemplates(safeStorage()))
  const templates = useMemo(() => allTemplates(mine), [mine])
  // the load the student simulates, and the design as of the last board change (both re-run the analysis)
  const [sim, setSim] = useState<SimSettings>(initial.sim)
  // the board's «تقدير» numbers (A2: saved with the board, so each board keeps its own)
  const [est, setEst] = useState<EstimateInput>(initial.estimate)
  const [design, setDesign] = useState<ReturnType<BoardApi['getGraph']> | null>(null)
  const simOpen = ui.sim
  // D13 / D9: design or simulation mode, the hidden layers and the minimap (saved with the drawer state)
  const view = useMemo(() => parseView(ui), [ui])
  const setView = useCallback((v: Partial<ReturnType<typeof parseView>>) => setUi((u) => ({ ...u, ...v })), [setUi])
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

  // the board draws the hidden layers and the minimap as the view settings say
  useEffect(() => {
    const b = board.current
    if (!ready || !b) return
    b.setLayers(view.hidden)
    b.setMinimap(view.minimap)
  }, [ready, view.hidden, view.minimap])

  // every board change, load change and use case switch is saved (same shape as the legacy game)
  useEffect(() => {
    const b = board.current
    if (!ready || !b || !design) return
    if (save(b.getGraph() as unknown as BoardDesign, sim, uc, est)) {
      setSaves((n) => n + 1)
      setBoardsRev((n) => n + 1)
    }
  }, [ready, design, sim, uc, est, save])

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
      // tablets: below 1200px the side panels take turns; below 700px the rail is a bottom row and the drawer a sheet
      const narrow = sh.clientWidth < 700
      setBp(breakpointOf(sh.clientWidth))
      const right = narrow ? 0 : rail.current!.offsetWidth + 20 + (libOpen ? lib.current!.offsetWidth + 12 : 0)
      // the two bars at the top may wrap on a small screen: whatever sits under them starts below the lower one
      let bars = 0
      sh.querySelectorAll<HTMLElement>('.pg-filebar, .pg-view').forEach((el) => {
        if (el.offsetParent) bars = Math.max(bars, el.offsetTop + el.offsetHeight)
      })
      sh.style.setProperty('--barsB', bars + 8 + 'px')
      // the vertical tools sit at the top left (tools top = 26px + simH)
      sh.style.setProperty('--simH', '-16px')
      // on a small tablet the results are a sheet under the bars, so the design fits below it instead of beside it
      const sheet = narrow && scoreW ? score.current!.offsetTop + score.current!.offsetHeight : 0
      // the bottom: the dock and what floats over it (the folded «قبل ما تشغّل» / «ملاحظة» bars, the traffic legend), so a
      // new card or a fit never lands under them (T-099)
      const shB = sh.getBoundingClientRect().bottom
      let dockTop = dock.current!.getBoundingClientRect().top
      dock.current!.querySelectorAll<HTMLElement>('.pg-valid-stack, .t-legend').forEach((el) => {
        ro.observe(el)
        dockTop = Math.min(dockTop, el.getBoundingClientRect().top)
      })
      const bottom = dock.current!.offsetParent ? Math.max(0, Math.round(shB - dockTop)) + 30 : 30
      b.fitPad = { top: Math.max(sh.clientWidth < COMPACT_BELOW ? bars + 12 : 64, sheet + 12), right, left: narrow ? 20 : scoreW ? scoreW + 30 : 64, bottom }
      // the side panel coming or going never moves the user's view (zoom and pan stay as they set them)
      // the dock centers in the free area, never under the drawer
      sh.style.setProperty('--freeR', right + 'px')
      sh.classList.toggle('dock-compact', sh.clientWidth - right - 140 < 800)
      // keep the empty-board hint in the free area, to the right of the user (client)
      b.hint.style.padding = `0 ${right}px 0 ${64 + 200}px`
      b.sizeCanvas()
    }
    // the side panel shows / hides with live traffic and grows with its notes; the dock grows while traffic runs
    const ro = new ResizeObserver(() => layout())
    layout()
    // the bars over the dock come and go with the design's issues (T-099)
    const mo = new MutationObserver(() => layout())
    mo.observe(dock.current!, { childList: true })
    ro.observe(score.current!)
    ro.observe(dock.current!)
    shell.current!.querySelectorAll('.pg-filebar, .pg-view').forEach((el) => ro.observe(el))
    window.addEventListener('resize', layout)
    return () => {
      ro.disconnect()
      mo.disconnect()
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
      // Ctrl/Cmd+K opens the command palette from anywhere (even from a text field); the palette's own box closes it
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.code === 'KeyK') {
        e.preventDefault()
        if (!document.querySelector('.overlay:not(.cmdk-wrap)')) setCmdk((o) => !o)
        return
      }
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
  const loadUc = (u: Template) => {
    const b = board.current
    if (!b || b.running) return
    // a use case brings its own load (per kind, so the usage mix becomes «مخصص»)
    setSim((s) => ({ ...s, traffic: { ...u.traffic }, mix: 'custom', farMs: u.farMs || 0, spike: u.spike || 1.3 }))
    // B1: and its «تقدير» numbers (the board keeps its own, A2)
    setEst({ ...u.estimate })
    b.setGraph({ nodes: spread(u.nodes), edges: u.edges }, true)
    b.changed()
    b.fit()
    setUc(u.id)
    sfx('unlock')
    toast(u.kind === 'incident' ? 'الـ incident اتفتح: ' + u.title + '. شغّل الـ traffic وصلّحه.' : 'اتفتح: ' + u.title + '. Ctrl+Z يرجّع تصميمك القديم.', 'good')
  }
  /* B5: the board as it is now (drawing, load, «تقدير» numbers) with the requirements the student picked becomes a template */
  const saveTemplate = (input: SaveTemplateInput) => {
    const b = board.current
    if (!b) return
    const g = b.getGraph()
    const t = makeTemplate({ ...input, nodes: g.nodes, edges: g.edges, traffic: sim.traffic, farMs: sim.farMs, spike: sim.spike, estimate: est }, templates.map((x) => x.id))
    const next = [...mine, t]
    writeTemplates(safeStorage(), next)
    setMine(next)
    setUc(t.id)
    sfx('unlock')
    toast('اتحفظ الـ template: ' + t.title + '. هتلاقيه في Use cases.', 'good')
  }
  const deleteTemplate = async (id: string) => {
    const t = mine.find((x) => x.id === id)
    if (!t || !(await confirmAsk('تمسح الـ template "' + t.title + '"؟ البورد اللي مفتوحة مش هتتأثر.'))) return
    const next = mine.filter((x) => x.id !== id)
    writeTemplates(safeStorage(), next)
    setMine(next)
    toast('اتمسح ' + t.title + '.')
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
  /* A5: the student approved the estimate's build plan: the board becomes the planned one (one undo step) and takes the estimate's load */
  const buildFromEstimate = (g: Graph, traffic: Traffic, peak: number) => {
    const b = board.current
    if (!b || b.running) return
    b.setGraph({ nodes: g.nodes, edges: g.edges }, true)
    b.changed()
    applyEstimate(traffic, peak)
    toast('اتبنى البورد على الحسبة. Ctrl+Z يرجّع اللي كان.', 'good')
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
  const deleteCustom = async (id: string) => {
    const b = board.current
    const c = registry.comp[id]
    if (!b || !c) return
    const used = b.nodes.filter((n) => n.type === id)
    if (!(await confirmAsk('تمسح "' + c.label + '"؟' + (used.length ? ' هيتمسح كمان من الـ board (' + used.length + ').' : '')))) return
    if (used.length) {
      b.setSelection(used.map((n) => n.id), [])
      b.deleteSelected()
    }
    registry.deleteCustom(id)
    setLibRev((r) => r + 1)
    setTip(null)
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
    setEst(o.estimate)
    setDesign(b.getGraph())
    setBoardsRev((n) => n + 1)
    requestAnimationFrame(() => b.fit())
  }
  /** D6: another tab saved this board. Take its version, or keep ours and save over it. */
  const adoptOther = () => {
    show(boards.adopt())
    setStorageStatus({ conflict: false })
    toast('اتفتحت النسخة اللي اتحفظت في التاب التانية', 'good')
  }
  const keepMine = () => {
    const b = board.current
    if (!b) return
    boards.overwrite(toSaved(b.getGraph() as unknown as BoardDesign, sim, uc, est) as unknown as BoardData)
    setStorageStatus({ conflict: false })
    setSaves((n) => n + 1)
    setBoardsRev((n) => n + 1)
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
  const deleteBoard = async (id: string) => {
    const b = boards.list().find((x) => x.id === id)
    if (!b || !(await confirmAsk('تمسح البورد "' + b.name + '" ونسخها؟ مش هتقدر ترجّعها.'))) return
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
  /** D2: what follows the drawing in the PDF: requirements, the simulation at the board's load, the estimate with its formulas. */
  const buildDoc = (b: BoardApi): DocSection[] => {
    const G = simGraph({ ...b.getGraph(), traffic: sim.traffic, farMs: sim.farMs })
    const real = G.nodes.length > 1
    const m = evaluate(G, { goals: [], stars: [], spike: sim.spike }, registry.comp)
    const nameOf = (id: string | null | undefined) => {
      const n = G.nodes.find((x) => x.id === id)
      return n ? cloudName(n.type, b.cloud, registry.comp[n.type]?.label || n.type) : null
    }
    return designDoc({
      useCase: USECASES.find((u) => u.id === uc)?.title,
      requirements: real ? checkRequirements(m, G, requirementsFor(uc), registry.comp) : [],
      sim: real
        ? {
            traffic: sim.traffic, spike: sim.spike, success: m.peak.success, latencyMs: m.peak.latency, spof: m.spof, complexity: m.complexity,
            bottleneck: nameOf(m.peak.bottleneck), components: G.nodes.length - 1, warnings: m.warnings,
          }
        : null,
      estimate: runEstimate(est, registry.comp),
      nameOf: (t) => cloudName(t, b.cloud, registry.comp[t]?.label || t),
    })
  }
  /** D3: copy a link with this board (and its «تقدير» numbers) in it. */
  const shareBoard = async () => {
    try {
      const link = await shareLink({ name: boards.current.name, data: boards.load() }, location.href)
      if (link.length > 100_000) return toast('البورد كبيرة على لينك. نزّلها PDF أو PNG وابعتها.', 'bad')
      try {
        await navigator.clipboard.writeText(link)
        toast('اللينك اتنسخ. اللي هيفتحه هيشوف البورد للقراية، ومعاه «اعمل نسخة عندي».', 'good')
      } catch {
        window.prompt('انسخ اللينك:', link)
      }
    } catch (err) {
      console.error(err)
      toast('معرفناش نعمل اللينك. جرّب تاني.', 'bad')
    }
  }
  /* ---------- D4/D5: import from Mermaid / draw.io / Excalidraw, export Mermaid ---------- */
  const [importing, setImporting] = useState(false)
  const applyImport = (d: ImportedDiagram) => {
    const b = board.current
    if (!b || b.running) return
    b.setGraph({ nodes: d.nodes, edges: d.edges, stickies: (d.frames || []).map((f) => ({ id: f.id, kind: 'rect' as const, x: f.x, y: f.y, w: f.w, h: f.h, text: f.text })) }, true)
    b.changed()
    b.fit()
    setUc(null)
    setImporting(false)
    sfx('unlock')
    const shapes = d.nodes.filter((n) => n.visualOnly).length
    toast(
      'اتفتحت الرسمة: ' + d.nodes.length + ' شكل و' + d.edges.length + ' سهم.' + (shapes ? ' ' + shapes + ' منهم «رسم بس»: دوس على الشكل وحوّله لـ component.' : '') + ' Ctrl+Z يرجّع بوردك.',
      'good',
    )
  }
  const exportMermaid = () => {
    const b = board.current
    if (!b) return
    const g = b.getGraph()
    const text = toMermaid(g, registry.comp)
    downloadText(fileSlug(boards.current.name) + '.mmd', text, 'text/plain')
    void navigator.clipboard?.writeText(text).catch(() => {})
    toast('نزل ملف Mermaid واتنسخ. الصقه في README أو GitHub.', 'good')
  }
  const exporting = useRef(false)
  const exportAs = async (format: ExportFormat) => {
    const b = board.current
    if (!b || exporting.current) return
    exporting.current = true
    const name = boards.current.name
    const file = exportFileName(name, format)
    if (format === 'pdf') toast('بنجهّز الـ PDF…')
    try {
      // one SVG drawn from the board as it looks; PNG and PDF are made from it (features/board/exportImage.ts)
      const svg = await boardToSVG(b, name)
      if (format === 'svg') downloadText(file, svg, 'image/svg+xml')
      else downloadBlob(file, format === 'png' ? await svgToPNG(svg) : await svgToPDF(svg, name, buildDoc(b)))
      toast(exportToastText(file), 'good')
    } catch (err) {
      console.error(err)
      toast('معرفناش نطلّع ' + file + '. جرّب تاني.', 'bad')
    } finally {
      exporting.current = false
    }
  }
  const head = TABS[tab]
  // D11: the cloud whose names the board shows (it lives in the saved design)
  const cloud = parseCloud(design?.cloud)
  const slideCount = useMemo(() => slidesOf(design?.stickies || []).length, [design])
  const present = useCallback(() => {
    const b = board.current
    if (!b || b.running || !slidesOf(b.getGraph().stickies || []).length) return
    b.setSelection([], [])
    setPresenting(true)
  }, [])
  const stopPresent = useCallback(() => setPresenting(false), [])
  /** D15: every command of the Playground, by name (built when the palette opens) */
  const commands = (): Command[] => {
    const b = board.current
    const idle = !!b && !b.running
    const list: Command[] = []
    const add = (id: string, group: string, title: string, run: () => void, extra: Partial<Command> = {}) => list.push({ id, group, title, run, ...extra })
    add('mode-design', 'مود', 'مود التصميم', () => setView({ mode: 'design' }), { words: 'design' })
    add('mode-sim', 'مود', 'مود Simulation', () => setView({ mode: 'sim' }), { words: 'تشغيل' })
    for (const l of LAYERS) add('layer-' + l.id, 'طبقات', (view.hidden.includes(l.id) ? 'أظهر ' : 'اخفي ') + l.label, () => setView({ hidden: toggleLayer(view.hidden, l.id) }), { words: 'layer' })
    add('minimap', 'عرض', view.minimap ? 'اقفل الخريطة الصغيرة' : 'افتح الخريطة الصغيرة', () => setView({ minimap: !view.minimap }), { words: 'minimap' })
    add('present', 'عرض', 'اعرض التصميم (Presentation)', present, { enabled: idle && slideCount > 0, words: 'slides frames' })
    add('full', 'عرض', full ? 'اخرج من Full screen' : 'Full screen', toggleFull, { keys: 'F' })
    add('fit', 'عرض', 'اعرض كل التصميم', () => b?.fit(), { keys: 'Shift+1', words: 'fit zoom' })
    for (const t of Object.keys(TABS) as Tab[]) add('tab-' + t, 'الدرج', 'افتح ' + TABS[t].title, () => openTab(t), { words: TABS[t].label })
    add('undo', 'تعديل', 'تراجع', () => b?.undo(), { keys: 'Ctrl+Z', enabled: idle, words: 'undo' })
    add('redo', 'تعديل', 'إعادة', () => b?.redo(), { keys: 'Ctrl+Shift+Z', enabled: idle, words: 'redo' })
    add('tidy', 'تعديل', 'رتّب البورد', () => b?.tidy(), { keys: 'Shift+L', enabled: idle, words: 'tidy layout' })
    add('clear', 'تعديل', 'امسح البورد', clear, { enabled: idle })
    add('blank', 'بورد', 'بورد فاضية', blank, { enabled: idle })
    add('new-board', 'بورد', 'بورد جديدة', newBoard, { enabled: idle })
    add('copy-board', 'بورد', 'اعمل نسخة من البورد دي', copyBoard, { enabled: idle, words: 'duplicate' })
    add('share', 'بورد', 'انسخ لينك المشاركة', () => void shareBoard(), { words: 'share link' })
    add('import', 'بورد', 'استورد رسمة (Mermaid / draw.io / Excalidraw)', () => setImporting(true), { enabled: idle })
    add('exp-svg', 'Export', 'نزّل SVG', () => void exportAs('svg'), { words: 'export صورة' })
    add('exp-png', 'Export', 'نزّل PNG', () => void exportAs('png'), { words: 'export صورة' })
    add('exp-pdf', 'Export', 'نزّل PDF', () => void exportAs('pdf'), { words: 'export' })
    add('exp-mmd', 'Export', 'نزّل Mermaid', exportMermaid, { words: 'export mmd' })
    add('keys', 'مساعدة', 'اختصارات الكيبورد', () => b?.toggleKeys(true), { keys: '?', words: 'shortcuts keyboard' })
    for (const k of CLOUDS) add('cloud-' + k.id, 'الأسماء', k.id === 'generic' ? 'أسماء عامة للـ components' : 'أسماء ' + k.label + ' للـ components', () => b?.setCloud(k.id), { enabled: cloud !== k.id, words: 'cloud aws gcp azure' })
    for (const [type, c] of Object.entries(registry.comp)) {
      if (type === 'client' || c.fixed) continue
      add('add-' + type, 'ضيف', 'ضيف ' + cloudName(type, cloud, c.label), () => b?.addNode(type), { enabled: idle, words: [type, c.label, c.en].filter(Boolean).join(' ') })
    }
    return list
  }

  return (
    <div ref={shell} className={'pg-shell' + bp + (libOpen ? '' : ' lib-closed') + (simOpen ? ' sim-open' : '') + (full ? ' is-full' : '') + (view.mode === 'design' ? ' mode-design' : '') + (presenting ? ' presenting' : '')} style={{ top: 0 }} data-testid="pg-shell">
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

      <StorageBanner onAdopt={adoptOther} onKeepMine={keepMine} />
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
        onExport={exportAs}
        onShare={shareBoard}
        onImport={() => !board.current?.running && setImporting(true)}
        onExportMermaid={exportMermaid}
      />

      <SimPanel
        board={inst}
        design={design}
        sim={sim}
        useCase={uc}
        requirements={templateRequirements(uc, mine)}
        title={templates.find((t) => t.id === uc)?.title}
        open={simOpen}
        setOpen={setSimOpen}
        scoreRef={score}
        onLive={onLive}
        dockRef={dock}
        off={view.mode === 'design'}
      />

      <ViewControls
        mode={view.mode}
        onMode={(m: ViewMode) => setView({ mode: m })}
        hidden={view.hidden}
        onHidden={(h: LayerId[]) => setView({ hidden: h })}
        minimap={view.minimap}
        onMinimap={(on) => setView({ minimap: on })}
        cloud={cloud}
        onCloud={(c) => inst?.setCloud(c)}
        slides={slideCount}
        onPresent={present}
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
            cloud={cloud}
            onAdd={(t) => {
              const b = board.current
              if (b && !b.running) b.addNode(t)
              // a small tablet: the drawer is a sheet over the board, so it closes to show what you added
              if (b && !b.running && window.innerWidth < 700) setLibOpen(false)
            }}
            onNew={(name) => setCc({ existing: null, name })}
            onEdit={(id) => setCc({ existing: registry.custom.find((c) => c.id === id) || null })}
            onDelete={deleteCustom}
          />
        )}
        {tab === 'uc' && (
          <div className="lib-body">
            <UseCases
              current={uc}
              templates={templates}
              boardRequirements={templateRequirements(uc, mine)}
              canSave={!!design && design.nodes.length > 1}
              onLoad={loadUc}
              onBlank={blank}
              onSave={saveTemplate}
              onDelete={deleteTemplate}
            />
          </div>
        )}
        {tab === 'calc' && (
          <div className="lib-body">
            <Estimator design={design} input={est} onInput={setEst} onApply={applyEstimate} onBuild={buildFromEstimate} />
          </div>
        )}
        {tab === 'help' && (
          <div className="lib-body">
            <Help onKeys={() => board.current?.toggleKeys(true)} />
          </div>
        )}
      </aside>

      {cmdk && <CommandPalette build={commands} onClose={() => setCmdk(false)} />}
      {presenting && inst && <Presenter board={inst} onExit={stopPresent} />}
      {importing && <ImportDialog onImport={applyImport} onClose={() => setImporting(false)} />}
      {confirmNode}
      {cc && <CustomComponentModal existing={cc.existing} presetName={cc.name} onSave={saveCustom} onClose={() => setCc(null)} />}
    </div>
  )
}

const catLabel = (id: string) => CATS.find((k) => k.id === id)?.label ?? ''
