/*
 * The Use cases tab of the Playground drawer: «بورد فاضية» and the gallery of templates (B7: search, and filters by size,
 * level and pattern). The selected row expands with its description, notes, brief (B2: functional / non-functional,
 * scale, read / write), and what the design has to meet (core/requirements.ts; the side panel checks them while traffic
 * runs). «احفظ البورد كـ template» (B5) turns the board into a template of the student's own, with the requirements
 * they pick; their templates sit in the same list and can be deleted.
 */
import { useState } from 'react'
import {
  KINDS, LEVEL_IDS, PATTERNS, SIZES, briefNumbers, filterTemplates, patternLabel, requirementChoices, requirementLabel, siblingsOf, sizeLabel, templateSize,
  type KindId, type PatternId, type Requirement, type SizeId, type Template,
} from '@/core'
import { Icon } from '@/features/board/Icon'

const LEVEL_CLS: Record<string, string> = { 'سهل': 'green', 'متوسط': 'yellow', 'صعب': 'red' }

export interface SaveTemplateInput {
  title: string
  level: string
  pattern: PatternId
  desc: string
  requirements: Requirement[]
}

type Props = {
  /** id of the use case on the board (null = the student's own design) */
  current: string | null
  /** shipped templates, then the student's */
  templates: Template[]
  /** the requirements the board is judged by now (the save form starts from these) */
  boardRequirements: Requirement[]
  /** the board has something drawn besides the user */
  canSave: boolean
  onLoad: (t: Template) => void
  onBlank: () => void
  onSave: (input: SaveTemplateInput) => void
  onDelete: (id: string) => void
}

