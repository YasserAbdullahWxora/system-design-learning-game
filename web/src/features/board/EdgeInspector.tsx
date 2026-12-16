/*
 * The arrow inspector (R2): opens when you click an arrow (or its label) in the Playground.
 * A design decision (service ↔ service, service ↔ 3rd party) shows the choices right away; an arrow the system
 * picked says so and offers «غيّرها برضه». core/edges.ts decides everything; this only shows it and reports clicks.
 */
import { useState } from 'react'
import { EDGE_SENDS, EDGE_TRAFFIC, EDGE_TRAFFIC_LABEL, choicesFor, labelOf } from '@/core'
import type { BoardController } from './BoardController'
import { Icon } from './Icon'
import { registry } from './registry'

const KIND_HINT: Record<string, string> = {
  sync: 'Sync: اللي بيطلب واقف مستني الرد. لو التاني بطّأ، هو كمان بيبطّأ.',
  async: 'Async: بيبعت ويكمّل شغله. الرد (لو فيه) بييجي بعدين.',
  replication: 'Replication: نسخة من الداتا بتتنقل لوحدها.',
}

const CARRY_HINT: Record<'read' | 'write' | 'upload' | 'async', string> = {
  read: 'الطلبات دي بس (قراءة) بتعدّي من هنا. أي نوع تاني بيدوّر على طريق تاني.',
  write: 'الكتابة بس بتعدّي من هنا. القراءة مش بتروح للطرف التاني.',
  upload: 'الرفع بس بيعدّي من هنا.',
  async: 'الشغل اللي في الخلفية بس (Worker، Topic، Queue) بيعدّي من هنا. الطلب اللي المستخدم مستنيه لأ.',
}

export function EdgeInspector({ ctrl, edgeKey }: { ctrl: BoardController; edgeKey: string }) {
  // «غيّرها برضه» opens the choices on an arrow the system picked; a new arrow starts closed again
  const [open, setOpen] = useState<string | null>(null)
  const e = ctrl.edgeByKey(edgeKey)
  const at = ctrl.labelAt[edgeKey]
  if (!e || !at) return null
  const info = ctrl.infoOf(e)
  const showChoices = info.decision || info.overridden || open === edgeKey
  const name = (id: string) => {
    const n = ctrl.nodeById(id)
    return (n && (n.label || registry.comp[n.type]?.label)) || id
  }
  const left = at.x * ctrl.z + ctrl.pan.x
  const top = at.y * ctrl.z + ctrl.pan.y
  const canReset = !info.auto && (info.overridden || (info.decision && (e.kind !== info.rule.kind || e.protocol !== info.rule.protocol)))

  return (
    <div className="einsp" role="dialog" aria-label="نوع الوصلة" data-testid="edge-inspector" style={{ left, top }}>
      <div className="ei-head">
        <span className="ei-dir" data-testid="edge-direction">
          <b><bdi>{name(e.from)}</bdi></b> <span className="ei-verb">{EDGE_SENDS}</span> <b><bdi>{name(e.to)}</bdi></b>
        </span>
        <button className="ei-x" aria-label="اقفل" onClick={() => ctrl.selectEdge(null)}>
          <Icon name="x" size={14} />
        </button>
      </div>

      {!showChoices ? (
        <div className="ei-auto">
          <span className="ei-now latin" data-testid="edge-current">{labelOf({ ...info, auto: false })}</span>
          <span className="ei-why">السيستم اختارها لوحده: الوصلة دي بين حاجتين معروفين.</span>
          {info.rule.note && <span className="ei-note" data-testid="edge-note">{info.rule.note}</span>}
          {info.options.length > 1 && (
            <button className="ei-link" data-testid="edge-override" onClick={() => setOpen(edgeKey)}>
              غيّرها برضه
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="ei-q">{info.decision ? 'دي قرار design: الاتنين بيكلّموا بعض إزاي؟' : 'اختار نوع تاني للوصلة دي:'}</p>
          <div className="ei-opts" role="radiogroup">
            {choicesFor(info).map((c) => {
              const on = c.kind === info.kind && c.protocol === info.protocol
              return (
                <button
                  key={c.kind + c.protocol}
                  role="radio"
                  aria-checked={on}
                  className={'ei-opt' + (on ? ' on' : '')}
                  data-testid="edge-choice"
                  data-protocol={c.protocol}
                  title={c.hint || undefined}
                  onClick={() => ctrl.setEdgeChoice(edgeKey, c)}
                >
                  <span className="ei-dot" aria-hidden="true" />
                  <b className="latin">{c.protocol}</b>
                  <span className={'ei-kind k-' + c.kind}>{c.kind}</span>
                </button>
              )
            })}
          </div>
          <p className="ei-hint">{KIND_HINT[info.kind]}</p>
        </>
      )}

      <div className="ei-carries" data-testid="edge-carries">
        <p className="ei-q">الوصلة دي بتشيل إيه؟</p>
        <div className="ei-opts row" role="radiogroup" aria-label="نوع الـ traffic على الوصلة">
          {EDGE_TRAFFIC.map((c) => {
            const on = (e.carries || 'all') === c
            return (
              <button
                key={c}
                role="radio"
                aria-checked={on}
                className={'ei-opt' + (on ? ' on' : '')}
                data-testid="edge-carries-choice"
                data-carries={c}
                onClick={() => ctrl.setEdgeCarries(edgeKey, c)}
              >
                <span className="ei-dot" aria-hidden="true" />
                <b>{EDGE_TRAFFIC_LABEL[c]}</b>
              </button>
            )
          })}
        </div>
        {(e.carries || 'all') !== 'all' && <p className="ei-hint">{CARRY_HINT[e.carries as 'read']}</p>}
      </div>

      <div className="ei-foot">
        {showChoices && canReset && (
          <button className="ei-link" data-testid="edge-reset" onClick={() => { setOpen(null); ctrl.setEdgeChoice(edgeKey, null) }}>
            {info.decision ? 'رجّعها HTTP API · sync' : 'رجّعها زي ما السيستم اختار (' + info.rule.protocol + ')'}
          </button>
        )}
        <button className="ei-del" data-testid="edge-delete" aria-label="احذف الوصلة" title="احذف الوصلة (Del)" onClick={() => ctrl.deleteEdge(edgeKey)}>
          <Icon name="trash" size={14} />
        </button>
      </div>
    </div>
  )
}
