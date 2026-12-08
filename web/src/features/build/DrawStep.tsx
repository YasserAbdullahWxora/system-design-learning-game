/*
 * Step 2: the board stays clean (components only). Yehia lives under it: he peeks up to react to what you drew,
 * and comes up to help when an arrow is wrong (6 s), a component is left alone (12 s) or you're stuck (25 s),
 * offering to fix it for you. «يحيى» calls him any time.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Board } from '@/features/board/Board'
import { Icon } from '@/features/board/Icon'
import { paletteDrag } from '@/features/board/paletteDrag'
import { registry } from '@/features/board/registry'
import type { BoardApi } from '@/features/board/types'
import { toast } from '@/features/playground/toast'
import { applyFix, pickHelp, type Graph, type Help, type HelpMemory, type Task, type WGraph } from '@/core'
import { Face, Html, Yehia } from './bits'
import { Reqs } from './TaskShell'
import type { BuildStore, Work } from './useBuildStore'

/** Tray order. The Search Index only shows on the ticket that brings it (or once it's on the board). */
const ORDER = ['cdn', 'lb', 'app', 'cache', 'db', 'replica', 'storage', 'search', 'queue', 'worker']
const CAT_EN: Record<string, string> = { edge: 'Network', compute: 'Compute', data: 'Data', async: 'Async' }

const toW = (g: Graph): WGraph => ({
  nodes: g.nodes.map((n) => ({ id: n.id, type: n.type, x: n.x ?? 0, y: n.y ?? 0 })),
  edges: g.edges.map((e) => ({ from: e.from, to: e.to })),
})

