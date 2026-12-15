# T-088 (M1): قياس الأداء عند 16+ node مع الـ simulation

Status: planned        Date: 2026-12-15        Owner: Yasser
Version: 1 (قياس)        Persona: interviewee
PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md)        TDRs: —        Source: [plan-uat-fixes.md](../../../plan-uat-fixes.md), [uat-interview-comparison.md](../../../uat-interview-comparison.md)

## 1. المشكلة
القياس القديم طلّع 2 fps لأن الـ pane كان hidden؛ مش موثوق. ما نعرفش الـ lag الحقيقي عند 15+ node.

## 2. ليه مهم
لو بيعلّق على لابتوب ضعيف، باقي الميزات ملهاش لازمة.

## 3. اللي عند المنافسين
| Tool | عنده؟ | إزاي | مصدر + تاريخ |
|---|---|---|---|
| PaperDraw | جزئي/مختلف | ما لاحظتش lag في السحب والرسم، لكن مش مقاس (reported). | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش لهذا التاسك؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | — |

## 4. الحل
- وسّع `e2e/specs/perf.spec.ts` لـ 16 node + simulation شغّال.
- شغّل `performance-audit` skill على profile لابتوب ضعيف (CPU throttling).

**الملفات:**
- `e2e/specs/perf.spec.ts`
- `.claude/skills/performance-audit/SKILL.md`

## 5. الـ scope
**جوه:** قياس + تقرير
**برا (دلوقتي):** تحسينات (لو لقينا مشكلة تتفتح task لها)

## 6. التوافق
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG (إجباري، [AGENTS.md](../../../../AGENTS.md)).

## 7. معايير القبول
- [ ] [e2e] **B** perf spec عند 16 node والـ simulation شغّالة يعدّي
- [ ] [manual] تقرير pass/fail لكل device tier في `docs/`

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## 8. المخاطر
الـ pane لازم يكون visible وقت القياس.

## 9. خطة الاختبار
الـ e2e في `e2e/specs/uat-*.spec.ts` (التاسك دي بتضيف spec أو أكتر)، والـ unit في `web/test/`، وإعادة الـ UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة** (خطوة 0 في [الخطة](../../../plan-uat-fixes.md)).

## 10. ملفات إضافية في الفولدر
`mockups/` للـ mockups/POC (HTML)، و`notes/` لأي بحث. فاضيين لحد ما حد يحتاجهم.
