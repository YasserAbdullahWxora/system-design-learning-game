# T-083 (P1.5): الـ edges: نقطة خروج لكل edge وlabels أكبر في الـ presentation

Status: planned        Date: 2026-12-15        Owner: Yasser
Version: 1 (P1)        Persona: interviewee
PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md)        TDRs: —        Source: [plan-uat-fixes.md](../../../plan-uat-fixes.md), [uat-interview-comparison.md](../../../uat-interview-comparison.md)

## 1. المشكلة
5 خطوط بتطلع من نفس النقطة على App Server متراكبة، والـ labels (HTTPS / Replication) صغيرة جدًا، والـ replica edge متقطّع وغير واضح (friction #8).

## 2. ليه مهم
الشرح بيتعمل على الأسهم؛ لو اتراكبت الـ interviewer مش بيقدر يتابع.

## 3. اللي عند المنافسين
| Tool | عنده؟ | إزاي | مصدر + تاريخ |
|---|---|---|---|
| PaperDraw | جزئي/مختلف | الـ edges بتتداخل وتعدّي من فوق الكروت (verified، UAT 2026-12-15). | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش لهذا التاسك؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | — |

## 4. الحل
- الـ edges بتتوزّع على جوانب الكارت (نقطة خروج لكل edge).
- الـ labels أكبر في وضع الـ presentation.
- محتاج mockup: ضعه في `mockups/`.

**الملفات:**
- `web/src/features/board/Board.tsx`
- `web/src/features/board/geometry.ts`

## 5. الـ scope
**جوه:** توزيع نقاط الخروج، labels أكبر في العرض
**برا (دلوقتي):** edge bundling

## 6. التوافق
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG (إجباري، [AGENTS.md](../../../../AGENTS.md)).

## 7. معايير القبول
- [ ] [unit] **B** 5 edges من كارت واحد = نقاط خروج مختلفة
- [ ] [e2e] الـ edge المثبّت يدويًا (`eend.pinned`) ما بيتغيّرش
- [ ] [manual] label أكبر في الـ presentation
- [ ] [unit] بورد قديمة تفتح من غير تغيير

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## 8. المخاطر
الـ routing جزء حساس في الأداء (T-046): perf test لـ 300 edge لازم يفضل ماشي.

## 9. خطة الاختبار
الـ e2e في `e2e/specs/uat-*.spec.ts` (التاسك دي بتضيف spec أو أكتر)، والـ unit في `web/test/`، وإعادة الـ UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة** (خطوة 0 في [الخطة](../../../plan-uat-fixes.md)).

## 10. ملفات إضافية في الفولدر
`mockups/` للـ mockups/POC (HTML)، و`notes/` لأي بحث. فاضيين لحد ما حد يحتاجهم.
