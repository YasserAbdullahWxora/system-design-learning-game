# PaperDraw: features and user experience

Status: **verified** = read on their pages on 2026-12-15; **hands-on** = used in our earlier UAT (one run, one tester); **unknown** = not checked.

| Area | Feature | What the user gets | Status | Us |
|---|---|---|---|---|
| Canvas | Excalidraw-based drawing | Freehand shapes, text, rectangles; export image, save a local file | verified | Own canvas: frames that really own their cards, notes, boards + versions |
| Palette | Component search (AWS services + Kafka, CockroachDB, Cassandra, Pinecone, Jaeger, Temporal, Anycast LB, clients, DBs, caches, queues) | Search, place, **double-click to inspect configuration** | verified | 15 generic types + cloud names (AWS/GCP/Azure) per board; custom components |
| Connect | Directed dependencies, drag from a node | One drag per connection (hands-on: works only when the drag starts and ends on the node box, not its icon) | hands-on | Connect tool: click, click, then a protocol picker |
| Validation | Pre-flight check before running | Names invalid connections (e.g. "cannot receive a network_route connection"), gives a grade (F 40/100 in our run) and blocks the run on errors | hands-on | Validation box (queue with no worker, no exit…) in plain Arabic with a fix; no grade |
| Simulation | Start / Pause / Resume / Stop, **Traffic multiplier**, **Speed** | Throughput, latency, error rate, component load together | verified | Live traffic + load setting; no pause (analytic, instant) |
| Engine | Discrete-time queueing model: M/M/1, M/M/c, Erlang-C, Little's law, cascade | Bottleneck = the most saturated of CPU/memory/disk/network | verified | Analytic flow model; p95 from queueing formula; utilization per node (no CPU/memory/disk split) |
| Chaos | Chaos toolkit (cache failure, network partition and more; some need a selected component) | Start the run first, inject, compare with the baseline | verified | Faults + Chaos (kill a node), composable; no network-partition fault |
| Learning | **Community examples / designs**, Challenges, interview-practice workflow | Start from an example (Google Maps ETA, Spotify…) | verified (existence) | Use-case templates + gallery, incident templates; no community publishing |
| Sharing | Share, live collaboration, "save to" in the menu | | hands-on (menu items seen, **not tried**) | Share link (read-only, fork); no live collaboration |
| Presenting | No presentation mode | Explain by zoom/pan | hands-on | **We have it** (frames = slides, overview slide) |
| Storage | Browser storage; account for cloud save and publishing | | verified | localStorage, boards + versions; no account |
| Cost | Not mentioned | | unknown | Monthly cost estimate and sizing |

## User experience (hands-on, one run)

- First load drops you on a sample web-application board; clearing it costs about a minute.
- ~1 minute to the first component, ~2 minutes for 13 nodes, **never reached a fully connected 15-node design**: each node is two separate objects (box + icon), dragging one leaves the other behind; arrows that start on the icon do not connect; the drop lands away from the pointer; the left style panel covers a selected node.
- Strong: a huge palette, one-drag connections (when they work), clear pre-flight errors, chaos/speed/traffic built in.
- Weak: no presentation mode, the simulation is gated behind a pre-flight that blocked us.

## What to learn from it

1. The **honest-model language** ("a model, not a benchmark") and the visible equations build trust: we have a page for it; show the equation next to the number.
2. A **pre-flight grade** is a cheap, motivating summary.
3. **Community designs** and a free, no-sign-in start are why people find it.

## Not verified

Pricing and what "Plus" adds; share/live-collaboration behaviour; the FPS under load; export file quality.
