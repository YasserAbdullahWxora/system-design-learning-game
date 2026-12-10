/*
 * <Board>: the design canvas in React (docs/plan-react-migration.md, step 6). It replaced the adapter around the
 * legacy board; the Playground still gets the same imperative handle (`BoardApi`) through `onReady`.
 *
 * BoardController holds the state and handles input; this component renders it. The markup and class names are
 * the legacy board's (legacy/css/styles.css styles both), including the e2e contract: `board-node` (with
 * data-type) and `board-edge`. The traffic animation draws on the <canvas> outside React.
 * Options are read once on mount; callbacks always call the latest props.
 */
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ACTIONS, BoardController, KEY_HELP, TOOLS, type Tool } from './BoardController'
import { CORNERS, clamp } from './geometry'
import { ComponentTip, type TipAt } from './ComponentTip'
import { liveLine, liveRole, nodeLive, ownership } from '@/core'
import { EdgeInspector } from './EdgeInspector'
import { Icon } from './Icon'
import { iconHtml, sfx } from './legacyHelpers'
import { registry } from './registry'
import type { BoardApi, BoardNode, BoardOptions, Sticky } from './types'

type Props = BoardOptions & {
  onReady?: (board: BoardApi | null) => void
  className?: string
  testId?: string
}

const CAT_EN: Record<string, string> = { edge: 'Network', compute: 'Compute', data: 'Data', async: 'Async' }
const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ')
/** The user and a Scheduler send work rather than take it (a custom component goes by what it behaves like). */
const sends = (type: string) => ['client', 'cron'].includes(liveRole(registry.comp[type]?.base || type))

