# System Design Sandbox: features and user experience

Everything below is **reported by the landing page** (2026-12-15). We did not use the app.

| Area | Feature | What the user gets | Us |
|---|---|---|---|
| Flow | 5 steps: functional req → non-functional req → API design → design sandbox → score and share | A full interview in order, not only a diagram | Playground has requirements per use case and a design doc (PDF); no guided steps, no API design step |
| AI | **AI interviewer** asks follow-ups on requirements; AI feedback highlights what is missing; iterate until coverage is 100% | Conversation, not a form | **None** (the simulation is our judge; AI is a planned phase) |
| Requirements | Scored: e.g. "latency target specified (100 ms P95)", "throughput 5k RPS", "99.9% availability" | The requirement text itself is graded | We check requirements against the simulation (success %, latency, SPOF…), not the wording |
| API design | Endpoints with methods, request/response; AI validates completeness | | No |
| Design | Drag-and-drop components, requirement-aware feedback, iterate until SLO targets are met | | Yes, plus a simulation |
| Score | Per-step scorecard, bonus points, **share your solution via URL** | e.g. "Final score 112%" | Share link; stars in Build; no scorecard |
| Content | 20 scenarios (URL shortener, Pastebin, rate limiter, notifications, WhatsApp, leaderboard, job scheduler, payments, ledger, metrics, ad clicks, Dropbox, crawler, YouTube); 49-article playbook; 14-day sprint | | ~10 use cases + curriculum in Arabic |
| Reach | "7.5K monthly learners" (their claim) | | |

## What to learn from it

1. The **requirements → API → design → score** order is how interviews actually go: our Playground starts at the diagram. A "start with requirements" mode could reuse our requirement checks.
2. **Graded requirement wording** (did you state a P95? a throughput?) is cheap and AI-friendly.
3. **Shareable scorecard** turns practice into something to show.

## Not verified

How the AI feedback actually behaves, the quality of the design canvas, whether anything is simulated, pricing beyond "free".
