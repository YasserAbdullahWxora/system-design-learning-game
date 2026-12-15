# T-082 (P1.4): Catalog: WebSocket Gateway وPush Notification وService

Status: planned        Date: 2026-12-15        Owner: Yasser
Version: 1 (P1)        Persona: interviewee
PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md)        TDRs: —        Source: [plan-uat-fixes.md](../../../plan-uat-fixes.md), [uat-interview-comparison.md](../../../uat-interview-comparison.md)

## 1. المشكلة
مفيش WebSocket gateway ولا push notification ولا generic service. استخدمت Web Frontend كـ WS gateway و3rd-party API كـ push (friction #11).

## 2. ليه مهم
أي تصميم chat أو notifications بيحتاجهم؛ الـ candidate اللي بيرسم WhatsApp-like بيتوقعهم في الـ palette.

## 3. اللي عند المنافسين
| Tool | عنده؟ | إزاي | مصدر + تاريخ |
|---|---|---|---|
| PaperDraw | جزئي/مختلف | AWS catalog ضخم وبحث (reported/verified من UAT)؛ الـ mapping بتاعنا تقريبي. | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش لهذا التاسك؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | — |

## 4. الحل
- **WebSocket Gateway** يتصرف زي gateway بس بـ connections مفتوحة (`ADVANCED_BASES`).
- **Push Notification** يتصرف زي thirdparty؛ أسماء الـ cloud: AWS SNS/Pinpoint، GCP FCM، Azure Notification Hubs (`CLOUD_NAMES`) وله تسعير.
- **Service (custom)**: موجود فعلًا كـ «component بتاعك»؛ اسم أوضح في الـ palette بدل كارت جديد.

**الملفات:**
- `web/src/core/data.ts`
- `ADVANCED_BASES`
- `web/src/core/cloud.ts`
- `web/src/features/playground/pricing.ts`

## 5. الـ scope
**جوه:** كارتين جداد + إعادة تسمية مدخل الـ custom
**برا (دلوقتي):** كل catalog الـ AWS (PaperDraw عنده، مش هدفنا الآن)

## 6. التوافق
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG (إجباري، [AGENTS.md](../../../../AGENTS.md)).

## 7. معايير القبول
- [ ] [unit] **B** كل كارت جديد له سلوك في الـ engine وسعر واسم لكل cloud
- [ ] [unit] **B** golden designs (T-050) ما اتغيّرتش (أي تغيير مقصود يتوثّق)
- [ ] [e2e] الكارتين في الـ palette ويتضافوا
- [ ] [unit] بورد قديمة تفتح بدون تغيير
- [ ] [DS] الأيقونات والـ category حسب design-system/components.md

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## 8. المخاطر
كل component جديد بيلمس engine وpricing وcloud: يتختبر بـ golden tests (TDR-0005).

## 9. خطة الاختبار
الـ e2e في `e2e/specs/uat-*.spec.ts` (التاسك دي بتضيف spec أو أكتر)، والـ unit في `web/test/`، وإعادة الـ UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة** (خطوة 0 في [الخطة](../../../plan-uat-fixes.md)).

## 10. ملفات إضافية في الفولدر
`mockups/` للـ mockups/POC (HTML)، و`notes/` لأي بحث. فاضيين لحد ما حد يحتاجهم.
