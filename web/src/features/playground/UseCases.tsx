/*
 * The Use cases tab of the Playground drawer: «بورد فاضية» and the prebuilt designs.
 * Ported from drawUcs in legacy/js/playground.js. The selected row expands with its description, notes, and what
 * the design has to meet (core/requirements.ts; the side panel checks them while traffic runs).
 */
import { USECASES, requirementLabel, requirementsFor, type UseCase } from '@/core'
import { Icon } from '@/features/board/Icon'

const LEVEL_CLS: Record<string, string> = { 'سهل': 'green', 'متوسط': 'yellow', 'صعب': 'red' }

type Props = {
  /** id of the use case on the board (null = the student's own design) */
  current: string | null
  onLoad: (uc: UseCase) => void
  onBlank: () => void
}

export function UseCases({ current, onLoad, onBlank }: Props) {
  return (
    <>
      <p className="lib-sub">تصميمات حقيقية جاهزة. افتح واحدة، شغّل عليها الـ traffic، واشرح أو عدّل براحتك.</p>
      <button className="uc-row blank" data-testid="pg-usecase" data-id="" onClick={onBlank}>
        <Icon name="plus" size={18} />
        <span>
          <b>بورد فاضية</b>
          <small>ابدأ من الصفر</small>
        </span>
      </button>
      {USECASES.map((u) => {
        const on = u.id === current
        const go = () => !on && onLoad(u)
        return (
          <div
            key={u.id}
            className={'uc-row' + (on ? ' on' : '')}
            data-testid="pg-usecase"
            data-id={u.id}
            role="button"
            tabIndex={0}
            onClick={go}
            onKeyDown={(e) => e.key === 'Enter' && go()}
          >
            <span className="uc-ic">
              <Icon name="layers" size={18} />
            </span>
            <span className="uc-txt">
              <b>{u.title}</b>
              <small className="latin">{u.en}</small>
            </span>
            <span className={'badge ' + LEVEL_CLS[u.level]}>{u.level}</span>
            {on && (
              <div className="uc-more">
                {u.desc}
                <ul>
                  {u.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
                <b className="uc-req-h">المطلوب منك</b>
                <ul className="uc-reqs" data-testid="pg-usecase-requirements">
                  {requirementsFor(u.id).map((r) => (
                    <li key={r.kind}>{requirementLabel(r)}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )
      })}
    </>
  )
}
