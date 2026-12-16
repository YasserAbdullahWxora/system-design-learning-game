# T-089: التأكد إن PNG وSVG وPDF بينزلوا فعلًا

| Field | Value |
|---|---|
| Task | T-089 |
| Status | Shipped |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | Measure |
| Type | Measure |
| PR | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/67 |
| Summary | ما اتأكدناش إن الملفات بتنزل. e2e على الـ download event لكل صيغة. |
| Created | 2026-12-15 |
| Last updated | 2026-12-16 |

PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md) · Notion: https://app.notion.com/p/43753313d7b181098948c8e338402a0d

## What / Why / How
**What:** ما اتأكدناش إن الملفات بتنزل؛ SVG وPDF وShare link وMermaid ما اتجرّبوش في الـ UAT.

**Why:** الـ export هو اللي بيطلع من الأداة للـ interviewer.

**How:**
- e2e بيستنى `download` event لكل صيغة ويتأكد إن الملف مش فاضي.

Files:
- `e2e/specs/`

## Acceptance criteria
- [x] [e2e] **B** download event + حجم > 0 لكل صيغة (PNG وSVG وPDF وMermaid: الحجم + الـ signature، بورد `shop` 14 card باسم عربي؛ `e2e/specs/uat-export-download.spec.ts`)
- [x] [e2e] Share link يفتح read-only (في browser context جديد: نفس الكروت، مفيش filebar ولا library، وDelete مابيعملش حاجة)

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## Scope
**In scope:** PNG، SVG، PDF، Mermaid، Share link
**Out of scope:** —

## Edge cases
- download blocker: ما اتجرّبش (Playwright مفيهوش blocker؛ `dl.failure()` لازم يبقى null)
- PDF كبير: اتغطّى ببورد `shop` (14 card)
- Safari: ما اتجرّبش (الـ config فيه chromium بس)
- اسم عربي: اتغطّى، الملف اسمه `متجر-العروض.<ext>`

## Open questions
- نتحقق من المحتوى ولا الحجم بس؟ Assumed: الحجم + الـ signature (PNG/PDF/SVG header)، وMermaid يبدأ بـ `flowchart`/`graph` (2026-12-16).

## Competitors
| Tool | Has it? | How | Source + date |
|---|---|---|---|
| PaperDraw | جزئي/مختلف | PNG: داس ومفيش ملف ظاهر (verified). | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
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
- Review date: 2027-01-15
- Outcome: -

`mockups/` (POC وmock-ups) و`notes/` جنب الملف ده لو احتجتهم.
