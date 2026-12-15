# T-076 (P0.2): Auto-layout بـ grid حسب الـ category

Status: done-unverified        Date: 2026-12-15        Owner: Yasser
Version: 1 (P0)        Persona: interviewee
PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md)        TDRs: —        Source: [plan-uat-fixes.md](../../../plan-uat-fixes.md), [uat-interview-comparison.md](../../../uat-interview-comparison.md)

> **حالة البناء:** اتبنى في T-076 (commit `128ca12`: «loose cards tidy into a grid by category, new cards never pile up or leave the screen»). التحقق من الأرقام (≥ 70%) في T-092.

## 1. المشكلة
«رتّب البورد» رصّ كل الكروت في عمود واحد عند zoom 52%، والإضافة بالضغط كانت بتحط كروت برا الشاشة (Database، Topic). 14 drag يدوي عشان البورد تبقى قابلة للشرح (friction #1).

## 2. ليه مهم
أول حاجة بيشوفها الـ interviewer هي البورد. بورد مزحومة أو خارجة عن الشاشة معناها candidate ضايع.

## 3. اللي عند المنافسين
| Tool | عنده؟ | إزاي | مصدر + تاريخ |
|---|---|---|---|
| PaperDraw | جزئي/مختلف | الـ edges بتتداخل وبتعدّي من فوق الكروت (spaghetti)؛ الـ drop مابيحطش الكارت تحت الماوس بالظبط (verified، UAT 2026-12-15). | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش لهذا التاسك؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | — |

## 4. الحل
- `tidyLayout` يوزّع الكروت غير المتوصلة على أعمدة حسب الـ category بالترتيب edge → compute → data → async، جوه الشاشة الظاهرة.
- `addNode` (الإضافة بالضغط) يحط الكارت جوه الـ viewport ومايكوّمش فوق كارت.

**الملفات:**
- `web/src/core/layout.ts` (`tidyLayout`)
- `web/src/features/board/BoardController.ts` (`addNode`)

## 5. الـ scope
**جوه:** grid حسب الـ category للكروت غير المتوصلة؛ حد أدنى للـ zoom بعد الترتيب
**برا (دلوقتي):** routing الأسهم نفسه (P1.5 = T-083)

## 6. التوافق
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG (إجباري، [AGENTS.md](../../../../AGENTS.md)).

## 7. معايير القبول
- [ ] [e2e] **B** 16 كارت: كلهم داخل حدود البورد والـ zoom ≥ 70%
- [ ] [unit] **B** `tidyLayout` على 16 node من غير وصلات = ≥ 4 أعمدة، ومفيش overlap
- [ ] [e2e] كارت يتضاف بالضغط يظهر جوه الـ viewport
- [ ] [unit] ترتيب الأعمدة edge → compute → data → async

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## 8. المخاطر
لو في وصلات موجودة، الـ grid ممكن يكسر قراية الـ flow: القرار الحالي إن الـ grid للكروت **غير المتوصلة** فقط.

## 9. خطة الاختبار
الـ e2e في `e2e/specs/uat-*.spec.ts` (التاسك دي بتضيف spec أو أكتر)، والـ unit في `web/test/`، وإعادة الـ UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة** (خطوة 0 في [الخطة](../../../plan-uat-fixes.md)).

## 10. ملفات إضافية في الفولدر
`mockups/` للـ mockups/POC (HTML)، و`notes/` لأي بحث. فاضيين لحد ما حد يحتاجهم.
