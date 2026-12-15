# T-085 (P2.2): الـ frame الجديد يفتح في وضع تعديل الاسم

Status: planned        Date: 2026-12-15        Owner: Yasser
Version: 1 (P2)        Persona: interviewee
PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md)        TDRs: —        Source: [plan-uat-fixes.md](../../../plan-uat-fixes.md), [uat-interview-comparison.md](../../../uat-interview-comparison.md)

## 1. المشكلة
العنوان صغير جدًا عند 52% وكليك واحد ما بيفتحه؛ لازم دبل كليك من غير hint، ولازم Enter بعد الكتابة (friction #6).

## 2. ليه مهم
تسمية الـ frame هي اللي بتعمل الـ slides؛ لو صعبة، المستخدم هيسيبها «سلايد 1».

## 3. اللي عند المنافسين
| Tool | عنده؟ | إزاي | مصدر + تاريخ |
|---|---|---|---|
| PaperDraw | جزئي/مختلف | rectangle/text عادية من غير تجميع حقيقي (verified). | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش لهذا التاسك؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | — |

## 4. الحل
- الـ frame الجديد يفتح مباشرة في تعديل الاسم.
- hint «دبل كليك للتسمية» أول مرة.

**الملفات:**
- `web/src/features/board/BoardController.ts`
- `web/src/features/board/Board.tsx`

## 5. الـ scope
**جوه:** فتح التعديل فورًا + hint
**برا (دلوقتي):** تسمية تلقائية

## 6. التوافق
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG (إجباري، [AGENTS.md](../../../../AGENTS.md)).

## 7. معايير القبول
- [ ] [e2e] **B** رسم frame ثم كتابة الاسم من غير دبل كليك
- [ ] [e2e] Escape يلغي من غير ما يبوّظ الـ frame
- [ ] [manual] الـ hint بيظهر مرة واحدة

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## 8. المخاطر
n/a

## 9. خطة الاختبار
الـ e2e في `e2e/specs/uat-*.spec.ts` (التاسك دي بتضيف spec أو أكتر)، والـ unit في `web/test/`، وإعادة الـ UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة** (خطوة 0 في [الخطة](../../../plan-uat-fixes.md)).

## 10. ملفات إضافية في الفولدر
`mockups/` للـ mockups/POC (HTML)، و`notes/` لأي بحث. فاضيين لحد ما حد يحتاجهم.
