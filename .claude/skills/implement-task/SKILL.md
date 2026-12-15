---
name: implement-task
description: Implements ONE planned task of the System Design game (a T-NNN with a spec in docs/engineering/version-N/T-NNN-slug/spec.md), end to end, and keeps the local spec, the release tracker and the Notion row in sync while doing it (To Do -> In Progress -> Shipped). Stops and asks first if the spec has a [CRITICAL] open question. Use when the user says, in any words or language, to build/implement/start/execute a specific task: "implement T-079", "نفّذ التاسك دي", "ابدأ T-081", "اشتغل على التاسك اللي احنا فيها", "implement task". It works on the one task in question only, never on its neighbours. For planning use plan-new-feature; for brainstorming and competitor research use groom-task; to close and merge use finalize-task.
---

# Implement one task

Scope: exactly **one** task, the one named by the user or the one this conversation is about (if it is ambiguous, ask which `T-NNN`).
Report in the user's language (Egyptian Arabic with English tech terms). The rules of the repo are in `AGENTS.md`; this skill is the order of work.

## 0. Read, before touching anything

1. `AGENTS.md`, then the task's `docs/engineering/version-N/T-NNN-<slug>/spec.md` (the template is `docs/engineering/task-template.md`), and anything in that folder (`mockups/`, `notes/`).
2. The last rows of `docs/engineering/release-tracker.md`, and every TDR/PRD the spec links. **Do not break an `accepted` TDR.**
3. If the task has UI: `docs/design-system/` (README, tokens, components, patterns).
4. Status check: the task must be `To Do` (or `In Progress` and resumed). `Shipped` or `Dropped`: say so and stop.

## 1. Gate: critical open questions

Read the spec's **Open questions**. Any line marked `[CRITICAL]`, or any question whose answer changes what gets built (data shape, scope, user-visible behaviour) and has no decision yet:
- **Stop and ask the user** (one message, all the critical questions together, each with your recommended answer). Do not start building, and do not move the status to `In Progress`.
- Write the answers into the spec (turn the question into a decision: `Decided: ... (YYYY-MM-DD)`), and into the Notion page body if it lists the question.
- Non-critical questions: take the recommended answer, write `Assumed: ...` in the spec, go on.
- A spec that still needs a mockup (the spec says so) and has none: ask, or produce a quick HTML mockup in `mockups/` first (never skip a stated mockup).

## 2. Start: set the status to In Progress (everywhere, now)

Same three places, same moment:
1. **Spec header:** `Status | In Progress` and `Last updated` = today.
2. **Tracker:** `docs/engineering/release-tracker.md` row `planned` -> `in progress`.
3. **Notion:** the row in *System Design Tasks* (data source `collection://43753313-d7b1-81b2-b695-000b000307f9`, URL in the spec's `Notion` field, find it by Task ID): `Status` = `In Progress` (Notion's `Last updated` moves by itself; Task ID, Reporter, Assignee, Priority, Type, Created at stay as they are).
If the Notion tools are not available, say so and continue; never claim a sync that did not happen.

If the spec's Assignee is empty or not the git user, set it from `git config user.name` / `user.email` (looked up in Notion with `notion-get-users`) when you start.

## 3. Build (test first)

- **Layers first** (`docs/engineering/architecture.md`, TDR-0008): read it before the first line of code. Business rules, calculations, validation and data shapes go in `web/src/core/` (pure TS: no react, document, window or direct localStorage; storage is injected) with a unit test in `web/test/` that needs no UI. Screens only compose components and call `core`; components take props and emit events. Never add a rule to a component, a hook or `BoardController.ts`: put it in `core/` and call it. Before finishing, grep `core/` for `react|document\.|window\.|localStorage`.

- Start with a **failing test** that proves the problem (the spec's "step 0"), then fix it. Unit in `web/test/` (pure logic goes in `web/src/core/`, TDR-0002), e2e in `e2e/specs/` (`E2E_TARGET=react E2E_PORT=<vite port> npx playwright test <spec>`).
- Follow the spec's *How* and *Scope*. **Out of scope stays out**; a good idea that is out of scope goes to Edge cases / Open questions in the spec, or to a new task via `plan-new-feature`, not into this change.
- Saved state must open old boards unchanged (TDR-0003, `migrateDesign`). Numbers changed on purpose: update golden snapshots deliberately and say so.
- UI change: reuse the design system, tokens only; then update `docs/design-system/` and add a line to `docs/design-system/CHANGELOG.md` (same change). Verify in a real browser (`preview_start`, then screenshots; `ux-verification` for the broader check).
- A technical decision you had to make: write a `TDR-NNNN` (`docs/engineering/decisions/_template.md`) and add it to the index. A scope change: update the PRD.
- Check as you go: `cd web && npx tsc -p . --noEmit && npx vitest run`, the touched e2e specs, lint if the project has it.

## 4. Verify against the spec

Walk the **Acceptance criteria** one by one and tick the boxes in the spec (`- [x]`) only for what you actually ran. Tell which `B` blockers pass, which `[UAT]`/`[manual]` items you could not run (and leave them unticked). Done = every **B** passes and at least 80% of the rest. If it is not met, the task stays `In Progress`: say what is missing.

## 5. Finish the records (same change as the code)

1. **Spec:** Status `Shipped` only when Done (above). Otherwise keep `In Progress`. Fill `PR` (or `-`) and set `Last updated` = today. Add the "Review after a month" date (today + 30 days) under *Review after a month*.
2. **Tracker row:** status, PR/commit column, "Docs touched" (`TDR-…`, `PRD-…`, `DS`).
3. **Notion row:** `Status` (`Shipped` or still `In Progress`) and `PR` (the PR URL once it exists; `finalize-task` fills it when the PR is opened). Never clear any other property.
4. `npm run check:docs` must pass.

## 6. Hand back

Final message, short: the task, what changed (files), test results with real numbers, acceptance items passed / not run, records updated (spec, tracker, Notion: done or "Notion not reachable"), and any new open question. Then one question: close it with `finalize-task` (commit, PR, merge), or keep working? Do **not** commit, push or merge yourself; that is `finalize-task`, on the user's words.

## Never

- Work on a second task, or "while I'm here" cleanups.
- Mark `Shipped` without running the checks; tick an acceptance box you did not run.
- Skip the Notion update silently; state it when it was not possible.
