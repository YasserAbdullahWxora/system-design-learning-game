/*
 * The «سيستم حقيقي» blocks of the run panel (Track C: autoscaling, retries, traffic over time, fault experiments ...).
 * Each one reads the engine's numbers and says them in a sentence; the logic is in core/, not here.
 */
import { registry } from '@/features/board/registry'
import { useMemo, useState } from 'react'
import { crossRegionHops, workersNeeded, FAULT_LABEL, describeBacklog, PROFILES, availableFaults, faultKey, runExperiment, SURGE_MULT, type Fault, describeTimeline, profileMoment, profileOf, runTimeline, summarizeTimeline, type Evaluation, type Graph, type Point, type ProfileId } from '@/core'

const label = (G: Graph, id: string) => {
  const n = G.nodes.find((x) => x.id === id)
  return n ? (registry.comp[n.type]?.label || n.type) : id
}

/** C16: what each autoscaled component does between the normal load and the spike, and what the warmup costs. */
export function ScalingBlock({ G, m }: { G: Graph; m: Evaluation }) {
  if (!m.scaling.length) return null
  return (
    <section className="run-cmp" data-testid="pg-scaling">
      <h5><span>Autoscaling</span></h5>
      {m.scaling.map((s) => (
        <div key={s.id} className="lab-row" data-testid="pg-scaling-row" data-id={s.id}>
          <b dir="auto">{label(G, s.id)}</b>
          <span>
            من <bdi className="latin">{s.base}</bdi> نسخة لـ <bdi className="latin">{s.peak}</bdi> وقت الذروة
            <> · النسخة الجديدة بتسخن <bdi className="latin">{s.warmup}s</bdi></>
            {s.capped ? <> · <span className="bad">وصل للسقف <bdi className="latin">max {s.max}</bdi> وده مش كفاية</span></> : null}
          </span>
          {s.warmup > 0 && m.peak.success > 0 && s.warmupSuccess < m.peak.success - 0.005 && (
            <span className="lab-note" data-testid="pg-scaling-warmup">
              أول <bdi className="latin">{s.warmup}</bdi> ثانية من الذروة، النسخ الجديدة لسه بتسخن: النجاح <bdi className="latin">{Math.round(s.warmupSuccess * 100)}%</bdi>
            </span>
          )}
          <span className="lab-note">التكلفة: <bdi className="latin">${Math.round(s.costBase)}</bdi> عادي، <bdi className="latin">${Math.round(s.costPeak)}</bdi> وقت الذروة</span>
        </div>
      ))}
    </section>
  )
}

/** C17: what retries, Rate Limiters and Circuit Breakers do at the spike. */
export function ResilienceBlock({ G, m }: { G: Graph; m: Evaluation }) {
  const rows = G.nodes.filter((n) => (n.retries || 0) > 0 || (n.rateLimit || 0) > 0 || n.breaker);
  if (!rows.length) return null
  return (
    <section className="run-cmp" data-testid="pg-resilience">
      <h5><span>Retries وحماية</span></h5>
      {rows.map((n) => {
        const k = m.peak.attempts[n.id] || 1
        const lim = m.peak.limited[n.id] || 0
        const open = m.peak.breakerOpen[n.id] || 0
        return (
          <div key={n.id} className="lab-row" data-testid="pg-resilience-row" data-id={n.id}>
            <b dir="auto">{label(G, n.id)}</b>
            {(n.retries || 0) > 0 && (
              <span className={k >= 1.25 ? 'bad' : ''}>
                كل طلب بيتجرّب <bdi className="latin">×{Math.round(k * 100) / 100}</bdi> في المتوسط{k >= 1.25 ? ': ده retry storm على اللي وراه' : ''}
              </span>
            )}
            {(n.rateLimit || 0) > 0 && (
              <span>
                Rate Limiter: بيرفض <bdi className="latin">{Math.round(lim)} req/s</bdi> من <bdi className="latin">{n.rateLimit}</bdi> المسموحين
              </span>
            )}
            {n.breaker && (
              <span className={open > 0.1 ? 'bad' : 'good'}>
                Circuit Breaker: {open > 0.1 ? 'مفتوح حوالي ' + Math.round(open * 100) + '% من الوقت' : 'مقفول'}
              </span>
            )}
          </div>
        )
      })}
    </section>
  )
}