export function UseCases({ current, templates, boardRequirements, canSave, onLoad, onBlank, onSave, onDelete }: Props) {
  const [q, setQ] = useState('')
  const [size, setSize] = useState<SizeId | ''>('')
  const [level, setLevel] = useState('')
  const [pattern, setPattern] = useState<PatternId | ''>('')
  const [kind, setKind] = useState<KindId | ''>('')
  const [saving, setSaving] = useState(false)
  const shown = filterTemplates(templates, { q, size, level, pattern, kind })
  const filtered = !!(q || size || level || pattern || kind)
  const reset = () => {
    setQ('')
    setSize('')
    setLevel('')
    setPattern('')
    setKind('')
  }

  return (
    <>
      <p className="lib-sub">تصميمات حقيقية جاهزة. افتح واحدة، شغّل عليها الـ traffic، واشرح أو عدّل براحتك.</p>
      <div className="tpl-filters">
        <input className="tpl-search" data-testid="pg-tpl-search" type="search" placeholder="دوّر: شات، دفع، بحث…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="tpl-selects">
          <select data-testid="pg-tpl-size" aria-label="الحجم" value={size} onChange={(e) => setSize(e.target.value as SizeId | '')}>
            <option value="">كل الأحجام</option>
            {SIZES.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
          <select data-testid="pg-tpl-level" aria-label="المستوى" value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="">كل المستويات</option>
            {LEVEL_IDS.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
          <select data-testid="pg-tpl-pattern" aria-label="نوع الـ pattern" value={pattern} onChange={(e) => setPattern(e.target.value as PatternId | '')}>
            <option value="">كل الأنواع</option>
            {PATTERNS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
          <select data-testid="pg-tpl-kind" aria-label="النوع" value={kind} onChange={(e) => setKind(e.target.value as KindId | '')}>
            <option value="">كل النماذج</option>
            {KINDS.map((k) => (
              <option key={k.id} value={k.id}>{k.label}</option>
            ))}
          </select>
        </div>
        {filtered && (
          <small className="tpl-count">
            <span data-testid="pg-tpl-count">{shown.length}</span> من {templates.length}{' '}
            <button className="tpl-link" onClick={reset} data-testid="pg-tpl-reset">امسح الفلاتر</button>
          </small>
        )}
      </div>
      <button className="uc-row blank" data-testid="pg-usecase" data-id="" onClick={onBlank}>
        <Icon name="plus" size={18} />
        <span>
          <b>بورد فاضية</b>
          <small>ابدأ من الصفر</small>
        </span>
      </button>
      {shown.map((u) => {
        const on = u.id === current
        const go = () => !on && onLoad(u)
        const nums = on ? briefNumbers(u) : null
        return (
          <div
            key={u.id}
            className={'uc-row' + (on ? ' on' : '')}
            data-testid="pg-usecase"
            data-id={u.id}
            role="button"
            tabIndex={0}
            onClick={go}
            onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && go()}
          >
            <span className="uc-ic">
              <Icon name="layers" size={18} />
            </span>
            <span className="uc-txt">
              <b>{u.title}</b>
              <small className="latin">{u.en || patternLabel(u.pattern)}</small>
            </span>
            <span className={'badge ' + LEVEL_CLS[u.level]}>{u.level}</span>
            <span className="uc-tags">
              <span className="tpl-tag" data-testid="pg-usecase-size">{sizeLabel(templateSize(u))}</span>
              <span className="tpl-tag" data-testid="pg-usecase-pattern">{patternLabel(u.pattern)}</span>
              {u.kind === 'incident' && <span className="tpl-tag" data-testid="pg-usecase-kind">Incident</span>}
              {u.kind === 'solution' && <span className="tpl-tag" data-testid="pg-usecase-kind">{u.variant}</span>}
              {u.custom && <span className="tpl-tag mine">بتاعي</span>}
            </span>
            {on && nums && (
              <div className="uc-more">
                {u.desc}
                {u.kind === 'incident' && (
                  <div className="uc-brief" data-testid="pg-incident">
                    <b className="uc-req-h">الحكاية</b>
                    <small data-testid="pg-incident-story">{u.story}</small>
                    <small data-testid="pg-incident-source">{u.source}</small>
                  </div>
                )}
                {siblingsOf(u, templates).length > 0 && (
                  <div className="uc-brief" data-testid="pg-solutions">
                    <b className="uc-req-h">حلول لنفس الـ use case</b>
                    <small>افتح واحد، ثبّت نتيجته من «قبل وبعد»، وافتح التاني وقارن.</small>
                    {siblingsOf(u, templates).map((s) => (
                      <button
                        key={s.id}
                        className={'tpl-link' + (s.id === u.id ? ' on' : '')}
                        data-testid="pg-solution"
                        data-id={s.id}
                        disabled={s.id === u.id}
                        onClick={(ev) => {
                          ev.stopPropagation()
                          onLoad(s)
                        }}
                      >
                        {s.variant ?? 'الأصلي'}
                      </button>
                    ))}
                  </div>
                )}
                {u.points.length > 0 && (
                  <ul>
                    {u.points.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                )}
                <div className="uc-brief" data-testid="pg-usecase-brief">
                  <b className="uc-req-h">الـ Brief</b>
                  {u.brief.functional.length > 0 && (
                    <>
                      <small>Functional: بيعمل إيه</small>
                      <ul>
                        {u.brief.functional.map((p) => (
                          <li key={p}>{p}</li>
                        ))}
                      </ul>
                    </>
                  )}
                  {u.brief.nonFunctional.length > 0 && (
                    <>
                      <small>Non-functional: لازم يبقى عامل إزاي</small>
                      <ul>
                        {u.brief.nonFunctional.map((p) => (
                          <li key={p}>{p}</li>
                        ))}
                      </ul>
                    </>
                  )}
                  <small>
                    Scale: <bdi data-testid="pg-usecase-scale">{nums.scale}</bdi>
                  </small>
                  <small>
                    Read / write: <bdi className="latin" data-testid="pg-usecase-rw">{nums.readWrite}</bdi>
                  </small>
                </div>
                <b className="uc-req-h">المطلوب منك</b>
                <ul className="uc-reqs" data-testid="pg-usecase-requirements">
                  {u.requirements.map((r) => (
                    <li key={r.kind}>{requirementLabel(r)}</li>
                  ))}
                </ul>
                {u.custom && (
                  <button
                    className="tpl-link del"
                    data-testid="pg-tpl-delete"
                    onClick={(e) => {
                      e.stopPropagation()
                      onDelete(u.id)
                    }}
                  >
                    امسح الـ template ده
                  </button>
                )}
              </div>
            )}
          </div>
        )
      })}
      {shown.length === 0 && <p className="lib-sub" data-testid="pg-tpl-empty">مفيش template بالمواصفات دي.</p>}
      {saving ? (
        <SaveForm requirements={boardRequirements} onCancel={() => setSaving(false)} onSave={(i) => { onSave(i); setSaving(false) }} />
      ) : (
        <button className="uc-row blank tpl-save" data-testid="pg-tpl-save" disabled={!canSave} title={canSave ? undefined : 'ارسم تصميم الأول'} onClick={() => setSaving(true)}>
          <Icon name="plus" size={18} />
          <span>
            <b>احفظ البورد كـ template</b>
            <small>بالـ requirements اللي تختارها</small>
          </span>
        </button>
      )}
    </>
  )
}

function SaveForm({ requirements, onCancel, onSave }: { requirements: Requirement[]; onCancel: () => void; onSave: (i: SaveTemplateInput) => void }) {
  const [title, setTitle] = useState('')
  const [level, setLevel] = useState('متوسط')
  const [pattern, setPattern] = useState<PatternId>('simple')
  const [desc, setDesc] = useState('')
  const [choices, setChoices] = useState(() => requirementChoices(requirements))
  const picked = choices.filter((c) => c.on).map((c) => c.req)
  const submit = () => onSave({ title: title.trim(), level, pattern, desc, requirements: picked })
  return (
    <form
      className="tpl-form"
      data-testid="pg-tpl-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (title.trim()) submit()
      }}
    >
      <b>احفظ البورد كـ template</b>
      <label>
        الاسم
        <input data-testid="pg-tpl-name" value={title} maxLength={60} autoFocus onChange={(e) => setTitle(e.target.value)} placeholder="مثلا: متجري" />
      </label>
      <div className="tpl-selects">
        <select aria-label="المستوى" data-testid="pg-tpl-form-level" value={level} onChange={(e) => setLevel(e.target.value)}>
          {LEVEL_IDS.map((l) => (
            <option key={l} value={l}>{l}</option>
          ))}
        </select>
        <select aria-label="نوع الـ pattern" data-testid="pg-tpl-form-pattern" value={pattern} onChange={(e) => setPattern(e.target.value as PatternId)}>
          {PATTERNS.map((p) => (
            <option key={p.id} value={p.id}>{p.label}</option>
          ))}
        </select>
      </div>
      <label>
        وصف قصير (اختياري)
        <input data-testid="pg-tpl-desc" value={desc} maxLength={160} onChange={(e) => setDesc(e.target.value)} />
      </label>
      <fieldset>
        <legend>المطلوب من التصميم ده</legend>
        {choices.map((c, i) => (
          <label key={c.req.kind} className="tpl-req">
            <input
              type="checkbox"
              data-testid="pg-tpl-req"
              data-kind={c.req.kind}
              checked={c.on}
              onChange={(e) => setChoices((cs) => cs.map((x, j) => (j === i ? { ...x, on: e.target.checked } : x)))}
            />
            <span>{requirementLabel(c.req)}</span>
          </label>
        ))}
      </fieldset>
      <small>الرسمة، الحمل، وأرقام «تقدير» بتتحفظ زي ما هي دلوقتي.</small>
      <div className="tpl-actions">
        <button type="submit" className="tpl-go" data-testid="pg-tpl-confirm" disabled={!title.trim() || picked.length === 0}>احفظ</button>
        <button type="button" className="tpl-link" onClick={onCancel}>إلغاء</button>
      </div>
    </form>
  )
}
