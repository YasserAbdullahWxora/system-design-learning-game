/*
 * Create or edit a custom component (React migration step 5), ported from customModal() in legacy/js/playground.js.
 * Categories are fixed (CATS); a custom component behaves like one of its category's types in the engine:
 * a basic one, or one from the Advanced block (R3: «بيتصرف زي إيه؟»).
 */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { CATS, basesOf, type BaseType, type CustomComponent } from '@/core'
import { Icon } from '@/features/board/Icon'
import { registry } from '@/features/board/registry'

/** The capacity a new component starts with: its base's (a Scheduler has no limit, so the form's top). */
const capOf = (b: string) => (Number.isFinite(registry.comp[b].cap) ? registry.comp[b].cap : 100000)

const CAT_VAR: Record<string, string> = { edge: '--accent', compute: '--primary', data: '--foreground', async: '--success' }

type Props = {
  /** the component to edit; null creates a new one */
  existing: CustomComponent | null
  /** the name to start with (the search text, from «اعمله؟») */
  presetName?: string
  onSave: (c: CustomComponent) => void
  onClose: () => void
}

export function CustomComponentModal({ existing, presetName, onSave, onClose }: Props) {
  const comp = registry.comp
  const [label, setLabel] = useState(existing ? existing.label : presetName || '')
  const [catId, setCatId] = useState(existing ? existing.catId : CATS[0].id)
  const [base, setBase] = useState<BaseType>(existing ? existing.base : CATS[0].bases[0])
  // capacity and cost reset to the base type's when the base changes
  const [cap, setCap] = useState(String(existing ? existing.cap : capOf(base)))
  const [cost, setCost] = useState(String(existing ? existing.cost : comp[base].cost))
  const [desc, setDesc] = useState(existing?.desc || '')
  const name = useRef<HTMLInputElement>(null)
  const cat = CATS.find((k) => k.id === catId)!
  const bases = basesOf(cat)

  useEffect(() => {
    const t = setTimeout(() => name.current?.focus(), 50)
    return () => clearTimeout(t)
  }, [])

  const pickBase = (b: BaseType) => {
    setBase(b)
    setCap(String(capOf(b)))
    setCost(String(comp[b].cost))
  }
  const pickCat = (id: typeof catId) => {
    setCatId(id)
    const k = CATS.find((x) => x.id === id)!
    if (!basesOf(k).includes(base)) pickBase(k.bases[0])
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const l = label.trim()
    if (!l) return
    onSave({
      ...(existing || {}),
      label: l,
      catId,
      base,
      cap: Math.max(1, Math.min(100000, Math.round(+cap || capOf(base)))),
      cost: Math.max(0, Math.min(10000, Math.round(+cost || 0))),
      desc: desc.trim(),
    })
  }

  // like the legacy modal, the overlay sits on <body>, above the full-screen Playground
  return createPortal(
    <div
      className="overlay"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div className="modal">
        <h2>
          <Icon name={existing ? 'edit' : 'plus'} size={28} />
          {existing ? 'تعديل الـ component' : 'Component جديد'}
        </h2>
        <p className="cc-help">اختار اسم وcategory. الـ categories ثابتة، وكل component بيتصرف في الـ simulation زي نوع من أنواع الـ category بتاعته.</p>
        <form className="cc-form" data-testid="pg-custom-form" onSubmit={submit}>
          <label>
            الاسم
            <input ref={name} id="cc-name" maxLength={24} required placeholder="مثلا: Kafka، Elasticsearch، Auth Service" value={label} onChange={(e) => setLabel(e.target.value)} />
          </label>
          <div>
            <b style={{ fontSize: '.9rem' }}>الـ Category</b>
            <div className="cc-cats" style={{ marginTop: '.25rem' }}>
              {CATS.map((k) => (
                <button type="button" key={k.id} data-k={k.id} className={k.id === catId ? 'on' : ''} onClick={() => pickCat(k.id)}>
                  <span style={{ width: 12, height: 12, border: '2px solid #000', flex: 'none', background: `hsl(var(${CAT_VAR[k.cat]}))` }} />
                  <span>
                    {k.label}
                    <small>{k.ar}</small>
                  </span>
                </button>
              ))}
            </div>
          </div>
          {bases.length > 1 && (
            <label>
              بيتصرف زي إيه؟
              <select id="cc-base" data-testid="cc-base" value={base} onChange={(e) => pickBase(e.target.value as BaseType)}>
                {bases.map((b) => (
                  <option key={b} value={b}>
                    {comp[b].label}
                  </option>
                ))}
              </select>
              <small className="cc-base-desc">{comp[base].desc}</small>
            </label>
          )}
          <div className="two">
            <label>
              السعة (طلب/ثانية)
              <input id="cc-cap" type="number" min={1} max={100000} required value={cap} onChange={(e) => setCap(e.target.value)} />
            </label>
            <label>
              التكلفة ($)
              <input id="cc-cost" type="number" min={0} max={10000} required value={cost} onChange={(e) => setCost(e.target.value)} />
            </label>
          </div>
          <label>
            وصف (اختياري)
            <textarea id="cc-desc" rows={2} maxLength={160} placeholder="بيعمل إيه؟" value={desc} onChange={(e) => setDesc(e.target.value)} />
          </label>
          <div className="modal-actions">
            <button type="button" className="yt-btn" onClick={onClose}>
              إلغاء
            </button>
            <button type="submit" className="yt-btn primary">
              <Icon name="check" size={16} />
              {existing ? 'حفظ' : 'ضيف للـ Components'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  )
}
