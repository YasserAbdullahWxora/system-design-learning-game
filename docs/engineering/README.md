# Engineering

كل **القرارات** و**الـ requirements** والـ **release log** بتاعة المنتج. أي AI agent (أو إنسان) بيبدأ task لازم يقرأ هنا الأول، وبيكتب هنا لما بياخد قرار.

## الفهرس

| المجلد / الملف | فيه إيه | امتى تكتب فيه |
|---|---|---|
| [decisions/](decisions/) | **TDR** (Technical Decision Record): قرار تقني، ليه، وإيه البدايل | أي قرار بيصعب الرجوع فيه، أو بيأثر على أكتر من ملف، أو اتناقشنا فيه |
| [prd/](prd/) | **PRD** (Product Requirements): المشكلة، لمين، الـ scope، معايير القبول | feature جديدة، أو تغيير في scope موجود |
| [architecture.md](architecture.md) | **تقسيم الكود لـ UI / components / core** وقواعد الـ dependencies والاختبار | أي task فيها كود في `web/` |
| [task-template.md](task-template.md) | **قالب أي task** والحقول اللي بتتزامن مع Notion | عند كتابة أي spec |
| [notion-sync.md](notion-sync.md) | مرجع Notion الوحيد: الـ database، الـ properties، ومتى بيتحدّث | plan / start / finish |
| [release-tracker.md](release-tracker.md) | رقم كل task `T-NNN`، إيه اتعمل، إمتى، في أنهي PR، وإيه الـ docs اللي اتلمست | **كل task** |
| [../design-system/](../design-system/) | الـ UI | أي تعديل في UI |
| [v1/](v1/README.md) (وكل `v<N>/`) | الـ tasks اللي لسه ماخلصتش، فولدر لكل task باسمها: `T-NNN-<slug>/spec.md` + `mockups/` (POC وmock-ups) + `notes/` | بداية كل task (من `plan-new-feature`) |
| `done/` | نفس شكل الفولدرات، بس للـ tasks اللي Status بتاعها Shipped. `npm run task -- done` بينقل الفولدر هنا لوحده | لما تحتاج spec task خلصت |
| [../competitors/](../competitors/) | معرفتنا عن المنافسين | لما تبحث عن حاجة جديدة |

## الفرق بينهم

- **PRD** = *إيه* و*ليه* (المنتج). بيتغيّر لما الـ scope أو الـ acceptance يتغيّر.
- **Spec** (`v<N>/T-NNN-<slug>/spec.md`) = *إزاي* لـ task واحدة (الخطة التنفيذية). الـ POC والـ mock-ups بتتحط جنبها في `mockups/`. بتتقفل لما الـ task تخلص، وفولدرها بيتنقل من `v<N>/` لـ `done/`.
- **TDR** = *اخترنا إيه من بين إيه، وليه*. **ما بيتعدّلش بعد ما يتقبل** (بنكتب TDR جديد يحل محله ونعلّم القديم `superseded by`).
- **Tracker** = *إيه اللي حصل فعلًا*.

## القواعد لأي agent

1. **قبل ما تخطط أو تبني:** اقرأ (وافتح `spec.md` بتاعة الـ task لو متخططة) آخر 10 أسطر من [release-tracker.md](release-tracker.md)، وفهرس [decisions/](decisions/) و[prd/](prd/)، وافتح أي TDR/PRD يخص المنطقة اللي هتلمسها. **ما تعاكسش TDR مقبول.** لو شايف إنه غلط، اقترح TDR جديد يحل محله واسأل.
2. **أثناء الشغل:** قرار جديد؟ اكتب `TDR-NNNN` من [القالب](decisions/_template.md). الـ scope اتغيّر؟ حدّث/اكتب PRD من [القالب](prd/_template.md).
3. **قبل الـ PR:** سطر الـ task في الـ tracker (Status = shipped، والـ docs اللي اتلمست). `npm run check:docs` لازم يعدّي.
4. الترقيم: `TDR-NNNN` و`PRD-NNNN` بـ 4 أرقام، آخر رقم + 1، ومش بيتعاد. الـ task `T-NNN` بـ 3 أرقام.
5. اللغة: عربي مصري بـ English tech terms (زي باقي الـ docs). عناوين الملفات والـ IDs بالإنجليزي.

## فهرس الـ TDRs

| # | القرار | Status |
|---|---|---|
| [TDR-0001](decisions/TDR-0001-react-migration-screen-by-screen.md) | الانتقال لـ React (Vite + TS) شاشة بشاشة، والـ legacy متجمّد | accepted |
| [TDR-0002](decisions/TDR-0002-framework-free-core.md) | منطق اللعبة في `core/` TypeScript من غير framework، ومعاه parity tests | accepted |
| [TDR-0003](decisions/TDR-0003-boards-in-localstorage-versioned.md) | البوردات في localStorage بـ schema بيتعمله version وmigration، من غير backend | accepted |
| [TDR-0004](decisions/TDR-0004-share-link-in-url-fragment.md) | الـ share link جوه الـ URL fragment | accepted |
| [TDR-0005](decisions/TDR-0005-analytic-simulation-model.md) | الـ simulation نموذج تحليلي (queueing) مش benchmark | accepted |
| [TDR-0006](decisions/TDR-0006-design-system-two-faces.md) | الـ design system له وجهين: game shell حاد، وPlayground بـ radius | accepted |
| [TDR-0007](decisions/TDR-0007-spec-driven-and-docs-gate.md) | الشغل spec-driven، وكل task بتتسجّل وبتحدّث الـ docs | accepted |
| [TDR-0008](decisions/TDR-0008-three-layers-ui-components-core.md) | تلات طبقات: UI، components، وbusiness logic في `core/` لوحده | accepted |
| [TDR-0009](decisions/TDR-0009-ci-gates-review-and-collision-free-ids.md) | CI بيتحقق من الـ PR metadata (رقم الـ task، الـ template، screenshots للـ UI، حقل TDR)، وcode review قبل الـ finalize، وأرقام T من غير تصادم | accepted |

## فهرس الـ PRDs

| # | المنتج | Status |
|---|---|---|
| [PRD-0001](prd/PRD-0001-playground-as-a-product.md) | الـ Playground كمنتج لوحده | building |
| [PRD-0002](prd/PRD-0002-design-to-deploy.md) | من الـ design لـ infrastructure قابل للتنفيذ | draft |
| [PRD-0003](prd/PRD-0003-version-1-uat-fixes.md) | Version 1: إصلاحات ما بعد الـ UAT (T-074..T-092) | building |
