/*
 * The Components tab of the Playground drawer: search, components grouped by category, and the tip line.
 * Ported from drawComps / drawCats / showTip in legacy/js/playground.js.
 * Custom components are listed; creating, editing and deleting them comes with step 5.
 */
import { useState } from 'react'
import { CATS, catOf } from '@/core'
import { Icon } from '@/features/board/Icon'
import { registry } from '@/features/board/legacySD'
import { REAL, fmt, usdOf } from './pricing'

const DEFAULT_TIP = 'اسحب component على الـ board. اسحب على الفاضي علشان تحدد كذا حاجة مرة واحدة. اضغط ? تشوف كل الاختصارات.'

type Props = {
  /** the component type the tip line describes (null = the default hint) */
  tip: string | null
  onTip: (type: string) => void
  /** pointerdown on a palette item: start a drag (a click without moving adds it) */
  onPick: (e: PointerEvent, type: string) => void
}

export function Library({ tip, onTip, onPick }: Props) {
  const [query, setQuery] = useState('')
  const comp = registry.comp
  const q = query.trim().toLowerCase()
  const match = (t: string) => {
    const c = comp[t]
    return !q || (c.label + ' ' + c.en + ' ' + (catOf(t, comp)?.label ?? '')).toLowerCase().includes(q)
  }
  const groups = CATS.map((k) => ({
    k,
    types: [...k.bases, ...registry.custom.filter((c) => c.catId === k.id).map((c) => c.id!)].filter(match),
  })).filter((g) => g.types.length)

  return (
    <>
      <div className="lib-body">
        <label className="lib-search">
          <Icon name="search" size={15} />
          <input data-testid="pg-search" placeholder="دوّر على component..." value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div>
          {groups.length ? (
            groups.map(({ k, types }) => (
              <div className="pcat" key={k.id}>
                <h4>
                  <i className={'cat-' + k.cat} />
                  {k.ar || k.label}
                </h4>
                <div className="lib-grid">
                  {types.map((t) => {
                    const c = comp[t]
                    const short = String(c.desc || '').split(/[.:،]/)[0]
                    return (
                      <div
                        key={t}
                        className={'litem cat-' + c.cat + (c.custom ? ' custom' : '')}
                        data-testid="pg-palette-item"
                        data-t={t}
                        title={c.label}
                        onMouseEnter={() => onTip(t)}
                        onPointerDown={(e) => onPick(e.nativeEvent, t)}
                      >
                        <span className="pi"><Icon name={c.icon} size={18} /></span>
                        <span className="lt">
                          <b>{c.label}</b>
                          <small>{short}</small>
                        </span>
                        <span className="lm latin">
                          {Number.isFinite(c.cap) ? fmt(c.cap) + '/s' : ''}
                          <br />${usdOf(t, comp)}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))
          ) : (
            <p className="lib-empty">مفيش component بالاسم ده.</p>
          )}
        </div>
      </div>
      <div className="lib-tip">{tip && comp[tip] ? <Tip type={tip} /> : DEFAULT_TIP}</div>
    </>
  )
}

function Tip({ type }: { type: string }) {
  const comp = registry.comp
  const c = comp[type]
  const r = REAL[type] || (c.base && REAL[c.base])
  return (
    <>
      <b>{c.label}</b>{' '}
      <span className="latin muted">
        cap {c.cap}/s · ~${usdOf(type, comp)}/شهر
      </span>
      <br />
      {c.desc}
      {c.con && (
        <>
          <br />
          <span className="muted">العيب: {c.con}</span>
        </>
      )}
      {r && (
        <>
          <br />
          <span className="muted">{r.what}</span>
        </>
      )}
    </>
  )
}
