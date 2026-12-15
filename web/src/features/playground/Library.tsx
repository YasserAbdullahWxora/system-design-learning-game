/*
 * The Components tab of the Playground drawer: search, components grouped by category, and the tip line.
 * Ported from drawComps / drawCats / showTip in legacy/js/playground.js.
 * Custom components: «اعمل component بتاعك», «اعمله؟» on an empty search, and edit / delete on each custom item (step 5).
 */
import { useState } from 'react'
import { ADVANCED_BASES, ALIASED, CATS, catOf, cloudName, type CloudId } from '@/core'
import { Icon } from '@/features/board/Icon'
import { registry } from '@/features/board/registry'
import { ComponentTip, type TipAt } from '@/features/board/ComponentTip'
import { REAL, fmt, usdOf } from './pricing'

const DEFAULT_TIP = 'اسحب component على الـ board. اسحب على الفاضي علشان تحدد كذا حاجة مرة واحدة. اضغط ? تشوف كل الاختصارات.'

type Props = {
  /** the component type the tip line describes (null = the default hint) */
  tip: string | null
  onTip: (type: string) => void
  /** pointerdown on a palette item: start a drag (a click without moving adds it) */
  onPick: (e: PointerEvent, type: string) => void
  /** open the custom component form (new, optionally named after the search) */
  onNew: (name?: string) => void
  onEdit: (id: string) => void
  onDelete: (id: string) => void
  /** Enter or Space on a palette item (the keyboard's way to add it) */
  onAdd?: (type: string) => void
  /** D11: the board's cloud: a component shows its AWS / GCP / Azure name */
  cloud?: CloudId
}

export function Library({ tip, onTip, onPick, onNew, onEdit, onDelete, onAdd, cloud }: Props) {
  const [query, setQuery] = useState('')
  // the hover card next to the drawer: the component's diagram symbol and what it does
  const [hover, setHover] = useState<TipAt | null>(null)
  const comp = registry.comp
  const q = query.trim().toLowerCase()
  const match = (t: string) => {
    const c = comp[t]
    return !q || (c.label + ' ' + c.en + ' ' + (catOf(t, comp)?.label ?? '')).toLowerCase().includes(q)
  }
  const groups = CATS.map((k) => ({
    k,
    // the basics, then the category's Advanced components (R3), then the student's own
    types: [...k.bases, ...ADVANCED_BASES[k.id], ...ALIASED[k.id], ...registry.custom.filter((c) => c.catId === k.id).map((c) => c.id!)].filter(match),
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
                  {types.map(item)}
                </div>
              </div>
            ))
          ) : (
            <p className="lib-empty">
              مفيش component بالاسم ده.{' '}
              <button className="linkbtn" onClick={() => onNew(query.trim())}>
                اعمله؟
              </button>
            </p>
          )}
        </div>
        <button className="yt-btn sm lib-new" data-testid="pg-new-component" onClick={() => onNew()}>
          <Icon name="plus" size={14} />
          Service (component بتاعك)
        </button>
      </div>
      <ComponentTip at={hover} />
      <div className="lib-tip">{tip && comp[tip] ? <Tip type={tip} /> : DEFAULT_TIP}</div>
    </>
  )

  function item(t: string) {
                    const c = comp[t]
                    const short = String(c.desc || '').split(/[.:،]/)[0]
                    return (
                      <div
                        key={t}
                        className={'litem cat-' + c.cat + (c.custom ? ' custom' : '')}
                        data-testid="pg-palette-item"
                        data-t={t}
                        tabIndex={0}
                        role="button"
                        aria-label={'ضيف ' + cloudName(t, cloud, c.label) + ' على البورد'}
                        onKeyDown={(e) => {
                          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                            e.preventDefault()
                            onAdd?.(t)
                          }
                        }}
                        onFocus={() => onTip(t)}
                        onMouseEnter={(e) => {
                          onTip(t)
                          setHover({ type: t, rect: e.currentTarget.getBoundingClientRect(), side: 'left' })
                        }}
                        onMouseLeave={() => setHover(null)}
                        onPointerDown={(e) => {
                          setHover(null)
                          if ((e.target as HTMLElement).closest('.pact')) return
                          onPick(e.nativeEvent, t)
                        }}
                      >
                        <span className="pi"><Icon name={c.icon} size={18} /></span>
                        <span className="lt">
                          <b>{cloudName(t, cloud, c.label)}</b>
                          <small>{short}</small>
                        </span>
                        <span className="lm latin">
                          {Number.isFinite(c.cap) ? fmt(c.cap) + '/s' : ''}
                          <br />${usdOf(t, comp)}
                        </span>
                        {c.custom && (
                          <span className="pact">
                            <button title="تعديل" aria-label="تعديل" onClick={(e) => (e.stopPropagation(), onEdit(t))}>
                              <Icon name="edit" size={12} />
                            </button>
                            <button title="حذف" aria-label="حذف" onClick={(e) => (e.stopPropagation(), onDelete(t))}>
                              <Icon name="trash" size={12} />
                            </button>
                          </span>
                        )}
                      </div>
                    )
  }
}

function Tip({ type }: { type: string }) {
  const comp = registry.comp
  const c = comp[type]
  const r = REAL[type] || (c.base && REAL[c.base])
  return (
    <>
      <b>{c.label}</b>{' '}
      <span className="latin muted">
        {Number.isFinite(c.cap) && `cap ${c.cap}/s · `}~${usdOf(type, comp)}/شهر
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
