# PRD-0003: Version 1: من نتيجة الـ UAT لـ Playground واضح وسلس

Status: building        Date: 2026-12-15        Owner: Yasser
Persona: interviewee (أول مرة بيشوف الأداة وبيشرح تصميم كبير قدام interviewer)
Tasks: T-074..T-076 (اتبنت)، T-079..T-092 (مخططة)        Specs: [version-1/](../version-1/README.md)

## 1. المشكلة
الـ UAT ([uat-interview-comparison.md](../../uat-interview-comparison.md)) قال إن الـ Playground كفاية لشرح تصميم كبير «تقريبًا، بشروط»: 3 حاجات بتحرج المستخدم (presentation، connect، layout) وكام حاجة بتبطّأه.

## 2. الهدف ومقياس النجاح
أرقام الـ re-UAT على نفس السيناريو (WhatsApp-like chat، 16 node): **16 node متوصّل في أقل من 2 دقيقة، 0 edges ضايعة، كل slide fit** (القاعدة الأساسية: ~2:15 و3 edges ضاعوا في الـ run الأول).

## 3. الـ scope
**جوه:** 3 tasks P0، 5 tasks P1، 4 tasks P2، و5 tasks قياس (perf، export، tablet/dark، مستخدمين حقيقيين، إعادة الـ UAT). التفاصيل والترتيب: [version-1/README.md](../version-1/README.md).
**برا:** توصيل بـ drag واحد (بعد T-091)، IaC والـ AI والـ MCP ([PRD-0002](PRD-0002-design-to-deploy.md))، نسخ ميزات PaperDraw (Live collaboration، Community designs).

## 4. معايير القبول
- [ ] كل task فيها B في spec بتاعتها بتعدّي.
- [ ] [UAT] أرقام T-092 تحقق الهدف في (2).

## 5. القرارات المرتبطة
[TDR-0003](../decisions/TDR-0003-boards-in-localstorage-versioned.md) (لا تكسر البوردات القديمة)، [TDR-0005](../decisions/TDR-0005-analytic-simulation-model.md) (golden designs).

## 6. تاريخ التغيير
| التاريخ | Task | إيه اتغيّر في الـ scope |
|---|---|---|
| 2026-12-15 | — | اتحوّلت [plan-uat-fixes.md](../../plan-uat-fixes.md) لـ tasks لكل واحدة spec |
