---
name: record-tdr
description: Records a technical decision of the System Design game as a TDR (docs/engineering/decisions/TDR-NNNN-slug.md) from the template, with the next free number and its line in the engineering README index. Use when the user, or another skill (plan-new-feature, implement-task, groom-task), needs to write, amend or supersede a technical decision: a library, a data shape, a rule others must follow, a rejected alternative. Triggers in any language: "record a TDR", "اكتب TDR", "سجّل القرار ده", "نعمل TDR", "supersede TDR-0003".
---

# Record a TDR

One decision = one TDR. Report in the user's language (Egyptian Arabic with English tech terms). Docs only, no code.

## 1. Is it a TDR?

Yes: a library or tool, a data shape or storage format, a rule every agent/file must follow, a choice between real alternatives. No: a scope change (that is a `PRD-NNNN`), a single bug fix, wording. Unsure: ask one question.

## 2. Number and overlap (no reading the whole index)

```bash
ls docs/engineering/decisions/ | grep -o 'TDR-[0-9]*' | sort | tail -1     # next = this + 1
git branch -a --format='%(refname:short)' | xargs -I{} git ls-tree --name-only {} docs/engineering/decisions/ 2>/dev/null | grep -o 'TDR-[0-9]*' | sort -u | tail -1   # taken on another branch?
grep -il "<decision words>" docs/engineering/decisions/*.md
```
- Take the highest number seen anywhere + 1. Never reuse a number.
- A hit that already decides this: amend it instead (step 4). A hit that this decision breaks: the new TDR **supersedes** it. Never contradict an `accepted` TDR silently; superseding one needs Yasser's yes.

## 3. Write it

Copy `docs/engineering/decisions/_template.md` to `TDR-NNNN-<kebab-slug>.md` and fill every section, short:
- `Status: proposed` (Yasser accepts; write `accepted` only when he already said so in this conversation), `Date` = today, `Task: T-NNN`, `Decided by: Yasser` (or who decided).
- Context 3–6 lines with links; Decision in 1–2 sentences plus the paths that change; at least one alternative with why not; Consequences (gain, cost, when to revisit).

Add one line to the TDR table in `docs/engineering/README.md`, in number order:
`| [TDR-NNNN](decisions/TDR-NNNN-slug.md) | <decision in one line> | proposed |`

## 4. Amend or supersede

- Small correction to a `proposed` TDR: edit it in place.
- Change to an `accepted` one: a new TDR that says `Supersedes TDR-XXXX`; set the old one's Status to `superseded by TDR-NNNN` and update both index lines.

## 5. Hand back

Link the TDR from the task's spec header. Run `npm run check:docs`. One-line report: TDR number, status, what it supersedes (if anything). It goes into the same commit as the task (finalize-task); never commit on its own.
