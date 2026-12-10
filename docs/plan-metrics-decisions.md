# Plan: metrics you can make real decisions with

Every number in the Playground should come with a **target**, a **cause** and a **lever** (what to change).
Ordered by value for the effort.

## Done

- [x] **1. Requirements per use case.** Pass/fail in the side panel with a fix for each miss; targets on the use case card. Merged into `main`.
- [x] **Extra: «تقدير» estimation calculator.** From users to req/s, storage, bandwidth and how many of each component ([estimate.ts](../web/src/core/estimate.ts), [Estimator.tsx](../web/src/features/playground/Estimator.tsx)). Not committed yet.
- [x] **Extra: card resizing.** Drag any side or corner of a card. Not committed yet.

## Remaining

- [ ] **2. Breaking point.** "Handles up to X req/s, then App Server falls first (you're at 40% of the limit)."
  The engine already has `headroom` ([engine.ts:310](../web/src/core/engine.ts)) but only uses it inside the scalability score.
- [ ] **3. Before/after comparison after each change.** "+ Cache: latency −60ms, DB −70%, requirements 2/3 → 3/3". Builds on board versions.
- [ ] **4. Trim the panel's 2×2 grid.** Success, Latency and SPOF show twice (checklist + grid). Use the space for the breaking point.
- [ ] **5. Make the numbers explainable.**
  - «التعقيد 93»: say what it counts, or remove it
  - p95 latency instead of the average
  - availability as downtime: "about 43 min a month"
- [ ] **6. Failure drills give a result.** Chaos, «وقّع الـ 3rd party», cron burst → "Success during the failure: 62%. Recovered: yes." Feed into the requirements.
- [ ] **7. Bring back the price of each change.** $ / $$ / $$$, or only inside the before/after comparison.
- [ ] **8. Database storage.** Show how much data the DB holds and how fast it grows.
  - Grows from the write rate × row size (same numbers as the calculator: `writeKB`, `years`, `replication`), e.g. "Database: 12 GB/day → 4.3 TB a year with 3 copies".
  - Uploaded files go to Object Storage, shown apart from the DB.
  - Shown on the DB card / inspector and in the side panel while traffic runs.
  - Warn when one DB passes a size limit (e.g. ~2 TB on one server) → points at sharding or archiving old data.
- [ ] **9. Autoscaling on load, with max instances.** Like AWS Auto Scaling / GCP managed instance groups.
  - Per component (App Server, Worker, …): turn autoscale on, set **min**, **max** instances and a **target utilization** (default 70%).
  - While traffic runs: instances = ceil(load ÷ (cap × target)), kept between min and max. The card shows "4 → 7 instances".
  - When it hits **max**, the component overloads again and the panel says so: "App Server reached max 10, needs 14".
  - Scaling isn't instant: a short warm-up during a spike, so a sudden spike still hurts for a moment.
  - Ties into the price (step 7): more instances = more cost, so max is a real trade-off.
  - Not every component scales out: the single primary Database needs replicas or sharding instead.

## Board

- [x] **Wires you can shape.** Drag the middle handle to curve a wire (a straight one pulls up or down into free space); click a wire to select it and drag either end anywhere along any side of its card. Not committed yet.
- [x] **Clearer wire labels.** A rounded pill with a coloured dot for sync / async / replication, drawn above the cards. Not committed yet.
- [x] **Focus on a wire.** Hovering a wire lights only its two ends; a selected wire keeps the focus until you click away or press Esc. The toolbox Delete removes it. Not committed yet.
- [ ] **Fix «رتّب البورد» (Shift+L).** The tidy layout needs reworking. Owner: Yasser.

## Also from the AWS / GCP / Azure research

- [ ] Show cache and CDN hit rates (engine already computes `hits.cdn`, `hits.cache`).
- [ ] Size Workers from the queue backlog: wait you accept ÷ time per job.
- [ ] Where the latency goes along the request path (gateway → app → DB).

## Engine fixes found on the Yehia Tech board

- [ ] Only checkout should go to Stripe / Paymob; today every request does (latency 44 → 170ms).
- [ ] External services are each counted as a SPOF.
