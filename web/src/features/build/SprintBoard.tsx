/*
 * Outside: a real sprint board. Backlog = the ticket's lesson is still ahead in the main course · To do · In progress
 * (you asked or drew something) · Shipped (Yehia accepted it with at least one star). Any open ticket opens the shell.
 */
import { useEffect, useState } from 'react'
import { Icon } from '@/features/board/Icon'
import { LESSONS, PRIORITY, STORY_POINTS, TASKS, compName, lessonById, levelOf, type Status, type Task } from '@/core'
import { Face, Stars } from './bits'
import type { BuildStore } from './useBuildStore'

const COLS: [Status, string, string][] = [
  ['backlog', 'Backlog', 'مستنية درس'],
  ['todo', 'To do', ''],
  ['doing', 'In progress', ''],
  ['done', 'Shipped', ''],
]
const EMPTY: Record<Status, string> = { backlog: 'فاضي', todo: 'فاضي', doing: 'افتح تاسك من To do وابدأ', done: 'لسه ماشحنتش حاجة' }

export function SprintBoard({ store, onOpen }: { store: BuildStore; onOpen: (tid: string) => void }) {
  const { save, status } = store
  const [q, setQ] = useState('')
  const [lesson, setLesson] = useState<string | null>(null)
  const fresh = save.justShipped
  useEffect(() => {
    if (!fresh) return
    const id = setTimeout(store.clearJustShipped, 2500)
    return () => clearTimeout(id)
  }, [fresh, store.clearJustShipped])

  const sprint = TASKS.filter((t) => status(t) !== 'backlog')
  const ptsAll = sprint.reduce((a, t) => a + STORY_POINTS[t.diff], 0)
  const ptsDone = sprint.filter((t) => status(t) === 'done').reduce((a, t) => a + STORY_POINTS[t.diff], 0)
  const next = TASKS.find((t) => status(t) === 'doing') || TASKS.find((t) => status(t) === 'todo')
  const lessons = LESSONS.filter((l) => TASKS.some((t) => t.lesson === l.id))
  const lv = levelOf(save.xp)
  const totalStars = Object.values(save.stars).reduce((a, b) => a + b, 0)

  return (
    <div className="bx bx-out" data-testid="build-board">
      <div className="bx-wrap">
        <div className="sb-crumb">
          محل عم حسين <span>/</span> Build <span>/</span> <b>Sprint board</b>
          <span className="sb-me" data-testid="build-xp">
            <Stars n={1} of={1} /> <span className="mono">{totalStars}</span> · <span className="mono">{save.xp} XP</span> · مستوى {lv.n} · {lv.name}
          </span>
        </div>
        <div className="sb-head">
          <div className="sb-hl">
            <h1>Sprint 3</h1>
            <div className="sb-meta">
              <span><Icon name="clock" size={14} /> 7 – 20 ديسمبر</span>
              <span className="bx-chip">فاضل 12 يوم</span>
              <span><Icon name="flag" size={14} /> <b>هدف السبرنت:</b> الزبون يلاقي اللي عايزه بسرعة</span>
            </div>
          </div>
          <div className="sb-hr">
            <div className="sb-burn">
              <span className="bx-lbl">Shipped</span>
              <b className="mono">{ptsDone}/{ptsAll} pts</b>
              <span className="bx-bar"><i style={{ width: (ptsAll ? (ptsDone / ptsAll) * 100 : 0) + '%' }} /></span>
            </div>
            <div className="sb-team">
              <Face />
              <span className="sb-av big" title="إنت"><Icon name="user" size={16} /></span>
            </div>
            <button className="bx-btn" disabled title="بيتفتح لما كل التاسكات تتشحن">Complete sprint</button>
          </div>
        </div>
        {next && (
          <div className="sb-standup">
            <Face sm />
            <span>
              <b>يحيى:</b> صباح الفل. {status(next) === 'doing' ? <>كمّل <b>{next.key}</b> اللي بدأتها امبارح.</> : <>ابدأ بـ <b>{next.key}</b>.</>} وأي حاجة مش واضحة اسألني.
            </span>
          </div>
        )}
        <div className="sb-filters">
          <label className="sb-search">
            <Icon name="search" size={15} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="دوّر في التاسكات" data-testid="build-search" />
          </label>
          <span className="bx-lbl">الدرس:</span>
          <button className={'bx-chip' + (!lesson ? ' ink' : '')} onClick={() => setLesson(null)}>الكل</button>
          {lessons.map((l) => (
            <button key={l.id} className={'bx-chip' + (lesson === l.id ? ' ink' : '')} onClick={() => setLesson(l.id)}>{l.title}</button>
          ))}
        </div>
        <div className="sb-cols">
          {COLS.map(([k, name, sub]) => {
            const list = TASKS.filter((t) => status(t) === k && (!lesson || t.lesson === lesson))
            const shown = list.filter((t) => !q.trim() || (t.title + ' ' + t.key).toLowerCase().includes(q.trim().toLowerCase()))
            const pts = list.reduce((a, t) => a + STORY_POINTS[t.diff], 0)
            return (
              <section key={k} className={'sb-col c-' + k} data-testid={'build-col-' + k}>
                <header>
                  <b>{name}</b>
                  <span className="n">{list.length}</span>
                  {sub && <small>{sub}</small>}
                  <span className="pts mono">{pts} pts</span>
                </header>
                <div className="sb-list">
                  {shown.map((t) => <Card key={t.id} t={t} st={k} store={store} fresh={fresh === t.id} onOpen={onOpen} />)}
                  {!list.length && <div className="sb-empty">{EMPTY[k]}</div>}
                </div>
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function Card({ t, st, store, fresh, onOpen }: { t: Task; st: Status; store: BuildStore; fresh: boolean; onOpen: (tid: string) => void }) {
  const locked = st === 'backlog'
  const w = store.save.work[t.id]
  const L = lessonById(t.lesson)
  const [pri, priName] = PRIORITY[t.diff]
  const body = (
    <>
      {fresh && <span className="sb-new">SHIPPED</span>}
      <span className="sb-t">{t.title}</span>
      <span className="sb-labels">
        <span className={'sb-lb' + (locked ? ' lk' : '')}>
          <Icon name={locked ? 'lock' : 'book'} size={11} />
          {locked ? 'بعد درس ' : ''}
          {L?.title}
        </span>
        {t.newComp && st !== 'done' && <span className="sb-lb nw">+ {compName(t.newComp)}</span>}
      </span>
      {st === 'doing' && w && t.questions.length > 0 && (
        <span className="sb-prog">
          <span className="bx-bar"><i style={{ width: Math.max(8, (w.asked.length / t.questions.length) * 100) + '%' }} /></span>
          <small>سألت {w.asked.length}/{t.questions.length} · {w.nodes.length} components</small>
        </span>
      )}
      <span className="sb-ft">
        <span className={'sb-type ' + st}><Icon name={st === 'done' ? 'check' : locked ? 'lock' : 'hammer'} size={11} /></span>
        <span className={'bx-key' + (st === 'done' ? ' strike' : '')}>{t.key}</span>
        {st === 'done' && <Stars n={store.save.stars[t.id] || 0} />}
        <span className="sb-end">
          <span className={'sb-pri ' + pri} title={priName}>{'▲'.repeat(t.diff === 3 ? 2 : 1)}</span>
          <span className="sb-pts" title="Story points">{STORY_POINTS[t.diff]}</span>
          <span className="sb-av" title={locked ? 'لسه محدش' : 'إنت'}>{!locked && <Icon name="user" size={13} />}</span>
        </span>
      </span>
    </>
  )
  const cls = 'sb-card st-' + st + (fresh ? ' fresh' : '')
  if (locked)
    return <div className={cls} data-testid="build-card" data-task={t.id} title={'بتتفتح بعد درس ' + (L?.title || '')}>{body}</div>
  return <button className={cls} data-testid="build-card" data-task={t.id} onClick={() => onOpen(t.id)}>{body}</button>
}
