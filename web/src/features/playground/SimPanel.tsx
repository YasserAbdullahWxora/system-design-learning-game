/*
 * The Playground simulation (docs/plan-react-migration.md, step 4), ported from legacy/js/playground.js:
 *   side panel (top-left, only while live traffic runs): the verdict, what the design has to meet (the use case's
 *   requirements, core/requirements.ts) with pass / fail and how to fix a miss, the key numbers, and the notes.
 *   dock (bottom): run live traffic, Chaos, and
 *   for the Advanced block (R3): «شغّل الـ cron دلوقتي» shown when the board has a Scheduler.
 * The analysis is recomputed whenever the board changes or the load changes (a use case or a saved board brings its
 * own load). While traffic is off the board stays clean; while it runs the analysis paints it (utilization colors,
 * numbered pins on problem components) and feeds the live simulation.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import { CRON_BURST, analyze, breakingPoint, fmtFactor, chaosVictim, checkRequirements, compareRuns, evaluate, fmtDowntime, instancesOf, simGraph, notesOf, problemsOf, summarizeRun, validateDesign, type Evaluation, type Graph, type Requirement, type RunSummary, type TrafficType } from '@/core'
import { Icon } from '@/features/board/Icon'
import { RING_COLOR_VAR, TRAFFIC_COLOR_VAR } from '@/features/board/liveTraffic'
import { registry } from '@/features/board/registry'
import { sfx } from '@/features/board/legacyHelpers'
import type { BoardApi } from '@/features/board/types'
import { usdOf } from './pricing'
import { RegionsBlock, QueuesBlock, FaultsBlock, ResilienceBlock, ScalingBlock, TimelineBlock } from './SimLab'
import { TR, type SimSettings } from './traffic'
import { toast } from './toast'

type Tone = 'good' | 'warn' | 'bad'

/** What the live traffic runs against besides the load: who is down (Chaos, the 3rd party) and a Scheduler running its batch. */
type Scenario = { dead: string[]; cronBurst: boolean }
const CALM: Scenario = { dead: [], cronBurst: false }
/** How long a Scheduler run («شغّل الـ cron دلوقتي») lasts on the board, ms. */
const CRON_RUN_MS = 6000
/** The ids on the board that behave like `type` (a custom component behaves like its base). */
const idsLike = (G: Graph | null, type: string) => (G ? G.nodes.filter((n) => (registry.comp[n.type]?.base || n.type) === type).map((n) => n.id) : [])
const tone = (ok: boolean, mid: boolean): Tone => (ok ? 'good' : mid ? 'warn' : 'bad')

type Props = {
  board: BoardApi | null
  /** the board's design, a fresh object on every board change */
  design: Graph | null
  sim: SimSettings
  /** the use case on the board (null = the student's own design): picks the requirements */
  useCase: string | null
  /** what the design has to meet (the template's own, or the defaults) */
  requirements: Requirement[]
  /** the template on the board, for the panel's heading */
  title?: string
  /** the notes in the side panel are open; the shell carries `sim-open` */
  open: boolean
  setOpen: (open: boolean) => void
  /** measured by the Playground layout (fit padding, tools position) */
  scoreRef?: Ref<HTMLElement>
  /** Tells the page when live traffic starts or stops (on a tablet the side drawer closes to make room). */
  onLive?: (live: boolean) => void
  dockRef?: Ref<HTMLDivElement>
  /** design mode (D13): the scoreboard and dock are hidden, so the traffic stops */
  off?: boolean
}

const FOLD_KEY = 'sdg.simPanelFolded'

