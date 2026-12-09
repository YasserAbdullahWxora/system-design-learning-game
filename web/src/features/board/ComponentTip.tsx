/*
 * The hover card for a component (from the Build POC's "recommended" style): its diagram symbol, its name and
 * what it does. Shown over board cards and over the drawer's palette items. Position is fixed to the viewport.
 */
import { useLayoutEffect, useRef, useState } from 'react'
import { liveHelp, liveRole, type NodeLive } from '@/core'
import { registry } from './registry'
import { shapeOf } from './symbols'

function DiagramSymbol({ type, w = 30, h = 20 }: { type: string; w?: number; h?: number }) {
  return (
    <svg className="sym" viewBox="-4 -4 148 92" width={w} height={h} preserveAspectRatio="xMidYMid meet" aria-hidden="true" dangerouslySetInnerHTML={{ __html: shapeOf(type) }} />
  )
}

export interface TipAt {
  type: string
  /** the hovered element's box (viewport coordinates) */
  rect: DOMRect
  /** below the element (board cards) or to its left (the drawer on the right) */
  side: 'below' | 'left'
  label?: string
  /** the board node it belongs to (none for palette items) */
  id?: string
}

/** live: the hovered card's numbers while the design is analyzed; the tip then explains what each one means */
export function ComponentTip({ at, live }: { at: TipAt | null; live?: NodeLive | null }) {
  const el = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const hasLive = !!live
  useLayoutEffect(() => {
    if (!at || !el.current) return setPos(null)
    const { width: w, height: h } = el.current.getBoundingClientRect()
    const r = at.rect
    let left = at.side === 'left' ? r.left - w - 12 : r.left + r.width / 2 - w / 2
    let top = at.side === 'left' ? r.top + r.height / 2 - h / 2 : r.bottom + 14
    if (at.side === 'below' && top + h > innerHeight - 8) top = r.top - h - 14 // no room below: above
    left = Math.max(8, Math.min(left, innerWidth - w - 8))
    top = Math.max(8, Math.min(top, innerHeight - h - 8))
    setPos({ left, top })
  }, [at, hasLive])
  const d = at && registry.comp[at.type]
  if (!at || !d) return null
  const name = at.label || d.label
  return (
    <div ref={el} className="ctip" role="tooltip" data-testid="component-tip" style={pos ? { left: pos.left, top: pos.top } : { visibility: 'hidden' }}>
      <span className={'ctip-sym cat-' + d.cat}>
        <DiagramSymbol type={at.type} w={34} h={24} />
      </span>
      <span className="ctip-tx">
        <b>{name}</b>
        {d.en && d.en !== name && <span className="ctip-en latin">{d.en}</span>}
        <span className="ctip-desc">{d.desc}</span>
        {live && (
          <span className="ctip-live" data-testid="component-tip-live">
            {liveHelp(live, liveRole(d.base || at.type)).map((r) => (
              <span key={r.k} className="ctip-row">
                <b className="latin">{r.k}</b> {r.v}
              </span>
            ))}
          </span>
        )}
      </span>
    </div>
  )
}
