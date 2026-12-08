/*
 * Drag a component out of a palette onto a board (a click without moving adds it at a free spot).
 * Ported from SD.paletteDrag in legacy/js/board.js. The ghost that follows the pointer is a plain element on
 * <body> (it lives for one gesture), styled by the same classes as a node on the board.
 */
import { iconHtml, sfx } from './legacyHelpers'
import { registry } from './registry'
import type { BoardApi } from './types'

export function paletteDrag(e: PointerEvent, type: string, board: BoardApi) {
  if (board.running) return
  e.preventDefault()
  const sx = e.clientX, sy = e.clientY
  const c = registry.comp[type]
  if (!c) return
  let ghost: HTMLDivElement | null = null
  let moved = false
  sfx('pick')
  const mv = (ev: PointerEvent) => {
    if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return
    moved = true
    if (!ghost) {
      ghost = document.createElement('div')
      ghost.className = 'ghost node cat-' + c.cat + (board.cards ? ' card' : '')
      ghost.style.position = 'fixed'
      const label = document.createElement('span')
      label.className = 'nl'
      label.textContent = c.label
      if (board.cards) {
        const tile = document.createElement('span')
        tile.className = 'tile'
        tile.innerHTML = iconHtml(c.icon, 20)
        const txt = document.createElement('span')
        txt.className = 'txt'
        txt.appendChild(label)
        ghost.append(tile, txt)
      } else {
        ghost.innerHTML = iconHtml(c.icon, 22)
        ghost.appendChild(label)
      }
      document.body.appendChild(ghost)
    }
    ghost.style.left = ev.clientX + 'px'
    ghost.style.top = ev.clientY + 'px'
  }
  const stop = () => {
    window.removeEventListener('pointermove', mv)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', stop)
    ghost?.remove()
  }
  const up = (ev: PointerEvent) => {
    stop()
    if (!moved) return board.addNode(type)
    const r = board.el.getBoundingClientRect(), m = 8 // forgiving: a few px outside the board still counts
    // ...but never drop through a floating panel that covers the board (toolbox, zoom, playground panels)
    const t = document.elementFromPoint(ev.clientX, ev.clientY)
    if (t && t.closest('.tbox, .zbox, .kbd-panel, .fl')) return
    if (ev.clientX >= r.left - m && ev.clientX <= r.right + m && ev.clientY >= r.top - m && ev.clientY <= r.bottom + m) {
      board.addNode(type, Math.max(0, Math.min(r.width, ev.clientX - r.left)), Math.max(0, Math.min(r.height, ev.clientY - r.top)))
    }
  }
  window.addEventListener('pointermove', mv)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', stop)
}
