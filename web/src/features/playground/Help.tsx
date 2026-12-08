/*
 * The Help tab of the Playground drawer (ported from drawHelp in legacy/js/playground.js).
 * The «جولة سريعة» page tour needs the legacy guide (SD.guide); it comes back when the guide is ported.
 */
import type { ReactNode } from 'react'
import { Icon } from '@/features/board/Icon'

const Step = ({ n, children }: { n: number; children: ReactNode }) => (
  <div className="help-step">
    <span className="n latin">{n}</span>
    <span>{children}</span>
  </div>
)

export function Help({ onKeys }: { onKeys: () => void }) {
  return (
    <>
      <Step n={1}>
        اسحب components من <b>Components</b> وسيبها على البورد، أو افتح <b>Use case</b> جاهزة.
      </Step>
      <Step n={2}>وصّل: اختار أداة التوصيل (C) ودوس على component وبعدين على التاني.</Step>
      <Step n={3}>
        اختار الحمل من الشريط اللي تحت ودوس <b>شغّل الـ traffic</b>.
      </Step>
      <Step n={4}>الأرقام الحمرا والصفرا على الـ components مشاكل. دوس عليها تعرف السبب.</Step>
      <div className="help-acts">
        <button className="yt-btn sm" data-testid="pg-help-keys" onClick={onKeys}>
          <Icon name="keyboard" size={15} />
          الاختصارات
        </button>
      </div>
    </>
  )
}
