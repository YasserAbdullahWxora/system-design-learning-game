# T-081 (P1.3): الـ estimator أثناء الـ simulation ماياخدش الشاشة

Status: planned        Date: 2026-12-15        Owner: Yasser
Version: 1 (P1)        Persona: interviewee
PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md)        TDRs: —        Source: [plan-uat-fixes.md](../../../plan-uat-fixes.md), [uat-interview-comparison.md](../../../uat-interview-comparison.md)

## 1. المشكلة
لما تشغّل الـ simulation، الـ estimator بياخد ~40% من العرض والـ zoom بينزل لـ 41% تلقائيًا، فالكروت بتبقى صغيرة، والـ pre-flight بيغطي أسفل البورد (friction #7).

## 2. ليه مهم
المنتج قايم على «ارسم وشوف الأرقام»؛ لو التشغيل بيصغّر الرسم، المستخدم مش شايف اللي بيحصل.

## 3. اللي عند المنافسين
| Tool | عنده؟ | إزاي | مصدر + تاريخ |
|---|---|---|---|
| PaperDraw | unknown | unknown (الـ simulation عندهم خلف الـ pre-flight، ما وصلتش له). | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش لهذا التاسك؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | — |

## 4. الحل
- الـ panel قابل للطي (طي/فتح بيفضل متذكَّر).
- تشغيل الـ simulation **مايغيّرش** الـ zoom/الـ pan بتاع المستخدم.
- الـ pre-flight مايغطيش الـ board.
- محتاج mockup قبل البناء: ضعه في `mockups/` جوه فولدر التاسك.

**الملفات:**
- `web/src/features/playground/SimPanel.tsx`
- `web/src/features/playground/Playground.tsx`
- `web/src/index.css` (حسب الـ design system، patterns.md → Layout)

## 5. الـ scope
**جوه:** طي الـ panel، تثبيت الـ zoom
**برا (دلوقتي):** إعادة تصميم الـ panel كله

## 6. التوافق
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG (إجباري، [AGENTS.md](../../../../AGENTS.md)).

## 7. معايير القبول
- [ ] [e2e] **B** الـ zoom قبل التشغيل = بعده
- [ ] [e2e] **B** الـ panel بيتطوي وبيفتح
- [ ] [ux] الـ board ظاهرة ≥ 70% من العرض أثناء التشغيل عند 1440 و1024
- [ ] [ux] مفيش تغطية للـ board من الـ pre-flight
- [ ] [UAT] tablet

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## 8. المخاطر
UI: لازم يتراجع بـ `ux-verification` وتتحدّث صفحة patterns في الـ design system.

## 9. خطة الاختبار
الـ e2e في `e2e/specs/uat-*.spec.ts` (التاسك دي بتضيف spec أو أكتر)، والـ unit في `web/test/`، وإعادة الـ UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة** (خطوة 0 في [الخطة](../../../plan-uat-fixes.md)).

## 10. ملفات إضافية في الفولدر
`mockups/` للـ mockups/POC (HTML)، و`notes/` لأي بحث. فاضيين لحد ما حد يحتاجهم.
