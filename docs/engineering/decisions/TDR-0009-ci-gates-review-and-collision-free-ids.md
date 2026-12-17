# TDR-0009: CI بيتحقق من الـ PR metadata، وفيه code review قبل الـ finalize، وأرقام الـ T ما بتتصادمش

Status: accepted        Date: 2026-12-17
Task: T-100        Decided by: Yasser

## السياق
الريبو ما كانش فيه `.github` خالص، فمحدش بيتأكد إن الـ PR واخد رقم task، ولا إن الـ body فيه What وWhy وTesting، ولا إن تعديل الـ UI معاه screenshots. ومن TDR-0008 (T-095) ما اتكتبش ولا TDR، مع إن tasks زي T-080 (شكل data الـ region) وT-098 (خوارزمية الـ layout) خدت قرارات، لأن قالب الـ spec ما فيهوش خانة TDR والـ plan كان بيعتبره اختياري. ومفيش مراجعة للكود بين implement وmerge. و`npm run task -- new` كان بيقرا tracker الـ branch الحالي بس، فـ task محجوزة في worktree (T-099) كان ممكن رقمها يتاخد تاني، و`check:docs` كان بيرفض أي فجوة لما الـ tasks تتدمج بترتيب مختلف. وكمان كل task كان ليها commit «Records: PR link» زيادة على `main`.

## القرار
1. `.github/workflows/pr-metadata.yml` بيشتغل على كل PR لـ `main` (ومع كل تعديل في الـ title أو الـ body)، والقواعد في `scripts/pr-metadata.mjs` ومعاها unit tests:
   - الـ title بيبدأ بـ `T-NNN:`، والـ body فيه `Task: T-NNN` بنفس الرقم، والـ branch لو فيه رقم يبقى نفسه، والـ task ليها سطر في الـ tracker وspec.
   - أقسام [الـ PR template](../../../.github/PULL_REQUEST_TEMPLATE.md): Summary وWhat وWhy وTesting موجودة ومش فاضية.
   - لو الـ PR غيّر ملفات UI (نفس تعريف `check:docs`)، لازم `## Screenshots` فيها صورة. الصور بتتحفظ في `screenshots/` جوه فولدر الـ task، في commit لوحده، واللينك بيبقى على الـ sha بتاعه علشان يفضل شغال بعد الـ merge.
   - الـ spec فيه `TDR:` يا إما لينك لـ TDR يا إما `none (<السبب>)`. والـ `plan-new-feature` بيحسمه لكل task بأسئلة محددة.
   - `check:docs` والـ tests فاضلين محليين في الـ skills، مش في الـ CI (اختيار Yasser).
   والـ `finalize-task` ما بيعملش merge لو مفيش checks.
2. `implement-task` بيشغّل الـ `code-review` skill على `medium` قبل ما يسلّم، وبيصلّح اللي اتأكد.
3. `scripts/task.mjs` بياخد أعلى رقم T موجود في الـ tracker وفي كل الـ branches (local وorigin) وفي trackers كل الـ worktrees. و`check:docs` بيرفض التكرار بس، والفجوة بتبقى تحذير.
4. لينك الـ PR بيتضاف للـ commit الأخير بتاع الـ task (`--amend` على الـ branch بتاعها بس)، مش commit لوحده.
5. `record-tdr` skill للـ TDRs، و`.cursor/skills` symlink لـ `.claude/skills` علشان Cursor يشوف نفس الـ skills.

## البدايل اللي اتشافت
| البديل | ليه لأ |
|---|---|
| husky pre-push hook بس | بيتعدّى بـ `--no-verify` وما بيشتغلش على GitHub |
| tsc وlint وvitest في الـ CI | Yasser عايز الـ CI للـ metadata بس؛ الـ checks دي بتتعمل محليًا في implement وfinalize |
| ارفع الصور كـ GitHub attachments | `gh` ما بيرفعش صور على الـ PR body، فالـ agent ما يقدرش يعملها لوحده |
| `--squash` merge علشان commit الـ PR link يختفي | بيضيّع الـ commits المنطقية جوه الـ task |
| server أو ملف lock يحجز الأرقام | تقيل على ريبو شخص واحد؛ البحث في الـ branches كفاية |

## النتايج
- **بنكسب:** كل PR مربوط بـ task، والـ body بيشرح What وWhy، وتعديل الـ UI بيبان بالصور، وكل task بتقول صراحةً خدت قرار تقني ولا لأ، وفيه review قبل الـ merge، ومفيش رقمين T زي بعض.
- **بندفع:** صور PNG جوه الريبو، و`--force-with-lease` بعد الـ amend. والـ CI ما بيمسكش tsc أو tests مكسورة لو حد عدّى الـ checks المحلية.
- **لازم نراجعه لما:** حد تاني ينضم للريبو (محتاجين branch protection وreview بشري)، أو الـ e2e يبقى سريع كفاية إنه يدخل الـ CI.

## المراجع
[spec T-100](../done/T-100-ai-workflow-gates/spec.md) · [pr-metadata.yml](../../../.github/workflows/pr-metadata.yml) · [pr-metadata.mjs](../../../scripts/pr-metadata.mjs) · [task.mjs](../../../scripts/task.mjs)
