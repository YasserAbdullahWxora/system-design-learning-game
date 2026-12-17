# T-092: إعادة الـ UAT ومقارنة الأرقام

| Field | Value |
|---|---|
| Task | T-092 |
| Status | Shipped |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | Measure |
| Type | Measure |
| PR | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/72 |
| Summary | نعيد الـ UAT على نفس السيناريو (chat، 16 node) ونقارن، ونتحقق من T-074..T-076. |
| Created | 2026-12-15 |
| Last updated | 2026-12-17 |

PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md) · TDR: none (قياس UAT، مفيش قرار تقني) · Notion: https://app.notion.com/p/43753313d7b1817382ddcf5850197ab3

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
- [x] [UAT] **B** 16 node متوصّل في أقل من 2 دقيقة (e2e `uat-rerun-chat-16`: 55 action + 9 أرقام، KLM ≈ 108s)
- [x] [UAT] **B** 0 edges ضايعة (e2e: 0 من 18 ؛ يدوي: الرقم «1» لسه بيقلب الأداة لـ select، finding #1 في التقرير)
- [x] [UAT] **B** كل slide fit (e2e: 4/4 جوه الشاشة، fill 60–93%)
- [x] [UAT] صفحة الـ scorecard محدّثة ([uat-scorecard.md](../../../uat-scorecard.md)، التقرير [uat-chat-2026-12-16.md](../../../uat-chat-2026-12-16.md))

Follow-up: findings #1 و#2 (الرقم «1» مع connect، والكارت تحت الـ bars) اتصلحوا في [T-099](../T-099-uat2-connect-digit-and-bottom-bars/spec.md)، والـ e2e `uat-rerun-chat-16` نزل معاها من غير `test.fail`.

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## Scope
**In scope:** تشغيل ومقارنة
**Out of scope:** —

## Edge cases
- بورد الاختبار القديمة
- نفس الجهاز والـ viewport
- pane hidden

## Open questions
- نقارن بـ PaperDraw تاني؟ Assumed: بأرقامنا القديمة بس، من غير إعادة PaperDraw (PaperDraw اتغيّر) (2026-12-16)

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
- Review date: 2027-01-16
- Outcome: -

`mockups/` (POC وmock-ups) و`notes/` جنب الملف ده لو احتجتهم.
