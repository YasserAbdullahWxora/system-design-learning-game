# T-075 (P0.3): Presentation: fit على كل frame وعناوين متسقة

Status: done-unverified        Date: 2026-12-15        Owner: Yasser
Version: 1 (P0)        Persona: interviewee
PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md)        TDRs: —        Source: [plan-uat-fixes.md](../../../plan-uat-fixes.md), [uat-interview-comparison.md](../../../uat-interview-comparison.md)

> **حالة البناء:** اتبنى في T-075 (commit `11192bc`: «slides keep clear of the bar, follow the board's size, open with the whole design»). التحقق في T-092.

## 1. المشكلة
slide 2 كانت بتعرض Edge وCore وجزء من Data عند 75% مقطوعة، slide 1 كل البورد عند 57%، والعناوين «سلايد 1/2/3» ثم اسم الـ frame. الـ interviewer بيبص على الـ slide دي بالذات (friction #3).

## 2. ليه مهم
الـ presentation هي الميزة اللي PaperDraw معندوش؛ لازم تكون اللحظة الأقوى مش الأضعف.

## 3. اللي عند المنافسين
| Tool | عنده؟ | إزاي | مصدر + تاريخ |
|---|---|---|---|
| PaperDraw | جزئي/مختلف | **مفيش presentation mode** (الشرح بالـ zoom/pan)، فده ميزة عندنا بس (verified، UAT 2026-12-15). | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش لهذا التاسك؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | — |

## 4. الحل
- **خطوة 0:** أكّد أصل المشكلة (`viewFor`: الـ padding ولا الـ panels اللي بتصغّر المساحة) بـ test بيفشل.
- كل slide = frame واحد داخل الـ viewport بالكامل، والعنوان = اسم الـ frame دايمًا.
- أول slide = overview للبورد كلها.
- الـ panels (estimator/validation) مخفية أثناء العرض.

**الملفات:**
- `web/src/features/board/slides.ts` (`viewFor`)
- `web/src/features/playground/Presenter.tsx`

## 5. الـ scope
**جوه:** fit + العناوين + overview + إخفاء الـ panels
**برا (دلوقتي):** transitions أو speaker notes

## 6. التوافق
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG (إجباري، [AGENTS.md](../../../../AGENTS.md)).

## 7. معايير القبول
- [ ] [e2e] **B** كل frame داخل الـ viewport بالكامل في كل slide
- [ ] [e2e] **B** العنوان = اسم الـ frame في كل slide (من غير «سلايد N»)
- [ ] [e2e] slide 1 = كل البورد
- [ ] [e2e] الـ panels مخفية أثناء العرض
- [ ] [UAT] interviewer مايحتاجش zoom/pan يدوي أثناء العرض

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## 8. المخاطر
بورد فيها frame واحد أو من غير frames: overview بس.

## 9. خطة الاختبار
الـ e2e في `e2e/specs/uat-*.spec.ts` (التاسك دي بتضيف spec أو أكتر)، والـ unit في `web/test/`، وإعادة الـ UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة** (خطوة 0 في [الخطة](../../../plan-uat-fixes.md)).

## 10. ملفات إضافية في الفولدر
`mockups/` للـ mockups/POC (HTML)، و`notes/` لأي بحث. فاضيين لحد ما حد يحتاجهم.
