---
name: implement-task
description: Implements ONE planned task of the System Design game (a T-NNN with a spec in docs/engineering/version-N/T-NNN-slug/spec.md), end to end, flipping the status to In Progress at the start (spec, tracker, Notion). Stops and asks first if the spec has a [CRITICAL] open question. Use when the user says, in any words or language, to build/implement/start/execute a specific task: "implement T-079", "نفّذ التاسك دي", "ابدأ T-081", "اشتغل على التاسك اللي احنا فيها", "implement task". Works on the one task only, never its neighbours. For planning use plan-new-feature; for research and variants use groom-task; to close, mark Shipped and merge use finalize-task.
---

# Implement one task

Exactly **one** task: the one named, or the one this conversation is about (ambiguous = ask which `T-NNN`).
Report in the user's language (Egyptian Arabic with English tech terms). Repo rules: `AGENTS.md`.

## 1. Read only what the task needs

0. **No `T-NNN`/spec for this work yet?** Run `plan-new-feature` first, automatically (don't ask the user to), then continue here with the new task.
1. The task's `spec.md` and its folder (`mockups/`, `notes/`). Status must be `To Do` or `In Progress` (resumed). `Shipped`/`Dropped`: say so and stop.
2. Only the TDRs/PRDs the spec links (**never break an `accepted` TDR**). Do not read the tracker or the TDR index.
3. Code in `web/`: read `docs/engineering/architecture.md` once. UI: `docs/design-system/README.md`, then only the page you need.

## 2. Gate: critical open questions

A `[CRITICAL]` line, or any open question whose answer changes data shape, scope or visible behaviour: **stop and ask** (one message, all questions, each with your recommendation). Write the answers into the spec as `Decided: ... (date)` (and the Notion body if it lists them). Others: take the recommendation, write `Assumed: ...`. A stated mockup that does not exist: build a quick HTML one in `mockups/` first.

## 3. Branch (automatic, before any edit)

The branch is named after the task folder: `claude/T-NNN-<slug>` (e.g. `claude/T-079-validation-problem-vs-note`).
```bash
git fetch origin --prune
B=claude/$(basename "$(dirname <spec path>)")
git rev-parse --git-dir --git-common-dir      # different = a worktree: keep its own branch, skip the rest
git show-ref --verify --quiet refs/heads/$B && git switch $B \
  || { git show-ref --verify --quiet refs/remotes/origin/$B && git switch --track origin/$B \
  || git switch -c $B; }
```
- Branch exists (local, or only on `origin`): **use it**, never create a second one for the same task.
- Doesn't exist: create it from the current HEAD (the working tree's uncommitted changes come with it).
- Already on it: nothing to do. If the switch is refused because of local changes that conflict, stop and ask; never stash, reset or discard.
- Never work on `main`. `finalize-task` reuses this branch.

## 4. Start (one command + one Notion call)

```bash
npm run task -- start T-NNN
```
Flips Status to In Progress in the spec header and the tracker row. Then Notion `Status` = `In Progress` (moment **start** in `docs/engineering/notion-sync.md`). No Notion tools = say so and go on.

## 5. Build (test first)

- Business rules, calculations, validation and data shapes go in `web/src/core/` (pure TS, no react/document/window/localStorage) with a unit test in `web/test/`. Components take props and emit events; never add a rule to a component, hook or `BoardController.ts`. Before finishing: `grep -rnE "react|document\.|window\.|localStorage" web/src/core`.
- Start with a failing test that shows the problem, then fix. e2e: `E2E_TARGET=react E2E_PORT=<vite port> npx playwright test <spec>`.
- Follow the spec's How and Scope. Out of scope stays out (a good idea goes to Open questions or a new task via `plan-new-feature`).
- Saved state opens old boards unchanged (TDR-0003, `migrateDesign`). Changed numbers on purpose: update golden snapshots and say so.
- UI: tokens and existing components only; update `docs/design-system/` and add a line to its `CHANGELOG.md` in the same change; check in a real browser (`preview_start`, screenshots).
- A technical decision = new `TDR-NNNN` + index line; a scope change = update the PRD.
- Checks as you go: `cd web && npx tsc -p . --noEmit && npx vitest run`, the touched e2e specs.

## 6. Verify and hand back

Walk the Acceptance criteria; tick `- [x]` only what you ran. Done = every **B** passes and at least 80% of the rest; otherwise say what is missing.
**Do not set Shipped, fill PR, or touch the tracker/Notion again here**: `finalize-task` does that once, in the same pass as the commit. Final message, short: what changed (files), test results with real numbers, items passed / not run, any new open question. One question: close it with `finalize-task`, or keep working? The user never edits records or runs `npm run task`: the flow does it. Never commit, push or merge yourself (that is `finalize-task`, on the user's words).

## Never

- Work on a second task or "while I'm here" cleanups; tick a box you did not run.
- Claim a Notion sync that did not happen.
