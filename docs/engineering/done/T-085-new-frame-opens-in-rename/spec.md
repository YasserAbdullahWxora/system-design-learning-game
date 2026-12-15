# T-085: الـ frame الجديد يفتح في وضع تعديل الاسم

| Field | Value |
|---|---|
| Task | T-085 |
| Status | Shipped |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | P2 |
| Type | Fix |
| PR | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/62 |
| Summary | تسمية الـ frame بتحتاج دبل كليك من غير hint. الـ frame الجديد يفتح في التعديل مباشرة. |
| Created | 2026-12-15 |
| Last updated | 2026-12-15 |

PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md) · Notion: https://app.notion.com/p/43753313d7b181d1836cc36560001177

## What / Why / How
**What:** العنوان صغير جدًا عند 52% وكليك واحد ما بيفتحه؛ لازم دبل كليك من غير hint، ولازم Enter بعد الكتابة (friction #6).

**Why:** تسمية الـ frame هي اللي بتعمل الـ slides؛ لو صعبة، المستخدم هيسيبها «سلايد 1».

**How:**
- الـ frame الجديد يفتح مباشرة في تعديل الاسم.
- hint «دبل كليك للتسمية» أول مرة.

Files:
- `web/src/features/board/BoardController.ts`
- `web/src/features/board/Board.tsx`

## Acceptance criteria
- [x] [e2e] **B** رسم frame ثم كتابة الاسم من غير دبل كليك
- [x] [e2e] Escape يلغي من غير ما يبوّظ الـ frame
- [ ] [manual] الـ hint بيظهر مرة واحدة

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## Scope
**In scope:** فتح التعديل فورًا + hint
**Out of scope:** تسمية تلقائية

## Edge cases
- frame جاي من Mermaid import
- drag صغير جدًا
- Escape واسم فاضي

## Open questions
- Assumed: الاسم الافتراضي «Frame N» (الرقم الأول غير المستخدم بعد عدد الـ frames المسمّاة، فـ Mermaid import بـ 3 frames يدّي «Frame 4») (2026-12-15).

## Competitors
| Tool | Has it? | How | Source + date |
|---|---|---|---|
| PaperDraw | جزئي/مختلف | rectangle/text عادية من غير تجميع حقيقي (verified). | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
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
