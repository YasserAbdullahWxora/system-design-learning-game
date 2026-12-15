# Breakscale: features and user experience

Status of each item: **reported** = the README says so (we did not run it in this pass). Last verified 2026-12-15.
"Us" = our Playground today.

| Area | Feature | What the user gets | Status | Us |
|---|---|---|---|---|
| Canvas | 33 components | LB, cache, DB, queue, worker, CDN, rate limiter, circuit breaker, read replica, shard, autoscaler, stream broker, WebSocket gateway, serverless, bulkhead… | reported | 15 types + custom components. No rate limiter/circuit breaker as cards (they are per-node settings: `rateLimit`, `breaker`) |
| Engine | Discrete-event simulation | Real requests, finite slots (`instances × capacity`), FIFO queue then shed, gamma service times, measured p50/p95/p99 from a ring buffer | reported | Analytic flow model with queueing formulas for p95: instant and explainable, not measured |
| Engine | Abandoned work burns capacity | A timed-out caller leaves the downstream working: retry storms appear on their own | reported | Retry storm computed analytically (`retries`, `timeoutMs`) |
| Engine | Deterministic runs + replay link | Same seed and topology = same run; a link replays the exact run for someone else | reported | Deterministic, no replay link |
| Faults | Crash / restart / slow / stall / glitch a node; cut a connection; drop packets; duplicate requests; lose answers | Every fault undoable; Reset replays them at the same moments | reported | Composable faults (`pg-faults`): node, region, surge; no packet-level faults |
| Faults | **"Can you break it?"** | Say what must hold; a search throws faults until it fails, then shrinks to the fewest faults that break it; watch as replay or send as link | reported | Breaking point (×N and first to fall), no fault search |
| Correctness | Beyond up and fast | Charged twice? write lost? read-your-write? Follow the first request that broke the rule | reported | No |
| Learning | 24 examples (17 teaching, 7 real systems: Netflix, Spotify, Discord, Uber, Twitter/X, Stripe, WhatsApp) | Each states what it models and leaves out | reported | ~10 use cases + incident templates, Learn and Build curriculum in Arabic |
| Learning | 19 challenges, 6 real incidents, 49-step path, tour, "Find the problem", "What just happened" | Designs that fail at start, checks that play 3 fixed runs, slot budgets | reported | Build missions from "Yehia"; incidents as templates |
| Traffic | Steady, ramp, spike, daily cycle, bursty, thundering herd; hot-shard key skew; load as a multiple of start | | reported | Timeline profiles: spike, ramp, day, herd |
| Visual | Live diagram | Requests move along connections coloured by outcome; retries, losses and full queues marked; each client's own p99 and failure rate | reported | Moving traffic + per-card req/s and %, failure reason badges |
| Teaching | Metric explanations one hover away | | reported | Component tip and "what the simulation computes" page |
| Speed of use | Ctrl+K palette, context menus, copy/paste, speed control, **pinned run to compare**, **presenting mode** | | reported | All present (palette, pin/compare, presentation); no copy/paste of cards confirmed |
| Share | Encrypted share link (key stays in the URL fragment), `.breakscale` file | | reported | Share link (JSON in fragment), no file format of our own; PNG/SVG/PDF/Mermaid export |
| Privacy | No account; no analytics in extension or MCP | | reported | Same: local only |
| **AI / MCP** | Hosted MCP server + npm package; live canvas in chat (MCP Apps) | An assistant builds, runs and explains a design from a repo or a sentence | reported | **No** |
| Dev | VS Code extension | Panel beside the code, offline | reported | No |

## User experience (as described)

- Open the site, pick an example on the left, raise the traffic slider until something turns red. No sign-in.
- Every number has a plain definition on hover; failures are shown as events on the diagram, not only as a score.
- The learning path gives a task card on each example, so a new user always has a next step.

## What to learn from it

1. The **MCP server** is the model for our later AI-builder phase: the assistant uses the same engine as the UI, and the answer comes back with a link that opens the design.
2. **"Can you break it?"** and **correctness checks** are the deepest teaching features anyone has; our breaking point is the cheap cousin.
3. A `.file` format + share link + VS Code panel make a design portable between tools: our board JSON/Mermaid could do the same.

## Not verified

Everything above is from the README. We did not open the app in this pass: UX friction, speed and layout are **unknown**. Run the `uat-test` skill with Breakscale as the competitor to fill that in.