export function DrawStep({ t, w, store, typing }: { t: Task; w: Work; store: BuildStore; typing: boolean }) {
  const board = useRef<BoardApi | null>(null)
  const start = useRef<WGraph>({ nodes: w.nodes, edges: w.edges })
  const ids = useRef(new Set(w.nodes.map((n) => n.id)))
  const mem = useRef<HelpMemory>({ seen: {}, helped: {}, born: {}, drawStart: 0, lastChange: 0 })
  const [help, setHelp] = useState<Help | null>(null)
  const [peek, setPeek] = useState<string | null>(null)

  const onReady = useCallback((b: BoardApi | null) => {
    board.current = b
    if (!b) return
    b.fitPad = { top: 60, right: 240, bottom: 80, left: 60 }
    b.setGraph(start.current)
    requestAnimationFrame(() => b.fit())
  }, [])

  const onChange = (g: Graph) => {
    const wg = toW(g)
    const now = Date.now()
    const added = wg.nodes.find((n) => !ids.current.has(n.id))
    wg.nodes.forEach((n) => !ids.current.has(n.id) && (mem.current.born[n.id] = now))
    ids.current = new Set(wg.nodes.map((n) => n.id))
    mem.current.lastChange = now
    setHelp((h) => (h && !h.done ? null : h)) // you moved on: Yehia steps back
    store.changed(t.id, wg, added?.type)
  }

  /* a new line from Yehia (a reaction or an answer) → he peeks up with it for a few seconds */
  const lastY = w.chat.reduce((k, m, i) => (m.who !== 'me' && m.shown ? i : k), -1)
  const peekI = useRef(lastY) // what was said before the board opened doesn't pop up again
  useEffect(() => {
    if (lastY <= peekI.current) return
    peekI.current = lastY
    setPeek(w.chat[lastY].text)
    if (w.quiz) return
    const id = setTimeout(() => setPeek(null), 5000)
    return () => clearTimeout(id)
  }, [lastY, w.chat, w.quiz])

  /* the ticker: every second, see if Yehia has something useful to say */
  const latest = useRef({ w, help, typing })
  useEffect(() => {
    latest.current = { w, help, typing }
  })
  useEffect(() => {
    mem.current.drawStart = mem.current.lastChange = Date.now()
    const id = setInterval(() => {
      const { w, help, typing } = latest.current
      if (w.review || help || typing) return
      const r = pickHelp(t, w, w.revealed, mem.current, Date.now(), false)
      mem.current = r.mem
      if (r.help) {
        setPeek(null)
        setHelp(r.help)
      }
    }, 1000)
    return () => clearInterval(id)
  }, [t])

  const callYehia = () => {
    const r = pickHelp(t, w, w.revealed, mem.current, Date.now(), true)
    mem.current = r.mem
    setPeek(null)
    setHelp(r.help)
  }
  const dismiss = () => {
    setHelp(null)
    mem.current.lastChange = Date.now()
  }
  const fix = () => {
    const b = board.current
    if (!help) return
    if (help.ask) {
      setHelp(null)
      store.ask(t.id, help.ask)
      return
    }
    if (!help.fix || !b) return
    const g = applyFix(toW(b.getGraph()), help.fix)
    b.setGraph(g, true) // Ctrl+Z undoes Yehia's fix
    b.changed()
    b.fit()
    store.helped(t.id)
    setHelp({ text: 'خلاص، كده صح. بص على اللي اتغيّر.', pose: 'thumbs_up', done: true })
    setTimeout(() => setHelp((h) => (h?.done ? null : h)), 2600)
  }

  const quiz = !help && w.quiz
  const on = !w.review && !!(help || peek || quiz)
  const text = help ? help.text : peek || (w.quiz ? w.quiz.q : '')
  const pose = help ? help.pose : quiz ? 'think' : w.pose
  const types = ORDER.filter((k) => registry.comp[k] && (k !== 'search' || t.newComp === 'search' || w.nodes.some((n) => n.type === 'search')))

  return (
    <div className="bx-cv">
      <Board
        className="pg-canvas bx-canvas"
        testId="build-board-canvas"
        mode="edit"
        tools="full"
        wheelPan
        cards
        onReady={onReady}
        onChange={onChange}
        onToast={toast}
      />

      <aside className="bx-rail bx-panel" data-testid="build-tray">
        <span className="bx-lbl">الـ Components</span>
        {types.map((k) => {
          const c = registry.comp[k]
          return (
            <button
              key={k}
              className={'bx-tray-item cat-' + c.cat}
              data-type={k}
              title={c.desc}
              onPointerDown={(e) => board.current && paletteDrag(e.nativeEvent, k, board.current)}
            >
              <span className="tile"><Icon name={c.icon} size={17} /></span>
              <span className="nm">
                <b>{c.label}</b>
                <small>{CAT_EN[c.cat]}</small>
              </span>
              {k === t.newComp && <span className="bx-chip new">جديد</span>}
            </button>
          )
        })}
      </aside>

      <div className="bx-mini bx-panel">
        <span className="bx-lbl">اللي فهمته</span>
        <Reqs t={t} w={w} />
        <button className="bx-btn" onClick={() => store.setStep(t.id, 'ask')} data-testid="build-back-ask">
          <Icon name="help" size={15} />
          ارجع اسأل يحيى
        </button>
      </div>

      <div className={'bx-helper' + (on ? ' on' : '')} data-testid="build-helper" aria-hidden={!on}>
        <span className="hfig"><Yehia pose={pose} h={210} /></span>
        <div className="hb bx-panel">
          <Html as="div" className="tx" text={text} />
          {quiz && (
            <div className="bx-qs">
              {quiz.opts.map((o, i) => (
                <button
                  key={i}
                  className="bx-q opt"
                  onClick={() => {
                    setPeek(null)
                    store.answerQuiz(t.id, i)
                  }}
                >
                  {o}
                </button>
              ))}
            </div>
          )}
          {help && !help.done && (
            <div className="ha">
              {help.label && (
                <button className="bx-btn go" onClick={fix} data-testid="build-help-fix">
                  <Icon name="check" size={14} />
                  {help.label}
                </button>
              )}
              <button className="bx-btn ghost" onClick={dismiss} data-testid="build-help-dismiss">
                {help.label ? 'لا، سيبني أحاول' : 'تمام'}
              </button>
            </div>
          )}
        </div>
      </div>
      <button className={'bx-peekbtn bx-panel' + (on ? ' gone' : '')} onClick={callYehia} title="نادي يحيى" data-testid="build-call">
        <Face />
        يحيى
      </button>
    </div>
  )
}
