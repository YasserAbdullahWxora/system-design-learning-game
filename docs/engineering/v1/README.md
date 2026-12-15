# v1: إصلاحات ما بعد الـ UAT

المصدر: [plan-uat-fixes.md](../../plan-uat-fixes.md) و[uat-interview-comparison.md](../../uat-interview-comparison.md). الـ PRD: [PRD-0003](../prd/PRD-0003-version-1-uat-fixes.md).
كل خطوة في الخطة بقت **task** برقم `T-NNN` في [release-tracker](../release-tracker.md)، وفولدر باسمها فيه `spec.md`.

## شكل الفولدر (لكل version جاية: `v2/`… بنفس الشكل)

```
docs/engineering/v<N>/
  T-NNN-<slug>/
    spec.md          الـ spec (نفس هيكل plan-new-feature: المشكلة، الحل، scope، القبول، المخاطر، الاختبار)
    mockups/         mockups و POC (HTML) لو التاسك محتاجة، بنفس مرجعية docs/mockups/
    notes/           أبحاث أو screenshots أو أرقام قياس
```

الفولدرات `mockups/` و`notes/` بتتعمل لما حد يحتاجها (git مش بيحفظ فولدر فاضي).

> الـ tasks اللي Shipped فولدراتها في [`done/`](../done/)؛ هنا بس اللي لسه ماخلصتش.

## الترتيب

| Task | الخطوة | العنوان | Status |
|---|---|---|---|
| [T-074](../done/T-074-connect-keeps-every-edge/spec.md) | P0.1 | الـ connect ما يضيّعش edge | Shipped (في done/) |
| [T-075](../done/T-075-presentation-fit-and-titles/spec.md) | P0.3 | Presentation: fit وعناوين | Shipped (في done/) |
| [T-076](../done/T-076-auto-layout-grid-by-category/spec.md) | P0.2 | Auto-layout grid | Shipped (في done/) |
| [T-079](../done/T-079-validation-problem-vs-note/spec.md) | P1.1 | مشكلة مقابل ملاحظة | Shipped (في done/) |
| [T-080](../done/T-080-region-from-a-list/spec.md) | P1.2 | الـ region من قايمة | Shipped (في done/) |
| [T-081](../done/T-081-simulation-keeps-the-zoom/spec.md) | P1.3 | الـ simulation مايصغّرش الـ zoom | Shipped (في done/) |
| [T-082](../done/T-082-catalog-websocket-push-service/spec.md) | P1.4 | WebSocket Gateway وPush وService | Shipped (في done/) |
| [T-083](../done/T-083-edges-exit-points-and-labels/spec.md) | P1.5 | نقاط خروج الـ edges | Shipped (في done/) |
| [T-084](T-084-export-toast/spec.md) | P2.1 | toast التصدير | planned |
| [T-085](T-085-new-frame-opens-in-rename/spec.md) | P2.2 | frame جديد في وضع التسمية | planned |
| [T-086](T-086-picker-arrows-wording/spec.md) | P2.3 | صياغة الاتجاه في RTL | planned |
| [T-087](T-087-settings-triple-click/spec.md) | P2.4 | triple-click في الـ settings | planned |
| [T-088](T-088-measure-perf-16-nodes-with-simulation/spec.md) | M1 | قياس الأداء 16 node | planned |
| [T-089](T-089-export-download-e2e/spec.md) | M2 | الـ export بينزل فعلًا | planned |
| [T-090](T-090-tablet-and-dark-mode-big-design/spec.md) | M3 | tablet وdark mode | planned |
| [T-091](T-091-real-user-test/spec.md) | M4 | 3 مستخدمين حقيقيين | planned |
| [T-092](T-092-re-run-uat-and-compare/spec.md) | UAT-2 | إعادة الـ UAT | planned |

الترتيب المقترح (من الخطة): P0.1 → P0.3 → P0.2 (اتبنوا)، بعدها P1.1 وP1.2، بعدها P1.3 وP1.4 وP1.5، P2 مع أي PR قريب، وفي الآخر M1..M4 وT-092. وبعد P0 تبدأ **Deploy schema v3** ([PRD-0002](../prd/PRD-0002-design-to-deploy.md)).

## ملاحظة على T-074..T-076
اتبنوا قبل ما الـ specs دي تتكتب، ومعايير القبول فيها اتكتبت من الخطة. مفيش دليل لسه إنها كلها اتحققت؛ T-092 هو اللي يحسم. لو فشل بند، يتفتح task جديد برقم جديد، مش بيتعدّل القديم.
