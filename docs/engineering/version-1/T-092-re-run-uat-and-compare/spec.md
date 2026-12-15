# T-092 (UAT-2): إعادة الـ UAT ومقارنة الأرقام

Status: planned        Date: 2026-12-15        Owner: Yasser
Version: 1 (قياس)        Persona: interviewee
PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md)        TDRs: —        Source: [plan-uat-fixes.md](../../../plan-uat-fixes.md), [uat-interview-comparison.md](../../../uat-interview-comparison.md)

## 1. المشكلة
محتاجين نعرف هل الإصلاحات حرّكت الأرقام، وهل T-074/T-075/T-076 اللي اتبنت بتحقق معايير القبول بتاعتها.

## 2. ليه مهم
بدونها «خلصنا» مجرد إحساس.

## 3. اللي عند المنافسين
| Tool | عنده؟ | إزاي | مصدر + تاريخ |
|---|---|---|---|
| PaperDraw | unknown | n/a | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش لهذا التاسك؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | — |

## 4. الحل
- شغّل `uat-test` skill على نفس السيناريو (chat، 16 node).
- قارن بأرقام [uat-interview-comparison.md](../../../uat-interview-comparison.md).

**الملفات:**
- `.claude/skills/uat-test/SKILL.md`
- `docs/uat-*.md`

## 5. الـ scope
**جوه:** تشغيل ومقارنة
**برا (دلوقتي):** —

## 6. التوافق
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG (إجباري، [AGENTS.md](../../../../AGENTS.md)).

## 7. معايير القبول
- [ ] [UAT] **B** 16 node متوصّل في أقل من 2 دقيقة
- [ ] [UAT] **B** 0 edges ضايعة
- [ ] [UAT] **B** كل slide fit
- [ ] [UAT] صفحة الـ scorecard محدّثة

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## 8. المخاطر
يعتمد على إنهاء P0 وP1.

## 9. خطة الاختبار
الـ e2e في `e2e/specs/uat-*.spec.ts` (التاسك دي بتضيف spec أو أكتر)، والـ unit في `web/test/`، وإعادة الـ UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة** (خطوة 0 في [الخطة](../../../plan-uat-fixes.md)).

## 10. ملفات إضافية في الفولدر
`mockups/` للـ mockups/POC (HTML)، و`notes/` لأي بحث. فاضيين لحد ما حد يحتاجهم.
