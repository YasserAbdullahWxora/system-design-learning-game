/*
 * The «تقدير» tab of the Playground drawer: a back-of-the-envelope calculator (core/estimate.ts decides).
 * From users and what they do → requests per second, storage, bandwidth, and how many of each component the design
 * needs at the peak, next to what the board has. «جرّب الحمل ده على البورد» makes the estimate the board's load.
 * Reference: Mission Compile's Back-of-Envelope Calculator (DAU, actions, peak, KB → QPS, storage, bandwidth, servers).
 * Every number has its working under it (A1). The formulas come from estimate() itself (`e.math`, `row.calc`), so
 * they always match the number; this file only lays them out.
 */
import { useMemo, useState } from 'react'
import { DEFAULT_ESTIMATE, ESTIMATE_PRESETS, compareWithSim, estimate, planBuild, fmtBits, fmtBytes, fmtCount, type EstimateInput, type Graph, type Traffic } from '@/core'
import { Icon } from '@/features/board/Icon'
import { estimateCost, money } from './pricing'
import { registry } from '@/features/board/registry'

type Field = { k: keyof EstimateInput; label: string; step: number; hint?: (i: EstimateInput) => string; pct?: boolean }
const MAIN: Field[] = [
  { k: 'dau', label: 'مستخدمين في اليوم (DAU)', step: 1000, hint: (i) => fmtCount(i.dau) + ' مستخدم' },
  { k: 'readsPerUser', label: 'صفحات بيفتحها كل واحد', step: 1 },
  { k: 'writesPerUser', label: 'مرات بيكتب (بوست، أوردر)', step: 0.5 },
  { k: 'uploadsPerUser', label: 'مرات بيرفع ملف (صورة، فيديو)', step: 0.1 },
  { k: 'peak', label: 'الذروة كام ضعف المتوسط', step: 0.5, hint: (i) => 'الذروة = ' + i.peak + ' × المتوسط' },
]
const MORE: Field[] = [
  { k: 'staticPerRead', label: 'ملفات ثابتة لكل صفحة', step: 1 },
  { k: 'readKB', label: 'حجم الرد (KB)', step: 1 },
  { k: 'writeKB', label: 'حجم اللي بيتكتب (KB)', step: 0.5 },
  { k: 'staticKB', label: 'حجم الملف الثابت (KB)', step: 50 },
  { k: 'uploadMB', label: 'حجم الملف المرفوع (MB)', step: 1 },
  { k: 'years', label: 'هتحتفظ بالداتا كام سنة', step: 1 },
  { k: 'replication', label: 'نسخ من كل داتا', step: 1 },
  { k: 'target', label: 'خطط إن كل component يشتغل على', step: 5, pct: true },
]

/** The working behind a number: one left-to-right line of math, under the number it explains. */
function Calc({ children, id }: { children: string; id: string }) {
  if (!children) return null
  return (
    <span className="est-m latin" dir="ltr" data-testid="est-math" data-id={id}>
      {children}
    </span>
  )
}

type Props = {
  /** the board's design (to compare "you have" with "you need") */
  design: Graph | null
  /** the board's numbers (A2: the Playground keeps them with the board and saves them) */
  input: EstimateInput
  onInput: (next: EstimateInput) => void
  /** make the estimate the board's load: average per second by kind, and the peak multiplier */
  onApply: (traffic: Traffic, peak: number) => void
  /** A5: the student approved the plan: draw this board (one undo step) and make the estimate its load */
  onBuild: (graph: Graph, traffic: Traffic, peak: number) => void
}

