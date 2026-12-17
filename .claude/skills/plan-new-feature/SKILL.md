---
name: plan-new-feature
description: Plans a new feature for the System Design game the spec-driven way, before any code: checks the repo records and the competitor knowledge base (docs/competitors), researches online only when that has no answer, then writes the spec (docs/engineering/v<N>/T-NNN-slug/spec.md, from the task template), reserves the T-NNN in the tracker and adds the Notion row. Use as soon as the user says, in any words or language, that they want to build, add or plan a new feature, task or improvement ("عايزين نعمل فيتشر", "plan this", "اعمل spec", "نخطط الفيتشر دي", "هل حد عنده الفيتشر دي"), or when a task is large enough that its scope is unclear. It writes docs only, never source code.
---

# Plan a new feature

Output: one spec the team can read, one tracker row, one Notion row. Docs only, no source code.
Report in the user's language (Egyptian Arabic with English tech terms). Keep reading small: read only what the feature touches.

## 1. Read just enough

- `tail -10 docs/engineering/release-tracker.md` (never the whole file).
- `grep -il "<feature words>" docs/engineering/decisions docs/engineering/prd docs/engineering/v*/*/spec.md docs/engineering/done/*/spec.md`, then open **only** the TDR/PRD/specs that hit. Do not plan against an `accepted` TDR; if the feature must break one, say so in the spec and propose a superseding TDR.
- UI feature? Open `docs/design-system/README.md` (the index) and only the page the feature needs (tokens, components or patterns). The spec names which components and tokens it reuses.
- Code: grep the feature's words in `web/src/core` and `web/src/features`; say what exists and which files change. Architecture rule: every business rule lives in `core/` with a unit test (`docs/engineering/architecture.md`, read it once if the How touches `web/`). Saved boards must open unchanged (`migrateDesign`, TDR-0003).

## 2. Competitors: knowledge base first, internet last

- Read `docs/competitors/README.md` (matrix + "Last verified") and the folder of the relevant competitor. Fresh (under 90 days) = cite it, **do not search again**.
- Search online only when the KB has no answer **and** the feature is about interaction or something we cannot judge from docs. Use Claude in Chrome (read `anthropic-skills:chrome-browser`; one ToolSearch call). Not connected = say so and ask before using another browser. No sign-in, accounts or terms accepted.
- Write findings into `docs/competitors/<name>/` and update the matrix and "Last verified" (so nobody searches twice). Mark claims **verified / reported / unknown**; summarize in your own words with source URL and date.
- A feature that is clearly internal (refactor, docs, tooling) skips this step: write `n/a` in the Competitors section.

## 3. Ask only what changes the plan

Restate the feature in one sentence and its persona. Ask **one question at a time**, only about things the code and docs cannot answer. Everything else: take a sensible default and write it as `Assumed: ...` in Open questions. Mark anything that would change what gets built `[CRITICAL]` with your recommended answer.

## 4. Reserve and scaffold (one command)

```bash
npm run task -- new <slug> "<title>" --type Feature --priority P1
```

It picks the next `T-NNN`, creates `docs/engineering/v<N>/T-NNN-<slug>/spec.md` from `docs/engineering/task-template.md` (Reporter and Assignee = git user, dates, Status `To Do`) and adds the `planned` tracker row. **Do not read the template or the tracker for this.** Then fill the spec's sections (What/Why/How, Acceptance with `[unit]/[e2e]/[UAT]/[manual]` and **B** blockers, Scope, Edge cases, Open questions, Competitors, Compatibility, Risks, Test plan, Summary).

- How: say per step which layer it lives in (UI screen / component / `core/`) and which unit test covers each rule.
- Acceptance: each item testable and measurable. Done = every **B** + at least 80% of the rest.
- Split a big feature into several PR-sized tasks: run `new` once per task, in build order, riskiest first.

## 5. Decisions and records

- **TDR: decide it for every task, never skip.** Ask these about the How: does it add or change a data shape or saved format? add a library or tool? set a rule other code or agents must follow? pick an algorithm or approach over a real alternative? change an `accepted` TDR? Any yes = run the `record-tdr` skill (`proposed`; it picks the number and adds the index line) and put the link in the spec header's `TDR:` field. All no = write `TDR: none (<one-line reason>)`. The PR metadata check fails a PR whose spec still has the placeholder.
- New feature or changed scope = `PRD-NNNN` from `prd/_template.md` + the index line. Link both from the spec header.
- UI change: write under "Planned" in the right design-system page, or state which page changes at build time.
- **Notion:** add the row now (moment **plan** in `docs/engineering/notion-sync.md`), paste its URL into the spec's `Notion` field. Decide the type first: new behaviour = **Feature** (✨ template), something broken = **Bug** (🐞 template, `Type` = `Fix`); create the row with `notion-create-pages` and that template's `template_id` (ids and the icon/callout rules are in `notion-sync.md`, section «أيقونة الصفحة والتمبلت»), and write the same `Type` in the spec header. Measure and Docs tasks: no template, set the icon (📏 / 📝) in the create call.

## 6. Hand back

`npm run check:docs` must pass. Final message, short: spec path, `T-NNN` reserved, PRD/TDR written, 3 lines (problem, solution, scope), which competitors have it, open questions (mark `[CRITICAL]`), recommended first task. Ask one question: build T-NNN now (`implement-task`), or change the spec first? Do not start building.
