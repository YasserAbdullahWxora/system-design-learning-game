# T-091: اختبار على 3 مستخدمين حقيقيين

| Field | Value |
|---|---|
| Task | T-091 |
| Status | To Do |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | Measure |
| Type | Measure |
| PR | - (commit مباشر على main) |
| Summary | الـ UAT كان tester واحد (agent). نقيس على 3 ناس جداد من غير شرح. |
| Created | 2026-12-15 |
| Last updated | 2026-12-15 |

PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md) · Notion: https://app.notion.com/p/43753313d7b1818a8e17dd056620cdb4

## What / Why / How
**What:** الـ UAT كان tester واحد (agent). الـ agent مش بديل لمستخدم.

**Why:** بيقرر هل التوصيل بـ drag واحد يستاهل (P0.1 «out of scope»).

**How:**
- 3 ناس جداد من غير شرح. نقيس: وقت أول node، وقت أول edge، هل لقوا الـ presentation، وأين وقفوا.

Files:
- `docs/uat-*.md`

## Acceptance criteria
- [ ] [manual] **B** تقرير بالأرقام الأربعة لكل مستخدم

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## Scope
**In scope:** الجلسات + التقرير
**Out of scope:** —

## Edge cases
- مستخدم بيتكلم إنجليزي
- من غير خلفية system design
- trackpad بدل ماوس

## Open questions
- نجيب مين، وإزاي بنسجّل؟ (يحسمها Yasser)

## Competitors
| Tool | Has it? | How | Source + date |
|---|---|---|---|
| PaperDraw | unknown | n/a | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | - |

## Compatibility
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG ([AGENTS.md](../../../../AGENTS.md)).

## Risks
محتاج ناس: قرار Yasser.

## Test plan
e2e في `e2e/specs/uat-*.spec.ts`، وunit في `web/test/`، وإعادة الـ UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة.**

## Review after a month
(بيتملى بعد 30 يوم من الـ Shipped: الـ outcome الفعلي، هل المقياس اتحرك، وهل نحتاج task تانية.)
- Review date: -
- Outcome: -

`mockups/` (POC وmock-ups) و`notes/` جنب الملف ده لو احتجتهم.
