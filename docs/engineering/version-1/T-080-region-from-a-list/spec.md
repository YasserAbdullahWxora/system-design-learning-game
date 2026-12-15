# T-080 (P1.2): الـ region من قايمة

Status: planned        Date: 2026-12-15        Owner: Yasser
Version: 1 (P1)        Persona: interviewee
PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md)        TDRs: —        Source: [plan-uat-fixes.md](../../../plan-uat-fixes.md), [uat-interview-comparison.md](../../../uat-interview-comparison.md)

## 1. المشكلة
الـ region حقل نص حر جوه «متقدم» وبره حدود الـ panel المرئي. التقرير قال «من غير قايمة»، **تصحيح**: فيه `datalist` بـ 3 اقتراحات فعلًا ([plan-uat-fixes.md](../../../plan-uat-fixes.md))، المشكلة إنه يقبل أي نص ومخبّي (friction #5).

## 2. ليه مهم
region غلط الكتابة بيبوّظ حسابات latency بين الـ regions (C20)، وهو أول خطوة لـ deploy schema بقيمة متحقق منها ([PRD-0002](../../prd/PRD-0002-design-to-deploy.md)).

## 3. اللي عند المنافسين
| Tool | عنده؟ | إزاي | مصدر + تاريخ |
|---|---|---|---|
| PaperDraw | unknown | unknown (ما اتفحصش). | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش لهذا التاسك؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | — |

## 4. الحل
- `select` من [regions.ts](../../../../web/src/core/regions.ts) + خيار «غير ذلك» (نص حر).
- يطلع من «متقدم» لمكان ظاهر في الـ settings.
- القيم القديمة (نص حر) تتحافظ وتتعرض تحت «غير ذلك».

**الملفات:**
- `web/src/features/board/Board.tsx` (سطر ~791)
- `web/src/core/regions.ts`

## 5. الـ scope
**جوه:** select + غير ذلك + نقله من «متقدم»
**برا (دلوقتي):** regions الخاصة بكل cloud provider (مرحلة الـ deploy schema)

## 6. التوافق
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG (إجباري، [AGENTS.md](../../../../AGENTS.md)).

## 7. معايير القبول
- [ ] [e2e] **B** الـ region بيتختار من قايمة
- [ ] [unit] **B** بورد محفوظة فيها region نص حر تفتح من غير تغيير (TDR-0003)
- [ ] [e2e] «غير ذلك» بيقبل نص
- [ ] [manual] الحقل ظاهر من غير فتح «متقدم»

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## 8. المخاطر
لازم مايتغيّرش شكل المحفوظ: `region` يفضل string.

## 9. خطة الاختبار
الـ e2e في `e2e/specs/uat-*.spec.ts` (التاسك دي بتضيف spec أو أكتر)، والـ unit في `web/test/`، وإعادة الـ UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة** (خطوة 0 في [الخطة](../../../plan-uat-fixes.md)).

## 10. ملفات إضافية في الفولدر
`mockups/` للـ mockups/POC (HTML)، و`notes/` لأي بحث. فاضيين لحد ما حد يحتاجهم.
