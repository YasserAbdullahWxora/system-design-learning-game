# T-089 (M2): التأكد إن PNG وSVG وPDF بينزلوا فعلًا

Status: planned        Date: 2026-12-15        Owner: Yasser
Version: 1 (قياس)        Persona: interviewee
PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md)        TDRs: —        Source: [plan-uat-fixes.md](../../../plan-uat-fixes.md), [uat-interview-comparison.md](../../../uat-interview-comparison.md)

## 1. المشكلة
ما اتأكدناش إن الملفات بتنزل؛ SVG وPDF وShare link وMermaid ما اتجرّبوش في الـ UAT.

## 2. ليه مهم
الـ export هو اللي بيطلع من الأداة للـ interviewer.

## 3. اللي عند المنافسين
| Tool | عنده؟ | إزاي | مصدر + تاريخ |
|---|---|---|---|
| PaperDraw | جزئي/مختلف | PNG: داس ومفيش ملف ظاهر (verified). | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش لهذا التاسك؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | — |

## 4. الحل
- e2e بيستنى `download` event لكل صيغة ويتأكد إن الملف مش فاضي.

**الملفات:**
- `e2e/specs/`

## 5. الـ scope
**جوه:** PNG، SVG، PDF، Mermaid، Share link
**برا (دلوقتي):** —

## 6. التوافق
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG (إجباري، [AGENTS.md](../../../../AGENTS.md)).

## 7. معايير القبول
- [ ] [e2e] **B** download event + حجم > 0 لكل صيغة
- [ ] [e2e] Share link يفتح read-only

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## 8. المخاطر
n/a

## 9. خطة الاختبار
الـ e2e في `e2e/specs/uat-*.spec.ts` (التاسك دي بتضيف spec أو أكتر)، والـ unit في `web/test/`، وإعادة الـ UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة** (خطوة 0 في [الخطة](../../../plan-uat-fixes.md)).

## 10. ملفات إضافية في الفولدر
`mockups/` للـ mockups/POC (HTML)، و`notes/` لأي بحث. فاضيين لحد ما حد يحتاجهم.
