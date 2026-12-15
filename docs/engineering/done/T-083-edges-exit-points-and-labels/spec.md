# T-083: الـ edges: نقطة خروج لكل edge وlabels أكبر في الـ presentation

| Field | Value |
|---|---|
| Task | T-083 |
| Status | Shipped |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | P1 |
| Type | Fix |
| PR | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/58 |
| Summary | 5 خطوط بتطلع من نفس النقطة على App Server متراكبة، والـ labels صغيرة. |
| Created | 2026-12-15 |
| Last updated | 2026-12-15 |

PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md) · Notion: https://app.notion.com/p/43753313d7b181b2865ac6134a374b8a

## What / Why / How
**What:** 5 خطوط بتطلع من نفس النقطة على App Server متراكبة، والـ labels (HTTPS / Replication) صغيرة جدًا، والـ replica edge متقطّع وغير واضح (friction #8).

**Why:** الشرح بيتعمل على الأسهم؛ لو اتراكبت الـ interviewer مش بيقدر يتابع.

**How:**
- الـ edges بتتوزّع على جوانب الكارت (نقطة خروج لكل edge).
- الـ labels أكبر في وضع الـ presentation.
- محتاج mockup: ضعه في `mockups/`.

Files:
- `web/src/features/board/Board.tsx`
- `web/src/features/board/geometry.ts`

## Acceptance criteria
- [x] [unit] **B** 5 edges من كارت واحد = نقاط خروج مختلفة
- [x] [e2e] الـ edge المثبّت يدويًا (`eend.pinned`) ما بيتغيّرش
- [x] [manual] label أكبر في الـ presentation
- [x] [unit] بورد قديمة تفتح من غير تغيير

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## Scope
**In scope:** توزيع نقاط الخروج، labels أكبر في العرض
**Out of scope:** edge bundling

## Edge cases
- edge من الكارت لنفسه
- كارتين فوق بعض
- edge مثبّت يدويًا
- 10+ edges من كارت

## Open questions
- bundling لو العدد > 6؟ مقترح: لاحقًا، مش في التاسك دي. (يحسمها Yasser)

## Competitors
| Tool | Has it? | How | Source + date |
|---|---|---|---|
| PaperDraw | جزئي/مختلف | الـ edges بتتداخل وتعدّي من فوق الكروت (verified، UAT 2026-12-15). | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | - |

## Compatibility
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG ([AGENTS.md](../../../../AGENTS.md)).

## Risks
الـ routing جزء حساس في الأداء (T-046): perf test لـ 300 edge لازم يفضل ماشي.

## Test plan
e2e في `e2e/specs/uat-*.spec.ts`، وunit في `web/test/`، وإعادة الـ UAT في [T-092](../../v1/T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة.**

## Review after a month
(بيتملى بعد 30 يوم من الـ Shipped: الـ outcome الفعلي، هل المقياس اتحرك، وهل نحتاج task تانية.)
- Review date: 2027-01-14
- Outcome: -

`mockups/` (POC وmock-ups) و`notes/` جنب الملف ده لو احتجتهم.
