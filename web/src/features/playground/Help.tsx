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

/** C7: what the simulation does and does not know. It is a model (arithmetic on the flow), not a benchmark. */
const COMPUTES = [
  'مسار كل طلب: قراءة وكتابة وملفات ورفع، وكل وصلة بتحدد النوع اللي بتشيله.',
  'حمل كل component بالـ req/s، ومليان قد إيه من طاقته (الـ instances × الـ capacity).',
  'الـ Cache والـ CDN بيرجّعوا نسبة ثابتة من الطلبات (الـ hit rate اللي انت حاططها).',
  'الـ latency والـ p95 بمعادلة طوابير: كل خطوة بتبطّأ كل ما اقتربت من 100%.',
  'اللي فوق طاقته بيرفض جزء من الطلبات، فنسبة النجاح بتنزل.',
  'الـ SPOF: بنوقّع كل component لوحده ونشوف الموقع بيقف ولا لأ. والـ Chaos بيوقّع الأكتر ضغط.',
  'الـ breaking point: بنزوّد الحمل لحد ما النجاح ينزل تحت 95%.',
  'الـ Downtime: الطلبات اللي بتفشل بتتحسب وقت واقع في شهر كامل.',
]
const SKIPPED = [
  'سرعة الشبكة الحقيقية، والـ timeouts، والـ retries.',
  'داخل الـ Database: الـ indexes والـ locks والـ sharding والـ replication lag.',
  'الـ Cache invalidation وإن الداتا القديمة ترجع (بنحذّرك بس).',
  'الـ autoscaling والـ cold starts: عدد الـ instances اللي انت اخترته هو اللي شغال.',
  'الأمان، والـ consistency بين المناطق، وأعطال الـ regions كلها.',
  'تكلفة حقيقية: الأسعار تقريبية للتوضيح، مش عرض سعر.',
]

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
      <details className="help-model" data-testid="pg-help-model">
        <summary>الـ simulation بتحسب إيه ومبتحسبش إيه</summary>
        <p>
          ده <b>model</b> مش benchmark: حساب على الطلبات اللي بتعدّي على التصميم، مش تشغيل سيستم حقيقي. استخدمه تقارن بين تصميمين، مش تتوقع رقم الإنتاج بالظبط.
        </p>
        <h6>بتحسب</h6>
        <ul data-testid="pg-help-computes">
          {COMPUTES.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <h6>مبتحسبش</h6>
        <ul data-testid="pg-help-skipped">
          {SKIPPED.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </details>
      <div className="help-acts">
        <button className="yt-btn sm" data-testid="pg-help-keys" onClick={onKeys}>
          <Icon name="keyboard" size={15} />
          الاختصارات
        </button>
      </div>
    </>
  )
}