export function Board({ onReady, className, testId, onChange, onSelect, onToast, ...options }: Props) {
  const [ctrl] = useState(() => new BoardController(options))
  const latest = useRef({ onReady })
  useLayoutEffect(() => {
    latest.current = { onReady }
    ctrl.setHandlers({ onChange, onSelect, onToast })
  })
  useSyncExternalStore(ctrl.subscribe, ctrl.getVersion)

  const boardEl = useRef<HTMLDivElement>(null)
  const worldEl = useRef<HTMLDivElement>(null)
  const hintEl = useRef<HTMLDivElement>(null)
  const canvasEl = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    ctrl.attach(boardEl.current!, worldEl.current!, hintEl.current!, canvasEl.current!)
    latest.current.onReady?.(ctrl)
    return () => {
      latest.current.onReady?.(null)
      ctrl.destroy()
    }
  }, [ctrl])

  // hovering a card shows what the component is (cards boards only); any press hides it
  const [tip, setTip] = useState<TipAt | null>(null)
  const hoverTip = (e: React.PointerEvent) => {
    if (!ctrl.cards || !ctrl.tips || e.buttons || ctrl.panning) return
    const el = (e.target as HTMLElement).closest<HTMLElement>('.node')
    const hit = el && !(e.target as HTMLElement).closest('.del, .port, .pin')
    if (!hit) return tip && setTip(null)
    const n = ctrl.nodeById(el.dataset.id!)
    if (!n || (tip && tip.type === n.type && tip.label === n.label && el.dataset.id === tip.id)) return
    setTip({ type: n.type, label: n.label, rect: el.getBoundingClientRect(), side: 'below', id: n.id })
  }

  const arrowId = 'ah' + useId().replace(/:/g, '')
  const edit = ctrl.mode === 'edit'
  const full = edit && ctrl.tools === 'full'
  const t = ctrl.tool
  const empty = edit && ctrl.nodes.length <= 1 && !ctrl.stickies.length
  // frames say what is inside them (R4, Playground only; core/frames.ts decides who is inside)
  const owns = ctrl.inspectsEdges ? frameOwns(ctrl) : {}
  const sel = ctrl.inspectsEdges && !ctrl.running && ctrl.selected ? ctrl.nodeById(ctrl.selected) : undefined
  const near = new Set<string>()
  if (ctrl.focus) {
    near.add(ctrl.focus)
    ctrl.edges.forEach((e) => {
      if (e.from === ctrl.focus || e.to === ctrl.focus) near.add(e.from).add(e.to)
    })
  }

  return (
    <div className={cx(className, ctrl.running && 'is-running')} data-testid={testId}>
      <div className="hud" />
      <div
        ref={boardEl}
        className={cx(
          'board',
          ctrl.mode === 'mini' && 'mini',
          ctrl.cards && 'cards',
          (t === 'hand' || ctrl.space) && 'hand',
          t === 'connect' && 't-connect',
          t === 'note' && 't-note',
          t === 'eraser' && 't-eraser',
          t === 'rect' && 't-rect',
          ctrl.selCount() > 1 && 'multi',
          !!ctrl.focus && 'focus',
          !!ctrl.linkFrom && 'linking',
          ctrl.showUtil && 'show-util',
          ctrl.running && 'running',
          ctrl.panning && 'panning',
          ctrl.tidying && 'tidying',
          ctrl.narrow && 'narrow',
        )}
        onPointerOver={hoverTip}
        onPointerLeave={() => setTip(null)}
        onPointerDownCapture={() => setTip(null)}
        onWheelCapture={() => tip && setTip(null)}
        style={{
          backgroundPosition: `${ctrl.pan.x}px ${ctrl.pan.y}px`,
          backgroundSize: `${22 * ctrl.z}px ${22 * ctrl.z}px`,
        }}
      >
        <div ref={worldEl} className="world" style={{ transform: `translate(${ctrl.pan.x}px,${ctrl.pan.y}px) scale(${ctrl.z})` }}>
          <svg className="edges">
            <defs>
              <marker id={arrowId} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0L10 5L0 10z" style={{ fill: 'hsl(var(--foreground))' }} />
              </marker>
            </defs>
            <g className="eg">
              {ctrl.edgeList.map((p) =>
                ctrl.cards ? (
                  <g key={p.key} className={cx('edge', !!ctrl.focus && (p.from === ctrl.focus || p.to === ctrl.focus) && 'hl')} data-from={p.from} data-to={p.to}>
                    <path className="edge-hit" data-i={p.i} d={p.hit}>
                      {ctrl.inspectsEdges && <title>دوس على الخط تمسح الوصلة، وعلى الكلمة تشوف نوعها</title>}
                    </path>
                    <path className="edge-line" data-testid="board-edge" d={p.line} />
                    <path className="edge-head" d={p.head} />
                  </g>
                ) : (
                  <Fragment key={p.key}>
                    <path className="edge-hit" data-i={p.i} d={p.hit} />
                    <path className="edge-line" data-testid="board-edge" d={p.line} markerEnd={`url(#${arrowId})`} />
                  </Fragment>
                ),
              )}
            </g>
            {ctrl.temp && (
              <path
                className="edge-line temp"
                markerEnd={`url(#${arrowId})`}
                d={`M${ctrl.temp.x1} ${ctrl.temp.y1}L${ctrl.temp.x2} ${ctrl.temp.y2}`}
              />
            )}
          </svg>
          <div className="layer">
            {ctrl.cards && <EdgeLabels ctrl={ctrl} />}
            {ctrl.nodes.map((n) => (
              <NodeCard key={n.id} ctrl={ctrl} n={n} near={near.has(n.id)} />
            ))}
            {ctrl.labels.map((l, i) => (
              <div key={'l' + i} className="bnote" style={{ left: l.x, top: l.y }}>
                {l.text}
              </div>
            ))}
            {ctrl.stickies.map((s) => (
              <StickyNote key={s.id} ctrl={ctrl} s={s} owns={owns[s.id]} />
            ))}
            {ctrl.drawing && (
              <div className="snote srect drawing" style={{ left: ctrl.drawing.x, top: ctrl.drawing.y, width: ctrl.drawing.w, height: ctrl.drawing.h }} />
            )}
          </div>
        </div>
        <div ref={hintEl} className="empty-hint" style={{ display: empty ? 'grid' : 'none' }}>
          <div dangerouslySetInnerHTML={{ __html: ctrl.emptyText }} />
        </div>
        <canvas ref={canvasEl} className="dots" />
        {full && <Toolbox ctrl={ctrl} />}
        {edit && !full && (
          <div className="btools">
            <button className={cx('bt', t === 'select' && 'on')} data-tool="select" title="تحديد (V)" onClick={() => ctrl.clickTool('select')}>
              <Icon name="pointer" size={16} />
            </button>
            <button
              className={cx('bt', t === 'hand' && 'on')}
              data-tool="hand"
              title="Hand — اسحب الكانفا (H) أو اضغط ماوس الوسط / Space"
              onClick={() => ctrl.clickTool('hand')}
            >
              <Icon name="hand" size={16} />
            </button>
            <button className="bt" data-tool="home" title="ارجع لمكان البداية" onClick={() => ctrl.clickTool('home')}>
              <Icon name="center" size={16} />
            </button>
          </div>
        )}
        <ComponentTip
          at={tip}
          live={tip?.id && ctrl.cards && ctrl.showUtil ? nodeLive(ctrl.liveAn, tip.id, sends(tip.type)) : null}
        />
        {ctrl.inspectsEdges && ctrl.selEdge && !ctrl.running && <EdgeInspector ctrl={ctrl} edgeKey={ctrl.selEdge} />}
        {sel && sel.type !== 'client' && <NodeBar ctrl={ctrl} n={sel} />}
        {ctrl.marquee && (
          <div className="marquee" style={{ left: ctrl.marquee.x, top: ctrl.marquee.y, width: ctrl.marquee.w, height: ctrl.marquee.h }} />
        )}
      </div>
    </div>
  )
}

