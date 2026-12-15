# T-076: Auto-layout بـ grid حسب الـ category

| Field | Value |
|---|---|
| Task | T-076 |
| Status | Shipped (built, awaiting verification in T-092) |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | P0 |
| Type | Fix |
| PR | - (commit مباشر على main) |
| Summary | «رتّب البورد» كان بيرصّ عمود واحد والإضافة بتحط كروت برا الشاشة. اتبنى، مستني التحقق. |
| Created | 2026-12-15 |
| Last updated | 2026-12-15 |

PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md) · Notion: https://app.notion.com/p/43753313d7b181359a1def7b4dcb52cf

> **حالة البناء:** اتبنى في T-076 (commit `128ca12`: «loose cards tidy into a grid by category, new cards never pile up or leave the screen»). التحقق من الأرقام (≥ 70%) في T-092.

## What / Why / How
**What:** «رتّب البورد» رصّ كل الكروت في عمود واحد عند zoom 52%، والإضافة بالضغط كانت بتحط كروت برا الشاشة (Database، Topic). 14 drag يدوي عشان البورد تبقى قابلة للشرح (friction #1).

**Why:** أول حاجة بيشوفها الـ interviewer هي البورد. بورد مزحومة أو خارجة عن الشاشة معناها candidate ضايع.

**How:**
- `tidyLayout` يوزّع الكروت غير المتوصلة على أعمدة حسب الـ category بالترتيب edge → compute → data → async، جوه الشاشة الظاهرة.
- `addNode` (الإضافة بالضغط) يحط الكارت جوه الـ viewport ومايكوّمش فوق كارت.

Files:
- `web/src/core/layout.ts` (`tidyLayout`)
- `web/src/features/board/BoardController.ts` (`addNode`)

## Acceptance criteria
- [ ] [e2e] **B** 16 كارت: كلهم داخل حدود البورد والـ zoom ≥ 70%
- [ ] [unit] **B** `tidyLayout` على 16 node من غير وصلات = ≥ 4 أعمدة، ومفيش overlap
- [ ] [e2e] كارت يتضاف بالضغط يظهر جوه الـ viewport
- [ ] [unit] ترتيب الأعمدة edge → compute → data → async

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## Scope
**In scope:** grid حسب الـ category للكروت غير المتوصلة؛ حد أدنى للـ zoom بعد الترتيب
**Out of scope:** routing الأسهم نفسه (P1.5 = T-083)

## Edge cases
- بورد فيها وصلات + كروت loose
- 60+ كارت
- كروت اتغيّر حجمها (`sized`)
- zoom مقفول

## Open questions
- لو الكروت أكتر من الشاشة: fit بحد أدنى 50% وبعدها scroll؟ مقترح: آه. (يحسمها Yasser)

## Competitors
| Tool | Has it? | How | Source + date |
|---|---|---|---|
| PaperDraw | جزئي/مختلف | الـ edges بتتداخل وبتعدّي من فوق الكروت (spaghetti)؛ الـ drop مابيحطش الكارت تحت الماوس بالظبط (verified، UAT 2026-12-15). | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | - |

## Compatibility
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG ([AGENTS.md](../../../../AGENTS.md)).

## Risks
لو في وصلات موجودة، الـ grid ممكن يكسر قراية الـ flow: القرار الحالي إن الـ grid للكروت **غير المتوصلة** فقط.

## Test plan
e2e في `e2e/specs/uat-*.spec.ts`، وunit في `web/test/`، وإعادة الـ UAT في [T-092](../../v1/T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة.**

## Review after a month
(بيتملى بعد 30 يوم من الـ Shipped: الـ outcome الفعلي، هل المقياس اتحرك، وهل نحتاج task تانية.)
- Review date: -
- Outcome: -

`mockups/` (POC وmock-ups) و`notes/` جنب الملف ده لو احتجتهم.
