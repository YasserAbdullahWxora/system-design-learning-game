/*
 * The file bar (R5), top center of the Playground: which board is open (its menu: every board, its versions, new,
 * copy), the «اتحفظ» word, and Export (SVG, PNG, PDF). core/boards.ts decides everything; this only shows it and
 * reports clicks. Design: legacy/design-poc/real-tool/ (?s=boards).
 */
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { whenLabel, type Boards } from '@/core'
import { Icon } from '@/features/board/Icon'

type Props = {
  boards: Boards
  /** bumps after every save or board change, so the bar shows fresh names and times */
  rev: number
  /** how many saves happened (the «اتحفظ» word flashes on each) */
  saves: number
  onSwitch: (id: string) => void
  onNew: () => void
  onCopy: () => void
  onRename: (id: string, name: string) => void
  onDelete: (id: string) => void
  onRestore: (versionId: string) => void
  onNameVersion: (name: string) => void
  onExport: (format: ExportFormat) => void
  /** copy a link that opens this board (with its numbers) read-only */
  onShare: () => void
  /** D4/D5: open the import dialog; download the board as a Mermaid flowchart */
  onImport: () => void
  onExportMermaid: () => void
}

export type ExportFormat = 'svg' | 'png' | 'pdf'
/** [format, its name, a short word under it, the longer tooltip] */
const FORMATS: [ExportFormat, string, string, string][] = [
  ['png', 'PNG', 'صورة', 'صورة عادية، تتبعت في أي حتة'],
  ['svg', 'SVG', 'بتكبر', 'بتكبر من غير ما تبوظ، وتتفتح في Figma'],
  ['pdf', 'PDF', 'design doc', 'الرسمة وبعدها الـ requirements والأرقام والتقدير'],
]

/** An inline name field: Enter saves, Escape or leaving it cancels. */
function NameInput({ initial, placeholder, testId, onDone }: { initial: string; placeholder?: string; testId: string; onDone: (name: string | null) => void }) {
  const [v, setV] = useState(initial)
  const key = (e: KeyboardEvent) => {
    e.stopPropagation()
    if (e.key === 'Enter') onDone(v)
    if (e.key === 'Escape') onDone(null)
  }
  return (
    <input
      className="fb-input"
      autoFocus
      value={v}
      placeholder={placeholder}
      data-testid={testId}
      onChange={(e) => setV(e.target.value)}
      onKeyDown={key}
      onBlur={() => onDone(null)}
      onFocus={(e) => e.target.select()}
    />
  )
}

