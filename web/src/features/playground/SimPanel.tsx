/*
 * The Playground simulation (docs/plan-react-migration.md, step 4), ported from legacy/js/playground.js:
 *   scoreboard (top-left): the key numbers + verdict; it expands into the notes and the monthly cost.
 *   dock (bottom): run live traffic, the load (req/s + usage mix + advanced: peak, distance, per kind), Chaos, and
 *   for the Advanced block (R3): «شغّل الـ cron دلوقتي» and «وقّع الـ 3rd party», shown when the board has one.
 * The analysis is recomputed whenever the board changes (`rev`) or the load settings change; it paints the board
 * (utilization colors, numbered pins on problem components) and feeds the live simulation.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react'
import { CRON_BURST, analyze, chaosVictim, evaluate, simGraph, type Evaluation, type Graph, type TrafficType } from '@/core'
import { Icon } from '@/features/board/Icon'
import { RING_COLOR_VAR, TRAFFIC_COLOR_VAR } from '@/features/board/liveTraffic'
import { registry } from '@/features/board/registry'
import { sfx } from '@/features/board/legacyHelpers'
import type { BoardApi } from '@/features/board/types'
import { DOMAIN_USD_YEAR, fmt, money, monthly } from './pricing'
import { FAR, MIXES, SPIKES, TR, rpsNow, sumTraffic, vOf, withLoad, withMix, type MixId, type SimSettings } from './traffic'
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
  setSim: (s: SimSettings) => void
  /** the scoreboard is expanded (notes + cost); the shell carries `sim-open` */
  open: boolean
  setOpen: (open: boolean) => void
  /** measured by the Playground layout (fit padding, tools position) */
  scoreRef?: Ref<HTMLDivElement>
  headRef?: Ref<HTMLButtonElement>
  dockRef?: Ref<HTMLDivElement>
}

