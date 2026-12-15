/*
 * <Board>: the design canvas in React (docs/plan-react-migration.md, step 6). It replaced the adapter around the
 * legacy board; the Playground still gets the same imperative handle (`BoardApi`) through `onReady`.
 *
 * BoardController holds the state and handles input; this component renders it. The markup and class names are
 * the legacy board's (legacy/css/styles.css styles both), including the e2e contract: `board-node` (with
 * data-type) and `board-edge`. The traffic animation draws on the <canvas> outside React.
 * Options are read once on mount; callbacks always call the latest props.
 */
import { Fragment, memo, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ACTIONS, BoardController, KEY_HELP, TOOLS, type Tool } from './BoardController'
import { CORNERS, HANDLES, clamp, sideMid, sizeOf, type BendHandle, type Side } from './geometry'
import { ComponentTip, type TipAt } from './ComponentTip'
import type { CacheMode } from '@/core'
import { OTHER_REGION, REGIONS, regionChoice } from '@/core'
import { DEFAULT_AUTOSCALE, autoOf, cloudName, EDGE_TRAFFIC_LABEL, HIT, MAX_INSTANCES, MAX_RETRIES, defaultCapacity, hasCapacity, hasHitRate, failReason, instancesOf, isNarrow, liveLine, liveRole, nodeLive, ownership } from '@/core'
import { ConnectPicker } from './ConnectPicker'
import { miniMap, panForMapPoint } from './minimap'
import { edgeShown, stickyShown } from './layers'
import { annoBox, NOTE_MAX } from './annotations'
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
  const version = useSyncExternalStore(ctrl.subscribe, ctrl.getVersion)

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
  /** the selected card whose info card is open (the bar's «i» button); closes when another card is selected */
  const [info, setInfo] = useState<string | null>(null)
  const [infoTip, setInfoTip] = useState<TipAt | null>(null)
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
  // the info card sits under the selected card on screen: measured after each render, so it follows a moved card
  const infoId = sel && info === sel.id ? sel.id : null
  useLayoutEffect(() => {
    const n = infoId ? ctrl.nodeById(infoId) : undefined
    setInfoTip(n ? infoAt(boardEl.current, n) : null)
  }, [ctrl, infoId, version])
  // the arrows' middle handles: only while editing the Playground board, not while traffic runs
  const bendable = ctrl.inspectsEdges && !ctrl.running && t !== 'eraser'
  // in focus: the selected arrow and its two ends (it holds the focus, whatever the pointer passes over, until it is
  // deselected); else a hovered component and its connections, or a hovered arrow and its two ends
  const selE = ctrl.inspectsEdges && !ctrl.running && ctrl.selEdge ? ctrl.edgeByKey(ctrl.selEdge) : undefined
  const fe = selE || (ctrl.focusEdge && !ctrl.running ? ctrl.edgeByKey(ctrl.focusEdge) : undefined)
  const hoverNode = selE ? null : ctrl.focus
  const near = new Set<string>()
  if (hoverNode) {
    near.add(hoverNode)
    ctrl.edges.forEach((e) => {
      if (e.from === hoverNode || e.to === hoverNode) near.add(e.from).add(e.to)
    })
  }
  if (fe) near.add(fe.from).add(fe.to)
  const lit = (from: string, to: string) =>
    (!!hoverNode && (from === hoverNode || to === hoverNode)) || (!!fe && fe.from === from && fe.to === to)

  return (
    <div className={cx(className, ctrl.running && 'is-running')} data-testid={testId}>
      <div className="hud" />
      <div
        ref={boardEl}
        className={cx(
          'board',
          ctrl.mode === 'mini' && 'mini',
          ctrl.cards && 'cards',
          ctrl.inspectsEdges && 'inspect',
          (t === 'hand' || ctrl.space) && 'hand',
          t === 'connect' && 't-connect',
          t === 'note' && 't-note',
          t === 'eraser' && 't-eraser',
          t === 'rect' && 't-rect',
          ctrl.selCount() > 1 && 'multi',
          (!!hoverNode || !!fe) && 'focus',
          !!selE && 'edge-sel',
          !!ctrl.linkFrom && 'linking',
          ctrl.showUtil && 'show-util',
          ctrl.running && 'running',
          ctrl.panning && 'panning',
          ctrl.tidying && 'tidying',
          ctrl.narrow && 'narrow',
          ctrl.hidden.has('details') && 'hide-details',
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
              {ctrl.edgeList.filter((p) => edgeShown(p, ctrl.nodes, ctrl.hidden)).map((p) =>
                ctrl.cards ? (
                  <EdgeView
                    key={p.key}
                    p={p}
                    kind={kindOf(ctrl, p.i)}
                    hl={lit(p.from, p.to)}
                    sel={ctrl.selEdge === p.from + '>' + p.to}
                    inspects={ctrl.inspectsEdges}
                    grip={!!bendable && !!p.mid && p.mid.len >= (ctrl.selEdge === p.from + '>' + p.to ? 4 : BEND_MIN_LEN)}
                    bending={ctrl.bending === p.key}
                    z={ctrl.z}
                  />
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
            {ctrl.nodes.filter((n) => !(n.visualOnly && ctrl.hidden.has('visual'))).map((n) => (
              <NodeCard key={n.id} ctrl={ctrl} n={n} near={near.has(n.id)} sig={nodeSig(ctrl, n, near.has(n.id))} />
            ))}
            {!ctrl.hidden.has('notes') && ctrl.nodes.filter((n) => n.note && !(n.visualOnly && ctrl.hidden.has('visual'))).map((n) => {
              const b = annoBox(n, ctrl.sizeOf(n))
              return (
                <div key={'a' + n.id} className="anno" data-testid="node-anno" data-for={n.id} dir="auto" style={{ left: b.x, top: b.y, width: b.w }}>
                  {n.note}
                </div>
              )
            })}
            {!ctrl.hidden.has('notes') && ctrl.labels.map((l, i) => (
              <div key={'l' + i} className="bnote" style={{ left: l.x, top: l.y }}>
                {l.text}
              </div>
            ))}
            {ctrl.stickies.filter((s) => stickyShown(s, ctrl.hidden)).map((s) => (
              <StickyNote key={s.id} ctrl={ctrl} s={s} owns={owns[s.id]} />
            ))}
            {/* after the cards and frames, so a word is never hidden behind a card on a busy board */}
            {ctrl.cards && <EdgeLabels ctrl={ctrl} lit={lit} />}
            {bendable && ctrl.selEdge && <EdgeEnds ctrl={ctrl} edgeKey={ctrl.selEdge} />}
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
        {full && ctrl.minimap && ctrl.nodes.length > 0 && <Minimap ctrl={ctrl} />}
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
        {ctrl.inspectsEdges && ctrl.selEdge && ctrl.edgeInspector && !ctrl.running && <EdgeInspector ctrl={ctrl} edgeKey={ctrl.selEdge} />}
        {sel && sel.type !== 'client' && !ctrl.pendingLink && (
          <NodeBar key={sel.id} ctrl={ctrl} n={sel} info={info === sel.id} onInfo={() => setInfo(info === sel.id ? null : sel.id)} />
        )}
        {sel && info === sel.id && <ComponentTip at={infoTip} />}
        {ctrl.inspectsEdges && ctrl.pendingLink && !ctrl.running && <ConnectPicker ctrl={ctrl} />}
        {ctrl.marquee && (
          <div className="marquee" style={{ left: ctrl.marquee.x, top: ctrl.marquee.y, width: ctrl.marquee.w, height: ctrl.marquee.h }} />
        )}
      </div>
    </div>
  )
}

/** A middle piece shorter than this has nothing worth bending (the arrow is almost straight): no handle. */
const BEND_MIN_LEN = 16

/** The handle on an arrow's middle piece: drag it to slide that piece (double-click puts it back). */
interface EdgeViewProps { p: BoardController['edgeList'][number]; kind: string; hl: boolean; sel: boolean; inspects: boolean; grip: boolean; bending: boolean; z: number }
/** D14: one arrow. Memoized on what it draws, so a drag re-renders only the arrows that moved (their path text changed). */
const EdgeView = memo(
  function EdgeView({ p, kind, hl, sel, inspects, grip, bending, z }: EdgeViewProps) {
    return (
      <g className={cx('edge', 'k-' + kind, hl && 'hl', sel && 'sel')} data-from={p.from} data-to={p.to}>
        <path className="edge-hit" data-i={p.i} d={p.hit}>
          {inspects && <title>دوس على الخط تحدّده: تسحب طرفه لأي جنب في الكارت، و Delete تمسحه</title>}
        </path>
        <path className="edge-line" data-testid="board-edge" d={p.line} />
        <path className="edge-head" d={p.head} />
        {grip && p.mid && <BendGrip i={p.i} mid={p.mid} on={bending} z={z} />}
      </g>
    )
  },
  (a, b) =>
    a.p.key === b.p.key && a.p.hit === b.p.hit && a.p.line === b.p.line && a.p.head === b.p.head && a.p.i === b.p.i &&
    a.p.mid?.x === b.p.mid?.x && a.p.mid?.y === b.p.mid?.y && a.p.mid?.len === b.p.mid?.len && a.p.mid?.axis === b.p.mid?.axis &&
    a.kind === b.kind && a.hl === b.hl && a.sel === b.sel && a.inspects === b.inspects && a.grip === b.grip && a.bending === b.bending && (!a.grip || a.z === b.z),
)

function BendGrip({ i, mid, on, z }: { i: number; mid: BendHandle; on: boolean; z: number }) {
  // a pill lying along the piece: tall on a vertical piece (slides left/right), wide on a horizontal one. It keeps
  // about the same size on screen when zoomed out (up to 3×), but never longer than the piece itself.
  const k = 1 / clamp(z, 1 / 3, 1)
  const long = Math.min(22 * k, mid.len - 4), thin = 8 * k
  const w = mid.axis === 'x' ? thin : long, h = mid.axis === 'x' ? long : thin
  return (
    <rect
      className={cx('edge-bend', mid.axis === 'x' ? 'ax-x' : 'ax-y', on && 'on')}
      data-i={i}
      data-testid="edge-bend"
      x={mid.x - w / 2}
      y={mid.y - h / 2}
      width={w}
      height={h}
      rx={4 * k}
      style={{ strokeWidth: 1.5 * k }}
      aria-label="اسحب تحرّك الخط، ودبل كليك يرجّعه مكانه"
    />
  )
}

const SIDES: Side[] = ['l', 'r', 't', 'b']

/** sync / async / replication for an arrow (by its index), so its line can be drawn that way. */
function kindOf(ctrl: BoardController, i: number) {
  const e = ctrl.edges[i]
  return e ? ctrl.infoOf(e).kind : 'sync'
}

/**
 * The selected arrow's two ends: drag one anywhere along any side of its card (double-click: back to where the board
 * puts it). While an end is dragged, the card's four sides show as thin bars, the one the end is on lit.
 */
function EdgeEnds({ ctrl, edgeKey }: { ctrl: BoardController; edgeKey: string }) {
  const e = ctrl.edgeByKey(edgeKey), pts = ctrl.routes[edgeKey]
  if (!e || !pts || pts.length < 2) return null
  const drag = ctrl.endDrag, dn = drag && ctrl.nodeById(drag.node)
  // the ends keep about the same size on screen when the board is zoomed out (up to 3×), so they can still be grabbed
  const k = 1 / clamp(ctrl.z, 1 / 3, 1)
  const ends: ['from' | 'to', [number, number], boolean][] = [
    ['from', pts[0], !!e.fromSide],
    ['to', pts[pts.length - 1], !!e.toSide],
  ]
  return (
    <>
      {dn && SIDES.map((sd) => {
        // each side of the card as a thin bar; the one the end is on now is lit
        const z = sizeOf(dn, ctrl.size), m = sideMid(dn, sd, ctrl.size), v = sd === 'l' || sd === 'r'
        const w = v ? 0 : z.w, h = v ? z.h : 0
        return <span key={sd} className={cx('eside', v ? 'v' : 'h', drag!.side === sd && 'on')} style={{ left: m.x - w / 2, top: m.y - h / 2, width: w, height: h, ['--k' as string]: k }} />
      })}
      {ends.map(([end, [x, y], pinned]) => (
        <span
          key={end}
          className={cx('eend', pinned && 'pinned', !!drag && 'dragging')}
          data-end={end}
          data-testid={'edge-end-' + end}
          style={{ left: x, top: y, ['--k' as string]: k }}
          aria-label="اسحب لأي حتة على أي جنب في الكارت (دبل كليك يرجّعه)"
        />
      ))}
    </>
  )
}

/** The word on each arrow: faded when the system picked it, solid when it is a design decision or the student's choice. */
function EdgeLabels({ ctrl, lit }: { ctrl: BoardController; lit: (from: string, to: string) => boolean }) {
  return (
    <>
      {ctrl.edges.map((e, i) => {
        if (ctrl.hidden.has('details') || !edgeShown(e, ctrl.nodes, ctrl.hidden)) return null
        const key = e.from + '>' + e.to
        const at = ctrl.labelAt[key]
        if (!at) return null
        const info = ctrl.infoOf(e)
        const tag = isNarrow(e.carries) ? EDGE_TRAFFIC_LABEL[e.carries] : ''
        if (!info.label && !tag) return null // obvious (App → Database / Cache): no word, the line says it
        return (
          <EdgeLabel key={key} i={i} from={e.from} to={e.to} x={at.x} y={at.y} along={at.along} label={info.label} tag={tag} kind={info.kind} auto={!!info.auto} decision={!!info.decision} sel={ctrl.selEdge === key} hl={lit(e.from, e.to)} />
        )
      })}
    </>
  )
}

/**
 * D14: everything a card draws, as one string. <NodeCard> is memoized on it, so a drag (or a live tick) re-renders
 * only the cards whose picture changed, not all of them. If NodeCard starts reading something new, add it here.
 */
function nodeSig(ctrl: BoardController, n: BoardNode, near: boolean): string {
  const d = registry.comp[n.type]
  if (!d) return 'x' + n.id
  const m = ctrl.marks(n.id)
  const client = sends(n.type)
  const live = ctrl.cards && ctrl.showUtil && !n.visualOnly ? nodeLive(ctrl.liveAn, n.id, client) : null
  const pin = ctrl.pins[n.id]
  return [
    n.id, n.type, n.label, n.x, n.y, n.w, n.h, n.visualOnly ? 1 : 0, instancesOf(n), JSON.stringify(n.autoscale), n.retries, n.timeoutMs, n.rateLimit, n.breaker ? 1 : 0, n.region, n.cacheMode,
    d.label, ctrl.cloud, d.en, d.cat, d.icon, d.fixed ? 1 : 0,
    ctrl.mode, ctrl.cards ? 1 : 0, ctrl.selN.has(n.id) ? 1 : 0, ctrl.popped.has(n.id) ? 1 : 0, ctrl.hot.has(n.id) ? 1 : 0,
    near ? 1 : 0, ctrl.linkFrom === n.id ? 1 : 0,
    m.u, m.over, m.dead, m.spof, m.warnd,
    live ? live.state + liveLine(live, client) + (client ? '' : failReason(ctrl.liveAn, n.id)?.text ?? '') : '',
    pin ? pin.sev + pin.n : '',
  ].join('|')
}

const NodeCard = memo(NodeCardView, (a, b) => a.sig === b.sig)

interface EdgeLabelProps { i: number; from: string; to: string; x: number; y: number; along?: string; label: string; tag?: string; kind: string; auto: boolean; decision: boolean; sel: boolean; hl: boolean }
/** D14: one arrow's word, memoized like the arrow (every prop is a primitive). */
const EdgeLabel = memo(function EdgeLabel({ i, from, to, x, y, along, label, tag, kind, auto, decision, sel, hl }: EdgeLabelProps) {
  return (
    <button
      className={cx('elab', 'k-' + kind, auto ? 'auto' : 'chosen', decision && 'decision', along === 'v' && 'v', sel && 'sel', hl && 'hl')}
      data-i={i}
      data-testid="edge-label"
      data-from={from}
      data-to={to}
      style={{ left: x, top: y }}
      tabIndex={-1}
    >
      {/* the protocol shows; the kind is kept in the text but hidden: the line itself says it (solid / dashed / dotted) */}
      {label.split(' · ').filter(Boolean).map((part, k) => (
        <span key={k} className={k ? 'ek' : 'ep'}>{k ? ' · ' + part : part}</span>
      ))}
      {tag && <span className="ek ec" data-testid="edge-carries-tag">{label ? ' · ' : ''}{tag}</span>}
    </button>
  )
})

function NodeCardView({ ctrl, n, near }: { ctrl: BoardController; n: BoardNode; near: boolean; sig: string }) {
  const d = registry.comp[n.type]
  if (!d) return null
  const edit = ctrl.mode === 'edit'
  const name = n.label || cloudName(n.type, ctrl.cloud, d.label)
  const sub = d.en && d.en !== name ? d.en : CAT_EN[d.cat] || ''
  const m = ctrl.marks(n.id)
  const pin = ctrl.pins[n.id]
  // while the design is analyzed the card shows its live numbers inside (req/s, %, a bar), like the POC's Live card
  // the user and a Scheduler send work: their card shows how much, with no % and no bar
  const client = sends(n.type)
  // a «رسم بس» component is only drawn: no live numbers, its card says so instead
  const live = ctrl.cards && ctrl.showUtil && !n.visualOnly ? nodeLive(ctrl.liveAn, n.id, client) : null
  const why = live && !client ? failReason(ctrl.liveAn, n.id) : null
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
        !!(n.w || n.h) && 'sized',
      )}
      data-id={n.id}
      data-visual={n.visualOnly ? '1' : undefined}
      data-type={n.type}
      data-testid="board-node"
      {...(edit
        ? {
            tabIndex: 0,
            role: 'button',
            'aria-label': name,
            'aria-pressed': ctrl.selN.has(n.id),
            onKeyDown: (e: React.KeyboardEvent) => {
              // Enter or Space picks the card (then the arrows nudge it, Delete removes it); the board's own keys stay as they are
              if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
              e.preventDefault()
              e.stopPropagation()
              ctrl.setSelection([n.id], [])
            },
          }
        : {})}
      style={{ left: n.x, top: n.y, ...(ctrl.cards && n.w ? { width: n.w } : {}), ...(ctrl.cards && n.h ? { height: n.h } : {}) }}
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
            {why && (
              <span className="sub fail-why" data-testid="node-fail" title={why.fix}>
                {why.text}
              </span>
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
      {!n.visualOnly && autoOf(n) && <span className="inst latin" data-testid="node-instances" title={'Autoscaling: من ' + autoOf(n)!.min + ' لـ ' + autoOf(n)!.max + ' نسخة'}>×{autoOf(n)!.min}–{autoOf(n)!.max}</span>}
      {!n.visualOnly && !autoOf(n) && instancesOf(n) > 1 && <span className="inst latin" data-testid="node-instances" title={instancesOf(n) + ' نسخ شغالة جنب بعض'}>×{instancesOf(n)}</span>}
      {!n.visualOnly && (n.retries || n.timeoutMs || n.rateLimit || n.breaker || n.cacheMode) && (
        <span className="tags latin" data-testid="node-resilience" title="Retries / timeout / Rate Limiter / Circuit Breaker">
          {[n.retries ? '↻' + n.retries : '', n.timeoutMs ? '⏱' + n.timeoutMs : '', n.rateLimit ? 'RL ' + n.rateLimit : '', n.breaker ? 'CB' : '', n.cacheMode === 'through' ? 'WT' : n.cacheMode === 'behind' ? 'WB' : ''].filter(Boolean).join(' · ')}
        </span>
      )}
      {edit && ctrl.cards && HANDLES.map((c) => (
        <i key={c} className={'nrz ' + c} data-c={c} title="اسحب علشان تكبّر الكارت (دبل كليك يرجّعه)" />
      ))}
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
      {rect && ctrl.renameHint === s.id && (
        <span className="rename-hint" data-testid="frame-rename-hint">دبل كليك للتسمية</span>
      )}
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
      const name = (n && (n.label || cloudName(n.type, ctrl.cloud, registry.comp[n.type]?.label))) || nid
      count.set(name, (count.get(name) || 0) + 1)
    })
    if (count.size) out[id] = [...count].map(([name, k]) => (k > 1 ? name + ' ×' + k : name)).join(' · ')
  }
  return out
}

/** The bar over the selected component (Playground): «رسم بس» = drawn on the board, left out of the simulation. */
/** Where the info card opens: under the card on screen (read from the DOM each render, so it follows a moved card). */
function infoAt(board: HTMLElement | null, n: BoardNode): TipAt | null {
  const el = board?.querySelector<HTMLElement>(`.node[data-id="${CSS.escape(n.id)}"]`)
  return el ? { type: n.type, label: n.label, rect: el.getBoundingClientRect(), side: 'below', id: n.id } : null
}

const BAR_TOP_CLEAR = 118
const BAR_BOTTOM_CLEAR = 100

function NodeBar({ ctrl, n, info, onInfo }: { ctrl: BoardController; n: BoardNode; info: boolean; onInfo: () => void }) {
  // step 1 (always): the name, Duplicate, Delete and «Settings». Step 2: the settings list opens under them.
  const [open, setOpen] = useState(false)
  // every component can be named for what it is in this design («Wallet API», «Bank API»); only the user is fixed
  const renamable = n.type !== 'client'
  const sz = ctrl.sizeOf(n)
  const left = (n.x + sz.w / 2) * ctrl.z + ctrl.pan.x
  const top = n.y * ctrl.z + ctrl.pan.y
  // the bar is as wide as its contents: after every render slide it back inside the board, and drop it under the card if there is no room above
  const bar = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = bar.current, host = el?.parentElement
    if (!el || !host) return
    el.style.setProperty('--nb-shift', '0px')
    el.style.removeProperty('--nb-y')
    el.style.maxHeight = 'none'
    // above the card if the bar fits there, else under it; if neither fits it takes the roomier side and scrolls
    // keep clear of the bars the board carries on top (file / view controls) and of the dock under it
    const nat = el.offsetHeight, above = top - 10 - BAR_TOP_CLEAR, below = host.clientHeight - (top + sz.h * ctrl.z) - 10 - BAR_BOTTOM_CLEAR
    const under = nat > above && above < 260 && below > above
    if (under) el.style.setProperty('--nb-y', sz.h * ctrl.z + 10 + 'px')
    el.style.maxHeight = Math.max(120, under ? below : above) + 'px'
    const h = host.getBoundingClientRect(), r = el.getBoundingClientRect()
    let d = 0
    if (r.right > h.right - 8) d = h.right - 8 - r.right
    if (r.left + d < h.left + 8) d = h.left + 8 - r.left
    el.style.setProperty('--nb-shift', d + 'px')
  })
  return (
    <div ref={bar} className={cx('nbar', open && 'open')} role="toolbar" aria-label="الـ component" data-testid="node-bar" style={{ left, top }}>
      {renamable && <NodeName ctrl={ctrl} n={n} />}
      <button className="nb-dup" data-testid="node-dup" aria-label="Duplicate" title="نسخة تانية من الـ component ده (Ctrl+D)" onClick={() => ctrl.act('dup')}>
        <Icon name="copy" size={14} />
      </button>
      <button
        className={cx('nb-info', info && 'on')}
        data-testid="node-info"
        aria-pressed={info}
        aria-label="معلومات عن الـ component"
        title="الـ component ده بيعمل إيه"
        onClick={onInfo}
      >
        <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" />
          <path d="M12 11v6M12 7.5v.01" />
        </svg>
      </button>
      <button className="nb-del" data-testid="node-delete" aria-label="احذف" title="احذف (Del)" onClick={() => ctrl.deleteSelected()}>
        <Icon name="trash" size={14} />
      </button>
      <span className="nb-sep" aria-hidden="true" />
      <button className={cx('nb-settings', open && 'on')} data-testid="node-settings" aria-expanded={open} title="إعدادات الـ component: السعة، النسخ، رسم بس، ملاحظة…" onClick={() => setOpen(!open)}>
        ⚙ Settings
      </button>
      {open && <NodeSheet ctrl={ctrl} n={n} />}
    </div>
  )
}

