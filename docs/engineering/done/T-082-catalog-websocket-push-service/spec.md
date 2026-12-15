# T-082: Catalog: WebSocket Gateway وPush Notification وService

| Field | Value |
|---|---|
| Task | T-082 |
| Status | Shipped |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | P1 |
| Type | Feature |
| PR | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/57 |
| Summary | مفيش WebSocket Gateway ولا Push Notification ولا Service عام في الـ catalog. |
| Created | 2026-12-15 |
| Last updated | 2026-12-15 |

PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md) · Notion: https://app.notion.com/p/43753313d7b181f98ca1f3ae1b5b8b54

## What / Why / How
**What:** مفيش WebSocket gateway ولا push notification ولا generic service. استخدمت Web Frontend كـ WS gateway و3rd-party API كـ push (friction #11).

**Why:** أي تصميم chat أو notifications بيحتاجهم؛ الـ candidate اللي بيرسم WhatsApp-like بيتوقعهم في الـ palette.

**How:**
- **WebSocket Gateway** يتصرف زي gateway بس بـ connections مفتوحة (`ADVANCED_BASES`).
- **Push Notification** يتصرف زي thirdparty؛ أسماء الـ cloud: AWS SNS/Pinpoint، GCP FCM، Azure Notification Hubs (`CLOUD_NAMES`) وله تسعير.
- **Service (custom)**: موجود فعلًا كـ «component بتاعك»؛ اسم أوضح في الـ palette بدل كارت جديد.

Files:
- `web/src/core/data.ts`
- ``ADVANCED_BASES``
- `web/src/core/cloud.ts`
- `web/src/features/playground/pricing.ts`

## Acceptance criteria
- [x] [unit] **B** كل كارت جديد له سلوك في الـ engine وسعر واسم لكل cloud
- [x] [unit] **B** golden designs (T-050) ما اتغيّرتش (أي تغيير مقصود يتوثّق)
- [x] [e2e] الكارتين في الـ palette ويتضافوا
- [x] [unit] بورد قديمة تفتح بدون تغيير
- [x] [DS] الأيقونات والـ category حسب design-system/components.md

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## Scope
**In scope:** كارتين جداد + إعادة تسمية مدخل الـ custom
**Out of scope:** كل catalog الـ AWS (PaperDraw عنده، مش هدفنا الآن)

## Edge cases
- WebSocket Gateway من غير App وراه
- Push من غير Worker
- custom component قديم بنفس الاسم
- تسعير لكل cloud

## Open questions
Assumed: الـ Push بيتحسب SPOF زي الـ 3rd party (بيتصرف زيه بالظبط) (2026-12-15).
- (اتحسمت بالافتراض) الـ Push بيتحسب SPOF زي الـ 3rd party (C5)؟ مقترح: آه. (يحسمها Yasser)

## Competitors
| Tool | Has it? | How | Source + date |
|---|---|---|---|
| PaperDraw | جزئي/مختلف | AWS catalog ضخم وبحث (reported/verified من UAT)؛ الـ mapping بتاعنا تقريبي. | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | - |

## Compatibility
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG ([AGENTS.md](../../../../AGENTS.md)).

## Risks
كل component جديد بيلمس engine وpricing وcloud: يتختبر بـ golden tests (TDR-0005).

## Test plan
e2e في `e2e/specs/uat-*.spec.ts`، وunit في `web/test/`، وإعادة الـ UAT في [T-092](../../v1/T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة.**

## Review after a month
(بيتملى بعد 30 يوم من الـ Shipped: الـ outcome الفعلي، هل المقياس اتحرك، وهل نحتاج task تانية.)
- Review date: 2027-01-14
- Outcome: -

`mockups/` (POC وmock-ups) و`notes/` جنب الملف ده لو احتجتهم.
