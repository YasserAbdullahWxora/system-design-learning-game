/*
 * D4/D5: «استورد رسمة». Paste a Mermaid flowchart or pick a draw.io / Excalidraw / Mermaid file; core/diagramImport.ts
 * reads it (shapes that are not components arrive as «رسم بس»). This only collects the text and shows what went wrong.
 */
import { useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '@/features/board/Icon'
import { ImportError, parseDiagram, type ImportedDiagram } from '@/core'
import { registry } from '@/features/board/registry'

type Props = { onImport: (d: ImportedDiagram) => void; onClose: () => void }

export function ImportDialog({ onImport, onClose }: Props) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)

  const run = async (src: string) => {
    setBusy(true)
    try {
      onImport(await parseDiagram(src, registry.comp))
    } catch (err) {
      setError(err instanceof ImportError ? err.message : 'معرفناش نقرا الملف ده. تأكد إنه Mermaid أو draw.io أو Excalidraw.')
    } finally {
      setBusy(false)
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setError('')
    void run(text)
  }
  const pick = async (f: File | undefined) => {
    if (!f) return
    setError('')
    if (f.size > 3_000_000) return setError('الملف كبير قوي (أكتر من 3MB).')
    const src = await f.text()
    setText(src)
    void run(src)
  }

  return createPortal(
    <div className="overlay" onPointerDown={(e) => e.target === e.currentTarget && onClose()} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="modal" data-testid="pg-import-dialog">
        <h2>
          <Icon name="plus" size={28} />
          استورد رسمة
        </h2>
        <p className="cc-help">
          الصق Mermaid flowchart، أو اختار ملف من draw.io أو Excalidraw. الأشكال اللي اسمها زي component بتبقى component، والباقي «رسم بس» وإنت تحوّل اللي تحبه. البورد الحالية بتتبدل، وCtrl+Z بيرجّعها.
        </p>
        <form className="imp-form" onSubmit={submit}>
          <textarea
            data-testid="pg-import-text"
            autoFocus
            spellCheck={false}
            placeholder={'flowchart LR\n  User --> LB[Load Balancer] --> App[App Server] --> DB[(Database)]'}
            value={text}
            onChange={(e) => { setText(e.target.value); setError('') }}
          />
          <div className="imp-file">
            <button type="button" className="yt-btn" onClick={() => file.current?.click()}>
              اختار ملف
            </button>
            <span className="latin">.drawio · .excalidraw · .mmd</span>
            <input
              ref={file}
              type="file"
              hidden
              data-testid="pg-import-file"
              accept=".drawio,.xml,.excalidraw,.json,.mmd,.mermaid,.md,.txt"
              onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }}
            />
          </div>
          {error && <div className="imp-err" role="alert" data-testid="pg-import-error">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="yt-btn" onClick={onClose}>
              إلغاء
            </button>
            <button type="submit" className="yt-btn primary" data-testid="pg-import-go" disabled={busy || !text.trim()}>
              <Icon name="check" size={16} />
              استورد
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  )
}
