# AGENTS.md: اقرأ ده الأول (أي AI agent بيشتغل في الريبو)

System Design Game: لعبة تعليم + Playground لتصميم الأنظمة. البنية في [README.md](README.md). التواصل مع Yasser بعربي مصري بـ English tech terms.

## اقرأ بقدر الـ task بس (علشان الـ context)

ما تقراش كل الـ docs. اقرا اللي المنطقة بتاعتك محتاجاه:

| بتعمل إيه | اقرا إيه |
|---|---|
| أي task | `spec.md` بتاعها في `docs/engineering/v<N>/T-NNN-<slug>/` (لسه ماخلصتش) أو `docs/engineering/done/T-NNN-<slug>/` (Shipped) + الـ TDR/PRD اللي الـ spec بتشاور عليهم. **ما تعاكسش TDR `accepted`** (شايفه غلط؟ اقترح TDR جديد واسأل Yasser) |
| task جديدة | `tail -10` من [release-tracker.md](docs/engineering/release-tracker.md)، و`grep` في `decisions/` و`prd/` على كلمات الفيتشر. مش الفهرس كله |
| كود في `web/` | [architecture.md](docs/engineering/architecture.md) مرة واحدة: UI تعرض، components props/events، **كل الـ business logic في `core/`** (من غير React ولا DOM ولا storage مباشر) ومعاها unit test في `web/test/` ([TDR-0008](docs/engineering/decisions/TDR-0008-three-layers-ui-components-core.md)) |
| UI (`.tsx`/`.css` ظاهر) | [design-system/README.md](docs/design-system/README.md) (الفهرس) وبعدين الصفحة اللي محتاجها بس (tokens / components / patterns). استخدم الموجود، ومفيش لون/ظل/radius/حجم مكتوب بإيدك |
| بيانات متحفظة (board، template، share) | migration وفتح البوردات القديمة من غير تعديل ([TDR-0003](docs/engineering/decisions/TDR-0003-boards-in-localstorage-versioned.md)) |
| منافسين | [docs/competitors/](docs/competitors/README.md) الأول؛ ما تدورش أونلاين على اللي عندنا وعمره أقل من 90 يوم |

## السجلات (الـ flow بيتحكم فيها، Yasser ما بيلمسهاش)

كل task ليها `T-NNN`: spec بـ [القالب](docs/engineering/task-template.md) + سطر في [release-tracker](docs/engineering/release-tracker.md) + صف في Notion ([notion-sync.md](docs/engineering/notion-sync.md) هو المرجع الوحيد لـ Notion). **الـ AI بيشغّل الأوامر دي بنفسه عند كل انتقال بين الـ skills، من غير ما يطلب من Yasser ولا يسأله، ولا Yasser بيعدّل tracker أو spec أو Notion بإيده.** الجزء المحلي بأمر واحد، من غير ما تقرا الـ tracker أو القالب:

```bash
npm run task -- new <slug> "<title>"     # يحجز T-NNN + spec بالقالب + سطر tracker (planned)
npm run task -- start T-NNN              # In Progress في الـ spec والـ tracker
npm run task -- done T-NNN --docs "TDR-0009, DS"   # Shipped (finalize-task) ؛ و`pr T-NNN <url>` للـ PR
```

Notion بيتحدّث 3 مرات بس: plan (صف جديد)، start (In Progress)، finish (Shipped + PR). Reporter وAssignee من `git config user.name/email` ومن `notion-get-users`، ما بيتخمّنوش.

## القواعد عند التغيير

- **قرار تقني** (مكتبة، شكل data، قاعدة) = `TDR-NNNN` بالـ `record-tdr` skill (الرقم الجاي + القالب + سطر في فهرس [engineering/README](docs/engineering/README.md)). **scope اتغيّر** = `PRD-NNNN` من [القالب](docs/engineering/prd/_template.md).
- **غيّرت UI** = حدّث [docs/design-system/](docs/design-system/README.md) وضيف سطر في [CHANGELOG](docs/design-system/CHANGELOG.md) في نفس الـ PR.
- **قبل ما تقفّل:** `npm run check:docs` لازم يعدّي محليًا. وفي CI، [pr-metadata.yml](.github/workflows/pr-metadata.yml) بيرفض الـ PR لو ناقصه رقم الـ task، أو أقسام [الـ template](.github/PULL_REQUEST_TEMPLATE.md)، أو screenshots لتعديل UI، أو حقل `TDR:` في الـ spec ([TDR-0009](docs/engineering/decisions/TDR-0009-ci-gates-review-and-collision-free-ids.md)).
- **كل task بتحسم الـ TDR:** لينك لـ TDR أو `TDR: none (<السبب>)` في الـ spec، من الـ plan.

## الـ flow

```
plan-new-feature (spec + T-NNN + Notion)  →  groom-task (اختياري)  →  implement-task (start → build → verify → code review)  →  finalize-task (done + PR + CI أخضر + merge + Notion + مسح الـ branch والـ worktrees الميتة)
```

الـ records بتتكتب مرة عند البداية ومرة عند الـ finalize، مش بين كده.

## أوامر

```bash
cd web && npm run dev                          # React
npm run serve:legacy                           # legacy على :4173
cd web && npx tsc -p . --noEmit && npx vitest run
E2E_TARGET=react E2E_PORT=<port> npx playwright test <spec>
npm run check:docs                             # بوابة الـ docs
```

## Skills في `.claude/skills/`
`plan-new-feature` · `groom-task` · `implement-task` · `finalize-task` · `record-tdr` · `ux-verification` · `uat-test` · `performance-audit`. `.cursor/skills` هو symlink لنفس الفولدر، فـ Cursor بيشوف نفس الـ skills. الـ finalize بتتشغّل بالكلام («قفّل الـ task») من غير slash.
