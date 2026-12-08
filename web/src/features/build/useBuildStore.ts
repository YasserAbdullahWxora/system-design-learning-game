/*
 * The Build screen's saved state (sd2:build): XP, badges, stars per ticket and the work inside each ticket
 * (the board, what you asked, Yehia's chat, the last review). All game rules come from core/work.ts; this file only
 * applies them to the saved state.
 */
import { useCallback, useMemo } from 'react'
import { usePersistedState } from '@/app/usePersistedState'
import {
  TASKS, evaluateTask, nextReaction, scoreSubmit, statusOf, taskById,
  type Pose, type Quiz, type Status, type Task, type TaskEval, type WEdge, type WGraph, type WNode,
} from '@/core'

export const BUILD_KEY = 'sd2:build'

/** A chat line. `d` = ms of «typing…» before it shows; `shown` once it has. */
export interface Msg { who: 'y' | 'me' | 'sys'; text: string; d?: number; shown?: boolean }
export interface ReviewMeta { gain: number; xp0: number; xp1: number; earned: string[]; fresh: string[]; secs: number; firstShip: boolean; helps: number }
export interface Review extends TaskEval { meta: ReviewMeta; played?: boolean }
export interface Work {
  nodes: WNode[]
  edges: WEdge[]
  asked: string[]
  revealed: string[]
  fired: string[]
  quiz: (Quiz & { q: string }) | null
  pose: Pose
  chat: Msg[]
  /** asked or drew something (moves the ticket to In progress) */
  touched: boolean
  openedAt: number
  step: 'ask' | 'draw'
  helps: number
  submits: number
  review: Review | null
}
export interface BuildSave {
  v: 1
  xp: number
  badges: string[]
  stars: Record<string, number>
  work: Record<string, Work>
  /** the ticket that just moved to Shipped (the board plays its slide-in once) */
  justShipped?: string | null
}

export function newWork(t: Task, now = Date.now()): Work {
  return {
    nodes: (t.start?.nodes || []).map(([id, type, x, y]) => ({ id, type, x, y })),
    edges: (t.start?.edges || []).map(([from, to]) => ({ from, to })),
    asked: [], revealed: [], fired: [], quiz: null, pose: 'point',
    chat: t.intro.map((text, k) => ({ who: 'y', text, d: k * 450, shown: k === 0 })),
    touched: false, openedAt: now, step: 'ask', helps: 0, submits: 0, review: null,
  }
}

/** First visit: SDG-103 already shipped, SDG-106 half done (so In progress isn't empty), 340 XP. */
export function initialSave(): BuildSave {
  const stars: Record<string, number> = {}
  TASKS.forEach((t) => t.shipped && (stars[t.id] = t.shipped))
  const t106 = taskById('t106') as Task
  const w = newWork(t106)
  w.touched = true
  w.asked = ['wait']
  w.revealed = ['async']
  w.chat = [
    ...w.chat.map((m) => ({ ...m, shown: true })),
    { who: 'me', text: t106.questions[0].q, shown: true },
    { who: 'y', text: t106.questions[0].a, shown: true },
  ]
  w.nodes.push({ id: 'n99', type: 'queue', x: 740, y: 300 })
  w.edges.push({ from: 'a', to: 'n99' })
  return { v: 1, xp: 340, badges: ['first'], stars, work: { t106: w } }
}
const restore = (saved: unknown, init: BuildSave): BuildSave => {
  const s = saved as BuildSave | null
  return s && s.v === 1 && s.work && s.stars ? s : init
}

const say = (w: Work, text: string, pose?: Pose, quiz?: Quiz): Work => ({
  ...w,
  chat: [...w.chat, { who: 'y', text, d: 350 }],
  pose: pose || w.pose,
  quiz: quiz ? { ...quiz, q: text } : w.quiz,
})

