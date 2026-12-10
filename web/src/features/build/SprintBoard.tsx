/*
 * Outside: Yehia's tasks, kept simple. Yehia says in one line what this page is and which task to start with,
 * then four plain columns, named in English: Backlog (its lesson is still ahead) · To do · In progress (you asked or drew) ·
 * Shipped (Yehia accepted it with at least one star). No sprint jargon: no points, dates, priorities or ticket numbers.
 */
import { useEffect } from 'react'
import { Icon } from '@/features/board/Icon'
import { TASKS, compName, lessonById, levelOf, type Status, type Task } from '@/core'
import { Face, Stars, Yehia } from './bits'
import type { BuildStore } from './useBuildStore'

/* Read right to left (RTL): locked first on the right, done last on the left. */
const COLS: [Status, string, string][] = [
  ['backlog', 'Backlog', 'بتتفتح مع الدروس الجاية'],
  ['todo', 'To do', 'جاهزة تبدأ فيها'],
  ['doing', 'In progress', 'بدأتها ولسه ماسلّمتهاش'],
  ['done', 'Shipped', 'يحيى قبلها'],
]
const EMPTY: Record<Status, string> = { todo: 'مفيش تاسكات جديدة دلوقتي', doing: 'افتح تاسك جديدة وابدأ', done: 'لسه ماسلّمتش حاجة', backlog: 'مفيش' }

export function SprintBoard({ store, onOpen }: { store: BuildStore; onOpen: (tid: string) => void }) {
  const { save, status } = store
  const fresh = save.justShipped
  useEffect(() => {
    if (!fresh) return
    const id = setTimeout(store.clearJustShipped, 2500)
    return () => clearTimeout(id)
  }, [fresh, store.clearJustShipped])

  const next = TASKS.find((t) => status(t) === 'doing') || TASKS.find((t) => status(t) === 'todo')
  const lv = levelOf(save.xp)
  const done = TASKS.filter((t) => status(t) === 'done').length
  const open = TASKS.filter((t) => status(t) !== 'backlog').length

  return (
    <div className="bx bx-out" data-testid="build-board">
      <div className="bx-wrap">
        <div className="tb-head">
          <div className="tb-title">
            <h1>تاسكات يحيى</h1>
            <span className="tb-progress">خلصت {done} من {open}</span>
          </div>
          <span className="tb-me" data-testid="build-xp">
            <Stars n={1} of={1} /> <span className="mono">{save.xp} XP</span> · مستوى {lv.n}
          </span>
        </div>

        <div className="tb-intro">
          <Yehia pose="present" h={130} />
          <div className="tb-bubble bx-panel">
            <p>
              أنا <b>يحيى</b>، الـ Tech lead. كل كارت هنا تاسك من شغل حقيقي في محل عم حسين. جواها <b>تسمع المطلوب مني</b> (واسألني لو في حاجة مش واضحة)،
              <b> ترسم الـ design</b>، وبعدين <b>تسلّمهولي</b> أراجعه.
            </p>
            {next && (
              <button className="bx-btn go" onClick={() => onOpen(next.id)} data-testid="build-start-next">
                {status(next) === 'doing' ? 'كمّل' : 'ابدأ'}: {next.title} ←
              </button>
            )}
          </div>
        </div>

        <div className="sb-cols">
          {COLS.map(([k, name, sub]) => {
            const list = TASKS.filter((t) => status(t) === k)
            return (
              <section key={k} className={'sb-col c-' + k} data-testid={'build-col-' + k}>
                <header>
                  <b>{name}</b>
                  <span className="n">{list.length}</span>
                  <small>{sub}</small>
                </header>
                <div className="sb-list">
                  {list.map((t) => <Card key={t.id} t={t} st={k} store={store} fresh={fresh === t.id} onOpen={onOpen} />)}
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
  const body = (
    <>
      {fresh && <span className="sb-new">Shipped</span>}
      <span className="sb-t">{t.title}</span>
      <span className="sb-short">{t.short}</span>
      {st === 'doing' && w && t.questions.length > 0 && (
        <span className="sb-prog">
          <span className="bx-bar"><i style={{ width: Math.max(8, (w.asked.length / t.questions.length) * 100) + '%' }} /></span>
          <small>سألت {w.asked.length} من {t.questions.length} أسئلة</small>
        </span>
      )}
      <span className="sb-ft">
        <span className={'sb-lb' + (locked ? ' lk' : '')}>
          <Icon name={locked ? 'lock' : 'book'} size={11} />
          {locked ? 'بعد درس ' : 'درس '}
          {L?.title}
        </span>
        {t.newComp && st !== 'done' && <span className="sb-lb nw">+ {compName(t.newComp)}</span>}
        <span className="sb-end">
          {st === 'done' ? <Stars n={store.save.stars[t.id] || 0} /> : !locked && <Face sm />}
        </span>
      </span>
    </>
  )
  const cls = 'sb-card st-' + st + (fresh ? ' fresh' : '')
  if (locked)
    return <div className={cls} data-testid="build-card" data-task={t.id} title={'بتتفتح بعد درس ' + (L?.title || '')}>{body}</div>
  return <button className={cls} data-testid="build-card" data-task={t.id} onClick={() => onOpen(t.id)}>{body}</button>
}
