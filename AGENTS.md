# AGENTS.md: اقرأ ده الأول (أي AI agent بيشتغل في الريبو)

System Design Game: لعبة تعليم + Playground لتصميم الأنظمة. البنية في [README.md](README.md). التواصل مع Yasser بعربي مصري بـ English tech terms.

## المراجع الإجبارية (database الريبو)

| المجلد | بيحكم إيه |
|---|---|
| [docs/design-system/](docs/design-system/README.md) | **أي شكل أو UI**: tokens، components، patterns |
| [docs/engineering/architecture.md](docs/engineering/architecture.md) | **أي كود في `web/`**: UI / components / business logic (`core/`) والـ dependencies والاختبار ([TDR-0008](docs/engineering/decisions/TDR-0008-three-layers-ui-components-core.md)) |
| [docs/engineering/](docs/engineering/README.md) | القرارات (TDR)، الـ requirements (PRD)، وسجل الـ tasks |
| [docs/engineering/release-tracker.md](docs/engineering/release-tracker.md) | رقم كل task `T-NNN` وإيه اتعمل |
| [docs/engineering/task-template.md](docs/engineering/task-template.md) | **قالب أي task** (الحقول والأقسام). كل `spec.md` لازم يتبعه |
| [Notion: System Design Tasks](https://app.notion.com/p/43753313d7b18055a52ccea0fe1a15c8) | لوحة الـ tasks (Board: To Do / In Progress / Shipped، Reporter، Assignee، PR). **نفس الـ T-NNN والحقول** بتتزامن معاها |
| `docs/engineering/version-N/T-NNN-<slug>/` ([version-1](docs/engineering/version-1/README.md)) | **spec كل task** (`spec.md`) + `mockups/` و`notes/` لو في POC. **افتح فولدر الـ task قبل ما تشتغل عليها** |
| [docs/competitors/](docs/competitors/README.md) · [docs/plan-*.md](docs) | معرفتنا عن المنافسين، والخطط الأصلية |

## القواعد (إجبارية، مش اختيارية)

### قبل ما تبدأ أي task
1. اقرأ آخر 10 أسطر من [release-tracker.md](docs/engineering/release-tracker.md)، وفهرس [TDRs وPRDs](docs/engineering/README.md)، وافتح اللي يخص المنطقة اللي هتلمسها. **ما تعاكسش TDR `accepted`.** شايفه غلط؟ اقترح TDR جديد يحل محله واسأل Yasser.
2. هتغيّر UI (أي `.tsx` أو `.css` ظاهر للمستخدم)؟ **اقرأ [docs/design-system/](docs/design-system/README.md) كله قبل ما تكتب سطر**: [tokens](docs/design-system/tokens.md)، [components](docs/design-system/components.md)، [patterns](docs/design-system/patterns.md). استخدم اللي موجود، ومفيش لون/ظل/radius/حجم مكتوب بإيدك.
2b. هتكتب أو تغيّر كود في `web/`؟ **اقرا [architecture.md](docs/engineering/architecture.md) قبل ما تكتب سطر**: الـ UI تعرض، الـ components بتاخد props وبتطلّع events، و**كل الـ business logic في `core/`** من غير React ولا DOM ولا storage مباشر، ومعاه unit test في `web/test/` من غير ما الـ UI تدخل. ما تحطش قاعدة جديدة في component أو hook أو `BoardController.ts`. الـ spec لازم تقول كل خطوة في الـ How في أنهي طبقة.
3. الـ task مخططة بالفعل (Status `planned`)؟ افتح الـ `spec.md` بتاعها من عمود الـ tracker واشتغل بيها، وغيّر Status لـ `in progress`. جديدة؟ سطر جديد برقم = آخر رقم + 1، وفولدر `docs/engineering/version-N/T-NNN-<slug>/spec.md` (skill `plan-new-feature` بيعمله).

### Notion (لوحة الـ tasks)
- **task جديدة:** اكتب الـ spec بـ [القالب](docs/engineering/task-template.md) **وضيف صف في Notion** (نفس Task ID والحقول: Status، Priority، Type، Reporter، Assignee، Priority، Type، Summary، PR)، وحط لينك الصف في حقل Notion في الـ spec.
- **كل تغيير Status / PR:** حدّثه في الـ spec والـ tracker **وصف Notion** (الـ Commit والـ Docs touched في الـ tracker بس) في نفس الوقت. لو Notion مش متاح، قول صراحة إنه محتاج sync.
- **Reporter وAssignee (إجباري):** اقرأ الهوية من الـ git: `git config user.name` (الاسم الكامل زي ما هو مكتوب) و`git config user.email`. دوّر على نفس الشخص في Notion (`notion-get-users`، بالإيميل الأول وبعدين بالاسم) واكتبه Reporter وAssignee في الصف بالـ user الحقيقي، وفي الـ spec بالاسم الكامل نفسه. ما تخمّنش الاسم ولا تكتب اسم ثابت. ما لقيتوش في Notion؟ سيب الخانة فاضية وقول ده صراحة.
- الـ spec في الريبو هو الأصل للنص، وNotion هو الأصل للـ Assignee.

### أثناء الشغل
4. أخدت **قرار تقني** (مكتبة، شكل data، طريقة، قاعدة)؟ اكتب `TDR-NNNN` من [القالب](docs/engineering/decisions/_template.md) وضيفه لفهرس [engineering/README](docs/engineering/README.md).
5. الـ **scope اتغيّر** أو feature جديدة؟ اكتب/حدّث `PRD-NNNN` من [القالب](docs/engineering/prd/_template.md). feature كبيرة أو scope مش واضح: استخدم skill `plan-new-feature` الأول.
6. غيّرت UI؟ **حدّث [docs/design-system/](docs/design-system/README.md)** (token/component/pattern اللي اتغيّر) **وضيف سطر في [CHANGELOG](docs/design-system/CHANGELOG.md)**. نفس الـ PR.
7. غيّرت شكل بيانات متحفظة (board، template، share)؟ لازم migration، وفتح البوردات القديمة من غير تعديل ([TDR-0003](docs/engineering/decisions/TDR-0003-boards-in-localstorage-versioned.md)).

### قبل ما تقفّل
8. حدّث سطر الـ task (والـ spec وصف Notion): Status = `shipped`، ورقم الـ PR/commit، وعمود «Docs اللي اتلمست» (`TDR-…`، `PRD-…`، `DS`).
9. شغّل `npm run check:docs`. لو فشل، **مش خلصت**. الـ skill `finalize-task` بيشغّله قبل الـ commit.

## السيكونس لأي task

```
اقرأ المراجع → plan (spec لو كبيرة) → T-NNN in progress → TDR/PRD لو في قرار/scope
  → build + tests → design-system + CHANGELOG لو UI → T-NNN shipped → npm run check:docs → finalize-task
```

## أوامر

```bash
cd web && npm run dev                          # React
npm run serve:legacy                           # legacy على :4173
cd web && npx tsc -p . --noEmit && npx vitest run
E2E_TARGET=react E2E_PORT=<port> npx playwright test <spec>
npm run check:docs                             # بوابة الـ docs
```

## Skills في `.claude/skills/`
- `plan-new-feature`: بيكتب الـ spec بالقالب ويحجز `T-NNN` ويضيف صف Notion (docs بس).
- `groom-task`: بحث ومقارنة بالمنافسين (من `docs/competitors` وأونلاين) وتفكير معاك: أسئلة، تحسينات، variants وPOC. بيعدّل الـ spec والـ docs بس، ومش بيبني.
- `implement-task`: بينفّذ task واحدة بالظبط من الـ spec. بيوقف ويسألك لو في `[CRITICAL]` open question، وبيغيّر Status في الـ spec والـ tracker وNotion (To Do ← In Progress ← Shipped).
- `finalize-task`: branch ← commit ← PR ← merge، وبيشغّل `check:docs` وبيحدّث Notion.
- `ux-verification` · `uat-test` · `performance-audit`: قياس وتحقق.

**الترتيب المعتاد للـ task:** `plan-new-feature` ← `groom-task` (اختياري) ← `implement-task` ← `finalize-task`.
