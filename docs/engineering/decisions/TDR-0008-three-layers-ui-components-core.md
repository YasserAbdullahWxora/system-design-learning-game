# TDR-0008: تلات طبقات: UI، components، وbusiness logic في `core/` لوحده

Status: accepted        Date: 2026-12-15
Task: T-095        Decided by: Yasser

## السياق
[TDR-0002](TDR-0002-framework-free-core.md) خلّى المنطق في `core/` من غير framework، لكن القاعدة كانت مكتوبة كجملة واحدة. الـ agents محتاجين قاعدة واضحة تقول إيه يروح فين، وإيه ممنوع، قبل أي task أو implementation.

## القرار
الكود في `web/` ثلاث طبقات: **UI (screens)** و**components** و**business logic (`core/`)**. المنطق كله في `core/` منفصل تمامًا (من غير React ولا DOM ولا storage مباشر)، والـ UI والـ components مبتحطش قواعد. الاعتماد في اتجاه واحد: UI ← components، UI/stores ← `core/`، و`core/` مبتعتمدش على حاجة. التفاصيل والـ checklist في [architecture.md](../architecture.md).

## البدايل
- **المنطق جوه الـ components/hooks:** أسرع في الأول، لكن الاختبار محتاج render، والمنطق بيتكرر ويتلخبط مع الـ UI.
- **Feature folders بكل حاجة جواها (منطق + UI):** بتصعّب مشاركة المنطق (export، share، لاحقًا CLI/AI-builder) وتخلّي الـ tests تحتاج الـ UI.

## النتايج
- **بنكسب:** unit tests سريعة من غير browser، المنطق قابل لإعادة الاستخدام، والـ UI بتتغيّر من غير ما الأرقام تتأثر.
- **بنتحمّل:** كل ميزة بتتقسم لجزء `core/` وجزء UI، وده شغل زيادة بسيط؛ و`BoardController.ts` الكبير فيه دين تقني (ما بنضيفش فيه قواعد).
- **بتتفرض بـ:** `AGENTS.md` و`.cursor/rules` (مؤشر لـ AGENTS.md) والـ skills `plan-new-feature` و`implement-task`، وcode review.

## المراجع
[architecture.md](../architecture.md) · [TDR-0002](TDR-0002-framework-free-core.md)
