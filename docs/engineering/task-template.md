# Task template

كل task (`T-NNN`) ليها فولدر `docs/engineering/version-N/T-NNN-<slug>/` وفيه `spec.md` **بالشكل ده بالظبط** (انسخ الباقي من تحت الخط). نفس الحقول موجودة كـ properties في Notion، فالاتنين لازم يتطابقوا (انظر "Notion sync" تحت).

الـ plan-new-feature بيكتب الـ spec بالقالب ده، والـ finalize-task بيحدّث الحقول (Status, PR, Commit, Docs touched) ويزامن Notion.

## الحقول (header table)

| الحقل | القيم | Notion property |
|---|---|---|
| Task | `T-NNN` (آخر رقم في [release-tracker](release-tracker.md) + 1) | Task ID |
| Title | جملة واحدة | Task (title) |
| Status | `To Do` · `In Progress` · `Shipped` · `Dropped` (في الـ tracker المحلي: planned / in progress / shipped / dropped) | Status |
| Priority | `P0` (بتحرج المستخدم) · `P1` (بتبطّأه) · `P2` (تحسين صغير) · `Measure` (قياس/تحقق) | Priority |
| Type | `Fix` · `Feature` · `Measure` · `Docs` | Type |
| Author / Owner | اللي كتب الـ spec وبيمتلكها | Reporter |
| Assignee | اللي بينفّذ | Assignee |
| Version | `Version N` | Version |
| Created | تاريخ إنشاء الـ task (YYYY-MM-DD) | Created at (تلقائي) |
| PR | رابط الـ PR، أو `-` (commit مباشر على main) | PR |
| Commit | hash(es) بعد الـ merge | Commit |
| Legacy ID | رقم قديم من خطة (P0.1, C12…) أو `-` | Legacy ID |
| Docs touched | `TDR-NNNN`, `PRD-NNNN`, `DS`, أو `-` | Docs touched |
| Spec | مسار الـ spec في الريبو (لينك GitHub في Notion) | Spec |

## الأقسام (بالترتيب، مفيش قسم بيتشال: لو مش ينفع اكتب `n/a` وليه)

1. **Summary**: سطرين على الأكتر: إيه هي وإيه الفايدة.
2. **What / Why / How**: *What* (المشكلة بمثال حقيقي)، *Why* (ليه مهمة)، *How* (الحل خطوة خطوة + الملفات).
3. **Acceptance criteria**: checkboxes قابلة للقياس، كل واحدة بعلامة `[unit]` `[e2e]` `[UAT]` `[manual]`، والـ blockers بـ **B**. Done = كل الـ B + ≥ 80% من الباقي.
4. **Scope**: In scope / Out of scope (ولكل out السبب أو التاسك اللي بعده).
5. **Edge cases**: حالات مختلفة ممكن نضيفها أو لازم نحسب حسابها (بورد فاضية، بورد قديمة، RTL، touch، بورد كبيرة…).
6. **Open questions**: اللي لسه محدش حسمه، **ومعاه إجابتك المقترحة** و«مين يحسمها».
7. **Competitors**: جدول قصير (مين عنده، إزاي، مصدر + تاريخ). `unknown` لو ما اتبحثش.
8. **Compatibility, Risks, Test plan**.

## Notion sync

قاعدة بيانات Notion: **System Design Tasks** (جوه صفحة System Design Practicals). لينكها في [AGENTS.md](../../AGENTS.md).

- **أي task جديدة** = صف جديد في Notion بنفس الـ Task ID، والـ page body = Summary + Acceptance + Scope + Edge cases + Open questions + لينك للـ spec. بيتعمل في `plan-new-feature`.
- **أي تغيير Status/PR/Commit/Docs touched** في الـ spec أو الـ tracker لازم يتعمل في صف Notion بنفس الوقت (`finalize-task` بيعمله). الـ spec في الريبو هو الأصل لو في اختلاف في النص، والـ Notion هو الأصل لـ Assignee.
- لو أدوات Notion مش متاحة: اعمل التعديل المحلي، وقول صراحة إن Notion محتاج sync، وما تكتبش إنه اتزامن.

---

```markdown
# T-NNN: <Title>

| Field | Value |
|---|---|
| Task | T-NNN |
| Status | To Do |
| Priority | P0 / P1 / P2 / Measure |
| Type | Fix / Feature / Measure / Docs |
| Author (Reporter) | <اسم> |
| Assignee | <اسم أو -> |
| Version | Version N |
| Created | YYYY-MM-DD |
| PR | <url أو -> |
| Commit | <hash أو -> |
| Legacy ID | <أو -> |
| Docs touched | <TDR / PRD / DS أو -> |
| PRD | [PRD-NNNN](../../prd/PRD-NNNN-slug.md) |
| Notion | <url الصف> |

## Summary
...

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
- ... → إجابتي المقترحة: ... (يحسمها: <مين>)

## Competitors
| Tool | Has it? | How | Source + date |
|---|---|---|---|

## Compatibility
...

## Risks
...

## Test plan
...
```
