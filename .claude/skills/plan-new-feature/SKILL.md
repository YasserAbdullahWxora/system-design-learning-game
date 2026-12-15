---
name: plan-new-feature
description: Plans a new feature for the System Design game the spec-driven way, before any code: checks the competitor knowledge base (docs/competitors) and, when it has no answer, researches online with the browser; then writes a spec (the problem, why it matters, how, acceptance list, in/out of scope, which competitors have it) in docs/engineering/version-N/T-NNN-slug. Use as soon as the user says, in any words or language, that they want to build, add or plan a new feature, task or improvement ("عايزين نعمل فيتشر", "plan this", "اعمل spec", "نخطط الفيتشر دي", "هل حد عنده الفيتشر دي"), or when a task is large enough that its scope is unclear. The user does not have to invoke it by name. It writes docs only, never source code.
---

# Plan a new feature (spec-driven)

Goal: before building, know **what problem we solve, who has already solved it and how, what exactly we will
build, and how we will know it is done**. The output is one spec file the whole team can read and one updated
knowledge base. Report in the user's language (Egyptian Arabic with English tech terms is the project's style).

Do **not** edit source code in this skill. Files written: the spec (`docs/engineering/version-N/T-NNN-<slug>/`), competitor notes (`docs/competitors/`),
and the engineering records below (`docs/engineering/`, `docs/design-system/`). The mandatory sequence of every plan is in step 0 and step 6.

## 0. Read the repo's records first (mandatory, before anything else)

`AGENTS.md` is the rulebook. Then, in this order:
1. `docs/engineering/release-tracker.md`: the last rows (what shipped recently, the last `T-NNN`).
2. `docs/engineering/README.md`: the TDR and PRD indexes. Open every TDR/PRD that touches the area of the feature. **Do not plan against an `accepted` TDR**: if the feature needs to break one, say so in the spec and propose a new TDR that supersedes it.
3. If the feature has any UI: `docs/design-system/README.md`, `tokens.md`, `components.md`, `patterns.md`. The spec's solution must name which existing components and tokens it reuses and which new variants it adds.

## 1. Understand the ask

Restate the feature in one sentence and name the persona it serves (interviewee, instructor, learner, later: AI-builder user).
Ask the user **one question at a time, only** about things that change the plan and that the code and docs cannot answer.
Everything else, take a sensible default and write it in the spec's "Assumptions".

## 2. Look inside first (cheap)

- `docs/competitors/README.md` (the index and the feature matrix) and the folder of each competitor: **does anyone already have this feature, and how?**
  If the answer is there and fresh (the "Last verified" date is under 90 days old), **do not search online again**; cite it.
- `docs/plan-*.md`, `docs/engineering/version-*/`, `docs/uat-*.md`, `docs/deploy-readiness.md`: is it already planned, decided, or a known gap?
- The code: grep for the feature's words and its neighbours (`web/src/core`, `web/src/features`); say what already exists and which files this would touch.
- Saved-state contract: boards live in localStorage (`sd2:playground`, `core/boards.ts`, `migrateDesign` in `core/nodeConfig.ts`); any new field must open old boards unchanged.

## 3. Research online (when the knowledge base has no fresh answer)

Use **Claude in Chrome** (`mcp__claude-in-chrome__*`; read the `anthropic-skills:chrome-browser` skill, load its tools with one ToolSearch call;
`browser_batch` for several steps). If it is not connected, say so and ask before using the built-in browser or WebSearch.

- Look at the **four closest competitors first** (the folders in `docs/competitors/`: PaperDraw, Breakscale, systemInPain, System Design Sandbox), then add others
  that are really relevant (SysSimulator, Eraser, Cloudcraft, Brainboard, Excalidraw-based tools; for IaC and AI-builder features: Brainboard, AWS Infrastructure Composer, Pulumi, Terraform, Cloudcraft).
- Read their docs, README, changelog, pricing and the app itself. **Use the product** when the feature is about interaction (no sign-in, no account creation, no terms accepted, no credentials; if blocked, say so).
- `get_page_text` is the cheap way to read an article; `javascript_tool` on a page returns only about 1,400 characters per call (read in slices); `read_page` shortens text to ~100 chars per node.
- Record: **what exactly they do, what the user experience is (steps, clicks), limits/pricing, the source URL and today's date.** Summarize in your own words; never paste long copied text.
- **Write what you learned into `docs/competitors/<name>/`** (create the folder from the template in `docs/competitors/README.md` if the tool is new), update the feature matrix, and set "Last verified". This is the point of the knowledge base: the next feature does not search again.
- Mark every claim as **verified** (you saw it on the page or used it), **reported** (a doc/article says so), or **unknown**. Never write a guess as a fact.
- Close any browser tab you opened.

## 4. Write the spec: `docs/engineering/version-N/T-NNN-<slug>/spec.md`

`N` = the current version folder (ask if a new version starts). One folder per task, named after the reserved task number and a short slug. POCs and mock-ups go in `mockups/` inside that folder, research and screenshots in `notes/`. See `docs/engineering/version-1/README.md` and any `spec.md` there as the format example.

**Use the template `docs/engineering/task-template.md` (header table, Summary, What/Why/How, Acceptance criteria, Scope, Edge cases, Open questions, Competitors, Compatibility, Risks, Test plan).** It supersedes the structure below where they differ; the structure below says what a good answer looks like in each section. Skip a section only by writing "n/a" and why:

```markdown
# <Feature name>

Status: draft | agreed | building | done        Date: <YYYY-MM-DD>        Owner: <who>
Persona: <interviewee | instructor | learner | AI-builder user>

## 1. Problem
What hurts today, for whom, with a real example (quote a UAT finding, a user message or a screenshot). One short paragraph.

## 2. Why it matters
The cost of not doing it; how it connects to the product goal (explain a big design in an interview; teach a class; later: design → deployable infra → AI builder).

## 3. What the others do (the four closest competitors)
| Tool | Has it? (yes / partial / no / unknown) | How (their UX in 1–2 lines) | Source + date |
|---|---|---|---|
| PaperDraw | | | |
| Breakscale | | | |
| systemInPain | | | |
| System Design Sandbox | | | |
Plus other tools that matter. What we learn from them; what we deliberately do differently and why.

## 4. The solution (how)
The approach in plain words, the user flow step by step, what the user sees and clicks. Data model changes (fields, defaults, migration of saved boards).
Which files and modules change (`path`), what is pure `core/` logic (unit-testable) and what is UI. Alternatives considered and why not.

## 5. Scope
**In scope:** a short list. **Out of scope (not now):** a short list, with the reason or the later phase.

## 6. Compatibility
- Existing boards and saved state: opens unchanged? migration?
- Existing features it touches (simulation, estimator, export, share link, presentation, import, cloud names, templates, Build/Learn).
- Competitor/standard compatibility: formats or protocols we must match (Mermaid, draw.io, Terraform, MCP…), if any.
- Skills and tests that change: e2e specs, `docs/uat-*.md` acceptance list, `finalize-task`.

## 7. Acceptance list
Checkboxes, each **testable and measurable** ("a 16-node board tidies to ≥ 4 columns and every card stays on screen at 1024×768", not "layout is nicer").
Mark each: `[unit]`, `[e2e]`, `[UAT]` (judged in a real browser run), `[manual]`. A blocker is marked **B**. Done = every B passes and ≥ 80% of the rest.

## 8. Tasks
Read `docs/engineering/architecture.md` first: for every step of the How say which layer it lives in (UI screen, component, or `core/`), and put every business rule in `core/` with its unit test named in the Test plan. A plan that puts a rule in a component or hook is wrong.

PR-sized steps in order, each with its files, its tests, and its "done when". The riskiest or most valuable first. Say which steps can run in parallel.

## 9. Risks and open questions
Things that could go wrong, things nobody has decided, with a recommended answer for each.

## 10. Test plan
Unit, e2e (which spec), the UAT use case to re-run (`uat-test` skill) and the scorecard row we expect to move.
```

Quality bar: a stranger can build it from the spec alone; every claim about a competitor has a source and a date; the
acceptance list can be turned into tests without asking anyone.

## 5. Reserve the task and record the decisions (mandatory)

The plan is not finished until the records match it. Do all of these (docs only):

0. Reserve the number **before** writing the spec (the folder name needs it).
1. **Tracker:** add the next row to `docs/engineering/release-tracker.md`: `| T-NNN | <title> | <date> | - | - | planned | [spec](version-N/T-NNN-slug/spec.md) |` (`in progress` once building starts). NNN = last number + 1. If the feature splits into several PR-sized tasks (spec §8), reserve one row each, in order.
2. **PRD:** new feature, or the scope of an existing PRD changed → write/update `docs/engineering/prd/PRD-NNNN-<slug>.md` from `_template.md` (link the spec and the T numbers, add a line to its "تاريخ التغيير"), and add it to the PRD index in `docs/engineering/README.md`.
3. **TDR:** every real technical decision the plan made (data shape, library, a rule other code must follow, an alternative rejected) → `docs/engineering/decisions/TDR-NNNN-<slug>.md` from `_template.md` (`Status: proposed` until the user agrees), and add it to the TDR index. A decision that reverses an accepted TDR → new TDR + mark the old one `superseded by`.
4. **Design system:** if the spec changes or adds UI, write the planned change under a "Planned" note in the right `docs/design-system/` page, or state in the spec which page changes at build time. The build task updates the page and adds a line to `docs/design-system/CHANGELOG.md` when the UI really lands.
5. **Notion:** add one row per reserved task to the *System Design Tasks* database (https://app.notion.com/p/43753313d7b18055a52ccea0fe1a15c8, data source `collection://43753313-d7b1-81b2-b695-000b000307f9`; fetch it first for the exact schema): Task, Task ID, Status `To Do`, Reporter and Assignee (the git user, see below), Priority, Type, Summary (the properties are exactly: Task, Task ID, Status, Reporter, Assignee, Priority, Type, PR, Summary, Created at, Last updated; the last two are automatic and all of them show under the title), and a page body = Acceptance + Scope + Edge cases + Open questions + a link to the spec (no Summary section in the body). Paste the row's URL into the spec's `Notion` field. If the Notion tools are not available, say so in the final message instead of skipping silently. **Reporter and Assignee come from git, never guessed:** read `git config user.name` (full name exactly as written) and `git config user.email`, look that person up in Notion (`notion-get-users`, by email first, then name), set Reporter and Assignee to that Notion user on the row, and write the same full name in the spec header. If the user is not found in Notion, leave the property empty and say so.
6. Link all of it from the spec (header: `PRD:`, `TDRs:`, `Tasks:`).

Run `npm run check:docs` at the end; it must pass (it checks the tracker numbering).

## 6. Hand back

Final message: the spec path, the task numbers reserved (`T-NNN…`), the PRD/TDR files written or changed, the 3-line summary (problem, solution, scope), which competitors have it, the open questions, and the recommended first task.
Then ask **one** question: start building task T-NNN now, or change the spec first? Do not start building on your own. When the work is built and the user says to close it, the `finalize-task` skill takes over; to judge "is it done" in a real browser, the `uat-test` skill does.