export function FileBar({ boards, rev, saves, onSwitch, onNew, onCopy, onRename, onDelete, onRestore, onNameVersion, onExport, onImport, onExportMermaid, onShare }: Props) {
  const [open, setOpen] = useState(false)
  const [exp, setExp] = useState(false)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [naming, setNaming] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const cur = boards.current
  const list = boards.list()
  const versions = open ? boards.versions() : []
  // the times are labels ("من 5 دقايق"), as of when the menu opened
  const [now, setNow] = useState(0)
  void rev

  // a click outside or Escape closes the menu
  useEffect(() => {
    if (!open && !exp) return
    const close = () => { setOpen(false); setExp(false) }
    const down = (e: PointerEvent) => !root.current?.contains(e.target as Node) && close()
    const key = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('keydown', key)
    }
  }, [open, exp])
  const act = (f: () => void) => () => {
    setOpen(false)
    setExp(false)
    f()
  }

  return (
    <div ref={root} className="pg-filebar fl" data-testid="pg-filebar">
      <button
        className={'fb-pick' + (open ? ' on' : '')}
        data-testid="pg-boards"
        aria-expanded={open}
        aria-haspopup="menu"
        title="البوردات بتاعتك ونسخها"
        onClick={() => {
          setNow(Date.now())
          setOpen((o) => !o)
          setExp(false)
          setRenaming(null)
          setNaming(false)
        }}
      >
        <Icon name="layers" size={16} />
        <span className="fb-name" data-testid="pg-board-name">{cur.name}</span>
        <Icon name="chev" size={14} className="fb-chev" />
      </button>
      <span key={saves} className={'fb-saved' + (saves ? ' flash' : '')} data-testid="pg-saved" title="كل تعديل بيتحفظ لوحده على الجهاز ده">
        <Icon name="check" size={14} />
        اتحفظ
      </span>
      <span className="fb-sep" />
      <button
        className={'fb-btn' + (exp ? ' on' : '')}
        data-testid="pg-export-image"
        aria-expanded={exp}
        aria-haspopup="menu"
        title="نزّل البورد كصورة: PNG أو SVG أو PDF"
        onClick={() => {
          setExp((o) => !o)
          setOpen(false)
        }}
      >
        <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />
          <path d="M12 4v11m-4-4 4 4 4-4" />
        </svg>
        <span className="latin">Export</span>
        <Icon name="chev" size={12} className="fb-chev" />
      </button>

      <button className="fb-btn" data-testid="pg-import" title="هات رسمة من Mermaid أو draw.io أو Excalidraw" onClick={act(onImport)}>
        <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />
          <path d="M12 15V4m-4 4 4-4 4 4" />
        </svg>
        <span className="latin">Import</span>
      </button>

      {exp && (
        <div className="fb-menu fb-export" role="menu" data-testid="pg-export-menu">
          <h6>نزّل {cur.name} كـ</h6>
          <div className="fb-fmts">
            {FORMATS.map(([f, label, word, hint]) => (
              <button key={f} className="fb-fmt" role="menuitem" title={hint} data-testid={'pg-export-' + f} onClick={act(() => onExport(f))}>
                <b className="latin">{label}</b>
                <small>{word}</small>
              </button>
            ))}
          </div>
          <hr />
          <button className="fb-act" role="menuitem" data-testid="pg-export-mermaid" title="نص Mermaid يتحط في README أو GitHub أو Notion" onClick={act(onExportMermaid)}>
            <Icon name="copy" size={16} />
            <b className="latin">Mermaid</b>
          </button>
          <hr />
          <button className="fb-share" role="menuitem" data-testid="pg-share-link" title="لينك فيه البورد وأرقام التقدير، يتفتح للقراية بس ومعاه «اعمل نسخة عندي»" onClick={act(onShare)}>
            <Icon name="link" size={16} />
            <b className="latin">Share link</b>
            <span className="fb-soon">انسخ</span>
          </button>
        </div>
      )}

      {open && (
        <div className="fb-menu" role="menu" data-testid="pg-boards-menu">
          <h6>البوردات بتاعتك</h6>
          {list.map((b) => (
            <div key={b.id} className={'fb-row' + (b.id === cur.id ? ' on' : '')} data-testid="pg-board-row" data-id={b.id} data-current={b.id === cur.id ? '1' : undefined}>
              {renaming === b.id ? (
                <NameInput
                  initial={b.name}
                  testId="pg-board-rename-input"
                  onDone={(name) => {
                    setRenaming(null)
                    if (name != null) onRename(b.id, name)
                  }}
                />
              ) : (
                <button className="fb-open" role="menuitem" onClick={act(() => b.id !== cur.id && onSwitch(b.id))}>
                  <b>{b.name}</b>
                  <small>{b.id === cur.id ? 'بتعدّل دلوقتي' : whenLabel(b.updated, now)}</small>
                </button>
              )}
              {renaming !== b.id && (
                <span className="fb-row-acts">
                  <button className="fb-ic" data-testid="pg-board-rename" title="غيّر الاسم" aria-label={'غيّر اسم ' + b.name} onClick={() => setRenaming(b.id)}>
                    <Icon name="edit" size={14} />
                  </button>
                  {list.length > 1 && (
                    <button className="fb-ic danger" data-testid="pg-board-delete" title="امسح البورد" aria-label={'امسح ' + b.name} onClick={act(() => onDelete(b.id))}>
                      <Icon name="trash" size={14} />
                    </button>
                  )}
                </span>
              )}
            </div>
          ))}
          <hr />
          <h6>
            نسخ {cur.name} <span className="fb-muted">(بتتحفظ لوحدها)</span>
          </h6>
          <div className="fb-vers" data-testid="pg-versions">
            {versions.map((v) => (
              <button key={v.id} className={'fb-ver' + (v.name ? ' named' : '')} data-testid="pg-version" title={'افتح النسخة دي (' + whenLabel(v.at, now) + ')'} onClick={act(() => onRestore(v.id))}>
                {v.name || whenLabel(v.at, now)}
              </button>
            ))}
            {!versions.length && <span className="fb-muted">لسه مفيش. أول تعديل بيعمل نسخة.</span>}
            {naming ? (
              <NameInput
                initial=""
                placeholder="اسم النسخة"
                testId="pg-version-name-input"
                onDone={(name) => {
                  setNaming(false)
                  if (name != null && name.trim()) onNameVersion(name)
                }}
              />
            ) : (
              <button className="fb-ver add" data-testid="pg-version-name" onClick={() => setNaming(true)}>
                + سمّي النسخة دي
              </button>
            )}
          </div>
          <hr />
          <button className="fb-act" role="menuitem" data-testid="pg-board-new" onClick={act(onNew)}>
            <Icon name="plus" size={16} />
            <b>بورد جديدة</b>
          </button>
          <button className="fb-act" role="menuitem" data-testid="pg-board-copy" onClick={act(onCopy)}>
            <Icon name="copy" size={16} />
            <b>اعمل نسخة من {cur.name}</b>
          </button>
        </div>
      )}
    </div>
  )
}
