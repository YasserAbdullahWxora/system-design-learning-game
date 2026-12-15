# T-074: الـ connect ما يضيّعش edge بصمت

| Field | Value |
|---|---|
| Task | T-074 |
| Status | Shipped (built, awaiting verification in T-092) |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | P0 |
| Type | Fix |
| PR | - (commit مباشر على main) |
| Summary | edge بيضيع بصمت لما picker جديد بيمسح القديم أو الرقم بيتداس من غير picker. اتبنى، مستني التحقق في T-092. |
| Created | 2026-12-15 |
| Last updated | 2026-12-15 |

PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md) · Notion: https://app.notion.com/p/43753313d7b18105921eebf8b3ff5d58

> **حالة البناء:** اتبنى في T-074 (commit `7e5a061`: الضغط برا الـ picker بيحتفظ بالنوع الموصى بيه، وكل سهم جديد بيقول حاجة) وT-071 (auto-connect لو خيار واحد). **ما اتراجعش على قائمة القبول دي حرفيًا**: التحقق في T-092.

## What / Why / How
**What:** في الـ UAT، لما فتحت picker جديد قبل ما أحسم القديم، القديم اتمسح. ولما دوست رقم (1/2) من غير picker مفتوح، الـ tool رجع لـ select من غير رسالة ومن غير edge. اتفقد 3 edges من 16 ([uat-interview-comparison.md](../../../uat-interview-comparison.md) friction #2).

**Why:** الـ interviewer شايف الـ candidate بيوصّل، وأي edge بيضيع من غير ما يتقال بيخلي الشرح غلط أو بيحرجه. ده بيفقد شغل المستخدم، وده عكس هدف المنتج («أداة تعتمد عليها»).

**How:**
- الـ picker اللي ما اتحسمش بيتحفظ بالـ default (أول نوع مقترح) **قبل** فتح اللي بعده، مش بيتمسح.
- كل edge جديد بيطلّع toast قصير «اتوصّل: A ← B» (بصيغة P2.3 لما تتعمل).
- الأرقام 1–9 بتشتغل والـ picker مفتوح بس.
- الـ connect tool يفضل متفعّل لحد Escape.

Files:
- `web/src/features/board/ConnectPicker.tsx`
- `web/src/features/board/BoardController.ts` (`connect`)

## Acceptance criteria
- [ ] [e2e] **B** 5 توصيلات ورا بعض بسرعة = 5 edges بالظبط
- [ ] [e2e] **B** picker مفتوح + توصيل تاني: الأول اتحفظ بالـ default
- [ ] [e2e] الرقم من غير picker مفتوح مايعملش حاجة ومايرجّعش الـ tool لـ select
- [ ] [e2e] toast «اتوصّل: A ← B» بيظهر لكل edge
- [ ] [e2e] الـ tool فاضل connect بعد التوصيل لحد Escape

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## Scope
**In scope:** حفظ الـ default، الـ toast، قصر الأرقام على الـ picker المفتوح، بقاء الـ tool
**Out of scope:** توصيل بـ drag واحد (زي PaperDraw): تاسك بعد ما نقيس على مستخدمين حقيقيين (T-091)

## Edge cases
- توصيل كارت بنفسه؛ edge موجود بنفس الاتجاه (تكرار)
- المستخدم بيسحب كارت والـ picker مفتوح
- touch: مفيش كيبورد أرقام، لازم الـ default يكفي

## Open questions
- الـ default اللي بيتحفظ لو الهدف يقبل بروتوكولات كتير: أول نوع مقترح، والـ toast يقول الاسم. (يحسمها Yasser)

## Competitors
| Tool | Has it? | How | Source + date |
|---|---|---|---|
| PaperDraw | جزئي/مختلف | توصيل بـ drag واحد، **بشرط** تبدأ وتنتهي جوه الـ container وبره الـ icon؛ الـ arrow ما بتتوصلش لو بدأت على الأيقونة (verified، UAT 2026-12-15). | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | - |

## Compatibility
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG ([AGENTS.md](../../../../AGENTS.md)).

## Risks
الـ default اللي بيتاخد تلقائي ممكن يكون مش اللي المستخدم عايزه: الـ toast بيقول الاسم، والـ inspector يغيّره بعدين.

## Test plan
e2e في `e2e/specs/uat-*.spec.ts`، وunit في `web/test/`، وإعادة الـ UAT في [T-092](../../v1/T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة.**

## Review after a month
(بيتملى بعد 30 يوم من الـ Shipped: الـ outcome الفعلي، هل المقياس اتحرك، وهل نحتاج task تانية.)
- Review date: -
- Outcome: -

`mockups/` (POC وmock-ups) و`notes/` جنب الملف ده لو احتجتهم.
