# systemInPain: features and user experience

Everything below is **reported by the landing page** (2026-12-15). We did not use the app: UX details are **unknown**.

| Area | Feature | Notes | Us |
|---|---|---|---|
| Loop | Build → Simulate → Observe → Optimize | Drag components, run traffic, watch saturation, optimize | Same loop in Build and Playground |
| Engine | Deterministic simulator | Same architecture, same result | Same |
| Scoring | Score on **latency, cost, resilience** | The landing demo shows "SCORE 98", P99 142 ms, availability 99.9%, req/min | Build missions score with stars on requirement checks; Playground has requirements + cost, no single score |
| Scenarios | "Flip the scenario": Normal day / Black Friday / DDoS | One click changes the load pattern | Load presets in the estimator, timeline profiles; no DDoS/bot flood scenario |
| Failure vocabulary | Database overload, cache miss storm, queue backlog, API timeout, rate limit reached, regional outage, server crash, network latency spike, replication lag, connection pool exhausted | Named failure modes shown as labels | Failure reasons on cards (`no-db`, `cache-miss-dead-end`, `external-down`…); region faults; no replication lag or connection pool |
| Levels | 4 stages: Foundations (TinyURL, Pastebin, Write Firehose); Surviving Traffic (Flash Sale, Lean Startup, Event Pipeline); Scaling Reads & Writes (Global Reads, Viral Scale, Read Replica); Resilience & Security (Always On, Bot Flood, Overwhelmed) | The page also says "Five levels", so the exact count is unclear | Learn → Build → Playground curriculum in Arabic |
| Account | Log in for sessions; no signup to play | Cookies for login and analytics | No account |

## What to learn from it

1. **Failure names as a vocabulary** ("cache miss storm", "connection pool exhausted") make the lesson memorable: we could badge each simulated failure with such a name.
2. **"Flip the scenario"** (normal / Black Friday / DDoS) as three buttons is a very light way to show load change.
3. A **single score** is easy to share; ours is split between stars (Build) and requirements (Playground).

## Not verified

The canvas UX, how levels are unlocked, how the score is computed, and pricing.
