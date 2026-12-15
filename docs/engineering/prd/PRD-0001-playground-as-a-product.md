# PRD-0001: الـ Playground كمنتج لوحده

Status: building        Date: 2026-12-10        Owner: Yasser
Persona: interviewee, instructor
Tasks: T-011 وكل tasks الـ Playground بعدها (T-013..T-077)        Specs: [plan-playground-product.md](../../plan-playground-product.md)، [plan-metrics-decisions.md](../../plan-metrics-decisions.md)

> الـ PRD ده ملخص (باثر رجعي) للخطة الكاملة؛ الخطة هي التفاصيل وفيها الـ IDs القديمة (A/B/C/D).

## 1. المشكلة
اللي بيصمم سيستم (في مقابلة أو بيشرح لطلاب) محتاج أداة **يعتمد عليها**: شغله ما يضيعش، أرقامها صح وتتشرح، ويرسم بيها اللي في دماغه، ومبتبطّأش.

## 2. الهدف ومقياس النجاح
أداة يقدر بيها شخص يشرح تصميم كبير (زي Chat أو Facebook-like) بالرسم والأرقام. المقياس مش عدد الـ features: هو الـ UAT scorecard ([uat-interview-comparison.md](../../uat-interview-comparison.md)) ونتيجة الـ perf audit على لابتوب ضعيف.

## 3. الـ scope
**جوه (4 tracks):**
- **A. Estimation:** معادلات ظاهرة، تخزين على السنين، تكلفة على درجات، «طبّق» يبني، مقارنة بالـ simulation.
- **B. Use cases كـ templates:** رسمة + requirements + تقدير + brief، gallery، template من عندك، incidents.
- **C. Simulation:** per-node config، p95، validation قبل الـ run، سبب الفشل، مقارنة runs، autoscaling، retries، traffic متغيّر، fault experiments، cache modes، regions.
- **D. Board وexport:** share link، PDF/SVG/PNG، Mermaid/draw.io/Excalidraw، layers، presentation، command palette، persistence وerror boundary.

**برا:** يحيى والمقابلة والنجوم والـ XP (دي للكورس)، collaboration لايف، comments مشتركة، AI بيرسم من كلام، embed لايف. (محتاجين backend أو AI، [PRD-0002](PRD-0002-design-to-deploy.md) جزء منها.)

## 4. معايير القبول
- [x] Tracks A و B و C: كل التاسكات ✅ في [الخطة](../../plan-playground-product.md) (راجع [release-tracker](../release-tracker.md)).
- [x] [unit] invariants على 1000 graph، golden designs لكل use case.
- [ ] [UAT] الـ scorecard يعدّي الـ gate على use case الـ chat ([uat-test](../../../.claude/skills/uat-test/SKILL.md)).
- [ ] [manual] performance audit: يعدّي على لابتوب low-end ([performance-audit](../../../.claude/skills/performance-audit/SKILL.md)).

## 5. القرارات المرتبطة
[TDR-0001](../decisions/TDR-0001-react-migration-screen-by-screen.md)، [0002](../decisions/TDR-0002-framework-free-core.md)، [0003](../decisions/TDR-0003-boards-in-localstorage-versioned.md)، [0004](../decisions/TDR-0004-share-link-in-url-fragment.md)، [0005](../decisions/TDR-0005-analytic-simulation-model.md)، [0006](../decisions/TDR-0006-design-system-two-faces.md).

## 6. تاريخ التغيير
| التاريخ | Task | إيه اتغيّر في الـ scope |
|---|---|---|
| 2026-12-10 | T-011 | الـ Playground يبقى منتج لوحده، والـ interview/XP يتشالوا منه |
| 2026-12-15 | T-078 | اتحوّل لـ PRD (ملخص) بأثر رجعي |
