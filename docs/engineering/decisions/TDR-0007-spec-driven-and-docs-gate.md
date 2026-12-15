# TDR-0007: الشغل spec-driven، وكل task بتتسجّل وبتحدّث الـ docs

Status: accepted        Date: 2026-12-15
Task: T-078        Decided by: Yasser

## السياق
الـ tasks كانت بتتتبع بأرقام خطة (A1, C12, D10) جوه `docs/plan-playground-product.md` من غير سجل لإيه اتعدّل ومين عدّله، والقرارات متفرقة في الـ commit messages والـ plans، والـ agents ما عندهمش مكان واحد يقروا منه قبل ما يعدّلوا UI.

## القرار
1. `docs/design-system/`: مرجع الـ UI. **إجباري** يتقرأ قبل أي تعديل UI، ويتحدّث (مع CHANGELOG) في نفس الـ PR.
2. `docs/engineering/`: TDRs وPRDs وrelease tracker. **إجباري** يتقرأ قبل التخطيط، وبيتكتب فيه لما قرار أو scope يتغيّر.
3. `docs/engineering/release-tracker.md`: كل task رقم `T-NNN` (بيبدأ من T-001)، بسطر واحد.
4. القواعد دي في [AGENTS.md](../../../AGENTS.md) (بيقرأه كل agent؛ `CLAUDE.md` بيستورده)، وفي skills: `plan-new-feature` (يقرأ ويكتب)، `finalize-task` (يشغّل `npm run check:docs`)، `ux-verification` (يقيس على الـ design system).
5. `npm run check:docs` ([scripts/check-docs.mjs](../../../scripts/check-docs.mjs)) بيرفض الـ branch لو UI اتغيّر من غير design-system/CHANGELOG، أو لو مفيش سطر جديد في الـ tracker.

## البدايل اللي اتشافت
| البديل | ليه لأ |
|---|---|
| Notion فقط | الـ agents شغالين في الريبو؛ الـ docs لازم تعدّي مع الـ PR وتتراجع معاه |
| ADR بالاسم المعتاد | استخدمنا «TDR» حسب تسمية الفريق |

## النتايج
- **بنكسب:** تاريخ واضح، وقرارات ما بتتنسيش، وUI متسق.
- **بندفع:** دقيقتين زيادة في كل task. الـ check بيمسك الغياب مش الجودة؛ المراجعة لسه لازمة.
