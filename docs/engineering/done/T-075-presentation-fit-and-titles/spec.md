# T-075: Presentation: fit على كل frame وعناوين متسقة

| Field | Value |
|---|---|
| Task | T-075 |
| Status | Shipped (built, awaiting verification in T-092) |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | P0 |
| Type | Fix |
| PR | - (commit مباشر على main) |
| Summary | slides مقطوعة وعناوينها مش متسقة؛ كل slide لازم تعرض frame كامل بعنوانه. اتبنى، مستني التحقق. |
| Created | 2026-12-15 |
| Last updated | 2026-12-15 |

PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md) · Notion: https://app.notion.com/p/43753313d7b18103902bc52e2a08ea21

> **حالة البناء:** اتبنى في T-075 (commit `11192bc`: «slides keep clear of the bar, follow the board's size, open with the whole design»). التحقق في T-092.

## What / Why / How
**What:** slide 2 كانت بتعرض Edge وCore وجزء من Data عند 75% مقطوعة، slide 1 كل البورد عند 57%، والعناوين «سلايد 1/2/3» ثم اسم الـ frame. الـ interviewer بيبص على الـ slide دي بالذات (friction #3).

**Why:** الـ presentation هي الميزة اللي PaperDraw معندوش؛ لازم تكون اللحظة الأقوى مش الأضعف.

**How:**
- **خطوة 0:** أكّد أصل المشكلة (`viewFor`: الـ padding ولا الـ panels اللي بتصغّر المساحة) بـ test بيفشل.
- كل slide = frame واحد داخل الـ viewport بالكامل، والعنوان = اسم الـ frame دايمًا.
- أول slide = overview للبورد كلها.
- الـ panels (estimator/validation) مخفية أثناء العرض.

Files:
- `web/src/features/board/slides.ts` (`viewFor`)
- `web/src/features/playground/Presenter.tsx`

## Acceptance criteria
- [ ] [e2e] **B** كل frame داخل الـ viewport بالكامل في كل slide
- [ ] [e2e] **B** العنوان = اسم الـ frame في كل slide (من غير «سلايد N»)
- [ ] [e2e] slide 1 = كل البورد
- [ ] [e2e] الـ panels مخفية أثناء العرض
- [ ] [UAT] interviewer مايحتاجش zoom/pan يدوي أثناء العرض

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## Scope
**In scope:** fit + العناوين + overview + إخفاء الـ panels
**Out of scope:** transitions أو speaker notes

## Edge cases
- بورد من غير frames أو بفrame واحد
- frames متداخلة أو فاضية
- dark mode وRTL

## Open questions
- ترتيب الـ slides: ترتيب الأعمدة (edge ← core ← async ← data) ولا ترتيب الرسم؟ مقترح: مكاني من اليمين. (يحسمها Yasser)

## Competitors
| Tool | Has it? | How | Source + date |
|---|---|---|---|
| PaperDraw | جزئي/مختلف | **مفيش presentation mode** (الشرح بالـ zoom/pan)، فده ميزة عندنا بس (verified، UAT 2026-12-15). | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | - |

## Compatibility
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG ([AGENTS.md](../../../../AGENTS.md)).

## Risks
بورد فيها frame واحد أو من غير frames: overview بس.

## Test plan
e2e في `e2e/specs/uat-*.spec.ts`، وunit في `web/test/`، وإعادة الـ UAT في [T-092](../../v1/T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة.**

## Review after a month
(بيتملى بعد 30 يوم من الـ Shipped: الـ outcome الفعلي، هل المقياس اتحرك، وهل نحتاج task تانية.)
- Review date: -
- Outcome: -

`mockups/` (POC وmock-ups) و`notes/` جنب الملف ده لو احتجتهم.
