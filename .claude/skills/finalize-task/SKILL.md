---
name: finalize-task
description: Finishes the task just completed in this session: puts the work on its own branch (new branch, or the worktree's branch), commits it, rebases it on the latest main (rebase, never merge), pushes, opens a PR, waits for CI if the repo has any, then merges. Use it as soon as the user says, in any words or language (English or Egyptian Arabic), that the task should be closed out: "finalize this task", "finalize", "close this task", "ship it", "قفّل الtask دي", "خلاص قفّل", "خلّص الtask وادمجها", or /finalize-task. The user does not have to invoke it by name. Their words are the authorization to push, open the PR and merge, so it does not ask again at each step; it stops only on the conditions listed under "Stop and ask".
---

# Finalize task

Run this when the user says the task is finished, in plain words (no slash command needed), and the work is **done and verified**
(tests you ran pass, the change does what was asked). If it is not verified yet, verify first, then continue.
The user's words authorize: commit, rebase, push, open the PR, wait for CI, merge. Nothing beyond that
(no deleting other branches except this task's own after the merge, no touching other PRs, no force-push to anything but this task's own branch).

Report in the user's language. Keep each step to one line of output unless something goes wrong.

## 0. Look first

```bash
git status --short && git branch --show-current && git rev-parse --git-dir --git-common-dir
git fetch origin --prune
git log --oneline origin/main..HEAD
```

- **Worktree?** If `--git-dir` differs from `--git-common-dir`, this is a worktree: use its current branch, do not create another.
- **Main checkout on `main` (or the default branch)?** Create a branch first (step 1).
- **Main checkout on another branch with an open PR for unrelated work?** Do not pile onto it: make a new branch from here (step 1) and say the PR will be stacked, or branch from `origin/main` if the commits do not depend on it (check with `git merge-base --is-ancestor`, or just try the rebase in step 3).
- Note which commits belong to this task. Files the task did not touch (untracked notes, other people's edits) stay out; ask if unsure.

## 0b. Records (one command, then the gate)

The task's records are written **once, here** (implement-task leaves status In Progress):
```bash
npm run task -- done T-NNN --docs "TDR-0009, DS"   # Shipped + review date + tracker "Docs touched" (omit --docs if none)
npm run check:docs
```
- `done` also **moves the task folder** from `docs/engineering/v<N>/` to `docs/engineering/done/` and fixes the tracker's spec link. Check it: `ls docs/engineering/done | grep T-NNN` must hit and `ls docs/engineering/v*/ | grep T-NNN` must not. Stage the move (`git add -A docs/engineering/done docs/engineering/v*`) so the commit has the rename. Later steps (`task -- pr`) find the spec in `done/` by themselves.
- Fails on "UI files changed but the design system CHANGELOG did not" → update `docs/design-system/` and its `CHANGELOG.md`, rerun.
- Work out the docs touched yourself (`git diff --name-only`: TDR/PRD files, `docs/design-system/` = `DS`) and pass them in `--docs`. Never ask the user to fill records.
- Task never went through `implement-task` (status still `To Do`/no row)? Run `plan-new-feature`'s reservation (`npm run task -- new`) first, then continue; the user does not manage statuses.
- Did the task take a technical decision (→ TDR) or change the scope (→ PRD)? Missing file = write it first.
- Include these docs in the task's commit. Do not go on while the check fails.
- Notion is updated after the PR exists (step 5b).

## 1. Branch

Never commit on `main`. If the current branch is already the task's (`claude/T-NNN-<slug>`, made by `implement-task`) or a worktree's own branch, use it. Otherwise create `claude/T-NNN-<slug>` from the task folder's name (reuse it if it already exists locally or on `origin`).

```bash
git switch -c claude/T-NNN-<slug>   # skip if already on the task's branch or in a worktree with its own
```

## 2. Commit

Stage **only this task's files by name** (code, tests and its docs: tracker, design system, TDR/PRD) (no `git add -A`). Never commit `.env`, credentials, `test-results/`, `playwright-report/`.
One commit per logical change (the way the task was done), each message: a short title, a blank line, why in 2–4 lines.
**UI task** (any `web/src/**/*.tsx|css`, `web/index.html`, `legacy/css/` changed): the screenshots in the task folder's `screenshots/` (made by implement-task; missing = take them now with `preview_start`, the after state of every changed screen) go in their **own first commit** (`T-NNN: screenshots`), before the code commits. Step 5b amends only the last commit, so this commit's sha stays the same and the PR can link to it.
End the message with the attribution line from the session's system reminder when there is one.
If the work is already committed, skip this.

## 3. Rebase on main (never merge)

```bash
git fetch origin
git rebase origin/main
```

- Rebase also when the branch is stacked on another unmerged branch: `git rebase --onto origin/main <old-base> HEAD`, but only if that base was merged or the user said to retarget; otherwise keep the stack and set the PR base to that branch.
- Never `git merge origin/main`. Never `--no-verify`.
- **Conflicts:** resolve only the trivial ones (imports, adjacent lines) and read each result; run the checks again after. If a conflict changes behavior or you are unsure, `git rebase --abort` and **stop and ask**.
- After a rebase that changed anything, re-run the project's fast checks:
  `npm --prefix web exec tsc -- -p web --noEmit` (or `cd web && npx tsc -p . --noEmit`), `cd web && npx vitest run`,
  and the e2e specs the task touched (`E2E_TARGET=react E2E_PORT=<running vite port> npx playwright test <spec>`; if a Vite
  dev server for this project is already running, use its port, because Vite refuses a second instance). A failure that also
  fails without the task's commits is a pre-existing failure: name it in the PR, do not hide it.

## 4. Push

```bash
git push -u origin HEAD
# only if this branch was already pushed and the rebase rewrote it:
git push --force-with-lease
```

`--force-with-lease` on this task's own branch only. Never force-push `main` or someone else's branch.

## 5. Open the PR

```bash
gh pr create --base main --head <branch> --title "<short title>" --body "<body>"
```

Title: `T-NNN: <short title>`. Body: **fill `.github/PULL_REQUEST_TEMPLATE.md`**, nothing left as a placeholder; the PR metadata check (`.github/workflows/pr-metadata.yml`) fails otherwise:
- `Task: T-NNN` (same number as the title and the branch), `## Summary` (1–2 lines), `## What` (3–6 bullets), `## Why`, `## Testing` (commands and counts, real numbers; any pre-existing failure).
- **UI task:** `## Screenshots` with every image from the screenshots commit, linked at that commit's sha so the link survives the merge and the branch deletion:
  ```bash
  SHA=$(git log -1 --format=%H -- docs/engineering/*/T-NNN-*/screenshots)
  # one line per image: ![<screen, light/dark>](https://raw.githubusercontent.com/<owner>/<repo>/$SHA/<path to png>)
  ```
- The task spec's header must have `TDR: [TDR-NNNN](..)` or `TDR: none (<reason>)`; the check reads it. Missing = decide it now (`record-tdr`), before the PR.
Anything not in the PR goes under `## Why` or `## Testing`. Write GitHub handles in backticks. Base is `main` unless the branch is deliberately stacked (then say so in the body).
Then bind it: `mcp__ccd_pr__get_status`; if it does not report this PR, `mcp__ccd_pr__bind_pr` with its URL.

### 5b. PR link and Notion (one pass)

```bash
npm run task -- pr T-NNN <pr-url>      # spec + tracker PR field
git add <that spec> docs/engineering/release-tracker.md
git commit --amend --no-edit           # fold into the task's last commit: no separate "Records" commit on main
git push --force-with-lease            # this task's own branch only
```
Amend only this task's own unmerged commit (the PR stays the same). Never amend after the merge, and never on `main`.
Then Notion: `Status` = `Shipped`, `PR` = the URL (moment **finish** in `docs/engineering/notion-sync.md`). No Notion tools = say "Notion needs sync" in the final message.

## 6. CI

Read CI with `mcp__ccd_pr__get_status` (never poll with `gh pr checks`, a loop or a scheduler).

- The repo runs `.github/workflows/pr-metadata.yml` on every PR (task number, template sections, screenshots for UI, the spec's TDR field). It reruns when the title or body is edited, so a metadata failure is fixed with `gh pr edit`, not a new commit. **No checks reported** means CI did not start: say so and stop and ask, do not merge blind.
- **Pending:** wait. Do not guess; if the status shows it is pending, tell the user it is waiting and end the turn; the app wakes you when CI finishes. If Auto-fix is available, offer it.
- **Failing:** read the failing check's log (`gh run view --log-failed`), fix real problems on this branch (new commit, then push), re-check. If the failure is unrelated to the task, say so and **stop and ask** before merging.
- **Green:** step 7.

## 7. Merge

```bash
gh pr view --json mergeable,mergeStateStatus,reviewDecision
gh pr merge <n> --rebase      # or the method the repo allows; try --squash, then --merge, if rebase is refused
```

- Prefer `--rebase` (linear history, matches step 3); fall back only if the repo refuses it, and say which method was used.
- Do not enable auto-merge, do not bypass branch protection (`--admin`), do not merge with a failing check or a requested-changes review.
- If the PR's base is another unmerged branch (a stack), merging only moves the work into that branch: say clearly that it has **not reached `main`** yet.
- After merging: `git fetch origin`, then **delete this task's own branch, remote and local, automatically** (the user's words already authorize it):
  ```bash
  B=<the task branch>                      # claude/T-NNN-<slug>; never main, never another branch
  gh pr view <n> --json state -q .state    # must be MERGED
  git switch main && git pull --ff-only    # leave the branch first (main checkout)
  git push origin --delete "$B"
  git branch -D "$B"                       # -D because a rebase-merge leaves the local commits "unmerged"
  ```
  - Worktree: the branch is checked out there, so delete only the remote one and leave the worktree (and its local branch) for the app to clean up.
  - `git switch main` refused because of uncommitted work of someone else: do not stash or discard it. Delete the remote branch, keep the local one, and say so in the final message.
  - PR not `MERGED` (stacked on another branch, or refused): delete nothing.
- **Prune dead worktrees** (from the main checkout, after the merge; skip when you are inside a worktree):
  ```bash
  git worktree prune                                   # drops records of worktrees whose folder is gone
  git worktree list --porcelain                        # then, for each one under .claude/worktrees:
  ```
  Remove a worktree with `git worktree remove <path>` (never `--force`) **only if** its branch's PR is `MERGED` (or it has no commits ahead of `origin/main`) and `git -C <path> status --porcelain` is empty **and** no process has a file open in it (the `in_use` check below). Anything dirty, ahead, or in use by a running session: leave it and list it in the final message.
- **Delete dead worktree folders** (same place, right after the prune). A folder under `.claude/worktrees/` is dead when git no longer knows it: it is not in `git worktree list` **and** the `gitdir:` in its `.git` file points to a path that does not exist (left behind when the repo moved, or by a crash) **and** no process has a file open in it. Git cannot track or recover anything in it, so delete it; the user's words to finalize authorize this. A folder git lost can still host a live Claude session or dev server (it happened: T-101), so the in-use check is not optional: without `lsof`, delete nothing.
  ```bash
  ROOT=$(git rev-parse --show-toplevel)
  LIVE=$(git worktree list --porcelain | awk '/^worktree /{print $2}')
  command -v lsof >/dev/null || { echo "no lsof: cannot tell which folders are in use, deleting none"; exit 0; }
  OPEN=$(lsof -n -Fn 2>/dev/null | sed -n 's/^n//p' | grep -F "$ROOT/.claude/worktrees/")   # files and cwds open by any process
  in_use() { printf '%s\n' "$OPEN" | awk -v d="$1" '$0==d || index($0, d"/")==1 {f=1} END {exit !f}'; }  # exact folder, not a name prefix
  for d in "$ROOT"/.claude/worktrees/*/; do
    d=${d%/}
    echo "$LIVE" | grep -qxF "$d" && continue                       # git still tracks it: not dead
    [ -f "$d/.git" ] || { echo "kept (no .git file): $d"; continue; }
    g=$(sed -n 's/^gitdir: //p' "$d/.git")
    [ -n "$g" ] && [ ! -e "$g" ] || { echo "kept (gitdir still exists): $d"; continue; }
    in_use "$d" && { echo "kept (in use by a running process): $d"; continue; }
    echo "dead: $d ($(du -sh "$d" | cut -f1))" && rm -rf -- "$d"
  done
  ```
  Only paths inside `$ROOT/.claude/worktrees/`, never anything else. A folder that fails any check stays, and the final message lists it with why.

## Stop and ask

Stop, say why in one line, and ask one question, when:
- the working tree has changes you cannot attribute to this task;
- a rebase conflict is not trivial;
- checks fail and the failure may be the task's;
- the repo requires a review, or the merge is refused by protection;
- the task is not actually verified (tests not run, or failing for task-related reasons).

## Final message

Five lines: branch (and that it was deleted, or why not), PR link, CI result, merge result (method, and whether it reached `main`), worktrees pruned, dead folders deleted (and size), left. Plus anything left undone.
