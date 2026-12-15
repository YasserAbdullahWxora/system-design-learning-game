# T-080: الـ region من قايمة

| Field | Value |
|---|---|
| Task | T-080 |
| Status | Shipped |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | P1 |
| Type | Fix |
| PR | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/55 |
| Summary | الـ region نص حر ومخبّي في «متقدم». select من regions.ts + «غير ذلك»، وبره «متقدم». |
| Created | 2026-12-15 |
| Last updated | 2026-12-15 |

PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md) · Notion: https://app.notion.com/p/43753313d7b18169a7dee2dd535fb40a

## What / Why / How
**What:** الـ region حقل نص حر جوه «متقدم» وبره حدود الـ panel المرئي. التقرير قال «من غير قايمة»، **تصحيح**: فيه `datalist` بـ 3 اقتراحات فعلًا ([plan-uat-fixes.md](../../../plan-uat-fixes.md))، المشكلة إنه يقبل أي نص ومخبّي (friction #5).

**Why:** region غلط الكتابة بيبوّظ حسابات latency بين الـ regions (C20)، وهو أول خطوة لـ deploy schema بقيمة متحقق منها ([PRD-0002](../../prd/PRD-0002-design-to-deploy.md)).

**How:**
- `select` من [regions.ts](../../../../web/src/core/regions.ts) + خيار «غير ذلك» (نص حر).
- يطلع من «متقدم» لمكان ظاهر في الـ settings.
- القيم القديمة (نص حر) تتحافظ وتتعرض تحت «غير ذلك».

Files:
- `web/src/features/board/Board.tsx` (سطر ~791)
- `web/src/core/regions.ts`

## Acceptance criteria
- [x] [e2e] **B** الـ region بيتختار من قايمة
- [x] [unit] **B** بورد محفوظة فيها region نص حر تفتح من غير تغيير (TDR-0003)
- [x] [e2e] «غير ذلك» بيقبل نص
- [ ] [manual] الحقل ظاهر من غير فتح «متقدم»

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## Scope
**In scope:** select + غير ذلك + نقله من «متقدم»
**Out of scope:** regions الخاصة بكل cloud provider (مرحلة الـ deploy schema)

## Edge cases
- region قديمة نص حر في بورد محفوظة
- cloud مختلف (AWS/GCP/Azure)
- كارت من غير region

## Open questions
- Assumed: القايمة generic (`regions.ts`) دلوقتي (2026-12-15)، حسب الـ cloud مع الـ deploy schema.
- القايمة generic (`regions.ts`) ولا حسب الـ cloud؟ مقترح: generic دلوقتي، وبعدين مع الـ deploy schema. (يحسمها Yasser)

## Competitors
| Tool | Has it? | How | Source + date |
|---|---|---|---|
| PaperDraw | unknown | unknown (ما اتفحصش). | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | - |

## Compatibility
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG ([AGENTS.md](../../../../AGENTS.md)).

## Risks
لازم مايتغيّرش شكل المحفوظ: `region` يفضل string.

## Test plan
e2e في `e2e/specs/uat-*.spec.ts`، وunit في `web/test/`، وإعادة الـ UAT في [T-092](../../v1/T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة.**

## Review after a month
(بيتملى بعد 30 يوم من الـ Shipped: الـ outcome الفعلي، هل المقياس اتحرك، وهل نحتاج task تانية.)
- Review date: 2027-01-14
- Outcome: -

`mockups/` (POC وmock-ups) و`notes/` جنب الملف ده لو احتجتهم.