export function SimPanel({ board, design, sim, requirements, title: ucTitle, open, setOpen, scoreRef, dockRef, off, onLive }: Props) {
  // live traffic runs; the side panel only shows then
  const [live, setLive] = useState(false)
  // the panel can be folded to its header; the choice is remembered (the board keeps its zoom either way)
  const [folded, setFolded] = useState(() => {
    try { return localStorage.getItem(FOLD_KEY) === '1' } catch { return false }
  })
  const toggleFold = () => {
    const v = !folded
    setFolded(v)
    try { localStorage.setItem(FOLD_KEY, v ? '1' : '0') } catch { /* storage unavailable: the choice lasts for this visit */ }
  }
  useEffect(() => onLive?.(live), [live, onLive])
  const scn = useRef<Scenario>(CALM)
  // the scenario as the buttons show it, and the design it was set on (a board edit brings everything back)
  const [shown, setShown] = useState<{ on: Graph | null; s: Scenario }>({ on: null, s: CALM })
  const cronT = useRef<ReturnType<typeof setTimeout>>(undefined)
  const liveRef = useRef(live)
  const setOpenRef = useRef(setOpen)
  useLayoutEffect(() => {
    liveRef.current = live
    setOpenRef.current = setOpen
  })
  const warnsRef = useRef<HTMLDivElement>(null)

  // the graph the engine sees: the board's design with the panel's load, without the «رسم بس» components (R4),
  // so they count nowhere here either (the cron / 3rd-party buttons, "build a design first")
  const G = useMemo<Graph | null>(() => (design ? simGraph({ ...design, traffic: sim.traffic, farMs: sim.farMs }) : null), [design, sim.traffic, sim.farMs])
  const m = useMemo<Evaluation | null>(() => (G ? evaluate(G, { goals: [], stars: [], spike: sim.spike }, registry.comp) : null), [G, sim.spike])
  const real = !!G && !!m && G.nodes.length > 1 && m.base.success > 0.01
  const warns = useMemo(() => (m ? m.warnings.map((x, i) => ({ ...x, n: i + 1 })) : []), [m])
  const reqs = useMemo(() => (G && m ? checkRequirements(m, G, requirements, registry.comp) : []), [G, m, requirements])

  // C10: a pinned run to compare the next one to, and this run's numbers (cost = the monthly price of the design)
  const [pinned, setPinned] = useState<RunSummary | null>(null)
  const cur = useMemo(
    () => (G && m ? summarizeRun(G, m, G.nodes.reduce((s, n) => s + usdOf(n.type, registry.comp) * (m.base.instances[n.id] ?? instancesOf(n)), 0)) : null),
    [G, m],
  )
  const cmp = useMemo(() => (pinned && cur ? compareRuns(pinned, cur, registry.comp) : null), [pinned, cur])
  // the run on the board is the pinned one: nothing to compare yet
  const samePinned = !!pinned && !!cur && JSON.stringify(pinned) === JSON.stringify(cur)

  // C11: how far the load can grow (×1 = the load on the slider, without the peak) and who falls first
  const brk = useMemo(() => (G && real ? breakingPoint(G, registry.comp) : null), [G, real])

  // C8: what is wrong with the drawing itself, said before the student runs it
  const allIssues = useMemo(() => (design ? validateDesign(design, registry.comp) : []), [design])
  // a problem (error / warn) counts and is open by default; a note (info) is only information and stays folded
  const issues = useMemo(() => problemsOf(allIssues), [allIssues])
  const notes = useMemo(() => notesOf(allIssues), [allIssues])
  const [notesOpen, setNotesOpen] = useState(false)
  // a long list hides the board: it starts folded when there are more than two, and the user's choice wins after that
  const [validPref, setValidPref] = useState<boolean | null>(null)
  const validOpen = validPref ?? issues.length <= 2
  const setValidOpen = (v: boolean) => setValidPref(v)
  const crons = useMemo(() => idsLike(G, 'cron'), [G])
  /** The analysis the live traffic shows: the load, plus whatever the scenario says. */
  const scenarioAn = (s: Scenario = scn.current) =>
    analyze(G!, { mult: sim.spike, dead: s.dead.length ? new Set(s.dead) : undefined, cronBurst: s.cronBurst || undefined }, registry.comp)
  const setScn = (s: Scenario) => {
    scn.current = s
    setShown({ on: design, s })
    if (board && G && liveRef.current) board.setScenario(scenarioAn(s))
  }
  const now = shown.on === design ? shown.s : CALM
  const cronOn = now.cronBurst

  // a board edit brings back whatever was taken down, and stops a Scheduler run
  useEffect(() => {
    scn.current = CALM
    clearTimeout(cronT.current)
  }, [design])
  useEffect(() => () => clearTimeout(cronT.current), [])

  /* paint the board while traffic runs: utilization, pins on the problem components, and the live scenario;
     with traffic off the board stays clean */
  useEffect(() => {
    if (!board || !G || !m) return
    if (!live) {
      board.setPins({})
      board.paint(null)
      return
    }
    const pins: Record<string, { n: number; sev: string }> = {}
    warns.forEach((x) => {
      if (x.sev !== 'info') (x.ids || []).forEach((id) => (pins[id] ??= { n: x.n, sev: x.sev === 'bad' ? 'bad' : 'warn' }))
    })
    board.setPins(real ? pins : {})
    board.paint(m)
    board.setScenario(scenarioAn())
    // eslint-disable-next-line react-hooks/exhaustive-deps -- scenarioAn reads G and sim.spike, both listed
  }, [board, G, m, warns, real, sim.spike, live])

  /* a pin on a component opens the notes on its line (capture: the board must not start a drag) */
  useEffect(() => {
    const host = board?.el.parentElement
    if (!host) return
    const onDown = (e: PointerEvent) => {
      const pin = (e.target as HTMLElement | null)?.closest?.('.pin') as HTMLElement | null
      if (!pin) return
      e.stopPropagation()
      e.preventDefault()
      setOpenRef.current(true)
      requestAnimationFrame(() => {
        const row = warnsRef.current?.querySelector<HTMLElement>(`.warn[data-n="${pin.dataset.n}"]`)
        if (!row) return
        row.scrollIntoView({ block: 'nearest' })
        row.classList.remove('ping')
        void row.offsetWidth
        row.classList.add('ping')
      })
    }
    host.addEventListener('pointerdown', onDown, true)
    return () => host.removeEventListener('pointerdown', onDown, true)
  }, [board])

  // design mode: nothing runs
  useEffect(() => {
    if (!off || !liveRef.current) return
    board?.stopLive()
    setLive(false)
  }, [off, board])

  // stop the live simulation when the Playground goes away
  useEffect(() => () => board?.stopLive(), [board])

  /** Center the view on the first of `ids` (zooming in a little if the board is far out) and flash them. */
  const jumpT = useRef<ReturnType<typeof setTimeout>>(undefined)
  const jumpTo = (ids: string[]) => {
    const n = board && ids.length ? board.nodeById(ids[0]) : undefined
    if (!board || !n) return
    const c = board.center(n)
    const fp = board.fitPad || { top: 0, right: 0, bottom: 0, left: 0 }
    const z = Math.max(board.z, 0.85)
    const W = board.el.clientWidth
    const H = board.el.clientHeight
    const cx = fp.left + (W - fp.left - fp.right) / 2
    const cy = fp.top + (H - fp.top - fp.bottom) / 2
    board.world?.classList.add('glide')
    board.setView(cx - c.x * z, cy - c.y * z, z)
    setTimeout(() => board.world?.classList.remove('glide'), 400)
    board.highlight(ids)
    clearTimeout(jumpT.current)
    jumpT.current = setTimeout(() => board.highlight([]), 1800)
  }

  const toggleLive = () => {
    if (!board || !G || !m) return
    if (!live && (G.nodes.length < 2 || !G.edges.length)) {
      sfx('error')
      toast('ابني تصميم الأول: وصّل المستخدم بحاجة.', 'bad')
      return
    }
    clearTimeout(cronT.current)
    setScn(CALM)
    if (!live) {
      sfx('whoosh')
      board.startLive(analyze(G, { mult: sim.spike }, registry.comp))
    } else {
      board.stopLive()
    }
    setLive(!live)
  }
  const chaos = () => {
    if (!live || !board || !G) return
    const v = chaosVictim(G, analyze(G, { mult: sim.spike }, registry.comp))
    const n = v ? board.nodeById(v) : undefined
    if (!v || !n) return
    setScn({ ...scn.current, dead: [...new Set([...scn.current.dead, v])] })
    sfx('alarm')
    setTimeout(() => sfx('boom'), 300)
    const c = board.center(n)
    board.burst(c.x, c.y, 'hsl(var(--destructive))', 36)
    toast('Chaos Monkey وقّع ' + registry.comp[n.type].label + '. أي تعديل بيرجّعه.', 'bad')
  }
  /** «شغّل الـ cron دلوقتي»: every Scheduler sends its whole batch at once, for a few seconds. */
  const runCron = () => {
    if (!live || !board || !G || !crons.length) return
    sfx('whoosh')
    crons.forEach((id) => {
      const n = board.nodeById(id)
      if (n) board.burst(board.center(n).x, board.center(n).y, 'hsl(var(--accent))', 24)
    })
    setScn({ ...scn.current, cronBurst: true })
    toast('الـ Scheduler بعت ' + CRON_BURST + ' job في الثانية مرة واحدة. بص على اللي بعده: استحمل؟', 'info')
    clearTimeout(cronT.current)
    cronT.current = setTimeout(() => setScn({ ...scn.current, cronBurst: false }), CRON_RUN_MS)
  }
  /* ---------- side panel ---------- */
  const comp = registry.comp
  const p = m?.peak
  const bn = p && p.bottleneck && p.util[p.bottleneck] > 1.02 ? board?.nodeById(p.bottleneck) : undefined
  const bnLabel = bn ? comp[bn.type].label : ''
  const probs = warns.filter((x) => x.sev !== 'info').length
  // the verdict is about the requirements: all met, something missed, or requests failing
  const met = reqs.filter((r) => r.ok).length
  const allMet = met === reqs.length
  const failing = !!p && (p.success < 0.8 || reqs.some((r) => r.id === 'success' && !r.ok))
  // the SPOF count, when the requirements list already shows it (with a pass / fail)
  const shownAbove = new Set<string>(real ? reqs.map((r) => r.id) : [])
  const brkFirst = brk?.first ? G?.nodes.find((n) => n.id === brk.first) : undefined
  const verdictTone: Tone | 'none' = !real ? 'none' : allMet ? 'good' : failing ? 'bad' : 'warn'

  return (
    <>
      <aside className={'pg-run fl' + (folded ? ' folded' : '')} data-testid="pg-sim" data-folded={folded} ref={scoreRef} hidden={!live} aria-label="نتيجة التشغيل">
        <header className="run-head">
          <span className="run-live">
            <i />
            شغال دلوقتي
          </span>
          <span className="run-peak">
            الذروة <b className="latin">x{sim.spike}</b>
          </span>
          <button className="run-fold" data-testid="pg-sim-fold" aria-expanded={!folded} aria-label={folded ? 'افتح نتيجة التشغيل' : 'اطوي نتيجة التشغيل'} onClick={toggleFold}>
            <Icon name="chev" size={14} className="chev" />
          </button>
        </header>

        <div id="verdict" data-testid="pg-verdict">
          <div className={'pg-verdict run-verdict ' + verdictTone}>
            <Icon name={verdictTone === 'good' ? 'check' : 'warn'} size={18} />
            <span>
              {!real
                ? 'وصّل المستخدم بـ Database علشان يبان التحليل.'
                : allMet
                  ? 'تصميمك حقق كل المطلوب.'
                  : 'لسه ناقص ' + (reqs.length - met) + ' من المطلوب' + (failing ? '، وفي طلبات بتقع.' : '.')}
            </span>
          </div>
        </div>

        {real && reqs.length > 0 && (
          <section className="run-reqs" data-testid="pg-requirements">
            <h5>
              <span>المطلوب{ucTitle ? <> · <bdi>{ucTitle}</bdi></> : ' (أهداف عامة)'}</span>
              <b className={'latin ' + (allMet ? 'good' : 'bad')}>
                {met}/{reqs.length}
              </b>
            </h5>
            {reqs.map((r) => (
              <button
                key={r.id}
                className={'req ' + (r.ok ? 'ok' : 'miss')}
                data-testid="pg-requirement"
                data-id={r.id}
                data-ok={r.ok ? '1' : '0'}
                disabled={!r.ids.length}
                onMouseEnter={() => board?.highlight(r.ids)}
                onMouseLeave={() => board?.highlight([])}
                onClick={() => jumpTo(r.ids)}
              >
                <span className="req-ic">
                  <Icon name={r.ok ? 'check' : 'x'} size={13} />
                </span>
                <span className="req-txt">
                  <span className="req-l">{r.label}</span>
                  {r.fix && <span className="req-fix">{r.fix}</span>}
                </span>
                <b className="req-v latin">{r.value}</b>
              </button>
            ))}
          </section>
        )}

        <div className="run-stats" data-testid="pg-sim-stats">
          <div className="run-mets" data-testid="pg-metrics">
            {p && m && (
              <>
                {/* the SPOF count is a requirement above when the use case has one: not shown twice */}
                <Metric real={real} label="نجاح الطلبات" tone={tone(p.success >= 0.97, p.success >= 0.85)} value={Math.round(p.success * 100) + '%'} />
                <Metric real={real} label="Latency" tone={tone(p.latency <= 120, p.latency <= 250)} value={p.latency > 9000 ? '--' : Math.round(p.latency) + 'ms'} />
                <Metric real={real} label="p95" tone={tone(p.p95 <= 300, p.p95 <= 800)} value={p.p95 > 9000 ? '--' : Math.round(p.p95) + 'ms'} />
                {!shownAbove.has('spof') && <Metric real={real} label="SPOF" tone={tone(m.spof === 0, m.spof <= 2)} value={m.spof} />}
                <Metric
                  real={real}
                  label="Downtime / الشهر"
                  title="لو الحمل الحالي فضل طول الشهر: الطلبات اللي بتفشل بتتحسب وقت واقع"
                  tone={tone(m.base.success >= 0.999, m.base.success >= 0.99)}
                  value={fmtDowntime(m.base.success)}
                />
              </>
            )}
          </div>
          {real && brk && !brk.broken && (
            <div className={'run-bn ' + (brk.factor < 1 ? 'bad' : brk.factor < sim.spike ? 'warn' : 'good')} data-testid="pg-breaking">
              <span>بيستحمل لحد</span>
              <b>
                {brk.unbreakable ? (
                  'أكتر من ×1000'
                ) : (
                  <>
                    <bdi className="latin">{fmtFactor(brk.factor)}</bdi>
                    {brkFirst ? <> · أول واحد بيقع <bdi data-testid="pg-breaking-first">{comp[brkFirst.type].label}</bdi></> : null}
                  </>
                )}
              </b>
            </div>
          )}
          {real && p && (
            <div className={'run-bn ' + (bn ? 'bad' : 'good')}>
              <span>الاختناق (Bottleneck)</span>
              <b>{bn ? <bdi>{bnLabel}</bdi> : 'مفيش'}</b>
            </div>
          )}
        </div>

        {real && cur && (
          <section className="run-cmp" data-testid="pg-compare">
            <h5>
              <span>قبل وبعد</span>
              {pinned ? (
                <button className="cmp-btn" data-testid="pg-unpin" onClick={() => setPinned(null)}>شيل التثبيت</button>
              ) : (
                <button className="cmp-btn" data-testid="pg-pin" onClick={() => setPinned(cur)}>ثبّت النتيجة دي</button>
              )}
            </h5>
            {!pinned ? (
              <span>ثبّت النتيجة، وبعدين وقّف الـ traffic وعدّل التصميم وشغّله تاني: هتشوف الفرق.</span>
            ) : samePinned || !cmp ? (
              <span data-testid="pg-compare-same">النتيجة متثبتة. عدّل التصميم وشغّله تاني وهتشوف الفرق.</span>
            ) : (
              <>
                <span className="cmp-change" data-testid="pg-compare-change" dir="auto">{cmp.change}</span>
                <div className="cmp-deltas">
                  {cmp.deltas.length ? (
                    cmp.deltas.map((d) => (
                      <span key={d.key} className={'cmp-d ' + d.tone} data-testid="pg-compare-delta" data-key={d.key} dir="auto">
                        {d.text}
                      </span>
                    ))
                  ) : (
                    <span>مفيش فرق في الأرقام.</span>
                  )}
                </div>
              </>
            )}
          </section>
        )}

        {real && G && m && <ScalingBlock G={G} m={m} />}
        {real && G && m && <QueuesBlock G={G} m={m} />}
        {real && G && <RegionsBlock G={G} />}
        {real && G && m && <ResilienceBlock G={G} m={m} />}
        {real && G && <TimelineBlock G={G} peak={sim.spike} />}
        {real && G && <FaultsBlock G={G} />}

        <section className="run-notes">
          <button className="run-notes-head" data-testid="pg-sim-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
            <span>ملاحظات</span>
            <span className={'wcnt' + (probs ? ' has-probs' : '')}>{warns.length || '0'}</span>
            <Icon name="chev" size={14} className="chev" />
          </button>
          <div className="warns" data-testid="pg-warnings" ref={warnsRef} hidden={!open}>
            {warns.length ? (
              warns.map((x) => (
                <button
                  key={x.n}
                  className={'warn ' + x.sev}
                  data-n={x.n}
                  onMouseEnter={() => board?.highlight(x.ids || [])}
                  onMouseLeave={() => board?.highlight([])}
                  onClick={() => jumpTo(x.ids || [])}
                >
                  <span className="wn latin">{x.n}</span>
                  <span>{x.text}</span>
                </button>
              ))
            ) : (
              <p className="run-empty">مفيش ملاحظات. تمام كده.</p>
            )}
            {warns.length > 0 && <p className="run-hint">دوس على ملاحظة توديك للمكان على البورد.</p>}
          </div>
        </section>
      </aside>

      <div className="pg-dock fl" ref={dockRef}>
        {live && <TrafficLegend />}
        {!live && (issues.length > 0 || notes.length > 0) && <div className="pg-valid-stack">
        {issues.length > 0 && (
          <section className="pg-valid" data-testid="pg-validation" aria-label="قبل ما تشغّل">
            <button
              type="button"
              className="vi-head"
              data-testid="pg-validation-toggle"
              aria-expanded={validOpen}
              title={validOpen ? 'صغّر القايمة' : 'افتح القايمة'}
              onClick={() => setValidOpen(!validOpen)}
            >
              <h4>قبل ما تشغّل: {issues.length === 1 ? 'في مشكلة' : issues.length + ' مشاكل'}</h4>
              <span aria-hidden="true">{validOpen ? '▾' : '▴'}</span>
            </button>
            {validOpen && issues.map((x, i) => (
              <button
                key={x.code + i}
                className={'vi ' + x.sev}
                data-testid="pg-validation-item"
                data-code={x.code}
                onMouseEnter={() => board?.highlight(x.ids)}
                onMouseLeave={() => board?.highlight([])}
                onClick={() => jumpTo(x.ids)}
              >
                <span className="vi-t">{x.text}</span>
                <span className="vi-f">{x.fix}</span>
              </button>
            ))}
          </section>
        )}
        {notes.length > 0 && (
          <section className="pg-valid pg-notes" data-testid="pg-notes" aria-label="ملاحظات">
            <button
              type="button"
              className="vi-head"
              data-testid="pg-notes-toggle"
              aria-expanded={notesOpen}
              title={notesOpen ? 'صغّر الملاحظات' : 'افتح الملاحظات'}
              onClick={() => setNotesOpen(!notesOpen)}
            >
              <h4>{notes.length === 1 ? 'ملاحظة' : notes.length + ' ملاحظات'}</h4>
              <span aria-hidden="true">{notesOpen ? '▾' : '▴'}</span>
            </button>
            {notesOpen && notes.map((x, i) => (
              <button
                key={x.code + i}
                className="vi info"
                data-testid="pg-note-item"
                data-code={x.code}
                onMouseEnter={() => board?.highlight(x.ids)}
                onMouseLeave={() => board?.highlight([])}
                onClick={() => jumpTo(x.ids)}
              >
                <span className="vi-t">{x.text}</span>
                <span className="vi-f">{x.fix}</span>
              </button>
            ))}
          </section>
        )}
        </div>}
        <button className={'pbtn big ' + (live ? 'danger' : 'accent')} id="pg-live" data-testid="pg-live" onClick={toggleLive}>
          <Icon name={live ? 'stop' : 'play'} size={18} />
          <span>{live ? 'وقّف الـ traffic' : 'شغّل الـ traffic'}</span>
        </button>
        <span className="vsep" />
        <button
          className="pbtn"
          id="pg-chaos"
          data-testid="pg-chaos"
          disabled={!live}
          title={live ? 'Chaos Monkey: يوقّع أكتر component عليه ضغط' : 'شغّل الـ traffic الأول، وبعدين Chaos Monkey يوقّع أكتر component عليه ضغط'}
          onClick={chaos}
        >
          <Icon name="skull" size={16} />
          <span>Chaos</span>
        </button>
        {crons.length > 0 && (
          <button
            className={'pbtn adv-act' + (cronOn ? ' on' : '')}
            data-testid="pg-run-cron"
            disabled={!live}
            title={live ? 'الـ Scheduler يبعت كل الشغل بتاعه دلوقتي (' + CRON_BURST + ' job في الثانية)' : 'شغّل الـ traffic الأول، وبعدين شغّل الـ cron'}
            onClick={runCron}
          >
            <Icon name="clock" size={16} />
            <span>{cronOn ? 'الـ cron شغال…' : 'شغّل الـ cron دلوقتي'}</span>
          </button>
        )}
      </div>
    </>
  )
}

