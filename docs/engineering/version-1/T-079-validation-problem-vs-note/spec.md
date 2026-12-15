# T-079 (P1.1): Validation: الفرق بين «مشكلة» و«ملاحظة»

Status: planned        Date: 2026-12-15        Owner: Yasser
Version: 1 (P1)        Persona: interviewee
PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md)        TDRs: —        Source: [plan-uat-fixes.md](../../../plan-uat-fixes.md), [uat-interview-comparison.md](../../../uat-interview-comparison.md)

## 1. المشكلة
«Cache مالوش مخرج» و«CDN مالوش مخرج» ظهروا كـ **مشاكل** رغم إن CDN وCache ممكن يكونوا leaf عادي. Cache فضل بتحذير طول الوقت (friction #4).

## 2. ليه مهم
تحذير كاذب بيعلّم المستخدم يتجاهل الـ validation كله، فيفوّت المشاكل الحقيقية.

## 3. اللي عند المنافسين
| Tool | عنده؟ | إزاي | مصدر + تاريخ |
|---|---|---|---|
| PaperDraw | جزئي/مختلف | pre-flight بدرجة (F 40/100) وبيوقف التشغيل لو في error؛ رسائله مفصّلة عن نوع الـ connection (verified، UAT 2026-12-15). أدق منا تقنيًا. | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش لهذا التاسك؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | — |

## 4. الحل
- في `no-exit`: CDN من غير مخرج = **ملاحظة** (info) مش تحذير.
- Cache من غير DB وراه **يفضل تحذير**، لأن الـ engine فعلًا بيعتبره dead-end (`cache-miss-dead-end`).
- الرسالة تقول **ليه**.
- لازم نظام مستويين واضح: «مشكلة» (بتمنع/تحذّر) و«ملاحظة» (معلومة).

**الملفات:**
- `web/src/core/validate.ts` (سطور ~85-95، `no-exit`)
- واجهة قايمة الـ validation (فوق زرار التشغيل)

## 5. الـ scope
**جوه:** مستوى info جديد، قواعد CDN وCache، نص السبب
**برا (دلوقتي):** validation على نوع الـ connection (زي PaperDraw): تاسك لاحقة

## 6. التوافق
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG (إجباري، [AGENTS.md](../../../../AGENTS.md)).

## 7. معايير القبول
- [ ] [unit] **B** CDN من غير مخرج = info مش warn
- [ ] [unit] **B** Cache من غير DB = warn
- [ ] [unit] كل رسالة فيها سبب
- [ ] [e2e] الـ info مش بيمنع تشغيل ولا بيتعدّ في «مشاكل»
- [ ] [unit] مفيش تغيير في باقي قواعد `validate.ts`

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## 8. المخاطر
ملاحظات كتير بتتحول لضوضاء: نعرضها مطوية.

## 9. خطة الاختبار
الـ e2e في `e2e/specs/uat-*.spec.ts` (التاسك دي بتضيف spec أو أكتر)، والـ unit في `web/test/`، وإعادة الـ UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة** (خطوة 0 في [الخطة](../../../plan-uat-fixes.md)).

## 10. ملفات إضافية في الفولدر
`mockups/` للـ mockups/POC (HTML)، و`notes/` لأي بحث. فاضيين لحد ما حد يحتاجهم.
