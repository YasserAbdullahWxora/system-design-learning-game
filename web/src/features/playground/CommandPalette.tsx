/*
 * Ctrl+K (D15): a search box over every command. Arrows move, Enter runs, Esc closes. A combobox over a listbox,
 * so a screen reader reads the active command.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { filterCommands, type Command } from './commands'

/** `build` makes the list once, when the palette opens */
type Props = { build: () => Command[]; onClose: () => void }

export function CommandPalette({ build, onClose }: Props) {
  const [commands] = useState(build)
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0)
  const list = useMemo(() => filterCommands(commands, q), [commands, q])
  const active = Math.min(at, Math.max(0, list.length - 1))
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    input.current?.focus()
    return () => prev?.focus?.()
  }, [])
  useEffect(() => {
    document.getElementById('cmdk-' + active)?.scrollIntoView?.({ block: 'nearest' })
  }, [active])
  const run = (c: Command | undefined) => {
    if (!c) return
    onClose()
    // after the palette is gone, so a command that opens a dialog or moves focus is not undone by the restore
    setTimeout(c.run, 0)
  }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setAt((active + 1) % Math.max(1, list.length)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((active - 1 + list.length) % Math.max(1, list.length)) }
    else if (e.key === 'Enter') { e.preventDefault(); run(list[active]) }
    else if (e.key === 'Tab') e.preventDefault()
  }
  return createPortal(
    <div className="overlay cmdk-wrap" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cmdk" role="dialog" aria-modal="true" aria-label="الأوامر" data-testid="pg-cmdk" onKeyDown={onKey}>
        <input
          ref={input}
          className="cmdk-in"
          data-testid="pg-cmdk-input"
          role="combobox"
          aria-expanded="true"
          aria-controls="cmdk-list"
          aria-activedescendant={list.length ? 'cmdk-' + active : undefined}
          aria-label="دوّر على أمر"
          placeholder="اكتب أمر: ضيف DB، Simulation، عرض، Export…"
          value={q}
          onChange={(e) => { setQ(e.target.value); setAt(0) }}
        />
        <ul id="cmdk-list" className="cmdk-list" role="listbox" aria-label="الأوامر">
          {list.map((c, i) => (
            <li
              key={c.id}
              id={'cmdk-' + i}
              role="option"
              aria-selected={i === active}
              className={'cmdk-row' + (i === active ? ' on' : '')}
              data-testid="pg-cmdk-row"
              onPointerMove={() => setAt(i)}
              onClick={() => run(c)}
            >
              <span className="cmdk-g">{c.group}</span>
              <span className="cmdk-t" dir="auto">{c.title}</span>
              {c.keys && <kbd className="latin">{c.keys}</kbd>}
            </li>
          ))}
          {!list.length && <li className="cmdk-empty">مفيش أمر بالاسم ده.</li>}
        </ul>
      </div>
    </div>,
    document.body,
  )
}
