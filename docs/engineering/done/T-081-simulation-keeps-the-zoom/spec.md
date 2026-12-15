# T-081: الـ estimator أثناء الـ simulation ماياخدش الشاشة

| Field | Value |
|---|---|
| Task | T-081 |
| Status | Shipped |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | P1 |
| Type | Fix |
| PR | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/56 |
| Summary | وقت التشغيل الـ estimator بياخد ~40% من العرض والـ zoom بينزل لـ 41%. الـ panel يتطوي والـ zoom ما يتغيّرش. |
| Created | 2026-12-15 |
| Last updated | 2026-12-15 |

PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md) · Notion: https://app.notion.com/p/43753313d7b181c186c7c9a309cd049c

## What / Why / How
**What:** لما تشغّل الـ simulation، الـ estimator بياخد ~40% من العرض والـ zoom بينزل لـ 41% تلقائيًا، فالكروت بتبقى صغيرة، والـ pre-flight بيغطي أسفل البورد (friction #7).

**Why:** المنتج قايم على «ارسم وشوف الأرقام»؛ لو التشغيل بيصغّر الرسم، المستخدم مش شايف اللي بيحصل.

**How:**
- الـ panel قابل للطي (طي/فتح بيفضل متذكَّر).
- تشغيل الـ simulation **مايغيّرش** الـ zoom/الـ pan بتاع المستخدم.
- الـ pre-flight مايغطيش الـ board.
- محتاج mockup قبل البناء: ضعه في `mockups/` جوه فولدر التاسك.

Files:
- `web/src/features/playground/SimPanel.tsx`
- `web/src/features/playground/Playground.tsx`
- `web/src/index.css` (حسب الـ design system، patterns.md → Layout)

## Acceptance criteria
- [x] [e2e] **B** الـ zoom قبل التشغيل = بعده (`e2e/specs/uat-sim-keeps-zoom.spec.ts`)
- [x] [e2e] **B** الـ panel بيتطوي وبيفتح ويفتكر
- [ ] [ux] الـ board ظاهرة ≥ 70% من العرض أثناء التشغيل عند 1440 و1024
- [ ] [ux] مفيش تغطية للـ board من الـ pre-flight
- [ ] [UAT] tablet

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## Scope
**In scope:** طي الـ panel، تثبيت الـ zoom
**Out of scope:** إعادة تصميم الـ panel كله

## Edge cases
- tablet: الـ panels بتاخد دور
- عرض 1024
- المستخدم عمل zoom يدوي قبل التشغيل
- تشغيل وإيقاف متكرر

## Open questions
- الـ panel يبدأ مفتوح ولا مطوي؟ Assumed: مفتوح أول مرة ويفتكر آخر حالة (2026-12-15). الـ pre-flight (`.pg-valid-stack`) ما اتغيّرش: بيختفي وقت التشغيل أصلًا.

## Competitors
| Tool | Has it? | How | Source + date |
|---|---|---|---|
| PaperDraw | unknown | unknown (الـ simulation عندهم خلف الـ pre-flight، ما وصلتش له). | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | - |

## Compatibility
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG ([AGENTS.md](../../../../AGENTS.md)).

## Risks
UI: لازم يتراجع بـ `ux-verification` وتتحدّث صفحة patterns في الـ design system.

## Test plan
e2e في `e2e/specs/uat-*.spec.ts`، وunit في `web/test/`، وإعادة الـ UAT في [T-092](../../v1/T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة.**

## Review after a month
(بيتملى بعد 30 يوم من الـ Shipped: الـ outcome الفعلي، هل المقياس اتحرك، وهل نحتاج task تانية.)
- Review date: 2027-01-14
- Outcome: -

`mockups/` (POC وmock-ups) و`notes/` جنب الملف ده لو احتجتهم.