export function SimPanel({ board, design, sim, setSim, open, setOpen, scoreRef, headRef, dockRef }: Props) {
  const [live, setLive] = useState(false)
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
  // so they count nowhere here either (cost, the cron / 3rd-party buttons, "build a design first")
  const G = useMemo<Graph | null>(() => (design ? simGraph({ ...design, traffic: sim.traffic, farMs: sim.farMs }) : null), [design, sim.traffic, sim.farMs])
  const m = useMemo<Evaluation | null>(() => (G ? evaluate(G, { goals: [], stars: [], spike: sim.spike }, registry.comp) : null), [G, sim.spike])
  const real = !!G && !!m && G.nodes.length > 1 && m.base.success > 0.01
  const warns = useMemo(() => (m ? m.warnings.map((x, i) => ({ ...x, n: i + 1 })) : []), [m])

  const crons = useMemo(() => idsLike(G, 'cron'), [G])
  const externals = useMemo(() => idsLike(G, 'thirdparty'), [G])
  /** The analysis the live traffic shows: the load, plus whatever the scenario says. */
  const scenarioAn = (s: Scenario = scn.current) =>
    analyze(G!, { mult: sim.spike, dead: s.dead.length ? new Set(s.dead) : undefined, cronBurst: s.cronBurst || undefined }, registry.comp)
  const setScn = (s: Scenario) => {
    scn.current = s
    setShown({ on: design, s })
    if (board && G && liveRef.current) board.setScenario(scenarioAn(s))
  }
  const now = shown.on === design ? shown.s : CALM
  const extDown = now.dead.some((id) => externals.includes(id))
  const cronOn = now.cronBurst

  // a board edit brings back whatever was taken down, and stops a Scheduler run
  useEffect(() => {
    scn.current = CALM
    clearTimeout(cronT.current)
  }, [design])
  useEffect(() => () => clearTimeout(cronT.current), [])

  /* paint the board: utilization, pins on the problem components, and the live scenario */
  useEffect(() => {
    if (!board || !G || !m) return
    const pins: Record<string, { n: number; sev: string }> = {}
    warns.forEach((x) => {
      if (x.sev !== 'info') (x.ids || []).forEach((id) => (pins[id] ??= { n: x.n, sev: x.sev === 'bad' ? 'bad' : 'warn' }))
    })
    board.setPins(real ? pins : {})
    board.paint(m)
    if (liveRef.current) board.setScenario(scenarioAn())
    // eslint-disable-next-line react-hooks/exhaustive-deps -- scenarioAn reads G and sim.spike, both listed
  }, [board, G, m, warns, real, sim.spike])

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
      board.paint(m)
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
  /** «وقّع الـ 3rd party» / «رجّعه»: every 3rd-party API on the board goes down, or comes back. */
  const toggleExternal = () => {
    if (!live || !board || !G || !externals.length) return
    const down = scn.current.dead.some((id) => externals.includes(id))
    if (down) {
      setScn({ ...scn.current, dead: scn.current.dead.filter((id) => !externals.includes(id)) })
      toast('الـ 3rd-party API رجع يرد.', 'good')
      return
    }
    sfx('alarm')
    externals.forEach((id) => {
      const n = board.nodeById(id)
      if (n) board.burst(board.center(n).x, board.center(n).y, 'hsl(var(--destructive))', 30)
    })
    setScn({ ...scn.current, dead: [...new Set([...scn.current.dead, ...externals])] })
    toast('الـ 3rd-party API وقع. اللي مستنيه في كل طلب هيقع معاه.', 'bad')
  }

  /* ---------- scoreboard ---------- */
  const comp = registry.comp
  const p = m?.peak
  const bn = p && p.bottleneck && p.util[p.bottleneck] > 1.02 ? board?.nodeById(p.bottleneck) : undefined
  const bnLabel = bn ? comp[bn.type].label : ''
  const bill = G ? monthly(G, comp) : { rows: [], total: DOMAIN_USD_YEAR / 12 }
  const per1m = bill.total / (((sumTraffic(sim.traffic) || 1) * 2592000) / 1e6)
  const probs = warns.filter((x) => x.sev !== 'info').length
  const okP = !!p && p.success >= 0.97 && p.maxUtil <= 1.02
  const mid = !!p && p.success >= 0.8

  const pm = (label: string, val: React.ReactNode, cls: string, extra?: boolean) => (
    <div className={'pm ' + (real ? cls : '') + (extra ? ' x' : '')}>
      <small>{label}</small>
      <b>{real ? val : '-'}</b>
    </div>
  )

  return (
    <>
      <aside className="pg-sim fl" data-testid="pg-sim">
        <div ref={scoreRef}>
          <div className="sim-stats" data-testid="pg-sim-stats">
            <div className="pg-mets" data-testid="pg-metrics">
              {p && m && (
                <>
                  {pm('نجاح الطلبات', Math.round(p.success * 100) + '%', tone(p.success >= 0.97, p.success >= 0.85))}
                  {pm('Latency', p.latency > 9000 ? '--' : Math.round(p.latency) + 'ms', tone(p.latency <= 120, p.latency <= 250))}
                  {pm('SPOF', m.spof, tone(m.spof === 0, m.spof <= 2))}
                  {pm('التكلفة', money(bill.total), '')}
                  {pm('Bottleneck', bn ? <span className="ar">{bnLabel}</span> : 'مفيش', bn ? 'bad' : 'good', true)}
                  {pm('التعقيد', m.complexity, tone(m.complexity <= 35, m.complexity <= 60), true)}
                </>
              )}
            </div>
          </div>
          <div id="verdict" data-testid="pg-verdict">
            {!real ? (
              <div className="pg-verdict none">ابني تصميم ووصّل المستخدم بـ Database علشان يبان التحليل.</div>
            ) : (
              <div className={'pg-verdict ' + (okP ? 'good' : mid ? 'warn' : 'bad')}>
                {okP
                  ? 'تصميمك مستحمل حتى الذروة (x' + sim.spike + ').'
                  : mid
                    ? 'بيتعب وقت الذروة' + (bn ? ': ' + bnLabel + ' هو الاختناق.' : '.')
                    : 'هيقع تحت الحمل ده' + (bn ? '. الاختناق: ' + bnLabel + '.' : '.')}
              </div>
            )}
          </div>
        </div>
        <button ref={headRef} className="sim-head" data-testid="pg-sim-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span>الملاحظات والتكلفة</span>
          <span className={'wcnt' + (probs ? ' has-probs' : '')}>{warns.length || ''}</span>
          <Icon name="chev" size={14} className="chev" />
        </button>
        <div className="sim-body">
          <div className="sim-sec">
            <h4>
              <Icon name="warn" size={15} />
              ملاحظات<small>دوس على أي ملاحظة توديك للمكان</small>
            </h4>
            <div className="warns" data-testid="pg-warnings" ref={warnsRef}>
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
                <div className="muted" style={{ fontSize: '.82rem', fontWeight: 700 }}>
                  مفيش ملاحظات.
                </div>
              )}
            </div>
          </div>
          <div className="sim-sec">
            <h4>
              <Icon name="bolt" size={15} />
              التكلفة الشهرية (تقريبية)
            </h4>
            <div data-testid="pg-cost">
              <table className="res-table pg-cost">
                <tbody>
                  <tr>
                    <td>دومين ({DOMAIN_USD_YEAR}$ في السنة)</td>
                    <td className="latin">{money(DOMAIN_USD_YEAR / 12)}</td>
                  </tr>
                  {bill.rows.map(([n, t, c]) => (
                    <tr key={t}>
                      <td>
                        {n} × {comp[t].label}
                      </td>
                      <td className="latin">{money(c)}</td>
                    </tr>
                  ))}
                  <tr>
                    <td>
                      <b>الإجمالي / شهر</b>
                    </td>
                    <td className="latin">
                      <b>{money(bill.total)}</b>
                    </td>
                  </tr>
                  <tr>
                    <td>تكلفة كل مليون طلب</td>
                    <td className="latin">{money(per1m)}</td>
                  </tr>
                </tbody>
              </table>
              <p className="cc-help">أرقام تقريبية للتوضيح (مش عروض أسعار). الدومين من Namecheap/GoDaddy، والباقي إيجار شهري من AWS أو GCP.</p>
            </div>
          </div>
        </div>
      </aside>

      <div className="pg-dock fl" ref={dockRef}>
        {live && <TrafficLegend />}
        <button className={'pbtn big ' + (live ? 'danger' : 'accent')} id="pg-live" data-testid="pg-live" onClick={toggleLive}>
          <Icon name={live ? 'stop' : 'play'} size={18} />
          <span>{live ? 'وقّف الـ traffic' : 'شغّل الـ traffic'}</span>
        </button>
        <span className="vsep" />
        <TrafficControls sim={sim} setSim={setSim} />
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
        {externals.length > 0 && (
          <button
            className={'pbtn adv-act' + (extDown ? ' danger' : '')}
            data-testid="pg-drop-external"
            disabled={!live}
            title={live ? (extDown ? 'رجّع الـ 3rd-party API' : 'وقّع الـ 3rd-party API وشوف مين بيقع معاه') : 'شغّل الـ traffic الأول، وبعدين وقّع الـ 3rd party'}
            onClick={toggleExternal}
          >
            <Icon name="plug" size={16} />
            <span>{extDown ? 'رجّع الـ 3rd party' : 'وقّع الـ 3rd party'}</span>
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

/* The load chips of the dock (drawTraffic in the legacy file). */
function TrafficControls({ sim, setSim }: { sim: SimSettings; setSim: (s: SimSettings) => void }) {
  const [adv, setAdv] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const custom = sim.mix === 'custom'
  const rps = rpsNow(sim)
  const usersText = '≈ ' + fmt(rps * 10) + ' مستخدم في نفس الوقت · الذروة ' + fmt(Math.round(rps * sim.spike)) + '/s'

  // a click anywhere outside closes the advanced popover
  useEffect(() => {
    if (!adv) return
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setAdv(false)
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [adv])

  const spikes = SPIKES.includes(sim.spike) ? SPIKES : [...SPIKES, sim.spike]
  return (
    <div className="trf" data-testid="pg-traffic">
      <div className="d-load chip" title={usersText + ' (كل مستخدم بيبعت طلب كل ~10 ثواني)'}>
        <label className="d-lbl" htmlFor="rps">
          الحمل
        </label>
        <input
          type="range"
          id="rps"
          min={0}
          max={100}
          step={1}
          value={custom ? vOf(rps) : sim.v}
          aria-label="طلبات في الثانية"
          onChange={(e) => setSim(withLoad(sim, +e.target.value))}
        />
        <output className="latin d-val">{fmt(rps)}/s</output>
        <span className="d-sub" hidden>
          {usersText}
        </span>
      </div>
      <label className="d-mix chip">
        <span className="d-lbl">الاستخدام</span>
        <select value={sim.mix} onChange={(e) => setSim(withMix(sim, e.target.value as MixId))}>
          {(Object.keys(MIXES) as MixId[]).map((k) => (
            <option key={k} value={k}>
              {MIXES[k].label}
            </option>
          ))}
        </select>
      </label>
      <div className="d-adv" ref={box}>
        <button className="pbtn" aria-expanded={adv} title="الذروة، بُعد المستخدمين، وكل نوع طلب لوحده" onClick={() => setAdv(!adv)}>
          <Icon name="bolt" size={15} />
          <span>
            ذروة <b className="latin">x{sim.spike}</b>
          </span>
          <Icon name="chev" size={12} className="chev" />
        </button>
        <div className="adv-pop fl" hidden={!adv}>
          <b className="adv-t">إعدادات متقدمة</b>
          <div className="row2">
            <label>
              الذروة{' '}
              <select value={sim.spike} onChange={(e) => setSim({ ...sim, spike: +e.target.value })}>
                {spikes.map((v) => (
                  <option key={v} value={v}>
                    x{v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              المستخدمين{' '}
              <select value={sim.farMs} onChange={(e) => setSim({ ...sim, farMs: +e.target.value })}>
                {FAR.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {custom ? (
            <>
              {TR.map(([k, l]) => (
                <label className="tr-k" key={k}>
                  {l}
                  <input
                    type="range"
                    min={0}
                    max={800}
                    step={10}
                    value={sim.traffic[k]}
                    onChange={(e) => setSim({ ...sim, traffic: { ...sim.traffic, [k as TrafficType]: +e.target.value } })}
                  />
                  <output className="latin">{Math.round(sim.traffic[k])}/s</output>
                </label>
              ))}
              <p className="cc-help">"شغل تقيل" زي رفع الفيديو والصور: محتاج Queue وWorkers.</p>
            </>
          ) : (
            <p className="cc-help">اختار «مخصص» من نوع الاستخدام علشان تتحكم في كل نوع طلب لوحده.</p>
          )}
        </div>
      </div>
    </div>
  )
}
