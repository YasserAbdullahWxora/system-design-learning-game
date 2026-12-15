# T-092: إعادة الـ UAT ومقارنة الأرقام

| Field | Value |
|---|---|
| Task | T-092 |
| Status | To Do |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | Measure |
| Type | Measure |
| PR | - (commit مباشر على main) |
| Summary | نعيد الـ UAT على نفس السيناريو (chat، 16 node) ونقارن، ونتحقق من T-074..T-076. |
| Created | 2026-12-15 |
| Last updated | 2026-12-15 |

PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md) · Notion: https://app.notion.com/p/43753313d7b1817382ddcf5850197ab3

## What / Why / How
**What:** محتاجين نعرف هل الإصلاحات حرّكت الأرقام، وهل T-074/T-075/T-076 اللي اتبنت بتحقق معايير القبول بتاعتها.

**Why:** بدونها «خلصنا» مجرد إحساس.

**How:**
- شغّل `uat-test` skill على نفس السيناريو (chat، 16 node).
- قارن بأرقام [uat-interview-comparison.md](../../../uat-interview-comparison.md).

Files:
- `.claude/skills/uat-test/SKILL.md`
- `docs/uat-*.md`

## Acceptance criteria
- [ ] [UAT] **B** 16 node متوصّل في أقل من 2 دقيقة
- [ ] [UAT] **B** 0 edges ضايعة
- [ ] [UAT] **B** كل slide fit
- [ ] [UAT] صفحة الـ scorecard محدّثة

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## Scope
**In scope:** تشغيل ومقارنة
**Out of scope:** —

## Edge cases
- بورد الاختبار القديمة
- نفس الجهاز والـ viewport
- pane hidden

## Open questions
- نقارن بـ PaperDraw تاني؟ مقترح: بأرقامنا القديمة بس (PaperDraw اتغيّر). (يحسمها Yasser)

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
يعتمد على إنهاء P0 وP1.

## Test plan
e2e في `e2e/specs/uat-*.spec.ts`، وunit في `web/test/`، وإعادة الـ UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة.**

## Review after a month
(بيتملى بعد 30 يوم من الـ Shipped: الـ outcome الفعلي، هل المقياس اتحرك، وهل نحتاج task تانية.)
- Review date: -
- Outcome: -

`mockups/` (POC وmock-ups) و`notes/` جنب الملف ده لو احتجتهم.
