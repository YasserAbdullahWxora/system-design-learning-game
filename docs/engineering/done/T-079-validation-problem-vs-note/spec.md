# T-079: Validation: الفرق بين «مشكلة» و«ملاحظة»

| Field | Value |
|---|---|
| Task | T-079 |
| Status | Shipped |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | P1 |
| Type | Fix |
| PR | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/53 |
| Summary | CDN وCache بيطلعوا «مالوش مخرج» كمشكلة وهما leaf طبيعي. نفرّق بين تحذير وملاحظة. |
| Created | 2026-12-15 |
| Last updated | 2026-12-15 |

PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md) · Notion: https://app.notion.com/p/43753313d7b181ccaf7ef89c8dd84ed5

## What / Why / How
**What:** «Cache مالوش مخرج» و«CDN مالوش مخرج» ظهروا كـ **مشاكل** رغم إن CDN وCache ممكن يكونوا leaf عادي. Cache فضل بتحذير طول الوقت (friction #4).

**Why:** تحذير كاذب بيعلّم المستخدم يتجاهل الـ validation كله، فيفوّت المشاكل الحقيقية.

**How:**
- في `no-exit`: CDN من غير مخرج = **ملاحظة** (info) مش تحذير.
- Cache من غير DB وراه **يفضل تحذير**، لأن الـ engine فعلًا بيعتبره dead-end (`cache-miss-dead-end`).
- الرسالة تقول **ليه**.
- لازم نظام مستويين واضح: «مشكلة» (بتمنع/تحذّر) و«ملاحظة» (معلومة).

Files:
- `web/src/core/validate.ts` (سطور ~85-95، `no-exit`)
- `واجهة` قايمة الـ validation (فوق زرار التشغيل)

## Acceptance criteria
- [x] [unit] **B** CDN من غير مخرج = info مش warn
- [x] [unit] **B** Cache من غير DB = warn
- [x] [unit] كل رسالة فيها سبب
- [x] [e2e] الـ info مش بيمنع تشغيل ولا بيتعدّ في «مشاكل»
- [x] [unit] مفيش تغيير في باقي قواعد `validate.ts`

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## Scope
**In scope:** مستوى info جديد، قواعد CDN وCache، نص السبب
**Out of scope:** validation على نوع الـ connection (زي PaperDraw): تاسك لاحقة

## Edge cases
- Cache موصّل بـ Replica بس
- CDN موصّل بـ Object Storage
- كارت «رسم بس»
- Queue من غير Worker يفضل مشكلة

## Open questions
- الملاحظات الكتير: نطويها بعدد؟ Assumed: آه، قسم «ملاحظات (n)» مطوي دايمًا (2026-12-15). Yasser يغيّره لو عايز غير كده.

## Competitors
| Tool | Has it? | How | Source + date |
|---|---|---|---|
| PaperDraw | جزئي/مختلف | pre-flight بدرجة (F 40/100) وبيوقف التشغيل لو في error؛ رسائله مفصّلة عن نوع الـ connection (verified، UAT 2026-12-15). أدق منا تقنيًا. | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | - |

## Compatibility
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG ([AGENTS.md](../../../../AGENTS.md)).

## Risks
ملاحظات كتير بتتحول لضوضاء: نعرضها مطوية.

## Test plan
e2e في `e2e/specs/uat-*.spec.ts`، وunit في `web/test/`، وإعادة الـ UAT في [T-092](../../v1/T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة.**

## Review after a month
(بيتملى بعد 30 يوم من الـ Shipped: الـ outcome الفعلي، هل المقياس اتحرك، وهل نحتاج task تانية.)
- Review date: 2027-01-14
- Outcome: -

`mockups/` (POC وmock-ups) و`notes/` جنب الملف ده لو احتجتهم.
