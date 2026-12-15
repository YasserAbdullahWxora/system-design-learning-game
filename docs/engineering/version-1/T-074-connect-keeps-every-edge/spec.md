# T-074 (P0.1): الـ connect ما يضيّعش edge بصمت

Status: done-unverified        Date: 2026-12-15        Owner: Yasser
Version: 1 (P0)        Persona: interviewee
PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md)        TDRs: —        Source: [plan-uat-fixes.md](../../../plan-uat-fixes.md), [uat-interview-comparison.md](../../../uat-interview-comparison.md)

> **حالة البناء:** اتبنى في T-074 (commit `7e5a061`: الضغط برا الـ picker بيحتفظ بالنوع الموصى بيه، وكل سهم جديد بيقول حاجة) وT-071 (auto-connect لو خيار واحد). **ما اتراجعش على قائمة القبول دي حرفيًا**: التحقق في T-092.

## 1. المشكلة
في الـ UAT، لما فتحت picker جديد قبل ما أحسم القديم، القديم اتمسح. ولما دوست رقم (1/2) من غير picker مفتوح، الـ tool رجع لـ select من غير رسالة ومن غير edge. اتفقد 3 edges من 16 ([uat-interview-comparison.md](../../../uat-interview-comparison.md) friction #2).

## 2. ليه مهم
الـ interviewer شايف الـ candidate بيوصّل، وأي edge بيضيع من غير ما يتقال بيخلي الشرح غلط أو بيحرجه. ده بيفقد شغل المستخدم، وده عكس هدف المنتج («أداة تعتمد عليها»).

## 3. اللي عند المنافسين
| Tool | عنده؟ | إزاي | مصدر + تاريخ |
|---|---|---|---|
| PaperDraw | جزئي/مختلف | توصيل بـ drag واحد، **بشرط** تبدأ وتنتهي جوه الـ container وبره الـ icon؛ الـ arrow ما بتتوصلش لو بدأت على الأيقونة (verified، UAT 2026-12-15). | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش لهذا التاسك؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | — |

## 4. الحل
- الـ picker اللي ما اتحسمش بيتحفظ بالـ default (أول نوع مقترح) **قبل** فتح اللي بعده، مش بيتمسح.
- كل edge جديد بيطلّع toast قصير «اتوصّل: A ← B» (بصيغة P2.3 لما تتعمل).
- الأرقام 1–9 بتشتغل والـ picker مفتوح بس.
- الـ connect tool يفضل متفعّل لحد Escape.

**الملفات:**
- `web/src/features/board/ConnectPicker.tsx`
- `web/src/features/board/BoardController.ts` (`connect`)

## 5. الـ scope
**جوه:** حفظ الـ default، الـ toast، قصر الأرقام على الـ picker المفتوح، بقاء الـ tool
**برا (دلوقتي):** توصيل بـ drag واحد (زي PaperDraw): تاسك بعد ما نقيس على مستخدمين حقيقيين (T-091)

## 6. التوافق
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG (إجباري، [AGENTS.md](../../../../AGENTS.md)).

## 7. معايير القبول
- [ ] [e2e] **B** 5 توصيلات ورا بعض بسرعة = 5 edges بالظبط
- [ ] [e2e] **B** picker مفتوح + توصيل تاني: الأول اتحفظ بالـ default
- [ ] [e2e] الرقم من غير picker مفتوح مايعملش حاجة ومايرجّعش الـ tool لـ select
- [ ] [e2e] toast «اتوصّل: A ← B» بيظهر لكل edge
- [ ] [e2e] الـ tool فاضل connect بعد التوصيل لحد Escape

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## 8. المخاطر
الـ default اللي بيتاخد تلقائي ممكن يكون مش اللي المستخدم عايزه: الـ toast بيقول الاسم، والـ inspector يغيّره بعدين.

## 9. خطة الاختبار
الـ e2e في `e2e/specs/uat-*.spec.ts` (التاسك دي بتضيف spec أو أكتر)، والـ unit في `web/test/`، وإعادة الـ UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة** (خطوة 0 في [الخطة](../../../plan-uat-fixes.md)).

## 10. ملفات إضافية في الفولدر
`mockups/` للـ mockups/POC (HTML)، و`notes/` لأي بحث. فاضيين لحد ما حد يحتاجهم.
