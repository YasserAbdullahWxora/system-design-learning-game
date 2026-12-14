/*
 * The «سيستم حقيقي» blocks of the run panel (Track C: autoscaling, retries, traffic over time, fault experiments ...).
 * Each one reads the engine's numbers and says them in a sentence; the logic is in core/, not here.
 */
import { registry } from '@/features/board/registry'
import type { Evaluation, Graph } from '@/core'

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
