# T-084: toast بعد التصدير

| Field | Value |
|---|---|
| Task | T-084 |
| Status | Shipped |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | P2 |
| Type | Fix |
| PR | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/61 |
| Summary | بعد التصدير مفيش feedback. toast باسم الملف لـ PNG وSVG وPDF. |
| Created | 2026-12-15 |
| Last updated | 2026-12-15 |

PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md) · Notion: https://app.notion.com/p/43753313d7b181e29950daf50fbdd4be

## What / Why / How
**What:** بعد ضغط PNG ما فيش أي feedback ظاهر، فمش واضح إن الملف نزل (friction #9).

**Why:** المستخدم مش متأكد إن الـ export اشتغل.

**How:**
- toast «اتنزّل بورد-2.png» بعد PNG وSVG وPDF.

Files:
- `web/src/features/playground/FileBar.tsx`
- `web/src/features/board/exportImage.ts`

## Acceptance criteria
- [x] [e2e] **B** toast بيظهر وفيه اسم الملف لكل صيغة
- [x] [e2e] الـ download event بيحصل (T-089)

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## Scope
**In scope:** toast باسم الملف
**Out of scope:** اختيار مكان الحفظ

## Edge cases
- popup/download blocker
- اسم ملف عربي
- فشل التصدير (toast خطأ)
- بورد كبيرة بتتأخر

## Open questions
- الـ toast فيه زرار «افتح»؟ Decided: لأ (2026-12-15). Assumed: toast الخطأ كمان بيسمّي الملف.

## Competitors
| Tool | Has it? | How | Source + date |
|---|---|---|---|
| PaperDraw | جزئي/مختلف | PNG: ما فيش toast ولا ملف ظاهر (verified). | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | - |

## Compatibility
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG ([AGENTS.md](../../../../AGENTS.md)).

## Risks
n/a

## Test plan
e2e في `e2e/specs/uat-*.spec.ts`، وunit في `web/test/`، وإعادة الـ UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة.**

## Review after a month
(بيتملى بعد 30 يوم من الـ Shipped: الـ outcome الفعلي، هل المقياس اتحرك، وهل نحتاج task تانية.)
- Review date: 2027-01-14
- Outcome: -

`mockups/` (POC وmock-ups) و`notes/` جنب الملف ده لو احتجتهم.