/** The word on each arrow: faded when the system picked it, solid when it is a design decision or the student's choice. */
function EdgeLabels({ ctrl }: { ctrl: BoardController }) {
  return (
    <>
      {ctrl.edges.map((e, i) => {
        const key = e.from + '>' + e.to
        const at = ctrl.labelAt[key]
        if (!at) return null
        const info = ctrl.infoOf(e)
        if (!info.label) return null // obvious (App → Database / Cache): no word, the line says it
        return (
          <button
            key={key}
            className={cx('elab', info.auto ? 'auto' : 'chosen', info.decision && 'decision', at.along === 'v' && 'v', ctrl.selEdge === key && 'sel')}
            data-i={i}
            data-testid="edge-label"
            data-from={e.from}
            data-to={e.to}
            style={{ left: at.x, top: at.y }}
            tabIndex={-1}
          >
            {info.label}
          </button>
        )
      })}
    </>
  )
}

function NodeCard({ ctrl, n, near }: { ctrl: BoardController; n: BoardNode; near: boolean }) {
  const d = registry.comp[n.type]
  if (!d) return null
  const edit = ctrl.mode === 'edit'
  const name = n.label || d.label
  const sub = d.en && d.en !== name ? d.en : CAT_EN[d.cat] || ''
  const m = ctrl.marks(n.id)
  const pin = ctrl.pins[n.id]
  // while the design is analyzed the card shows its live numbers inside (req/s, %, a bar), like the POC's Live card
  // the user and a Scheduler send work: their card shows how much, with no % and no bar
  const client = sends(n.type)
  // a «رسم بس» component is only drawn: no live numbers, its card says so instead
  const live = ctrl.cards && ctrl.showUtil && !n.visualOnly ? nodeLive(ctrl.liveAn, n.id, client) : null
  const barColor = m.u > 1.02 ? 'hsl(var(--destructive))' : m.u > 0.75 ? 'hsl(var(--accent))' : 'hsl(var(--success))'
  return (
    <div
      className={cx(
        'node',
        'cat-' + d.cat,
        d.fixed && 'fixed',
        ctrl.selN.has(n.id) && 'sel',
        ctrl.popped.has(n.id) && 'pop',
        m.over && 'over',
        m.dead && 'dead',
        m.spof && 'spof',
        m.warnd && 'warnd',
        ctrl.hot.has(n.id) && 'hot',
        near && 'near',
        ctrl.linkFrom === n.id && 'src',
        n.visualOnly && 'visual',
      )}
      data-id={n.id}
      data-visual={n.visualOnly ? '1' : undefined}
      data-type={n.type}
      data-testid="board-node"
      style={{ left: n.x, top: n.y }}
    >
      {ctrl.cards ? (
        <>
          <span className="tile" dangerouslySetInnerHTML={{ __html: iconHtml(d.icon, 20) }} />
          <span className="txt">
            <span className="nl">{name}</span>
            {live ? (
              <span className={'sub live st-' + live.state} data-testid="node-live">{liveLine(live, client)}</span>
            ) : n.visualOnly ? (
              <span className="sub vo" data-testid="node-visual" title="رسم بس: مش بيدخل في الـ simulation">رسم بس</span>
            ) : (
              <span className="sub">{sub}</span>
            )}
            {live && !client && (
              <span className="meter">
                <i style={{ width: clamp(m.u * 100, 0, 100) + '%', background: barColor }} />
              </span>
            )}
          </span>
        </>
      ) : (
        <>
          <Icon name={d.icon} size={22} />
          <span className="nl">{name}</span>
        </>
      )}
      {!ctrl.cards && (
        <div className="ubar">
          <i style={{ width: clamp(m.u * 100, 0, 100) + '%', background: barColor }} />
        </div>
      )}
      {edit && <div className="port" title="اسحب لتوصيل" />}
      {edit && !d.fixed && (
        <button className="del" aria-label="حذف">
          <Icon name="x" size={14} />
        </button>
      )}
      {pin && (
        <button className={'pin pin-' + pin.sev + ' latin'} data-n={pin.n} title={'ملاحظة رقم ' + pin.n + ': دوس تشوفها'} aria-label={'ملاحظة رقم ' + pin.n}>
          {pin.n}
        </button>
      )}
    </div>
  )
}

