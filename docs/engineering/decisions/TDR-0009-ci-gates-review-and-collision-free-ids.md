# TDR-0009: الـ gates بتشتغل في CI، وفيه code review قبل الـ finalize، وأرقام الـ T ما بتتصادمش

Status: accepted        Date: 2026-12-17
Task: T-100        Decided by: Yasser

## السياق
[TDR-0007](TDR-0007-spec-driven-and-docs-gate.md) عمل `npm run check:docs`، بس الريبو ما كانش فيه `.github` خالص، فالـ gate والـ tests كانوا بيشتغلوا لو الـ agent افتكر بس. ومفيش مراجعة للكود بين implement وmerge. و`npm run task -- new` كان بيقرا tracker الـ branch الحالي بس، فـ task محجوزة في worktree (T-099) كان ممكن رقمها يتاخد تاني، و`check:docs` كان بيرفض أي فجوة لما الـ tasks تتدمج بترتيب مختلف. وكمان كل task كان ليها commit «Records: PR link» زيادة على `main`.

## القرار
1. `.github/workflows/checks.yml` بيشغّل على كل PR لـ `main`: `check:docs`، و`tsc`، و`oxlint`، و`vitest`. والـ `finalize-task` ما بيعملش merge لو مفيش checks.
2. `implement-task` بيشغّل الـ `code-review` skill على `medium` قبل ما يسلّم، وبيصلّح اللي اتأكد.
3. `scripts/task.mjs` بياخد أعلى رقم T موجود في الـ tracker وفي كل الـ branches (local وorigin) وفي trackers كل الـ worktrees. و`check:docs` بيرفض التكرار بس، والفجوة بتبقى تحذير.
4. لينك الـ PR بيتضاف للـ commit الأخير بتاع الـ task (`--amend` على الـ branch بتاعها بس)، مش commit لوحده.
5. `record-tdr` skill للـ TDRs، و`.cursor/skills` symlink لـ `.claude/skills` علشان Cursor يشوف نفس الـ skills.

## البدايل اللي اتشافت
| البديل | ليه لأ |
|---|---|
| husky pre-push hook بس | بيتعدّى بـ `--no-verify` وما بيشتغلش على GitHub |
| `--squash` merge علشان commit الـ PR link يختفي | بيضيّع الـ commits المنطقية جوه الـ task |
| server أو ملف lock يحجز الأرقام | تقيل على ريبو شخص واحد؛ البحث في الـ branches كفاية |

## النتايج
- **بنكسب:** الـ gates مش بتعتمد على ذاكرة الـ agent، وفيه review قبل الـ merge، ومفيش رقمين T زي بعض.
- **بندفع:** دقيقتين CI في كل PR، و`--force-with-lease` بعد الـ amend.
- **لازم نراجعه لما:** حد تاني ينضم للريبو (محتاجين branch protection وreview بشري)، أو الـ e2e يبقى سريع كفاية إنه يدخل الـ CI.

## المراجع
[spec T-100](../done/T-100-ai-workflow-gates/spec.md) · [checks.yml](../../../.github/workflows/checks.yml) · [task.mjs](../../../scripts/task.mjs)
