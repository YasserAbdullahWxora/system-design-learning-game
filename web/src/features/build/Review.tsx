/*
 * Yehia's review, gamified: a stamp (SHIPPED / UPDATED / CHANGES REQUESTED), the stars popping one by one with their
 * rule, XP counting up into the level bar, the stats, the badges (new ones marked), confetti and sounds.
 * Motion and sound play only the first time a review opens; reopening it shows it still.
 */
import { useEffect, useState } from 'react'
import { Icon } from '@/features/board/Icon'
import { BADGES, VERDICT, XP_PER_LEVEL, levelOf, type Task } from '@/core'
import { Html, Yehia } from './bits'
import { sfx } from './sfx'
import type { Review, Work } from './useBuildStore'

const CONF_COLORS = ['#fcd12a', '#3554f0', '#e23b3b', '#1f9d55', '#ffb4d9', '#93e2d6']

interface Props {
  t: Task
  w: Work
  review: Review
  next?: Task
  onFix: () => void
  onBoard: () => void
  onNext: (tid: string) => void
  onPlayed: () => void
}

export function ReviewOverlay({ t, w, review: rv, next, onFix, onBoard, onNext, onPlayed }: Props) {
  const m = rv.meta
  const win = rv.stars > 0
  const [still] = useState(!!rv.played)
  const [count, setCount] = useState(still ? m.gain : 0)
  const [confetti] = useState(() =>
    Array.from({ length: 80 }, (_, i) => ({
      left: Math.random() * 100,
      delay: (Math.random() * 0.9 + 0.2).toFixed(2),
      dur: (2.2 + Math.random() * 1.6).toFixed(2),
      color: CONF_COLORS[i % CONF_COLORS.length],
      rot: Math.random() * 360,
    })),
  )

  useEffect(() => {
    if (still) return
    onPlayed()
    const timers: ReturnType<typeof setTimeout>[] = []
    if (win) {
      sfx('stamp', 0.5)
      timers.push(setTimeout(() => sfx('tada', 0.45), 250))
    } else sfx('boing', 0.4)
    for (let i = 0; i < rv.stars; i++) timers.push(setTimeout(() => sfx('sparkle', 0.35), 700 + i * 450))
    /* +XP counts up after the stars */
    let raf = 0
    const t0 = performance.now() + 1700
    const step = (now: number) => {
      const k = Math.max(0, Math.min(1, (now - t0) / 900))
      setCount(Math.round(m.gain * k))
      if (k < 1) raf = requestAnimationFrame(step)
      else if (m.gain) sfx('correct', 0.35)
    }
    raf = requestAnimationFrame(step)
    return () => {
      timers.forEach(clearTimeout)
      cancelAnimationFrame(raf)
    }
    // play once, when the review opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const L0 = levelOf(m.xp0), L1 = levelOf(m.xp1)
  const up = L1.n > L0.n
  const okN = rv.res.filter((x) => x.ok).length
  const mmss = String(Math.floor(m.secs / 60)).padStart(2, '0') + ':' + String(m.secs % 60).padStart(2, '0')
  const stats: [string | number, string, string][] = [
    [okN + '/' + rv.res.length, 'متطلبات', okN === rv.res.length ? 'good' : ''],
    [w.asked.length + '/' + t.questions.length, 'أسئلة سألتها', ''],
    [w.nodes.length, 'components', ''],
    [mmss, 'الوقت', ''],
    [m.helps, 'مساعدة يحيى', m.helps ? 'warn' : 'good'],
  ]

  return (
    <div className={'bx-overlay gr-ov' + (still ? ' still' : '')} data-testid="build-review" data-stars={rv.stars}>
      {win && (
        <div className="gr-conf">
          {confetti.map((c, i) => (
            <i key={i} style={{ left: c.left + '%', animationDelay: c.delay + 's', animationDuration: c.dur + 's', background: c.color, transform: `rotate(${c.rot}deg)` }} />
          ))}
        </div>
      )}
      <div className={'bx-panel gr ' + (win ? 'win' : 'lose')} role="dialog" aria-label="Review من يحيى">
        <div className="gr-top">
          <span className="gr-stamp">{win ? (m.firstShip ? 'SHIPPED' : 'UPDATED') : 'CHANGES REQUESTED'}</span>
          <span className="gr-fig"><Yehia pose={rv.stars === 3 ? 'cheer' : win ? 'thumbs_up' : 'shrug'} h={190} /></span>
          <div className="gr-h">
            <span className="bx-key">Review من يحيى · {t.title}</span>
            <h2>{VERDICT[rv.stars]}</h2>
            <div className="gr-stars">
              {t.starRules.map((s, i) => (
                <div key={i} className={'gr-star' + (i < rv.stars ? ' on' : '')} style={{ animationDelay: 0.5 + i * 0.45 + 's' }}>
                  <i />
                  <small>{s.label}</small>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="gr-xp">
          <span className="gr-plus">+<b data-testid="build-review-xp">{count}</b> XP</span>
          <div className="gr-lv">
            <div className="gr-lvt">
              <b>مستوى {L1.n} · {L1.name}</b>
              {up && <span className="bx-chip new gr-up">Level up!</span>}
              <small className="mono">{L1.in}/{XP_PER_LEVEL}</small>
            </div>
            <span className="bx-bar gr-bar">
              <i style={{ '--from': (up ? 0 : (L0.in / XP_PER_LEVEL) * 100) + '%', '--to': (L1.in / XP_PER_LEVEL) * 100 + '%' } as React.CSSProperties} />
            </span>
          </div>
        </div>
        <div className="gr-stats">
          {stats.map(([v, k, cls]) => (
            <div key={k} className={'gr-stat ' + cls}>
              <b className="mono">{v}</b>
              <small>{k}</small>
            </div>
          ))}
        </div>
        {m.earned.length > 0 && (
          <div className="gr-badges">
            <span className="bx-lbl">Badges</span>
            <div>
              {m.earned.map((b, i) => (
                <div key={b} className={'gr-badge' + (m.fresh.includes(b) ? ' fresh' : '')} style={{ animationDelay: 2 + i * 0.25 + 's' }}>
                  <span className="gb-ic"><Icon name={BADGES[b].icon} size={20} /></span>
                  <span>
                    <b>{BADGES[b].name}</b>
                    <small>{BADGES[b].desc}</small>
                  </span>
                  {m.fresh.includes(b) && <em>جديد</em>}
                </div>
              ))}
            </div>
          </div>
        )}
        <details className="gr-notes" open={!win}>
          <summary>تعليقات يحيى على التصميم ({rv.res.length})</summary>
          <div className="bx-rv-list">
            {rv.res.map((x) => (
              <div key={x.id} className={'bx-rv ' + (x.ok ? 'ok' : 'no')}>
                <span className="ck">{x.ok ? '✓' : '✗'}</span>
                <span>
                  <b>
                    {x.label}
                    {x.hidden && !x.asked && <span className="bx-chip sm">متطلب مخفي</span>}
                  </b>
                  <Html className="say" text={x.note} />
                </span>
              </div>
            ))}
          </div>
        </details>
        <div className="gr-acts">
          <button className="bx-btn" onClick={onFix} data-testid="build-review-fix">
            <Icon name="edit" size={15} />
            {win ? 'حسّنه' : 'ارجع عدّل'}
          </button>
          <button className="bx-btn" onClick={onBoard} data-testid="build-review-board">
            <Icon name="grid" size={15} />
            للبورد
          </button>
          {win && next && (
            <button className="bx-btn go big" onClick={() => onNext(next.id)} data-testid="build-review-next">
              التاسك اللي بعدها: {next.title} ←
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
