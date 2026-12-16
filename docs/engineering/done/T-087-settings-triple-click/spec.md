# T-087: triple-click جوه حقل الـ settings مايقفلش الـ panel

| Field | Value |
|---|---|
| Task | T-087 |
| Status | Shipped |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | P2 |
| Type | Fix |
| PR | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/64 |
| Summary | triple-click على حقل الـ instances بيقفل الـ card bar. |
| Created | 2026-12-15 |
| Last updated | 2026-12-16 |

PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md) · Notion: https://app.notion.com/p/43753313d7b181d68a00f8a8624aea47

## What / Why / How
**What:** الـ panel اتقفل لما عملت triple-click على حقل الـ instances (friction #5، آخرها).

**Why:** تحديد الرقم بـ triple-click هو الطريقة الطبيعية لتعديله.

**How:**
- الضغط جوه الـ card bar المفتوح مايعتبرش «ضغط برا».

Files:
- `web/src/features/board/Board.tsx` (`.nbar`)

## Acceptance criteria
- [x] [e2e] **B** triple-click على حقل = الـ panel مفتوح والرقم متحدد (`e2e/specs/uat-settings-triple-click.spec.ts`: triple-click، دبل كليك على حقلين وlabel، سحب لتحديد النص)

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## Scope
**In scope:** إصلاح الـ outside-click
**Out of scope:** —

## Edge cases
- drag لتحديد نص
- double-click
- touch
- فتح settings لكارت تاني أثناء التعديل

## Open questions
- Assumed: السبب كان الـ `dblclick` على البورد (بيحط sticky note ويشيل الاختيار) مش الـ pointerdown؛ الحل selector واحد `BOARD_CHROME` للاتنين (2026-12-16).
- Open: لما الـ Settings بتتفتح الـ bar كله بيتنقل (~230px لفوق لأنه بيكبر لفوق)، فدبل كليك على زرار ⚙ نفسه تاني ضغطة بتقع على البورد وتقفل الـ bar. ده layout مش outside-click، برا الـ scope؛ يستاهل task لوحده.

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
الـ card bar اتغيّر في T-072 وT-073: اقرا design-system/components.md → Card bar.

## Test plan
e2e في `e2e/specs/uat-*.spec.ts`، وunit في `web/test/`، وإعادة الـ UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة.**

## Review after a month
(بيتملى بعد 30 يوم من الـ Shipped: الـ outcome الفعلي، هل المقياس اتحرك، وهل نحتاج task تانية.)
- Review date: 2027-01-15
- Outcome: -

`mockups/` (POC وmock-ups) و`notes/` جنب الملف ده لو احتجتهم.
