# Task template

كل task (`T-NNN`) ليها فولدر `docs/engineering/version-N/T-NNN-<slug>/` وفيه `spec.md` **بالشكل ده بالظبط** (انسخ الباقي من تحت الخط). نفس الحقول موجودة كـ properties في Notion، فالاتنين لازم يتطابقوا (انظر "Notion sync" تحت).

الـ plan-new-feature بيكتب الـ spec بالقالب ده، والـ finalize-task بيحدّث الحقول (Status, PR, Commit, Docs touched) ويزامن Notion.

## الحقول (header table، بالترتيب ده بالظبط، وهو نفس ترتيب صفحة Notion)

| الحقل | القيم | Notion property |
|---|---|---|
| Task | `T-NNN` (آخر رقم في [release-tracker](release-tracker.md) + 1) | Task ID |
| Status | `To Do` · `In Progress` · `Shipped` · `Dropped` (في الـ tracker المحلي: planned / in progress / shipped / dropped) | Status |
| Reporter | الاسم الكامل من `git config user.name` (نفس الشخص في Notion، بيتدوّر عليه بالإيميل من `git config user.email`). ما يتخمّنش | Reporter |
| Assignee | اللي بينفّذ، وبنفس القاعدة (افتراضيًا هو الـ Reporter) | Assignee |
| Priority | `P0` (بتحرج المستخدم) · `P1` (بتبطّأه) · `P2` (تحسين صغير) · `Measure` (قياس/تحقق) | Priority |
| Type | `Fix` · `Feature` · `Measure` · `Docs` | Type |
| PR | رابط الـ PR، أو `-` لو commit مباشر على main | PR |
| Summary | سطر أو اتنين: إيه هي وإيه الفايدة. **ده الـ Summary الوحيد** (مفيش قسم Summary تاني) | Summary |
| Created | تاريخ إنشاء الـ task (YYYY-MM-DD) | Created at (تلقائي) |
| Last updated | تاريخ آخر تعديل في الـ spec أو الـ status (YYYY-MM-DD). **اتحدّث مع أي تعديل** | Last updated (تلقائي) |

تحت الجدول سطر واحد: `PRD: [..] · Notion: <url الصف>`.

**في صفحة Notion كل الحقول دي ظاهرة تحت العنوان** (Task ID، Status، Reporter، Assignee، Priority، Type، PR، Created at، Last updated)، وSummary في الـ sidebar. أي تعديل في الـ spec أو الـ status لازم يحدّث `Last updated` محليًا (Notion بيحدّثه لوحده).

**مش في الـ header:** Commit، Legacy ID، Docs touched، Version، Spec. دي بتتسجّل في [release-tracker](release-tracker.md) (الـ commit، الـ ID القديم، الـ docs اللي اتلمست) والـ spec هو الملف نفسه، والـ version هو اسم الفولدر `version-N/`.

## الأقسام (بالترتيب، مفيش قسم بيتشال: لو مش ينفع اكتب `n/a` وليه)

1. **What / Why / How**: *What* (المشكلة بمثال حقيقي)، *Why* (ليه مهمة)، *How* (الحل خطوة خطوة + الملفات).
2. **Acceptance criteria**: checkboxes قابلة للقياس، كل واحدة بعلامة `[unit]` `[e2e]` `[UAT]` `[manual]`، والـ blockers بـ **B**. Done = كل الـ B + ≥ 80% من الباقي.
3. **Scope**: In scope / Out of scope (ولكل out السبب أو التاسك اللي بعده).
4. **Edge cases**: حالات مختلفة ممكن نضيفها أو لازم نحسب حسابها (بورد فاضية، بورد قديمة، RTL، touch، بورد كبيرة…).
5. **Open questions**: اللي لسه محدش حسمه، **ومعاه إجابتك المقترحة** و«مين يحسمها». اللي بيوقف البناء بيتعلّم `[CRITICAL]` (انظر skill `implement-task`).
6. **Competitors**: جدول قصير (مين عنده، إزاي، مصدر + تاريخ). `unknown` لو ما اتبحثش (skill `groom-task` بيملاه).
7. **Compatibility, Risks, Test plan**.
8. **Review after a month**: بيتملى بعد 30 يوم من الـ Shipped: تاريخ المراجعة، الـ outcome الفعلي، هل المقياس اتحرك، هل نحتاج task تانية.

## Notion sync

قاعدة بيانات Notion: **System Design Tasks** (جوه صفحة System Design Practicals). لينكها في [AGENTS.md](../../AGENTS.md).

- **أي task جديدة** = صف جديد في Notion بنفس الـ Task ID، والـ page body = Acceptance + Scope + Edge cases + Open questions + لينك للـ spec (الـ Summary property بس، مش في الـ body). بيتعمل في `plan-new-feature`.
- **أي تغيير Status/PR/Last updated** في الـ spec أو الـ tracker لازم يتعمل في صف Notion بنفس الوقت (الـ Commit والـ Docs touched في الـ tracker بس) (`finalize-task` بيعمله). الـ spec في الريبو هو الأصل لو في اختلاف في النص، والـ Notion هو الأصل لـ Assignee.
- لو أدوات Notion مش متاحة: اعمل التعديل المحلي، وقول صراحة إن Notion محتاج sync، وما تكتبش إنه اتزامن.

---

```markdown
# T-NNN: <Title>

| Field | Value |
|---|---|
| Task | T-NNN |
| Status | To Do |
| Reporter | <اسم> |
| Assignee | <اسم أو -> |
| Priority | P0 / P1 / P2 / Measure |
| Type | Fix / Feature / Measure / Docs |
| PR | <url أو -> |
| Summary | <سطر أو اتنين> |
| Created | YYYY-MM-DD |
| Last updated | YYYY-MM-DD |

PRD: [PRD-NNNN](../../prd/PRD-NNNN-slug.md) · Notion: <url الصف>

## What / Why / How
**What:** ...
**Why:** ...
**How:**
- ...
Files: `path`

## Acceptance criteria
- [ ] [e2e] **B** ...

## Scope
**In scope:** ...
**Out of scope:** ... (السبب)

## Edge cases
- ...

## Open questions
- [CRITICAL] ... → إجابتي المقترحة: ... (يحسمها: <مين>)

## Competitors
| Tool | Has it? | How | Source + date |
|---|---|---|---|

## Compatibility
...

## Risks
...

## Test plan
...

## Review after a month
- Review date: -
- Outcome: -
```