/** The line of success over the time, with the load behind it (and, for a fault experiment, the faulty stretch shaded). */
export function TimelineChart({ pts, testid }: { pts: Point[]; testid: string }) {
  const W = 300, H = 86, T = pts[pts.length - 1]?.t || 1
  const maxM = Math.max(1.0001, ...pts.map((p) => p.mult))
  const x = (t: number) => (t / T) * W
  const line = pts.map((p) => x(p.t).toFixed(1) + ',' + (H - 4 - p.success * (H - 8)).toFixed(1)).join(' ')
  const load = pts.map((p) => x(p.t).toFixed(1) + ',' + (H - (p.mult / maxM) * (H - 8)).toFixed(1)).join(' ')
  const dt = T / Math.max(1, pts.length - 1)
  return (
    <svg className="tl-chart" data-testid={testid} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="النجاح على الوقت">
      {pts.filter((p) => p.faulty).map((p) => <rect key={p.t} x={x(p.t)} y={0} width={Math.max(1, x(dt))} height={H} className="tl-fault" />)}
      <polyline points={`0,${H} ${load} ${W},${H}`} className="tl-load" />
      <line x1={0} x2={W} y1={H - 4 - 0.95 * (H - 8)} y2={H - 4 - 0.95 * (H - 8)} className="tl-goal" />
      <polyline points={line} className="tl-line" />
    </svg>
  )
}

/** C15: the load changing over the time (spike، ramp، a whole day، a thundering herd) and how the design lives through it. */
export function TimelineBlock({ G, peak }: { G: Graph; peak: number }) {
  const [id, setId] = useState<ProfileId | null>(null)
  const pts = useMemo(() => {
    if (!id) return null
    const p = profileOf(id)
    return runTimeline(G, profileMoment(id, Math.max(2, peak)), p.duration, p.steps, registry.comp)
  }, [G, id, peak])
  const sum = useMemo(() => (pts ? summarizeTimeline(pts) : null), [pts])
  return (
    <section className="run-cmp" data-testid="pg-timeline">
      <h5><span>الـ traffic على الوقت</span></h5>
      <div className="tl-btns">
        {PROFILES.map((p) => (
          <button key={p.id} className={'cmp-btn tl-btn' + (id === p.id ? ' on' : '')} data-testid="pg-timeline-profile" data-id={p.id} aria-pressed={id === p.id} title={p.hint} onClick={() => setId(id === p.id ? null : p.id)}>
            {p.label}
          </button>
        ))}
      </div>
      {!id && <span>اختار شكل الحمل وشوف التصميم بيعيش إزاي.</span>}
      {id && pts && sum && (
        <>
          <TimelineChart pts={pts} testid="pg-timeline-chart" />
          <span data-testid="pg-timeline-sum" dir="auto">{describeTimeline(sum, id)}</span>
          {describeBacklog(sum) && <span className="lab-note" data-testid="pg-timeline-backlog" dir="auto">{describeBacklog(sum)}</span>}
          {Object.entries(sum.maxInstances).map(([nid, v]) => (
            <span key={nid} className="lab-note" dir="auto">{label(G, nid)}: وصل لحد <bdi className="latin">{v}</bdi> نسخة</span>
          ))}
        </>
      )}
    </section>
  )
}

