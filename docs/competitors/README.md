# Competitor knowledge base

The reference we open **before** planning a feature. If the answer is here and fresh, we do not search the web again.
Maintained by the `plan-new-feature` skill (it researches, then writes here); read by `uat-test` (which competitor to compare with).

**Last full pass: 2026-12-15.** A page older than 90 days counts as stale: re-verify before relying on it.

## The four we track

| Tool | One line | Folder | Verified how |
|---|---|---|---|
| **PaperDraw** | Excalidraw whiteboard + a discrete-time simulator, free, no sign-in | [paperdraw/](paperdraw/) | Site pages read + hands-on UAT (2026-12-15) |
| **Breakscale** | Open-source discrete-event simulator; browser + VS Code + **MCP server** | [breakscale/](breakscale/) | README read in full; app not used |
| **systemInPain** | A scored game: levels, deterministic engine, "Duolingo of system design" | [systeminpain/](systeminpain/) | Landing page only |
| **System Design Sandbox** | AI-interviewer practice: requirements → API → design → score | [system-design-sandbox/](system-design-sandbox/) | Landing page only |

Also seen, no folder yet (details in [../research-competitors.md](../research-competitors.md)): **SysSimulator** (Rust → WebAssembly discrete-event engine, 18 component types, 28 composable chaos scenarios, AWS cost steps; per its author's DEV post), Server Survival (tower-defence game), Miro / Excalidraw (plain whiteboards), Codemia / Hello Interview / Exponent (interview prep with AI feedback, no simulation).
For the infrastructure side of our roadmap: Brainboard, Cloudcraft, AWS Infrastructure Composer, Pulumi, Terraform: see [../deploy-readiness.md](../deploy-readiness.md) (written from memory, **not yet verified online**: research them with `plan-new-feature` when the IaC work starts).

## Feature matrix

✅ has it · ◐ partial or unclear how far · ❌ none found · ? not checked. Competitor cells come from the notes in their folders (see "Verified how"); "Us" is our Playground today.

| Feature | Us | PaperDraw | Breakscale | systemInPain | Sandbox |
|---|---|---|---|---|---|
| Free, no account to start | ✅ (local only) | ✅ | ✅ | ✅ | ◐ (free, sign-in exists) |
| Drag-and-drop canvas | ✅ | ✅ | ✅ | ✅ | ✅ |
| Frames/areas that own their cards | ✅ | ◐ (Excalidraw shapes) | ? | ? | ? |
| Cloud-named components (AWS/GCP/Azure) | ✅ (names) | ✅ (AWS palette) | ? | ? | ? |
| Per-node settings (instances, capacity, hit rate, region, retries…) | ✅ | ✅ (double-click) | ✅ | ? | ? |
| Validation before running | ✅ | ✅ (graded) | ? | ? | ◐ (AI feedback) |
| Traffic simulation | ✅ analytic | ✅ discrete-time | ✅ discrete-event | ✅ deterministic | ❌ |
| Latency percentiles (p95/p99) | ✅ formula | ? | ✅ measured | ✅ P99 shown | ❌ |
| Failure injection / chaos | ✅ | ✅ | ✅ (+ undo, replay) | ◐ (scenarios) | ❌ |
| Breaking point / "find what breaks it" | ◐ (×N, first to fall) | ? | ✅ (fault search + shrink) | ? | ❌ |
| Correctness checks (double charge, lost write) | ❌ | ❌ | ✅ | ? | ❌ |
| Pinned run / before-after compare | ✅ | ? | ✅ | ? | ❌ |
| Traffic shapes over time | ✅ | ◐ (multiplier + speed) | ✅ | ◐ (3 scenarios) | ❌ |
| Cost estimate | ✅ | ? | ? | ✅ (scored) | ? |
| Back-of-envelope estimator | ✅ | ❌ | ❌ | ❌ | ◐ (NFR step) |
| Requirements + score | ◐ (requirements, stars in Build) | ❌ | ◐ (challenge checks) | ✅ | ✅ |
| Presentation / teaching mode | ✅ | ❌ | ✅ | ? | ? |
| Templates / examples | ✅ ~10 + incidents | ✅ community | ✅ 24 | ✅ levels | ✅ 20 |
| Guided curriculum | ✅ (Arabic) | ◐ (guides) | ✅ 49 steps | ✅ levels | ✅ playbook |
| Export PNG/SVG/PDF | ✅ | ◐ (image) | ◐ (file + link) | ? | ? |
| Share link | ✅ | ◐ (menu, unverified) | ✅ encrypted | ? | ✅ |
| Import (Mermaid, draw.io, Excalidraw) | ✅ | ◐ (Excalidraw base) | ? | ? | ? |
| Live collaboration | ❌ | ◐ (menu, unverified) | ❌ | ? | ? |
| **AI** (interviewer, prompt → design) | ❌ | ❌ none found | ✅ via MCP | ? | ✅ interviewer |
| **MCP server / editor extension** | ❌ | ❌ none found | ✅ both | ? | ❌ none found |
| **IaC export** (Terraform etc.) | ❌ | ❌ none found | ❌ none found | ❌ none found | ❌ none found |
| Arabic / RTL | ✅ | ❌ | ❌ | ❌ | ❌ |

**Reading it:** our edge is the Arabic curriculum, the estimator, frames, presentation, cost and a fast explainable engine.
Their edge: Breakscale's engine depth, fault search, correctness checks, **MCP + VS Code**; Sandbox's **AI interviewer** and requirements-first flow;
PaperDraw's palette and community; systemInPain's scored levels. **Nobody** found exports IaC: that gap is open.

## Folder template (for a new competitor)

`docs/competitors/<slug>/README.md`: a table (site, source/licence, type, price and account, **Last verified**, why it matters), one paragraph, sources with the date read.
`docs/competitors/<slug>/features.md`: a table (area, feature, what the user gets, **status: verified / hands-on / reported / unknown**, what we have), then user experience, what to learn, **not verified**.
Then add a column to the matrix above.

## Rules

- Say how each fact is known (verified on the page, used hands-on, reported by a README or article, unknown). Never write a guess as a fact.
- Summarize in our own words; no long copied text; always keep the source URL and the date.
- No accounts, no credentials, no terms accepted on a competitor's site while researching. If blocked, write "unknown: needs sign-in".
- Prices and limits change: always keep "Last verified".
