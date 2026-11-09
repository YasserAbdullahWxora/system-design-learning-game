# System Design Game — Concept & Spec

A browser game (single HTML file for the first version) that teaches system design through play.
**Language:** Arabic first (Arabic explanations, English technical terms kept as-is). Other languages later.

---

## 1. Core Idea

The player learns and practices system design with drag & drop, but it is **a game, not a calculator**.
The key difference: **trade-offs**. There is no single "correct" design, only a design that is right
for the scenario, the budget and the constraints.

The game has **two tracks** that feed each other:

1. **Learn** — lessons that teach existing solutions and building blocks.
2. **Build** — levels where the player designs and evolves a system on their own.

---

## 2. Track 1: Learn (Lessons)

### Lesson format (same for every lesson)
1. **The problem** — the player sees it happen (e.g. a server choking under load).
2. **The solution** — a small interactive before/after demo.
3. **The trade-off** — what was gained and what was lost.
4. **Quiz** — 2–3 questions, or "pick the right solution for this situation".

### Lesson groups

| Group | Lessons |
|---|---|
| **Basics** | Client/Server, API, Database, SPOF, Latency vs Throughput |
| **Scaling** | Load Balancer, Cache, CDN, Queue & Worker, Replication, Sharding |
| **Architecture** | Monolith vs Microservices, API Gateway, CQRS, **CAP Theorem** |

### CAP Theorem lesson (the best demo in the game)
Two nodes, Node A and Node B, connected to each other, with a **Cut Network (Partition)** button.

- Write a value on A, cut the network, then read from B.
- Choose **CP**: B rejects the request (Error). Consistency is kept, Availability is lost.
- Choose **AP**: B replies with an old value (Stale). The site stays up, but the data is wrong.
- Follow-up quiz: what should a **bank** choose? A **like counter**? Why?

---

## 3. Track 2: Build (Levels)

Each level is a **scenario + constraints + goals**, and the player builds the architecture with drag & drop.

```
[Scenario]  "Ticket booking site, 1000 users -> will become 100,000"
[Budget]    $500   |   [Complexity cap]  60
[Goals]     Latency < 200ms · SPOF = 0 · Maintainability >= 70
```

### Palette (right side)
Client · CDN · Load Balancer · API Gateway · App Server · Auth Service · Cache (Redis) · SQL DB ·
Read Replica · Queue · Worker · Object Storage · Search Index · Monitoring

Every component has a **cost**, **effects on the metrics (+/-)**, and a **downside**.
Example: Cache improves speed but introduces stale data.

### Metrics panel (left side, live)

| Metric | How it is calculated |
|---|---|
| Performance | latency along the longest path |
| Scalability | can the bottleneck be replicated horizontally? |
| Availability | number of **SPOFs** (counted automatically from the graph) |
| Maintainability | size of each component, number of dependencies |
| Separation of concerns | does each component have a single responsibility? |
| Complexity | number of parts and connections |
| Cost | sum of component prices |

### Rules that make it a game
1. **Anti-patterns are detected automatically**
   - Several microservices on the same DB -> "Distributed Monolith".
   - A Load Balancer in front of one server -> the LB itself is a SPOF.
   - Cache with no invalidation -> stale data.
2. **Over-engineering is penalized.** In Level 1, adding Kubernetes and 5 services for 100 users loses
   points on Complexity and Cost.
3. **No design wins everything.** Budget and complexity cap force choices.
4. **Run Simulation** (see section 4).
5. **Goals are revealed in stages.** Mid-level, the "Product Manager" asks for photo upload, so the player
   has to adapt the design.

### Level list
- **Level 1 — MVP:** 100 users. The challenge is *not* over-engineering.
- **Level 2 — Traffic x100:** the server falls over. How do you scale?
- **Level 3 — Video upload:** the API becomes slow. Answer: Queue + Worker.
- **Level 4 — Chaos:** the DB goes down. Needs replica / failover.
- **Level 5 — Global users:** CDN and regional replicas.
- **Level 6 — Payments:** choose between Consistency and speed (ties back to CAP).
- **Special type — "Spot the flaw":** a flawed design is given; find 3 SPOFs and fix them at minimum cost.

### When the player gets stuck
- 3-stage **hint system**.
- After every level, an explanation of **why the design succeeded or failed**.
- "Need a refresher?" button that sends the player back to the relevant lesson.

### Scoring
- 1 star: goals met.
- 2 stars: goals met under budget.
- 3 stars: goals met and survived the chaos run.
- Plus a free **Sandbox** mode.

---

## 4. Run Simulation

After building, the player presses **Run** and the game "executes" the design instead of only computing numbers.

1. **Moving dots** travel along the connections. Each dot is a user request:
   Client -> Load Balancer -> Server -> DB.
2. **Traffic grows** over time, e.g. a sudden x50 spike (Black Friday).
3. **Components have capacity.** If a DB handles 100 req/s and gets 500, it turns red and dots pile up in front of it.
4. **Chaos event:** the game kills a server or the DB, and the player watches where requests fail.
5. **Result:** success rate, real latency, and which component was the bottleneck.

**Why it matters:** without simulation, a Load Balancer in front of one server just nudges a number.
With simulation, the player *sees* the single server die and all dots stop. SPOF is learned by experience,
not by definition.

---

## 5. Connecting the Two Tracks

Finishing a lesson **unlocks its component** in the Build palette:
- Finish the Cache lesson -> Redis appears in Build.
- Finish CAP -> consistency options (Strong / Eventual) appear on the DB.

Lessons therefore have real use in gameplay, not just reading.

---

## 6. Overall UI

Home screen with two big buttons (**Learn** and **Build**) and a progress bar.
Lessons are shown as a Duolingo-style path map with locked lessons clearly marked.

---

## 7. Proposed Scope for Version 1 (single HTML file)

- **Lessons:** Load Balancer, Cache, CDN, Queue, Replication, Sharding, CQRS, CAP, plus Monolith vs Microservices as a theory lesson.
- **Build:** 3 levels (MVP / Scale / Queue) with a simplified simulation (dots + one chaos kill at the end).
- **UI language:** Arabic explanations with English technical terms (RTL layout).

## 8. Open Questions
- Sandbox mode in V1 or later?
- Exact capacity/latency numbers per component (balancing).
- Whether to save progress in localStorage.
