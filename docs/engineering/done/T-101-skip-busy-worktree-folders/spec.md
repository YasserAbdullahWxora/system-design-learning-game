# T-101: الـ finalize ما يمسحش فولدر worktree ميت لو فيه process شغال

| Field | Value |
|---|---|
| Task | T-101 |
| Status | Shipped |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | P1 |
| Type | Fix |
| PR | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/70 |
| Summary | الـ finalize ما بقاش يمسح فولدر worktree (ميت أو نضيف) لو فيه process شغال، زي session Claude أو dev server |
| Created | 2026-12-17 |
| Last updated | 2026-12-17 |

PRD: - · TDR: none (تصليح لقاعدة TDR-0009 من غير قرار جديد) · Notion: https://app.notion.com/p/43953313d7b181e49272d7de043e5678

## What / Why / How
**What:** خطوة «Delete dead worktree folders» وخطوة شيل الـ worktrees النضيفة في `finalize-task` بقوا بيسيبوا أي فولدر فيه process فاتح ملف أو واقف جواه.
**Why:** في finalize بتاع T-100، الفولدر `ts-core-port-b04b48` عدّى كل شروط «ميت» (git مش متابعه، والـ gitdir بتاعه مش موجود)، لكن كان فيه session Claude شغالة وnode process. القاعدة كانت هتمسحه وتبوّظ الـ session دي.
**How:**
- `lsof -n -Fn` مرة واحدة، وفلترة على `.claude/worktrees/`.
- `in_use <dir>`: المسار نفسه أو حاجة جواه بالظبط (`dir/`)، مش prefix في الاسم (`ts-core` ≠ `ts-core-port-…`).
- مفيش `lsof`: ما يتمسحش أي حاجة.
- كل فولدر بيتساب بيتطبع معاه السبب.
Files: `.claude/skills/finalize-task/SKILL.md`

## Acceptance criteria
- [x] [manual] **B** dry run للـ snippet من الـ skill: `ts-core-port-b04b48` (فيه process) اتساب بـ «in use»
- [x] [manual] **B** فولدر ميت للتجربة من غير process اتعلّم «dead» وكان هيتمسح
- [x] [manual] **B** prefix بس من اسم فولدر مشغول (`ts-core`) ما بيتحسبش in use
- [x] [manual] شيل الـ worktree النضيفة بقى بيشترط نفس الـ in-use check

## Scope
**In scope:** قاعدتين المسح في `finalize-task`.
**Out of scope:** الـ 10 worktrees الموجودة (فيها شغل أو مستخدمة).

## Edge cases
- process بيقفل بين الـ `lsof` والمسح: ممكن يتساب فولدر ميت للمرة الجاية، ودي غلطة في الاتجاه الآمن.
- مفيش `lsof` (مش macOS/Linux): ما يتمسحش حاجة.

## Open questions
- Assumed: مفيش TDR جديد؛ ده تصليح لقاعدة TDR-0009.

## Competitors
n/a (tooling داخلي)

## Compatibility
ما فيش تغيير في الكود ولا البوردات.

## Risks
`lsof` على الريبو كله بياخد ثانية أو اتنين، وده مقبول مرة في كل finalize.

## Test plan
الـ snippet بيتسحب من الـ skill ويتشغّل dry run (المسح متبدّل بـ echo) على فولدر ميت للتجربة وعلى الفولدر المشغول.

## Review after a month
- Review date: 2027-01-16
- Outcome: -
