# T-100: الـ AI workflow: CI للـ gates، code review قبل الـ finalize، أرقام T من غير تصادم، record-tdr، وskills لـ Cursor

| Field | Value |
|---|---|
| Task | T-100 |
| Status | Shipped |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | P1 |
| Type | Docs |
| PR | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/69 |
| Summary | CI بيتحقق من الـ PR metadata (رقم الـ task، الـ template، screenshots للـ UI، حقل TDR)، وفيه code review قبل الـ finalize، وأرقام الـ T ما بتتصادمش، وskill للـ TDR، وCursor بيشوف نفس الـ skills |
| Created | 2026-12-17 |
| Last updated | 2026-12-17 |

TDR: [TDR-0009](../../decisions/TDR-0009-ci-gates-review-and-collision-free-ids.md) · Notion: https://app.notion.com/p/43953313d7b181ee8eccde43f0ad7f87

## What / Why / How
**What:** نسد 6 نقط ضعف في الـ AI workflow ظهرت في مقارنته بـ workflow منصة YT.
**Why:** `check:docs` والـ tests كانوا بيشتغلوا بس لو الـ agent افتكر (مفيش CI)، ومفيش code review، وكل task كان ليها commit «Records» زيادة، وفيه 15 worktree ميتة، ومفيش skill للـ TDR، وCursor ما بيشوفش الـ skills. وكمان `task new` كان ممكن يدّي رقم محجوز في worktree تانية (T-099).
**How:**
- `.github/workflows/pr-metadata.yml` + `scripts/pr-metadata.mjs` (ومعاه tests): رقم الـ task في الـ title والـ body والـ branch، أقسام Summary/What/Why/Testing من `.github/PULL_REQUEST_TEMPLATE.md`، صورة في `## Screenshots` لو فيه UI، وحقل `TDR:` في الـ spec.
- قالب الـ spec فيه `TDR:` إجباري، و`plan-new-feature` بيحسمه لكل task (من TDR-0008 ما اتكتبش TDR لأن الخانة ما كانتش موجودة).
- `implement-task`: خطوة `code-review` (medium) قبل التسليم.
- `finalize-task`: لينك الـ PR بـ `--amend` على commit الـ task، وما فيش merge من غير CI، و`git worktree prune` وشيل الـ worktrees النضيفة اللي اتدمجت.
- `scripts/task.mjs`: الرقم الجاي = أعلى رقم في الـ tracker والـ branches وtrackers الـ worktrees. `check-docs.mjs`: التكرار بيفشل، والفجوة تحذير.
- `record-tdr` skill جديد، و`.cursor/skills` → `../.claude/skills`.
Files: `.github/workflows/pr-metadata.yml`, `.github/PULL_REQUEST_TEMPLATE.md`, `scripts/pr-metadata*.mjs`, `scripts/validate-pr.mjs`, `docs/engineering/task-template.md`, `scripts/task.mjs`, `scripts/check-docs.mjs`, `.claude/skills/{implement-task,finalize-task,plan-new-feature,record-tdr}`, `.cursor/skills`, `AGENTS.md`, TDR-0009

## Acceptance criteria
- [x] [manual] **B** `npm run task -- next` بيدّي T-100 مش T-099 والـ T-099 محجوزة في worktree بس
- [x] [manual] **B** `npm run check:docs` بيعدّي مع فجوة T-099 (تحذير) وبيفشل لو فيه رقم متكرر
- [x] [unit] **B** قواعد الـ PR metadata (9 tests): رقم الـ task، الأقسام، الـ template الفاضي بيفشل، screenshots للـ UI، وحقل TDR
- [ ] [manual] **B** الـ PR metadata workflow بيشتغل على الـ PR ده وأخضر
- [x] [manual] `.cursor/skills` بيعرض نفس الـ 8 skills
- [x] [manual] `git worktree prune` شال 14 سجل لـ worktrees اتمسح فولدرها

## Scope
**In scope:** الـ CI، الـ skills، الـ task script، الـ docs gate، الـ TDR.
**Out of scope:** tsc وlint وtests وe2e في الـ CI (Yasser عايز الـ CI للـ metadata بس)، الـ TDRs القديمة للـ tasks اللي فاتت، branch protection على GitHub (إعداد يعمله Yasser بنفسه)، مسح الفولدرات اليتيمة في `.claude/worktrees` (محتاج موافقة).

## Edge cases
- Branch الـ task نفسه اسمه فيه الرقم: `task new` بيتجاهل الـ branch الحالي.
- الـ PR فيه commit واحد بس: الـ `--amend` بيعدّل عليه هو ونفس الـ PR.

## Open questions
- Decided: الـ CI بيتحقق من الـ PR metadata بس (Yasser، 2026-12-17).
- Decided: الـ PR اللي بيغيّر UI لازم يبقى فيه screenshots (Yasser، 2026-12-17).

## Competitors
n/a (tooling داخلي)

## Compatibility
ما فيش تغيير في الكود ولا في البوردات المتحفظة.

## Risks
CI أحمر بسبب حاجة موجودة قبل كده هيوقف الـ merges لحد ما تتصلّح.

## Test plan
تشغيل `task next` و`check:docs` محليًا، وإن الـ Checks workflow يشتغل على الـ PR ده.

## Review after a month
- Review date: 2027-01-16
- Outcome: -
