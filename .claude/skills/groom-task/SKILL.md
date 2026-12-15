---
name: groom-task
description: Grooms ONE task of the System Design game before it is built: researches it, compares it with the competitors in our knowledge base (docs/competitors) and, when that is not enough, online, then thinks it through WITH the user by asking questions, challenging the spec, and proposing improvements and better variants (as small POCs/mockups when useful). It only researches, asks and proposes; it never builds the feature. Use when the user says, in any words or language, "groom this task", "نجروم التاسك دي", "فكّر معايا في الحل", "قارنها بالمنافسين", "في حل أحسن؟", "عايزين نحسّن الـ spec قبل ما نبنيها", or wants variants/alternatives of a planned task. For writing the first spec use plan-new-feature; to build use implement-task.
---

# Groom a task (research, compare, think together)

Input: one task (`T-NNN`, its `spec.md` in `docs/engineering/version-N/T-NNN-<slug>/`). If the user did not name one, use the task this conversation is about, or ask which.
Output: a better spec (edge cases, open questions, variants, competitor findings) and a short list of decisions the user made. **No source code changes, no status changes** (the task stays `To Do`).
Talk in the user's language (Egyptian Arabic with English tech terms). Be a thinking partner, not a form-filler: opinions, with reasons.

## 1. Load the task and what we already know

1. The spec and its folder (`mockups/`, `notes/`), the PRD and TDRs it links, `docs/engineering/release-tracker.md` (what already shipped around it).
2. `docs/competitors/README.md` (feature matrix and "Last verified" dates) and the folder of each competitor. **Does anyone already do this, and how?** If the answer is there and under 90 days old, cite it and do not search again.
3. `docs/uat-*.md`, `docs/plan-*.md`, `docs/deploy-readiness.md` for evidence about the problem.
4. The code, read-only: what exists today and which files this would touch (`web/src/core`, `web/src/features`), and `docs/design-system/` if it has UI.
Start the conversation with a 5-line recap: the task, the problem, the current plan, what the competitors do (from our database), and what is unknown.

## 2. Research what is missing

Only when the knowledge base has no fresh answer, or the task needs more breadth:
- Use **Claude in Chrome** (`mcp__claude-in-chrome__*`; read the `anthropic-skills:chrome-browser` skill, load its tools with one ToolSearch call). If it is not connected say so and ask before using the built-in browser or WebSearch.
- Look at our four (PaperDraw, Breakscale, systemInPain, System Design Sandbox) and then anyone relevant to this task: other simulators, whiteboards, diagram and IaC tools (Eraser, Cloudcraft, Excalidraw-based tools, draw.io, Miro, Brainboard...), and how mainstream apps solve the same interaction (Figma, Notion, Jira, Linear) when the task is about UX.
- **Use the product** when it is about interaction (no sign-in, no account, no terms accepted, no credentials; if blocked say so). Record: what exactly they do, the user steps, limits/pricing, source URL and today's date. Summarise in your own words.
- Mark each claim **verified** (seen/used), **reported** (an article says so), or **unknown**. Never present a guess as a fact. Close tabs you opened.
- **Write what you learned into `docs/competitors/<name>/`** (and the matrix + "Last verified"), so the next task does not search again. Docs only.

## 3. Think with the user (this is the point)

Do not dump a report. Work in short rounds, **one to three questions at a time**, each with your recommended answer, about things that change the design:
- *Is this the right problem?* Could a smaller change solve 80% of it? Is it a symptom of something else?
- *Gaps:* edge cases we missed (empty/old/huge boards, RTL, touch, undo, import/export, share link, performance on a weak laptop), saved-state compatibility, interaction with existing features.
- *What competitors do better or worse*, and what we should copy, skip, or do differently on purpose, and why.
- *Variants:* give **2–3 alternative solutions** (different UX or architecture), with trade-offs in a small table (effort, risk, user value, what it blocks). Say which one you would pick and why. When the choice is visual or interactive, build a **POC or mockup** (single HTML file) in the task's `mockups/` folder; it is throwaway, never merged into `web/src`.
- *Acceptance:* is each criterion measurable? what would we measure after a month?
Use AskUserQuestion only for a real either/or the user must decide; otherwise ask in plain text. Do not ask what the code or docs can answer.

## 4. Record the outcome (docs only)

After the user agrees on direction (or says to write it down):
1. Update the **spec**: Edge cases, Open questions (decided ones become `Decided: ... (date)`, still-open critical ones get `[CRITICAL]`), Competitors table (with sources), Scope (in/out), Acceptance criteria, and a short "Variants considered" note in How (the chosen one and why the others lost).
2. Mockups/POCs and research notes into the task folder (`mockups/`, `notes/`).
3. A real technical decision -> a TDR (`proposed`); a scope change -> the PRD. Both indexed in `docs/engineering/README.md`.
4. **Notion:** update the task's row body (Acceptance, Scope, Edge cases, Open questions) and `Summary` if the scope changed, so it matches the spec. If Notion is not reachable, say so.
5. If grooming reveals a separate piece of work, propose it as a new task (`plan-new-feature` reserves the `T-NNN`); do not widen this one.
`npm run check:docs` must still pass.

## 5. Hand back

Final message: the decisions made, what changed in the spec, competitors found (verified vs reported), variants and the chosen one, what is still open (mark the `[CRITICAL]` ones), and one question: ready to build with `implement-task`, or groom more?

## Never

- Change source code, the task status, the tracker status, or open a PR.
- Search again for what `docs/competitors/` already answers and is fresh.
- Write unverified competitor claims as facts, or paste long copied text.