function StickyNote({ ctrl, s, owns }: { ctrl: BoardController; s: Sticky; owns?: string }) {
  const edit = ctrl.mode === 'edit'
  const editing = ctrl.editing === s.id
  const rect = s.kind === 'rect'
  return (
    <div
      className={cx('snote', rect && 'srect', ctrl.selS.has(s.id) && 'sel', editing && 'editing')}
      data-nid={s.id}
      style={rect ? { left: s.x, top: s.y, width: s.w, height: s.h } : { left: s.x, top: s.y }}
    >
      {rect && (
        <>
          {/* only the border, the title and the resize handle catch the mouse, so you can still box-select inside a frame */}
          <i className="rb t" />
          <i className="rb r" />
          <i className="rb b" />
          <i className="rb l" />
        </>
      )}
      <NoteText key={s.id + ':' + ctrl.editRev} ctrl={ctrl} text={s.text} editing={editing} />
      {rect && owns && (
        <span className="owns" data-testid="frame-owns" title="الحاجات اللي جوه الإطار ده">
          <b>owns</b> {owns}
        </span>
      )}
      {edit && rect && CORNERS.map((c) => <i key={c} className={'rz ' + c} data-c={c} title="اسحب علشان تغيّر المقاس" />)}
      {edit && (
        <button className="del" aria-label="حذف">
          <Icon name="x" size={12} />
        </button>
      )}
    </div>
  )
}

/** What each frame owns, as a line: "App Server ×2 · Database". Frames with nothing inside get no line. */
function frameOwns(ctrl: BoardController): Record<string, string> {
  const frames = ctrl.stickies.filter((t) => t.kind === 'rect').map((t) => ({ id: t.id, x: t.x, y: t.y, w: t.w || 0, h: t.h || 0 }))
  if (!frames.length) return {}
  const own = ownership(frames, ctrl.nodes, ctrl.size)
  const out: Record<string, string> = {}
  for (const id in own) {
    const count = new Map<string, number>()
    own[id].forEach((nid) => {
      const n = ctrl.nodeById(nid)
      const name = (n && (n.label || registry.comp[n.type]?.label)) || nid
      count.set(name, (count.get(name) || 0) + 1)
    })
    if (count.size) out[id] = [...count].map(([name, k]) => (k > 1 ? name + ' ×' + k : name)).join(' · ')
  }
  return out
}

/** The bar over the selected component (Playground): «رسم بس» = drawn on the board, left out of the simulation. */
function NodeBar({ ctrl, n }: { ctrl: BoardController; n: BoardNode }) {
  const on = !!n.visualOnly
  const left = (n.x + ctrl.size.w / 2) * ctrl.z + ctrl.pan.x
  const top = n.y * ctrl.z + ctrl.pan.y
  return (
    <div className="nbar" role="toolbar" aria-label="الـ component" data-testid="node-bar" style={{ left, top }}>
      <button
        className={cx('nb-vo', on && 'on')}
        aria-pressed={on}
        data-testid="node-visual-toggle"
        title={on ? 'رجّعه يتحسب في الـ simulation' : 'رسم بس: يفضل مرسوم على البورد، بس مش بيدخل في الـ simulation (لا حمل ولا تكلفة ولا SPOF)'}
        onClick={() => ctrl.setVisualOnly(n.id, !on)}
      >
        <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2" strokeDasharray="4 3" />
        </svg>
        رسم بس
      </button>
    </div>
  )
}

