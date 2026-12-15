# T-086 (P2.3): صياغة اتجاه الـ picker في الـ RTL

Status: planned        Date: 2026-12-15        Owner: Yasser
Version: 1 (P2)        Persona: interviewee
PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md)        TDRs: —        Source: [plan-uat-fixes.md](../../../plan-uat-fixes.md), [uat-interview-comparison.md](../../../uat-interview-comparison.md)

## 1. المشكلة
الـ picker بيكتب «Object Storage ← Worker» والسهم بيشاور يمين لشمال فممكن يتفهم عكسي لمتحدث إنجليزي؛ labels الـ edges LTR وسط واجهة RTL (friction #10).

## 2. ليه مهم
الاتجاه هو معنى الـ edge.

## 3. اللي عند المنافسين
| Tool | عنده؟ | إزاي | مصدر + تاريخ |
|---|---|---|---|
| PaperDraw | unknown | unknown. | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش لهذا التاسك؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | — |

## 4. الحل
- صيغة صريحة «Worker يبعت لـ Object Storage» بدل `←`.

**الملفات:**
- `web/src/features/board/ConnectPicker.tsx`
- `web/src/features/board/EdgeInspector.tsx`

## 5. الـ scope
**جوه:** الصيغة في الـ picker والـ inspector والـ toast
**برا (دلوقتي):** تغيير اتجاه الـ labels نفسها

## 6. التوافق
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG (إجباري، [AGENTS.md](../../../../AGENTS.md)).

## 7. معايير القبول
- [ ] [e2e] النص الجديد في الـ picker والـ toast
- [ ] [manual] RTL و LTR (patterns.md → RTL)

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## 8. المخاطر
يأثر على نص الـ toast في T-074.

## 9. خطة الاختبار
الـ e2e في `e2e/specs/uat-*.spec.ts` (التاسك دي بتضيف spec أو أكتر)، والـ unit في `web/test/`، وإعادة الـ UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة** (خطوة 0 في [الخطة](../../../plan-uat-fixes.md)).

## 10. ملفات إضافية في الفولدر
`mockups/` للـ mockups/POC (HTML)، و`notes/` لأي بحث. فاضيين لحد ما حد يحتاجهم.
