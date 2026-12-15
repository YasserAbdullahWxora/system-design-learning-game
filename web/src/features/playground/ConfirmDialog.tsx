/*
 * An in-app yes/no question. Replaces window.confirm, which blocks the whole page (and any automation), looks
 * different from the rest of the app, and cannot be styled. Enter / the main button confirms, Esc / outside cancels.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface Ask { text: string; ok: string; resolve: (yes: boolean) => void }

export function useConfirm(): [(text: string, ok?: string) => Promise<boolean>, ReactNode] {
  const [ask, setAsk] = useState<Ask | null>(null)
  const okBtn = useRef<HTMLButtonElement>(null)
  const open = useCallback(
    (text: string, ok = 'امسح') => new Promise<boolean>((resolve) => setAsk({ text, ok, resolve })),
    [],
  )
  const close = (yes: boolean) => {
    ask?.resolve(yes)
    setAsk(null)
  }
  useEffect(() => { if (ask) okBtn.current?.focus() }, [ask])
  const node = ask
    ? createPortal(
        <div
          className="overlay"
          onPointerDown={(e) => e.target === e.currentTarget && close(false)}
          onKeyDown={(e) => e.key === 'Escape' && close(false)}
        >
          <div className="modal" role="alertdialog" aria-modal="true" aria-label={ask.text} data-testid="pg-confirm" style={{ width: 'min(420px, 100%)' }}>
            <p style={{ margin: 0, fontWeight: 800, lineHeight: 1.7 }}>{ask.text}</p>
            <div className="modal-actions">
              <button ref={okBtn} className="pbtn danger" data-testid="pg-confirm-ok" onClick={() => close(true)}>{ask.ok}</button>
              <button className="pbtn" data-testid="pg-confirm-cancel" onClick={() => close(false)}>إلغاء</button>
            </div>
          </div>
        </div>,
        document.body,
      )
    : null
  return [open, node]
}