/** C12: pick faults (one or several together), run them in the middle of a calm run, and read what it did and whether it came back. */
export function FaultsBlock({ G }: { G: Graph }) {
  const [picked, setPicked] = useState<string[]>([])
  const [ran, setRan] = useState(false)
  const avail = useMemo(() => availableFaults(G, registry.comp), [G])
  const faults = useMemo<Fault[]>(() => avail.filter((f) => picked.includes(faultKey(f))).map((f) => (f.kind === 'surge' ? { ...f, mult: SURGE_MULT } : f)), [avail, picked])
  const exp = useMemo(() => (ran ? runExperiment(G, faults, registry.comp) : null), [G, faults, ran])
  const toggle = (k: string) => setPicked(picked.includes(k) ? picked.filter((x) => x !== k) : [...picked, k])
  return (
    <section className="run-cmp" data-testid="pg-faults">
      <h5>
        <span>تجربة فشل</span>
        {(picked.length > 0 || ran) && <button className="cmp-btn" data-testid="pg-faults-cancel" onClick={() => { setPicked([]); setRan(false) }}>الغي</button>}
      </h5>
      <div className="tl-btns">
        {avail.map((f) => {
          const k = faultKey(f)
          return (
            <button key={k} className={'cmp-btn tl-btn' + (picked.includes(k) ? ' on' : '')} data-testid="pg-fault" data-kind={k} aria-pressed={picked.includes(k)} onClick={() => toggle(k)}>
              {f.kind === 'region' ? 'Region واقع: ' + f.region : FAULT_LABEL[f.kind]}
            </button>
          )
        })}
      </div>
      <button className="cmp-btn tl-btn on" data-testid="pg-faults-run" disabled={!picked.length} onClick={() => setRan(true)}>شغّل التجربة</button>
      {exp && (
        <>
          <TimelineChart pts={exp.points} testid="pg-faults-chart" />
          <span data-testid="pg-faults-result" className={exp.unhurt ? 'good' : exp.recovered ? '' : 'bad'} dir="auto">{exp.sentence}</span>
          {!exp.unhurt && <span className="lab-note">أسوأ لحظة: <bdi className="latin">{Math.round(exp.worst * 100)}%</bdi> · قبل الفشل: <bdi className="latin">{Math.round(exp.baseline * 100)}%</bdi></span>}
        </>
      )}
    </section>
  )
}

/** C19: each Queue: what comes in, what its Workers take, and how many Workers it needs (also to work a backlog off). */
export function QueuesBlock({ G, m }: { G: Graph; m: Evaluation }) {
  const rows = Object.entries(m.peak.queues).filter(([, q]) => q.workers.length > 0 || q.in > 0)
  if (!rows.length) return null
  return (
    <section className="run-cmp" data-testid="pg-queues">
      <h5><span>الـ Queue والـ Workers</span></h5>
      {rows.map(([qid, q]) => {
        const w = G.nodes.find((n) => n.id === q.workers[0])
        const per = w ? (w.capacity && w.capacity > 0 ? w.capacity : registry.comp[w.type]?.cap ?? 0) : 0
        const have = q.workers.reduce((x, id) => x + (m.peak.instances[id] ?? 1), 0)
        const need = per > 0 ? workersNeeded(q.in, per, 0, 60, 0.8) : 0
        const behind = q.in > q.drain * 1.001
        return (
          <div key={qid} className="lab-row" data-testid="pg-queue-row" data-id={qid}>
            <b dir="auto">{label(G, qid)}</b>
            <span>
              بيوصل <bdi className="latin">{Math.round(q.in)}/s</bdi> والـ Workers بيخلّصوا <bdi className="latin">{Math.round(q.drain)}/s</bdi>
              {behind ? <> · <span className="bad">الـ backlog بيكبر <bdi className="latin">{Math.round(q.in - q.drain)}</bdi> رسالة كل ثانية</span></> : null}
            </span>
            {need > 0 && (
              <span className={'lab-note' + (have < need ? ' bad' : '')} data-testid="pg-queue-need">
                محتاج حوالي <bdi className="latin">{need}</bdi> Worker علشان يلحق وقت الذروة (عندك <bdi className="latin">{have}</bdi>)
              </span>
            )}
          </div>
        )
      })}
    </section>
  )
}

/** C20: the arrows that cross regions and what each costs in latency. */
export function RegionsBlock({ G }: { G: Graph }) {
  const hops = useMemo(() => crossRegionHops(G), [G])
  if (!hops.length) return null
  const byId = (id: string) => G.nodes.find((n) => n.id === id)
  return (
    <section className="run-cmp" data-testid="pg-regions">
      <h5><span>الـ regions</span></h5>
      {hops.map((h) => (
        <div key={h.from + h.to} className="lab-row" data-testid="pg-region-hop">
          <span dir="auto">
            <b>{label(G, h.from)}</b> <bdi className="latin">({byId(h.from)?.region})</bdi> ← <b>{label(G, h.to)}</b> <bdi className="latin">({byId(h.to)?.region})</bdi>:{' '}
            <span className={h.ms >= 150 ? 'bad' : ''}>+<bdi className="latin">{h.ms}ms</bdi> في كل طلب</span>
          </span>
        </div>
      ))}
    </section>
  )
}
