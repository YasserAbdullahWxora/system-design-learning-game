/*
 * The connect picker: opens when you connect two components in the Playground, before the arrow is added.
 * It offers only what makes sense for the pair (core/edgeRules.ts optionsFor): App → Read Replica gets SQL, never an
 * async Event. Click (or 1–4, Enter for the first) adds the arrow. A click outside keeps the recommended (first) type, so
 * connecting several pairs in a row never loses an arrow; Esc or × adds nothing.
 */
import { useEffect, useRef } from 'react'
import { EDGE_SENDS } from '@/core'
import type { BoardController } from './BoardController'
import { Icon } from './Icon'
import { registry } from './registry'

export function ConnectPicker({ ctrl }: { ctrl: BoardController }) {
  const box = useRef<HTMLDivElement>(null)
  const p = ctrl.pendingLink
  const options = ctrl.pendingOptions()

  useEffect(() => {
    if (!p) return
    box.current?.querySelector<HTMLButtonElement>('.cp-opt')?.focus({ preventScroll: true })
    const key = (ev: KeyboardEvent) => {
      const n = Number(ev.key)
      if (n >= 1 && n <= options.length) {
        ev.preventDefault()
        ev.stopPropagation()
        ctrl.confirmLink(options[n - 1])
      }
    }
    // a click anywhere outside the picker moves on and keeps the recommended type (capture: before the board acts on it)
    const down = (ev: PointerEvent) => {
      if (box.current && !box.current.contains(ev.target as Node)) ctrl.confirmLink(options[0] ?? null)
    }
    window.addEventListener('keydown', key, true)
    window.addEventListener('pointerdown', down, true)
    return () => {
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('pointerdown', down, true)
    }
  }, [p, options, ctrl])

  if (!p) return null
  const a = ctrl.nodeById(p.from), b = ctrl.nodeById(p.to)
  if (!a || !b) return null
  const name = (n: typeof a) => n.label || registry.comp[n.type]?.label || n.id
  // between the two cards, under the line
  const ca = ctrl.center(a), cb = ctrl.center(b)
  const left = ((ca.x + cb.x) / 2) * ctrl.z + ctrl.pan.x
  const top = ((ca.y + cb.y) / 2) * ctrl.z + ctrl.pan.y

  return (
    <div ref={box} className="einsp cpick" role="dialog" aria-label="نوع الوصلة" data-testid="connect-picker" style={{ left, top }}>
      <div className="ei-head">
        {/* T-086: the direction in words, not an arrow that RTL reads backwards */}
        <span className="ei-dir" data-testid="connect-direction">
          <b><bdi>{name(a)}</bdi></b> <span className="ei-verb">{EDGE_SENDS}</span> <b><bdi>{name(b)}</bdi></b>
        </span>
        <button className="ei-x" aria-label="إلغاء" onClick={() => ctrl.confirmLink(null)}>
          <Icon name="x" size={14} />
        </button>
      </div>
      <p className="ei-q">{options.length > 1 ? 'هيتكلّموا إزاي؟' : 'الوصلة دي ليها نوع واحد بس:'}</p>
      <div className="cp-opts">
        {options.map((c, i) => (
          <button
            key={c.kind + c.protocol}
            className="cp-opt"
            data-testid="connect-choice"
            data-protocol={c.protocol}
            onClick={() => ctrl.confirmLink(c)}
          >
            <span className="cp-top">
              <kbd className="latin">{i + 1}</kbd>
              <b className="latin">{c.protocol}</b>
              <span className={'ei-kind k-' + c.kind}>{c.kind}</span>
            </span>
            {c.hint && <span className="cp-hint">{c.hint}</span>}
          </button>
        ))}
      </div>
    </div>
  )
}