/** What a hover on each legend entry says (the dots are kinds of request, the rings are how a request ended). */
const LEGEND_HINT: Record<TrafficType | 'hit' | 'fail', string> = {
  read: 'طلب بيقرا داتا، زي حد بيفتح صفحة منتج. بيعدّي على الكاش الأول، ولو مش لاقيه يكمّل للداتابيز',
  write: 'طلب بيكتب داتا، زي أوردر أو تعديل. لازم يوصل للداتابيز، والكاش مش بيشيله',
  static: 'صور و CSS و JS. الـ CDN بيخدمها من غير ما توصل للسيرفرات',
  upload: 'شغل تقيل زي رفع فيديو. بيروح للـ Queue، والـ Worker يخلّصه في الخلفية',
  hit: 'الطلب لقى اللي عايزه في الكاش (CDN أو Redis) ورجع من غير ما يكمّل لجوه',
  fail: 'الطلب فشل: الـ component واقع أو مضغوط، أو مفيش طريق يكمّل منه',
}

/* While traffic runs: what the dot colors and the rings on the board mean. */
function TrafficLegend() {
  return (
    <div className="t-legend" data-testid="pg-legend">
      <span className="lg-h">الكور</span>
      {TR.map(([t, label]) => (
        <span key={t} className="lg-i" title={LEGEND_HINT[t]} data-kind={t}>
          <i className="lg-dot" style={{ background: `hsl(var(${TRAFFIC_COLOR_VAR[t]}))` }} />
          {label}
        </span>
      ))}
      <span className="lg-sep" />
      <span className="lg-h">الدواير</span>
      <span className="lg-i" title={LEGEND_HINT.hit} data-kind="hit">
        <i className="lg-ring bold" style={{ borderColor: `hsl(var(${RING_COLOR_VAR.hit}))` }} />
        اتخدم من الكاش
      </span>
      <span className="lg-i" title={LEGEND_HINT.fail} data-kind="fail">
        <i className="lg-ring" style={{ borderColor: `hsl(var(${RING_COLOR_VAR.fail}))` }} />
        فشل
      </span>
    </div>
  )
}

/* One number in the side panel: a small colored dot says good / so-so / bad, the number stays ink. */
function Metric({ real, label, value, tone, title }: { real: boolean; label: string; value: ReactNode; tone: Tone; title?: string }) {
  return (
    <div className={'pm ' + (real ? tone : '')} title={title}>
      <small>
        <i className="tone-dot" />
        {label}
      </small>
      <b>{real ? value : '-'}</b>
    </div>
  )
}