export function Estimator({ design, input: inp, onInput, onApply, onBuild }: Props) {
  const [more, setMore] = useState(false)
  const e = useMemo(() => estimate(inp, registry.comp), [inp])

  // what the board has, by the type each component behaves like («رسم بس» ones count nowhere)
  const have = useMemo(() => {
    const c: Record<string, number> = {}
    design?.nodes.forEach((n) => {
      if (n.visualOnly) return
      const t = registry.comp[n.type]?.base || n.type
      c[t] = (c[t] || 0) + 1
    })
    return c
  }, [design])
  const drawn = !!design && design.nodes.length > 1
  // A5 / A6: what to build so the board stands the peak, and the estimate's counts next to the simulation's
  const plan = useMemo(() => (drawn && e.avgTotal > 0 ? planBuild(design!, e, registry.comp) : null), [drawn, design, e])
  const compare = useMemo(() => (plan ? compareWithSim(e, plan.graph, registry.comp) : []), [plan, e])
  const label = (t: string) => registry.comp[t]?.label || t
  const pctOf = (v: number) => Math.round(v * 100) + '%'

  const set = (k: keyof EstimateInput, v: number) => onInput({ ...inp, [k]: v })
  const field = (f: Field) => (
    <label className="est-f" key={f.k}>
      <span>{f.label}</span>
      <input
        type="number"
        min={0}
        step={f.step}
        value={f.pct ? Math.round(inp[f.k] * 100) : inp[f.k]}
        data-testid={'est-' + f.k}
        onChange={(ev) => set(f.k, ev.target.value === '' ? 0 : f.pct ? +ev.target.value / 100 : +ev.target.value)}
      />
      {f.pct && <i className="latin">%</i>}
      {f.hint && <small>{f.hint(inp)}</small>}
    </label>
  )
  const cost = useMemo(() => estimateCost(e, registry.comp), [e])
  const rows = e.sizing.filter((r) => r.need > 0)

  return (
    <div className="est" data-testid="pg-estimator">
      <p className="lib-sub">قبل ما ترسم: كام مستخدم، وبيعملوا إيه في اليوم؟ الحسبة دي بتقولك محتاج كام سيرفر وكام مساحة.</p>

      <div className="est-presets">
        <span>ابدأ من:</span>
        {ESTIMATE_PRESETS.map((p) => (
          <button key={p.id} className="est-chip" data-testid="est-preset" data-id={p.id} onClick={() => onInput({ ...DEFAULT_ESTIMATE, ...p.input })}>
            {p.label}
          </button>
        ))}
      </div>

      <div className="est-fields">{MAIN.map(field)}</div>
      <button className="est-more" data-testid="est-more-toggle" aria-expanded={more} onClick={() => setMore(!more)}>
        <span>الافتراضات (الأحجام، المدة، الـ target)</span>
        <Icon name="chev" size={13} className="chev" />
      </button>
      {more && <div className="est-fields">{MORE.map(field)}</div>}

      <section className="est-sec" data-testid="est-qps">
        <h5>الطلبات في الثانية</h5>
        <div className="est-big">
          <div>
            <b className="latin">{fmtCount(e.avgTotal)}</b>
            <small>في المتوسط</small>
          </div>
          <div>
            <b className="latin">{fmtCount(e.peakTotal)}</b>
            <small>وقت الذروة</small>
          </div>
        </div>
        <p className="est-kinds">
          قراءة <b className="latin">{fmtCount(e.avg.read)}</b> · كتابة <b className="latin">{fmtCount(e.avg.write)}</b> · ملفات ثابتة{' '}
          <b className="latin">{fmtCount(e.avg.static)}</b> · رفع <b className="latin">{fmtCount(e.avg.upload)}</b>
        </p>
        <div className="est-steps">
          <Calc id="read">{'read: ' + e.math.kinds.read}</Calc>
          <Calc id="write">{'write: ' + e.math.kinds.write}</Calc>
          <Calc id="static">{'static: ' + e.math.kinds.static}</Calc>
          <Calc id="upload">{'upload: ' + e.math.kinds.upload}</Calc>
          <Calc id="avg">{'avg: ' + e.math.avg}</Calc>
          <Calc id="peak">{'peak: ' + e.math.peak}</Calc>
        </div>
        {Number.isFinite(e.readWrite) && e.readWrite > 0 && (
          <p className="est-note">
            القراءة <b className="latin">{fmtCount(e.readWrite)}</b> ضعف الكتابة{e.readWrite >= 10 ? ': ده read-heavy، الـ Cache هيفرق جدا.' : '.'}
            <Calc id="readWrite">{e.math.readWrite}</Calc>
          </p>
        )}
      </section>

      <section className="est-sec" data-testid="est-storage">
        <h5>التخزين</h5>
        <dl className="est-dl">
          <dt>Database في اليوم</dt>
          <dd className="latin">{fmtBytes(e.storage.dbPerDay)}</dd>
          <Calc id="dbPerDay">{e.math.dbPerDay}</Calc>
          <dt>ملفات مرفوعة في اليوم</dt>
          <dd className="latin">{fmtBytes(e.storage.filesPerDay)}</dd>
          <Calc id="filesPerDay">{e.math.filesPerDay}</Calc>
          <dt>
            Database في اليوم بالنسخ <small>({e.input.replication} نسخ)</small>
          </dt>
          <dd className="latin">{fmtBytes(e.storage.dbPerDayCopies)}</dd>
          <Calc id="dbPerDayCopies">{e.math.dbPerDayCopies}</Calc>
          <dt>Database في السنة</dt>
          <dd className="latin" data-testid="est-db-year">{fmtBytes(e.storage.dbPerYear)}</dd>
          <Calc id="dbPerYear">{e.math.dbPerYear}</Calc>
          <dt>
            الـ uploads في السنة <small>(Object Storage لوحدها)</small>
          </dt>
          <dd className="latin" data-testid="est-files-year">{fmtBytes(e.storage.filesPerYear)}</dd>
          <Calc id="filesPerYear">{e.math.filesPerYear}</Calc>
          <dt>
            الإجمالي في {e.input.years} سنة <small>(الداتا × {e.input.replication} نسخ)</small>
          </dt>
          <dd className="latin">
            <b>{fmtBytes(e.storage.total)}</b>
          </dd>
          <Calc id="storageTotal">{e.math.storageTotal}</Calc>
          <dt>
            Database واحدة في آخر المدة <small>(نسخة واحدة)</small>
          </dt>
          <dd className="latin">{fmtBytes(e.storage.dbSingle)}</dd>
          <Calc id="dbSingle">{e.math.dbSingle}</Calc>
          <dt>
            رامات الـ Cache <small>(أكتر 20% بيتقروا)</small>
          </dt>
          <dd className="latin">{fmtBytes(e.cacheBytes)}</dd>
          <Calc id="cacheBytes">{e.math.cacheBytes}</Calc>
        </dl>
        {e.storage.byYear.length > 1 && (
          <table className="est-years latin" dir="ltr" data-testid="est-by-year">
            <thead>
              <tr>
                <th>year</th>
                <th>Database ×{e.input.replication}</th>
                <th>Object Storage</th>
                <th>one DB</th>
              </tr>
            </thead>
            <tbody>
              {e.storage.byYear.map((y) => (
                <tr key={y.year}>
                  <td>{y.year}</td>
                  <td>{fmtBytes(y.db)}</td>
                  <td>{fmtBytes(y.files)}</td>
                  <td>{fmtBytes(y.single)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {e.storage.dbOverLimit ? (
          <p className="est-warn" data-testid="est-db-limit">
            الـ Database الواحدة هتعدّي <b className="latin">2 TB</b> بعد <b className="latin">{e.storage.dbLimitYear}</b> سنة. بعد كده الـ backup والـ restore والـ index بيتقلوا: قسّمها (sharding) أو انقل القديم لـ archive.
            <Calc id="dbLimit">{e.math.dbLimit}</Calc>
          </p>
        ) : (
          e.storage.dbLimitYear && (
            <p className="est-note" data-testid="est-db-limit-ok">
              الـ Database الواحدة هتوصل <b className="latin">2 TB</b> بعد <b className="latin">{e.storage.dbLimitYear}</b> سنة بالمعدل ده.
              <Calc id="dbLimit">{e.math.dbLimit}</Calc>
            </p>
          )
        )}
      </section>

      <section className="est-sec" data-testid="est-bandwidth">
        <h5>الـ Bandwidth وقت الذروة</h5>
        <dl className="est-dl">
          <dt>طالع للمستخدمين</dt>
          <dd className="latin">{fmtBits(e.bandwidth.out)}</dd>
          <Calc id="bwOut">{e.math.bwOut}</Calc>
          <dt>داخل (كتابة ورفع)</dt>
          <dd className="latin">{fmtBits(e.bandwidth.in)}</dd>
          <Calc id="bwIn">{e.math.bwIn}</Calc>
        </dl>
      </section>

      <section className="est-sec" data-testid="est-sizing">
        <h5>
          محتاج كام وقت الذروة <small>(كل واحد على {Math.round(e.input.target * 100)}%)</small>
        </h5>
        <p className="est-note" data-testid="est-assume">
          الحسبة بتفترض CDN للملفات الثابتة، Cache قدام الـ Database، وQueue للرفع. لو واحد منهم مش على البورد، شغله بيروح على اللي بعده (غالبا الـ App Servers).
        </p>
        {rows.length ? (
          <div className="est-rows">
            {rows.map((r) => {
              const h = have[r.type] || 0
              const ok = h >= r.need
              return (
                <div key={r.type} className={'est-row' + (drawn ? (ok ? ' ok' : ' miss') : '')} data-testid="est-row" data-type={r.type}>
                  <span className="est-name">{registry.comp[r.type]?.label || r.type}</span>
                  <b className="est-need latin" data-testid="est-need">
                    {r.need}
                  </b>
                  {drawn && (
                    <span className="est-have">
                      عندك <b className="latin">{h}</b>
                    </span>
                  )}
                  <small className="est-why">{r.why}.</small>
                  <Calc id={'need-' + r.type}>{r.calc}</Calc>
                </div>
              )
            })}
          </div>
        ) : (
          <p className="est-note">حط عدد مستخدمين علشان تبان الحسبة.</p>
        )}
        {e.needsSharding && (
          <p className="est-warn" data-testid="est-sharding">
            الكتابة لوحدها أكتر من اللي Database واحدة تستحمله. هتحتاج تقسمها على كذا Database (sharding)، أو تحط Queue قدامها.
          </p>
        )}
      </section>

      {plan && (
        <section className="est-sec" data-testid="est-plan">
          <h5>
            البناء المقترح <small>(بيضيف بس، مبيمسحش حاجة رسمتها)</small>
          </h5>
          <p className="est-note" data-testid="est-plan-before">
            البورد دلوقتي وقت الذروة: <b className="latin">{pctOf(plan.before.success)}</b> بتنجح، وأعلى كارت على <b className="latin">{pctOf(plan.before.maxUtil)}</b>.
          </p>
          {plan.steps.length ? (
            <ul className="est-steplist">
              {plan.steps.map((st) => (
                <li key={st.id + st.kind} data-testid="est-plan-step" data-kind={st.kind} data-type={st.type}>
                  {st.kind === 'add' ? (
                    <>
                      ضيف <b>{label(st.type)}</b>
                    </>
                  ) : (
                    <>
                      <b>{label(st.type)}</b>: <b className="latin">{st.from}</b> ← <b className="latin">{st.to}</b> instances
                    </>
                  )}
                  <small className="est-why">{st.why}</small>
                </li>
              ))}
            </ul>
          ) : (
            <p className="est-note" data-testid="est-plan-none">{plan.passes ? 'البورد بتعدّي الذروة زي ما هي. مفيش حاجة تتضاف.' : 'مفيش حاجة أقدر أضيفها تلقائي.'}</p>
          )}
          {plan.notes.map((n, k) => (
            <p key={k} className="est-warn" data-testid="est-plan-note">{n}</p>
          ))}
          {plan.steps.length > 0 && (
            <>
              <p className="est-note" data-testid="est-plan-after">
                بعد التطبيق: <b className="latin">{pctOf(plan.after.success)}</b> بتنجح، وأعلى كارت على <b className="latin">{pctOf(plan.after.maxUtil)}</b>
                {plan.passes ? ' (بتعدّي الذروة).' : ' (لسه مش بتعدّي).'}
              </p>
              <button className="pbtn accent est-apply" data-testid="est-build" onClick={() => onBuild(plan.graph, e.avg, e.input.peak)}>
                <Icon name="play" size={15} />
                <span>وافق وابني على البورد</span>
              </button>
            </>
          )}
        </section>
      )}

      {plan && compare.length > 0 && (
        <section className="est-sec" data-testid="est-compare">
          <h5>
            الحسبة جنب الـ simulation <small>(على البورد بعد البناء المقترح)</small>
          </h5>
          <div className="est-rows">
            {compare.map((r) => (
              <div key={r.type} className={'est-row' + (r.estimated === r.simulated ? ' ok' : ' miss')} data-testid="est-compare-row" data-type={r.type}>
                <span className="est-name">{label(r.type)}</span>
                <span className="est-have">
                  حسبت <b className="latin">{r.estimated}</b> · الـ simulation <b className="latin">{r.simulated}</b>
                </span>
                {r.reasons.length === 0 ? (
                  <small className="est-why">الاتنين متفقين.</small>
                ) : (
                  r.reasons.map((x, k) => (
                    <small key={k} className="est-why" data-testid="est-reason">
                      <b>المطلوب:</b> {x.requirement}. <b>الافتراض:</b> {x.assumption}. <b>اللي اتشاف:</b> {x.observed}.
                    </small>
                  ))
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="est-sec" data-testid="est-cost">
        <h5>
          التكلفة في الشهر <small>(عدد كل component × سعره)</small>
        </h5>
        {cost.rows.length ? (
          <>
            <dl className="est-dl">
              {cost.rows.map((r) => (
                <div key={r.type} data-testid="est-cost-row" data-type={r.type} style={{ display: 'contents' }}>
                  <dt>{r.type === 'storage' ? 'Object Storage (الـ uploads)' : r.type === 'egress' ? 'الداتا الطالعة للمستخدمين' : registry.comp[r.type]?.label || r.type}</dt>
                  <dd className="latin">{money(r.total)}</dd>
                  <Calc id={'cost-' + r.type}>{r.calc}</Calc>
                </div>
              ))}
            </dl>
            <p className="est-total">
              الإجمالي: <b className="latin" data-testid="est-cost-total">{money(cost.total)}</b> في الشهر
            </p>
            <Calc id="cost-total">{cost.math}</Calc>
            <p className="est-note">
              الأسعار بتزيد على درجات: Database أو Cache بتشيل داتا أكتر بتبقى جهاز أكبر وأغلى، فضعف الـ traffic ممكن يبقى أكتر من ضعف التكلفة. أسعار تقريبية للتوضيح، مش عرض سعر.
            </p>
          </>
        ) : (
          <p className="est-note">حط عدد مستخدمين علشان تبان التكلفة.</p>
        )}
      </section>

      <button className="pbtn accent est-apply" data-testid="est-apply" disabled={!e.avgTotal} onClick={() => onApply(e.avg, e.input.peak)}>
        <Icon name="play" size={15} />
        <span>جرّب الحمل ده على البورد</span>
      </button>
      <p className="cc-help">
        أرقام تقريبية. قدرة كل component في اللعبة للتوضيح؛ في الحقيقة بتعرفها من load test على الـ app بتاعك، والطريقة نفسها: قيس، اقسم على الـ target، وقرّب لفوق.
      </p>
    </div>
  )
}
