# T-086: صياغة اتجاه الـ picker في الـ RTL

| Field | Value |
|---|---|
| Task | T-086 |
| Status | Shipped |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | P2 |
| Type | Fix |
| PR | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/63 |
| Summary | السهم ← في واجهة RTL ممكن يتفهم عكسي. صيغة صريحة «Worker يبعت لـ Object Storage». |
| Created | 2026-12-15 |
| Last updated | 2026-12-16 |

PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md) · Notion: https://app.notion.com/p/43753313d7b18170ade1d2ff84edc903

## What / Why / How
**What:** الـ picker بيكتب «Object Storage ← Worker» والسهم بيشاور يمين لشمال فممكن يتفهم عكسي لمتحدث إنجليزي؛ labels الـ edges LTR وسط واجهة RTL (friction #10).

**Why:** الاتجاه هو معنى الـ edge.

**How:**
- صيغة صريحة «Worker يبعت لـ Object Storage» بدل `←`.

Files:
- `web/src/features/board/ConnectPicker.tsx`
- `web/src/features/board/EdgeInspector.tsx`

## Acceptance criteria
- [x] [e2e] النص الجديد في الـ picker والـ toast (والـ inspector): `realtool.spec.ts` «T-086: the direction is said in words…» + unit `web/test/edgeSentence.test.ts`
- [x] [manual] RTL و LTR (patterns.md → RTL): اتشاف في الـ browser preview، picker + toast + inspector في RTL، والـ inspector مع `direction: ltr` (2026-12-16)

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## Scope
**In scope:** الصيغة في الـ picker والـ inspector والـ toast
**Out of scope:** تغيير اتجاه الـ labels نفسها

## Edge cases
- أسماء كروت عربية
- custom component
- toast طويل
- LTR مقابل RTL

## Open questions
- الصياغة عربي ولا English؟ Assumed: عربي «A يبعت لـ B»، وأسماء الكروت زي ما هي (معزولة bidi). (2026-12-16، Yasser يقدر يغيّرها)

## Competitors
| Tool | Has it? | How | Source + date |
|---|---|---|---|
| PaperDraw | unknown | unknown. | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | - |

## Compatibility
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG ([AGENTS.md](../../../../AGENTS.md)).

## Risks
يأثر على نص الـ toast في T-074.

## Test plan
e2e في `e2e/specs/uat-*.spec.ts`، وunit في `web/test/`، وإعادة الـ UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة.**

## Review after a month
(بيتملى بعد 30 يوم من الـ Shipped: الـ outcome الفعلي، هل المقياس اتحرك، وهل نحتاج task تانية.)
- Review date: 2027-01-15
- Outcome: -

`mockups/` (POC وmock-ups) و`notes/` جنب الملف ده لو احتجتهم.
