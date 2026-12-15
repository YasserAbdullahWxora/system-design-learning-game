# PaperDraw

| | |
|---|---|
| **Site** | https://paperdraw.dev |
| **Source** | The canvas is the open-source Excalidraw editor; the simulation service is **not** documented as open source (their own guide says so) |
| **Type** | Whiteboard + simulator in one canvas, built on Excalidraw |
| **Price / account** | "Free · unlimited simulations · no sign-in required". Sign-in to save or publish under an account (pricing page `/plus` did not render text for us: **unknown** what paid adds) |
| **Last verified** | 2026-12-15 (site pages read; the app was used hands-on in an earlier UAT: [../../uat-interview-comparison.md](../../uat-interview-comparison.md)) |
| **Why it matters to us** | The closest product: also "draw + simulate", free, popular; the default competitor of the `uat-test` skill |

## In one paragraph

Draw an architecture from an AWS-flavoured component palette (plus named Kafka, CockroachDB, Cassandra, Pinecone, Jaeger,
Temporal, Anycast LB), connect directed dependencies, press **Start simulation**, and watch throughput, latency, errors
and per-component load. The engine is a **discrete-time model**: per step it turns edges into demand, advances a physical
queue (`q(t+1) = max(0, q + λΔt − μΔt)`), uses M/M/1 for single paths and M/M/c + Erlang-C for worker/connection pools,
applies Little's law, and propagates errors upstream along synchronous calls (`P(error) = 1 − ∏(1 − eᵢ)`). It says plainly
that results describe the configured model, not production.

## Sources

- https://paperdraw.dev/ , /about , /guides/system-design-components , /guides/system-design-simulation , /system-design-drawing-tool (read 2026-12-15)
- UAT hands-on notes: [../../uat-interview-comparison.md](../../uat-interview-comparison.md)

See [features.md](features.md).