export function useBuildStore() {
  const [save, setSave] = usePersistedState<BuildSave>(BUILD_KEY, initialSave, restore)

  const update = useCallback(
    (tid: string, fn: (w: Work, t: Task) => Work) =>
      setSave((s) => {
        const t = taskById(tid)
        if (!t) return s
        return { ...s, work: { ...s.work, [tid]: fn(s.work[tid] || newWork(t), t) } }
      }),
    [setSave],
  )

  const actions = useMemo(
    () => ({
      /** Open a ticket (creates its work; opening alone does not move it to In progress). */
      open: (tid: string) => setSave((s) => {
        const t = taskById(tid)
        return !t || s.work[tid] ? s : { ...s, work: { ...s.work, [tid]: newWork(t) } }
      }),
      ask: (tid: string, qid: string) => update(tid, (w, t) => {
        const q = t.questions.find((x) => x.id === qid)
        if (!q || w.asked.includes(qid)) return w
        const chat: Msg[] = [...w.chat, { who: 'me', text: q.q, shown: true }, { who: 'y', text: q.a, d: 600 }]
        let revealed = w.revealed
        if (q.reveal && !revealed.includes(q.reveal)) {
          revealed = [...revealed, q.reveal]
          const r = t.reqs.find((x) => x.id === q.reveal)
          if (r) chat.push({ who: 'sys', text: 'اتضاف للمطلوب: <b>' + r.label + '</b>', d: 900 })
        }
        return { ...w, asked: [...w.asked, qid], revealed, chat, touched: true, pose: q.reveal ? 'present' : 'idle' }
      }),
      answerQuiz: (tid: string, i: number) => update(tid, (w) => {
        const qz = w.quiz
        if (!qz) return w
        const right = i === qz.right
        return { ...w, quiz: null, pose: right ? 'thumbs_up' : 'shrug', chat: [...w.chat, { who: 'me', text: qz.opts[i], shown: true }, { who: 'y', text: right ? qz.ok : qz.no, d: 500 }] }
      }),
      /** Yehia says something unprompted (e.g. after you ran into something). */
      say: (tid: string, text: string, pose?: Pose) => update(tid, (w) => say(w, text, pose)),
      showMsg: (tid: string, i: number) => update(tid, (w) => ({ ...w, chat: w.chat.map((m, k) => (k === i ? { ...m, shown: true } : m)) })),
      setStep: (tid: string, step: Work['step']) => update(tid, (w) => ({ ...w, step, review: null })),
      /** Every board change: save it, drop a stale review, let Yehia react. */
      changed: (tid: string, g: WGraph, addedType?: string) => update(tid, (w, t) => {
        let next: Work = { ...w, nodes: g.nodes, edges: g.edges, touched: true, review: null }
        const r = nextReaction(t, g, w.fired, addedType)
        if (r) next = say({ ...next, fired: [...next.fired, r.id] }, r.say, r.pose, r.quiz)
        return next
      }),
      helped: (tid: string) => update(tid, (w) => ({ ...w, helps: w.helps + 1 })),
      submit: (tid: string) => setSave((s) => {
        const t = taskById(tid)
        const w = t && s.work[tid]
        if (!t || !w) return s
        const ev = evaluateTask(t, w, w.asked)
        const before = s.stars[tid] || 0
        const submits = w.submits + 1
        const secs = Math.round((Date.now() - w.openedAt) / 1000)
        const sc = scoreSubmit(t, { stars: ev.stars, before, asked: w.asked, helps: w.helps, submits, secs, usedNew: !!t.newComp && w.nodes.some((n) => n.type === t.newComp) })
        const fresh = sc.earned.filter((b) => !s.badges.includes(b))
        const review: Review = { ...ev, meta: { gain: sc.gain, xp0: s.xp, xp1: s.xp + sc.gain, earned: sc.earned, fresh, secs, firstShip: sc.firstShip, helps: w.helps } }
        const pose: Pose = ev.stars === 3 ? 'cheer' : ev.stars ? 'thumbs_up' : 'shrug'
        return {
          ...s,
          xp: s.xp + sc.gain,
          badges: [...s.badges, ...fresh],
          stars: { ...s.stars, [tid]: Math.max(before, ev.stars) },
          work: { ...s.work, [tid]: { ...w, submits, review, pose, touched: true } },
        }
      }),
      reviewPlayed: (tid: string) => update(tid, (w) => (w.review ? { ...w, review: { ...w.review, played: true } } : w)),
      /** Close the review: «حسّنه» keeps you on the board; leaving after a win marks the ticket fresh on the sprint board. */
      closeReview: (tid: string, leaving: boolean) => setSave((s) => {
        const w = s.work[tid]
        if (!w?.review) return s
        const win = w.review.stars > 0
        return {
          ...s,
          justShipped: leaving && w.review.meta.firstShip ? tid : s.justShipped,
          work: { ...s.work, [tid]: { ...w, review: leaving && !win ? w.review : null } },
        }
      }),
      clearJustShipped: () => setSave((s) => (s.justShipped ? { ...s, justShipped: null } : s)),
      reset: () => setSave(initialSave()),
    }),
    [setSave, update],
  )

  const status = useCallback((t: Task): Status => statusOf(t, save.stars[t.id] || 0, !!save.work[t.id]?.touched), [save])
  return { save, status, ...actions }
}
export type BuildStore = ReturnType<typeof useBuildStore>