/**
 * A note's text. While editing it is contentEditable and owned by the browser (React does not touch its children);
 * it remounts after each edit (`editRev` in its key) so React renders the saved text fresh.
 */
function NoteText({ ctrl, text, editing }: { ctrl: BoardController; text: string; editing: boolean }) {
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const tx = el.current
    if (!editing || !tx) return
    tx.focus({ preventScroll: true })
    const r = document.createRange()
    r.selectNodeContents(tx)
    const sel = window.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(r)
    let done = false
    const finish = () => {
      if (done) return
      done = true
      ctrl.finishEdit(tx.innerText)
    }
    // native listeners: the board's window shortcuts must not see keys typed into a note
    const key = (ev: KeyboardEvent) => {
      ev.stopPropagation()
      if ((ev.key === 'Enter' && !ev.shiftKey) || ev.key === 'Escape') {
        ev.preventDefault()
        tx.blur()
      }
    }
    tx.addEventListener('blur', finish)
    tx.addEventListener('keydown', key)
    return () => {
      tx.removeEventListener('blur', finish)
      tx.removeEventListener('keydown', key)
    }
  }, [editing, ctrl])
  return (
    <div ref={el} className="st" dir="auto" contentEditable={editing} suppressContentEditableWarning>
      {text}
    </div>
  )
}

function Toolbox({ ctrl }: { ctrl: BoardController }) {
  const disabled: Record<string, boolean> = {
    undo: !ctrl.canUndo,
    redo: !ctrl.canRedo,
    dup: !ctrl.hasSelection,
    del: !ctrl.hasSelection,
  }
  const pickTool = (tool: Tool) => {
    sfx('click')
    ctrl.setTool(tool)
  }
  return (
    <>
      <div className="tbox" role="toolbar" aria-label="الأدوات">
        {TOOLS.map(([tool, icon, label, key]) => (
          <button
            key={tool}
            className={cx('tb', 'tool', ctrl.tool === tool && 'on')}
            data-tool={tool}
            data-tip={label}
            data-key={key}
            aria-label={label}
            onClick={() => pickTool(tool)}
          >
            <Icon name={icon} size={18} />
            <kbd>{key}</kbd>
          </button>
        ))}
        <span className="tsep" />
        {ACTIONS.map(([act, icon, label, key]) => (
          <button
            key={act}
            className={cx('tb', 'act', act === 'keys' && ctrl.keysOpen && 'on')}
            data-act={act}
            data-tip={label}
            data-key={key}
            aria-label={label}
            disabled={!!disabled[act]}
            onClick={() => {
              sfx('click')
              ctrl.act(act)
            }}
          >
            <Icon name={icon} size={18} />
          </button>
        ))}
      </div>
      <div className="zbox">
        <button className="tb" data-act="zout" title="تصغير (-)" aria-label="تصغير" onClick={() => { sfx('click'); ctrl.act('zout') }}>
          <Icon name="minus" size={16} />
        </button>
        <button className="zval latin" data-act="z100" title="رجّع 100% (Shift+0)" onClick={() => ctrl.act('z100')}>
          {Math.round(ctrl.z * 100)}%
        </button>
        <button className="tb" data-act="zin" title="تكبير (+)" aria-label="تكبير" onClick={() => { sfx('click'); ctrl.act('zin') }}>
          <Icon name="plus" size={16} />
        </button>
      </div>
      <div className="kbd-panel" hidden={!ctrl.keysOpen}>
        <div className="kp-head">
          <b>
            <Icon name="keyboard" size={16} /> اختصارات الكيبورد
          </b>
          <button className="kp-x" aria-label="إغلاق" onClick={() => ctrl.toggleKeys(false)}>
            <Icon name="x" size={14} />
          </button>
        </div>
        {KEY_HELP.map(([k, v]) => (
          <div key={k} className="kp-row">
            <kbd>{k}</kbd>
            <span>{v}</span>
          </div>
        ))}
      </div>
    </>
  )
}