/**
 * The settings list of one component, iOS-style: rows of «name … value», grouped.
 *   basic     : نسخ، capacity، رسم بس، ملاحظة
 *   by type   : hit % and the write mode (CDN / Cache)
 *   advanced  : Autoscaling، retries، timeout، rate limit، circuit breaker، region (folded; the count says how many are set)
 */
function NodeSheet({ ctrl, n }: { ctrl: BoardController; n: BoardNode }) {
  const on = !!n.visualOnly
  const base = registry.comp[n.type]?.base || n.type
  const configurable = n.type !== 'client' && !on
  const def = defaultCapacity(n.type, registry.comp)
  const auto = n.autoscale ? autoOf(n) : null
  const scalable = hasCapacity(n.type, registry.comp) && !['cdn', 'storage'].includes(base) && !!n.type
  const advSet = [n.autoscale, n.retries, n.timeoutMs, n.rateLimit, n.breaker].filter(Boolean).length
  const [more, setMore] = useState(advSet > 0 || !!n.cacheMode)
  const typeRows = configurable && (hasHitRate(n.type, registry.comp) || base === 'cache')
  return (
    <div className="nb-sheet" data-testid="node-sheet">
      <div className="nb-group">
        {configurable && !auto && (
          <CfgField
            key={'i' + instancesOf(n)}
            label="نسخ"
            title="كام نسخة من الـ component ده شغالة جنب بعض. الـ capacity والتكلفة بيتضربوا فيها، ولو واحدة وقعت الباقي بيكمّل"
            testid="cfg-instances"
            value={instancesOf(n)}
            min={1}
            max={MAX_INSTANCES}
            onSave={(v) => ctrl.setNodeConfig(n.id, { instances: v })}
          />
        )}
        {configurable && hasCapacity(n.type, registry.comp) && (
          <CfgField
            key={'c' + (n.capacity ?? def)}
            label="capacity"
            title={'اللي نسخة واحدة بتستحمله في الثانية (الأصلي ' + def + ')'}
            testid="cfg-capacity"
            value={n.capacity ?? def}
            min={1}
            max={1e9}
            wide
            onSave={(v) => ctrl.setNodeConfig(n.id, { capacity: v === def ? null : v })}
          />
        )}
        <div className="nb-f nb-row">
          <span>رسم بس</span>
          <button
            className={cx('nb-vo', 'nb-switch', on && 'on')}
            aria-pressed={on}
            data-testid="node-visual-toggle"
            title={on ? 'رجّعه يتحسب في الـ simulation' : 'رسم بس: يفضل مرسوم على البورد، بس مش بيدخل في الـ simulation (لا حمل ولا تكلفة ولا SPOF)'}
            onClick={() => ctrl.setVisualOnly(n.id, !on)}
          >
            <i aria-hidden="true" />
          </button>
        </div>
        {on && (
          <label className="nb-f nb-row">
            <span>حوّله لـ</span>
            <select
              className="nb-conv"
              data-testid="node-convert"
              aria-label="حوّله لـ component"
              title="حوّل الشكل ده لـ component حقيقي يدخل في الـ simulation"
              value=""
              onChange={(e) => e.target.value && ctrl.convertTo(n.id, e.target.value)}
            >
              <option value="">اختار…</option>
              {Object.entries(registry.comp).filter(([k]) => k !== 'client').map(([k, d]) => (
                <option key={k} value={k}>{d.label}</option>
              ))}
            </select>
          </label>
        )}
        <NodeNote ctrl={ctrl} n={n} />
      </div>

      {typeRows && (
        <div className="nb-group">
          <div className="nb-cap latin">{base}</div>
          {hasHitRate(n.type, registry.comp) && (
            <CfgField
              key={'h' + n.hitRate}
              label="hit %"
              title="نسبة الطلبات اللي بيرد عليها بنفسه من غير ما يسأل اللي وراه"
              testid="cfg-hit"
              value={n.hitRate != null ? Math.round(n.hitRate * 100) : Math.round((base === 'cdn' ? HIT.cdn : HIT.cache) * 100)}
              min={0}
              max={100}
              onSave={(v) => ctrl.setNodeConfig(n.id, { hitRate: v / 100 })}
            />
          )}
          {base === 'cache' && (
            <label className="nb-f nb-row" title="Cache-aside: التطبيق بيكتب في الـ DB والكاش بيتملي من القراءة. Write-through: كل كتابة بتعدّي على الكاش وبعدها الـ DB. Write-behind: الكاش بيرد على الكتابة ويكتب في الـ DB بعدين على دفعات (أسرع، بس لو وقع الكتابات بتضيع)">
              <span className="latin">write</span>
              <select className="nb-num wide" data-testid="cfg-cachemode" value={n.cacheMode ?? 'aside'} onPointerDown={(e) => e.stopPropagation()} onChange={(e) => ctrl.setNodeConfig(n.id, { cacheMode: e.target.value === 'aside' ? null : (e.target.value as CacheMode) })}>
                <option value="aside">cache-aside</option>
                <option value="through">write-through</option>
                <option value="behind">write-behind</option>
              </select>
            </label>
          )}
        </div>
      )}

      {configurable && <RegionField ctrl={ctrl} n={n} />}

      {configurable && (
        <div className="nb-group">
          <button type="button" className={'nb-fold' + (more ? ' on' : '')} data-testid="cfg-more" aria-expanded={more} title="إعدادات أكتر: Autoscaling، retries، timeout، Rate Limiter، Circuit Breaker، region" onClick={() => setMore(!more)}>
            <span>متقدم{advSet > 0 && <em>{advSet}</em>}</span>
            <span aria-hidden="true">{more ? '▴' : '▾'}</span>
          </button>
          {more && (
            <div data-testid="node-config-more">
              {scalable && (
                <div className="nb-f nb-row" title="Autoscaling: النسخ بتزيد وتقل مع الحمل بين min و max، والنسخة الجديدة بتستنى الـ warmup قبل ما تشتغل">
                  <span>Autoscaling</span>
                  <button
                    type="button"
                    className={cx('nb-switch', !!auto && 'on')}
                    data-testid="cfg-autoscale"
                    aria-pressed={!!auto}
                    onClick={() => ctrl.setNodeConfig(n.id, auto ? { autoscale: null } : { autoscale: { ...DEFAULT_AUTOSCALE, min: instancesOf(n), max: Math.max(DEFAULT_AUTOSCALE.max, instancesOf(n)) } })}
                  >
                    <i aria-hidden="true" />
                  </button>
                </div>
              )}
              {auto && (
                <>
                  <CfgField key={'amin' + auto.min} label="min" title="أقل عدد نسخ بيقعد شغال" testid="cfg-as-min" value={auto.min} min={1} max={MAX_INSTANCES} onSave={(v) => ctrl.setNodeConfig(n.id, { autoscale: { ...auto, min: v, max: Math.max(v, auto.max) } })} />
                  <CfgField key={'amax' + auto.max} label="max" title="أكتر عدد نسخ مسموح (سقف التكلفة)" testid="cfg-as-max" value={auto.max} min={1} max={MAX_INSTANCES} onSave={(v) => ctrl.setNodeConfig(n.id, { autoscale: { ...auto, max: v, min: Math.min(v, auto.min) } })} />
                  <CfgField key={'atg' + auto.target} label="target %" title="نسبة الاستخدام اللي بيحاول يثبّت عندها" testid="cfg-as-target" value={Math.round(auto.target * 100)} min={20} max={95} onSave={(v) => ctrl.setNodeConfig(n.id, { autoscale: { ...auto, target: v / 100 } })} />
                  <CfgField key={'awm' + auto.warmup} label="warmup s" title="الثواني من طلب النسخة لحد ما تبدأ تخدم" testid="cfg-as-warmup" value={auto.warmup} min={0} max={3600} onSave={(v) => ctrl.setNodeConfig(n.id, { autoscale: { ...auto, warmup: v } })} />
                </>
              )}
              <CfgField key={'rt' + (n.retries ?? 0)} label="retries" title="لو الـ call اللي بيعمله فشل، يعيده لحد كام مرة (0 = من غير). الـ retries الكتير بتعمل retry storm على اللي وراه" testid="cfg-retries" value={n.retries ?? 0} min={0} max={MAX_RETRIES} onSave={(v) => ctrl.setNodeConfig(n.id, { retries: v || null })} />
              <CfgField key={'to' + (n.timeoutMs ?? 0)} label="timeout ms" title="يسيب الـ call لو خد أكتر من كده، ويعتبره فشل (0 = يستنى للأبد)" testid="cfg-timeout" value={n.timeoutMs ?? 0} min={0} max={600000} wide onSave={(v) => ctrl.setNodeConfig(n.id, { timeoutMs: v || null })} />
              <CfgField key={'rl' + (n.rateLimit ?? 0)} label="limit/s" title="Rate Limiter: بيعدّي الرقم ده بس في الثانية ويرفض الباقي (429) علشان يحمي اللي وراه (0 = من غير)" testid="cfg-ratelimit" value={n.rateLimit ?? 0} min={0} max={1e9} wide onSave={(v) => ctrl.setNodeConfig(n.id, { rateLimit: v || null })} />
              <div className="nb-f nb-row" title="Circuit Breaker: لو اللي بيندهله فشل أكتر من النص، يبطّل يندهله (يجرّب شوية بس) علشان يلحق يرجع">
                <span>Circuit breaker</span>
                <button type="button" className={cx('nb-switch', !!n.breaker && 'on')} data-testid="cfg-breaker" aria-pressed={!!n.breaker} onClick={() => ctrl.setNodeConfig(n.id, { breaker: n.breaker ? null : true })}>
                  <i aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** Region: a list from core/regions.ts plus «other» (free text). Saved free-text values show under «other», unchanged. */
function RegionField({ ctrl, n }: { ctrl: BoardController; n: BoardNode }) {
  const { select, custom } = regionChoice(n.region)
  const [other, setOther] = useState(select === OTHER_REGION)
  const showOther = other || select === OTHER_REGION
  const pick = (v: string) => {
    if (v === OTHER_REGION) { setOther(true); return }
    setOther(false)
    if (v !== (n.region ?? '')) ctrl.setNodeConfig(n.id, { region: v || null })
  }
  return (
    <div className="nb-group">
      <label className="nb-f nb-row" title="الـ region اللي الـ component شغال فيه: الندا على region تاني بيزود الـ latency (us-east ← أوروبا 80ms ← آسيا 180ms)، وتجربة الفشل تقدر توقّع region كامل">
        <span className="latin">region</span>
        <select className="nb-num wide" data-testid="cfg-region" value={showOther ? OTHER_REGION : select} onPointerDown={(e) => e.stopPropagation()} onChange={(e) => pick(e.target.value)}>
          <option value="">—</option>
          {REGIONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          <option value={OTHER_REGION}>غير ذلك…</option>
        </select>
      </label>
      {showOther && (
        <label className="nb-f nb-row">
          <span>اسم الـ region</span>
          <input
            key={'rg' + custom}
            className="nb-num wide"
            data-testid="cfg-region-other"
            maxLength={24}
            placeholder="مثلًا eu-central"
            defaultValue={custom}
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') e.currentTarget.blur() }}
            onBlur={(e) => { const v = e.currentTarget.value.trim(); if (v !== (n.region ?? '')) ctrl.setNodeConfig(n.id, { region: v || null }) }}
          />
        </label>
      )}
    </div>
  )
}

function CfgField({ label, title, testid, value, min, max, wide, onSave }: {
  label: string; title: string; testid: string; value: number; min: number; max: number; wide?: boolean; onSave: (v: number) => void
}) {
  const [v, setV] = useState(String(value))
  const skip = useRef(false)
  const save = () => {
    if (skip.current) { skip.current = false; setV(String(value)); return }
    const x = Number(v)
    if (v.trim() === '' || !Number.isFinite(x)) { setV(String(value)); return }
    const c = Math.max(min, Math.min(max, Math.round(x * 100) / 100))
    setV(String(c))
    if (c !== value) onSave(c)
  }
  return (
    <label className="nb-f" title={title}>
      <span className="latin">{label}</span>
      <input
        className={'nb-num' + (wide ? ' wide' : '')}
        data-testid={testid}
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        value={v}
        onChange={(e) => setV(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={save}
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          e.stopPropagation()
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') { skip.current = true; e.currentTarget.blur() }
        }}
      />
    </label>
  )
}

/** The note attached to the selected component (D12): it moves with the card and shows in the exported picture. */
function NodeNote({ ctrl, n }: { ctrl: BoardController; n: BoardNode }) {
  const [v, setV] = useState(n.note || '')
  const skip = useRef(false)
  const save = () => {
    if (skip.current) { skip.current = false; setV(n.note || ''); return }
    ctrl.setNote(n.id, v)
  }
  return (
    <input
      className="nb-note"
      data-testid="node-note"
      aria-label="ملاحظة على الـ component"
      dir="auto"
      maxLength={NOTE_MAX}
      placeholder="ملاحظة على الكارت…"
      value={v}
      onChange={(e) => setV(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={save}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') { skip.current = true; e.currentTarget.blur() }
      }}
    />
  )
}

/** The name field for a component the student can rename (a 3rd-party API). Enter / leaving the field saves. */
function NodeName({ ctrl, n }: { ctrl: BoardController; n: BoardNode }) {
  const def = registry.comp[n.type]?.label || ''
  const [v, setV] = useState(n.label || def)
  const skip = useRef(false)
  const save = () => {
    if (skip.current) { skip.current = false; setV(n.label || def); return }
    ctrl.renameNode(n.id, v)
  }
  return (
    <input
      className="nb-name"
      data-testid="node-rename"
      aria-label="اسم الـ component"
      dir="auto"
      maxLength={40}
      placeholder={def}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={save}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') { skip.current = true; e.currentTarget.blur() }
      }}
    />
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
        if (ev.key === 'Escape') ctrl.editCancelled = true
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

const MAP_W = 180, MAP_H = 120

/** The whole board in a corner: click or drag on it to move the view there (D13). */
function Minimap({ ctrl }: { ctrl: BoardController }) {
  const view = { pan: ctrl.pan, z: ctrl.z, w: ctrl.el?.clientWidth || 800, h: ctrl.el?.clientHeight || 600 }
  const rects = [
    ...ctrl.nodes.map((n) => ({ x: n.x, y: n.y, ...ctrl.sizeOf(n) })),
    ...ctrl.stickies.filter((s) => !ctrl.hidden.has(s.kind === 'rect' ? 'big' : 'notes')).map((s) => ({ x: s.x, y: s.y, w: s.w || 140, h: s.h || 40 })),
  ]
  const m = miniMap(rects, view, MAP_W, MAP_H)
  const go = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const p = panForMapPoint(m, view, e.clientX - r.left, e.clientY - r.top)
    ctrl.setView(p.x, p.y)
  }
  return (
    <div
      className="minimap"
      data-testid="minimap"
      aria-label="خريطة البورد"
      style={{ width: MAP_W, height: MAP_H }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); go(e) }}
      onPointerMove={(e) => e.buttons && go(e)}
    >
      {m.items.map((r, i) => (
        <i key={i} className="mm-item" style={{ left: r.x, top: r.y, width: Math.max(2, r.w), height: Math.max(2, r.h) }} />
      ))}
      <i className="mm-view" data-testid="minimap-view" style={{ left: m.viewport.x, top: m.viewport.y, width: m.viewport.w, height: m.viewport.h }} />
    </div>
  )
}

function Toolbox({ ctrl }: { ctrl: BoardController }) {
  const disabled: Record<string, boolean> = {
    undo: !ctrl.canUndo,
    redo: !ctrl.canRedo,
    dup: !ctrl.hasSelection,
    // a selected arrow can be deleted from here too
    del: !ctrl.hasSelection && !(ctrl.inspectsEdges && ctrl.selEdge),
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
