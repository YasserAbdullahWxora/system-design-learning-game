---
name: uat-test
description: Runs a real user-acceptance test (UAT) of the System Design game's Playground, or of the task being worked on, in a real browser acting as a first-time user (an interviewee explaining a design to an interviewer, or an instructor teaching with it), then repeats the same scenario on one competitor (default PaperDraw) with Claude in Chrome, and scores both against a fixed acceptance list (a KPI score and a pass/fail gate). Use when the user asks, in any words or language, for a UAT, a "user test", "acceptance test", "act like a user and try it", "compare us with PaperDraw", "جرّب زي يوزر", "اعمل UAT", or to check whether a feature is ready to call done. Default use case is a WhatsApp-like chat system; the user can name another.
---

# UAT test

Act as a person who has never seen the tool, not as its developer. The question is **"could this user do the job, how
fast, how annoyed, compared to the alternative?"**, answered with numbers and screenshots and a score, not with opinions.

Report in the user's language (Egyptian Arabic with English tech terms is the project's style). Do **not** edit source
code; the only files written are the report and the scorecard row (step 7).

## 0. Choose the scope, use case, persona, competitor

| Choice | Default | Override |
|---|---|---|
| **Scope** | the whole Playground; if the session just built a feature, that feature's journey plus a smoke of the rest | the user says "just the X task" |
| **Use case** | **WhatsApp-like chat** (≥ 15 components: clients, CDN, LB, API gateway, WebSocket gateway, app services, cache, DB + replica, queue + worker, topic/notifications, object storage for media, search, 3rd-party push) | the user names one ("Uber", "Facebook feed", "URL shortener"); if their name is short, expand it to a component list and say it |
| **Persona** | *Interviewee*: a candidate explaining a big design to an interviewer, taking their time | *Instructor*: builds a design step by step in front of a class (small → big), needs it readable from the back row; or *Both*, two runs |
| **Competitor** | **PaperDraw** (https://paperdraw.dev) | the user names another (Excalidraw-based sims, Eraser, Cloudcraft, Brainboard…); if PaperDraw is unsuitable or needs sign-in, pick one and say why |

The competitors we already know are in `docs/competitors/` (read its README and the competitor's folder first: what it does, what is verified, what is not); after the run, **update that folder** with what the hands-on session verified (set `Last verified`). State the five choices in one line before starting. Ask only if the scope is truly unclear; otherwise take the defaults.

## 1. Set up

- **Our app:** the Vite dev server is usually already running (check `lsof -i :5173,:5190`; Vite refuses a second instance of this project, so reuse its port). Otherwise `preview_start` with name `web`. Open `#/playground`.
- **Browsers:** ours in the built-in browser (`mcp__Claude_Browser__*`; read the `anthropic-skills:built-in-browser` skill first), viewport 1440×900 (`resize_window`), **reset it to desktop when done**. The competitor in the user's Chrome via Claude in Chrome (`mcp__claude-in-chrome__*`; read the `anthropic-skills:chrome-browser` skill, load its tools with one ToolSearch call). If either browser is missing, say so and ask; never swap silently.
- Start from a **new empty board** (do not delete the user's boards; create a new one). Note the board name for the report.
- Keep the page visible: a hidden browser pane makes FPS and timing numbers wrong (an earlier run measured 2 fps for that reason). Check `tabs_context` says the pane is shown; if hidden, `mcp__ccd_view__show_pane` with pane `preview`.

## 2. Rules of the test

- **Act through the UI like a human** (clicks, drags, typing). JavaScript is for **read-only inspection** (positions, counts, timings), never to build the board, set state or skip a step. No localStorage seeding.
- **Same scenario, same machine, same order** on both tools. Map components to the competitor's closest equivalents (say the mapping).
- **Do not create accounts, accept terms or enter credentials** on the competitor. If it needs sign-in, stop there and report that.
- Write down the time (clock) at each milestone as you go, and every time you are confused, make an error, hit a dead end or need help text.
- Screenshots at: first screen, first node, 15 nodes placed, connected design, an error or surprise, simulation result, presentation/export.
- Honest limits: one run, one tester, an agent's timings are faster than a human's and exclude thinking time. Say it in the report; compare the two tools to each other, not to a stopwatch.

## 3. The scenario (both tools)

1. Arrive cold: what do you see, what do you try first? (No reading docs first; use help only when stuck, and count it.)
2. Place the components for the use case (≥ 15).
3. Connect them into a flow (≥ 15 connections), picking protocols where asked.
4. Group them (frames/notes/colors) into areas: edge, core, async, data.
5. Configure a few: copies/instances, capacity, region, cache hit rate, autoscale, retries/timeouts, whatever the tool offers; try something invalid (a bad region, a Queue with no Worker) and see if it warns.
6. Simulate: run traffic, read the numbers, find the bottleneck, change one thing, see the effect. Try a failure (kill a node / chaos) if offered.
7. Explain it: walk the interviewer (or class) through it: presentation mode / zoom path, export (PNG/SVG/PDF), share link, come back after a reload.
8. Instructor persona only: start from a template/use case, add a piece live, undo it, compare before/after.

## 4. Acceptance list (the KPI)

Score each criterion **0 = fail, 1 = partial, 2 = pass**, for **both tools**, with the evidence (number, screenshot, quote).
`B` = blocker: if it scores 0 on **our** tool the feature does **not** pass, whatever the total.
Weights multiply the score. Thresholds are the default; if a measured number is clearly impossible to hit for the use case, say so and keep the threshold.

| # | Area | Criterion (2 = pass) | Weight | |
|---|---|---|---|---|
| 1 | **First use** | First component placed in ≤ 30 s with no help; the first screen says what to do | 3 | B |
| 2 | | A new user finds how to connect two components without help (≤ 1 wrong try) | 3 | B |
| 3 | **Drag & drop / placing** | Each node costs ≤ 2 actions; a new node lands on the open screen, never on another node or off-screen | 3 | |
| 4 | | Dragging keeps the node's label/icon together; the drop lands under the pointer (±10 px) | 2 | |
| 5 | **Connecting** | Each connection ≤ 3 actions; **no connection is silently lost** (0 lost in the run); every one gives feedback | 3 | B |
| 6 | | The type/protocol of a connection can be chosen and is shown on the arrow | 2 | |
| 7 | **Layout at scale** | 15+ nodes: no overlapping cards; arrows readable; auto-layout produces something presentable (no single tall column); zoom stays ≥ 60 % to read | 3 | |
| 8 | **Grouping & notes** | A frame/area around components in ≤ 3 actions, nameable without a hint | 2 | |
| 9 | **Simulation** | Runs on the whole design; shows success %, latency (p95 if offered), the bottleneck by name, SPOFs; explains *why* a request fails | 3 | B |
| 10 | | Changing one thing shows its effect (before/after, or numbers move visibly) within 5 s | 2 | |
| 11 | | Failure injection / chaos / breaking point available and understandable | 1 | |
| 12 | **Validation** | Invalid designs are said before running, in plain words, with a fix; no false alarms on a sound design | 2 | |
| 13 | **Configuration** | Per-node settings reachable in ≤ 2 clicks, values validated (a bad region is refused or flagged), change shows on the card | 2 | |
| 14 | | Settings are what a real engineer expects (instances, capacity, region, cache hit rate, autoscale, retries); say what is missing | 1 | |
| 15 | **Explaining** | Presentation/walkthrough mode: every step shows its whole area, readable, nothing covering it | 3 | B |
| 16 | | Export PNG/SVG/PDF works with a visible confirmation; share link reopens the same board | 2 | |
| 17 | **Speed** | No visible lag at 15+ nodes (drag, zoom, simulation); first load ≤ 3 s | 2 | |
| 18 | **Persistence** | Reload keeps everything; undo/redo works for each action type used | 2 | B |
| 19 | **Complexity** | A first-time user finishes the scenario without outside help; ≤ 3 moments of confusion; clutter does not hide the canvas (panels collapse) | 3 | |
| 20 | **Language & access** | Arabic RTL correct (labels, arrows, mixed text); keyboard shortcuts discoverable; works at 1024×768 | 2 | |

Score = Σ(score × weight) ÷ Σ(2 × weight) × 100, per tool.
**Gate (ours): ≥ 80 % and no blocker at 0.** Also report **parity**: criteria where we score below the competitor (a gap to
close) and above (an advantage to protect). If the scope is a single task, mark criteria that do not apply as N/A and
drop them from both sums; say which.

Measure and record besides the score: time to first node; time to a connected 15-node design; actions per node and per
connection; number of errors/dead ends/surprises; help-text uses; lag observations.

## 5. Findings

For every friction point on **our** tool: severity (high = loses work or blocks the job, medium = slows or confuses,
low = polish), where (screen/control), what happened (quote the label), what a new user expected, a suggested fix, and a
screenshot. Rank them. Separate **bugs** from **design gaps** from **missing features**. Check each suspicion against the
code before calling it a bug (an earlier report said the region was free text with no list; the code had a datalist: the
real problem was that it accepts anything). Quote the competitor's equivalent where it does better.

## 6. Verdict

One paragraph: does it pass the gate, what is the score on each tool, and the **top 5 things to fix first**, in order.
End with what you could not verify (hidden pane, un-downloaded exports, a competitor step blocked by sign-in, tablet, dark mode).

## 7. Deliver

- Write `docs/uat-<use-case-slug>-<YYYY-MM-DD>.md`: scope/use case/persona/competitor line, method and caveats, the full acceptance table for both tools with evidence, the timing table, the ranked findings, the verdict.
- Append one row to `docs/uat-scorecard.md` (create it with a header if missing): date, use case, persona, competitor, our score, their score, gate (pass/fail), blockers at 0, report link. This is the history we watch go up.
- Close the competitor tab if you opened it (or tell the user it is still open), and reset the viewport to desktop.
- Final chat message: the gate result and both scores in one line, the top 3 findings, the report path. Do not paste the report.

A run that finds a fixable problem does **not** fix it; it hands the ranked list back. Re-run the same use case after the
fixes and compare the scorecard rows.
