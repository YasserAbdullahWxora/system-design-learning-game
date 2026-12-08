/*
 * Inside a ticket: three steps. 1) understand it from Yehia (optional: «فهمت، هرسم على طول» skips it),
 * 2) draw on a clean board, 3) hand it to Yehia, who reviews it (the gamified review on top of the board).
 */
import { useEffect, useRef } from 'react'
import { Icon } from '@/features/board/Icon'
import { TASKS, knownReqs, type Task } from '@/core'
import { Face, Html, Yehia } from './bits'
import { DrawStep } from './DrawStep'
import { ReviewOverlay } from './Review'
import type { BuildStore, Msg, Work } from './useBuildStore'

export function TaskShell({ task: t, work: w, store, onBack, onOpen }: { task: Task; work: Work; store: BuildStore; onBack: () => void; onOpen: (tid: string) => void }) {
  /* Yehia's lines show one by one: a line with a delay shows «…» first */
  const pending = w.chat.findIndex((m) => !m.shown)
  const typing = pending >= 0
  const delay = typing ? w.chat[pending].d || 0 : 0
  useEffect(() => {
    if (pending < 0) return
    const id = setTimeout(() => store.showMsg(t.id, pending), delay)
    return () => clearTimeout(id)
  }, [pending, delay, t.id, store])

  const cur = w.review ? 'review' : w.step
  const steps: [string, string][] = [['ask', 'افهم المطلوب'], ['draw', 'ارسم'], ['review', 'سلّم ليحيى']]
  const ci = steps.findIndex(([k]) => k === cur)
  const next = TASKS.find((x) => x.id !== t.id && ['doing', 'todo'].includes(store.status(x)))

  return (
    <div className="bx bx-shell" data-testid="build-shell" data-task={t.id}>
      <div className="bx-steps">
        <button className="bx-btn ghost" onClick={onBack} title="ارجع للتاسكات" aria-label="ارجع للتاسكات" data-testid="build-back">
          <Icon name="next" size={18} />
        </button>
        {steps.map(([k, name], i) => (
          <span key={k} className="bx-stepw">
            {i > 0 && <span className="arr">←</span>}
            <button
              className={'bx-st' + (k === cur ? ' on' : '') + (i < ci ? ' done' : '')}
              disabled={k === 'review' && cur !== 'review'}
              data-testid={'build-step-' + k}
              onClick={() => k !== 'review' && store.setStep(t.id, k as Work['step'])}
            >
              <i>{i < ci ? '✓' : i + 1}</i>
              {name}
            </button>
          </span>
        ))}
        <span className="end">
          <span className="bx-key">{t.key} · {t.title}</span>
          {cur === 'draw' && (
            <button className="bx-btn go" onClick={() => store.submit(t.id)} data-testid="build-submit">
              <Icon name="check" size={16} />
              سلّم ليحيى
            </button>
          )}
        </span>
      </div>

      {cur === 'ask' ? (
        <AskStep t={t} w={w} store={store} typing={typing} />
      ) : (
        <DrawStep t={t} w={w} store={store} typing={typing} />
      )}

      {w.review && (
        <ReviewOverlay
          key={w.submits}
          t={t}
          w={w}
          review={w.review}
          next={next}
          onFix={() => store.closeReview(t.id, false)}
          onBoard={() => {
            store.closeReview(t.id, true)
            onBack()
          }}
          onNext={(tid) => {
            store.closeReview(t.id, true)
            onOpen(tid)
          }}
          onPlayed={() => store.reviewPlayed(t.id)}
        />
      )}
    </div>
  )
}

function AskStep({ t, w, store, typing }: { t: Task; w: Work; store: BuildStore; typing: boolean }) {
  return (
    <div className="bx-askv">
      <div className="bx-meet">
        <span className="fig"><Yehia pose={typing ? 'think' : w.pose} h={300} /></span>
        <div className="col">
          <span className="bx-kick">خطوة 1 · قبل ما ترسم</span>
          <h2>{t.title}</h2>
          <Chat chat={w.chat} typing={typing} />
          <Questions t={t} w={w} store={store} typing={typing} />
        </div>
      </div>
      <aside className="bx-nb bx-panel" data-testid="build-notebook">
        <h3><Icon name="note" size={18} /> اللي فهمته</h3>
        <p className="hint">كل سؤال صح بيطلّع متطلب كان مستخبي. ومش لازم تسأل: تقدر ترسم على طول.</p>
        <Reqs t={t} w={w} />
        <button className="bx-btn go big" onClick={() => store.setStep(t.id, 'draw')} data-testid="build-go-draw">
          {w.asked.length ? 'فهمت، يلا نرسم ←' : 'فهمت، هرسم على طول ←'}
        </button>
      </aside>
    </div>
  )
}

export function Chat({ chat, typing }: { chat: Msg[]; typing: boolean }) {
  const el = useRef<HTMLDivElement>(null)
  const shown = chat.filter((m) => m.shown)
  useEffect(() => {
    if (el.current) el.current.scrollTop = el.current.scrollHeight
  }, [shown.length, typing])
  return (
    <div ref={el} className="bx-chat" data-testid="build-chat">
      {shown.map((m, i) => (
        <div key={i} className={'bx-msg ' + m.who}>
          {m.who === 'y' && <Face sm />}
          <Html as="div" className="b" text={m.text} />
        </div>
      ))}
      {typing && (
        <div className="bx-msg y typing">
          <Face sm />
          <div className="b">...</div>
        </div>
      )}
    </div>
  )
}

/** The question chips (or Yehia's quiz options while he waits for an answer). */
export function Questions({ t, w, store, typing }: { t: Task; w: Work; store: BuildStore; typing: boolean }) {
  if (typing) return <div className="bx-qs" />
  if (w.quiz)
    return (
      <div className="bx-qs">
        <span className="bx-lbl" style={{ width: '100%' }}>ردّ على يحيى</span>
        {w.quiz.opts.map((o, i) => (
          <button key={i} className="bx-q opt" onClick={() => store.answerQuiz(t.id, i)}>{o}</button>
        ))}
      </div>
    )
  const left = t.questions.filter((q) => !w.asked.includes(q.id))
  return (
    <div className="bx-qs" data-testid="build-questions">
      {left.length ? (
        left.map((q) => (
          <button key={q.id} className="bx-q" data-q={q.id} onClick={() => store.ask(t.id, q.id)}>{q.q}</button>
        ))
      ) : (
        <span className="bx-lbl">سألت كل حاجة. ارسم وسلّم.</span>
      )}
    </div>
  )
}

/** What you know so far: each known requirement checked live against the board, plus the ones still hidden. */
export function Reqs({ t, w }: { t: Task; w: Work }) {
  const known = knownReqs(t, w.revealed)
  const hidden = t.reqs.length - known.length
  return (
    <div className="bx-reqs" data-testid="build-reqs">
      {known.map((r) => {
        const ok = r.test(w)
        return (
          <div key={r.id} className={'bx-req' + (ok ? ' ok' : '')} data-req={r.id}>
            <span className="ck">{ok ? '✓' : ''}</span>
            {r.label}
          </div>
        )
      })}
      {Array.from({ length: hidden }, (_, i) => (
        <div key={'h' + i} className="bx-req hidden">
          <span className="ck">?</span>
          لسه متعرفوش: اسأل يحيى
        </div>
      ))}
    </div>
  )
}
