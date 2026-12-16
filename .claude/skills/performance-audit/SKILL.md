---
name: performance-audit
description: Performance review of the System Design game (the Playground as a whole, or the feature just built) to decide whether it runs well on most people's laptops, not just the developer's. It predicts problems from the code, then measures on simulated device profiles (CPU throttling, small screens, software rendering, memory budgets) against a production build at growing board sizes, and gives a pass/fail per device tier (for example a Lenovo IdeaPad-class low-end laptop). Use as soon as the user says, in any words or language, that a feature should be checked for speed or for "will it run on a weak laptop": "performance review", "performance audit", "هل هتشتغل على لابتوب ضعيف", "هل الفيتشر دي تقيلة", "اعمل perf check", or before calling a feature accepted. The user does not have to invoke it by name. It writes tests and reports only, never product code.
---

# Performance audit

Question: **can an ordinary laptop (not this Mac) run this feature, and where will it start to hurt?**
Answer with measured numbers on simulated devices, plus predictions from the code. Report in the user's language
(Egyptian Arabic with English tech terms).

You may write: the report, the scorecard row, and test files named `e2e/specs/perf-*.spec.ts` or `web/test/perf*.test.ts`.
**Never change product code** here; hand back a ranked list of fixes (the user decides what to fix).

## 0. Scope

One line: what is audited (whole Playground, or a named feature), the board sizes, the device tiers. Default: the
feature just built plus a smoke of the whole Playground at 15 and 40 nodes. Ask only if the scope is unclear.

## 1. Predict from the code (Tier 0, ~5 min, every time)

Read the feature's diff (`git diff origin/main...HEAD`) and the hot paths it touches. Look for what is expensive on a weak CPU:

```bash
cd web/src
grep -rn "requestAnimationFrame\|setInterval" . | head -40         # loops: do they stop when nothing moves / the sim stops?
grep -rn "getBoundingClientRect\|offsetWidth\|clientWidth\|offsetHeight" . | head -40   # layout reads: inside loops or per pointermove = thrash
grep -rn "JSON.stringify\|structuredClone" features core | head -20 # deep compares/copies on every change
grep -rn "innerHTML\|\.redraw(" features/board | head -20           # full re-render per event?
grep -rn "filter: *blur\|backdrop-filter\|box-shadow\|will-change\|@keyframes\|animation:" index.css features | head -40  # paint cost x number of cards
```

Judge each hit by **how often it runs × how many elements it touches** (per frame? per pointermove? per node? per edge?).
Typical findings in this app to check every time: the simulation or traffic animation running after it is "stopped";
React state updated on every pointermove; the analysis re-run per node (SPOF = analyze × N nodes, breaking point and
chaos multiply it); O(n²) edge routing or overlap checks; shadows/blur/animations on every card (paint cost grows with
nodes); SVG element count (nodes × edges × labels); a drawer/panel re-rendering the whole board; large fonts/images on first load.
Write each as **prediction → why → where it would bite (size/tier) → how to confirm**. Confirm every prediction in step 3 or mark it unconfirmed.

Also run the existing budgets first (30 s): `cd web && npx vitest run test/perf.test.ts` (analysis, routing, tidy at 150 nodes).

## 2. The device ladder

CPU throttling slows the page's main thread by a factor **relative to the machine running the test**, so calibrate first.
The host here is an Apple M1 Pro (10 cores, 32 GB) = the 1× baseline; other hosts: measure and rescale.

| Tier | Stands for | CPU throttle | Viewport | Rendering | Memory budget (tab) |
|---|---|---|---|---|---|
| **T0 dev** | this Mac | 1× | 1440×900 | GPU | none |
| **T1 good** | i5 / Ryzen 5, 8–16 GB | 2× | 1536×864 (DPR 1.25) | GPU | < 400 MB |
| **T2 common** | office/student laptop: i3 / Ryzen 3, 8 GB (e.g. Lenovo IdeaPad 3, ThinkPad E-series) | 4× | 1366×768 / 1920×1080 | GPU | < 300 MB |
| **T3 low-end** | Celeron/Pentium/N-series, 4 GB, eMMC (e.g. Lenovo IdeaPad 1, Chromebook-class) | 6× | 1366×768, DPR 1 | **software** (`--disable-gpu`) | < 200 MB |

The multipliers are estimates from rough single-thread benchmark ratios against an M1-class chip (recalled, not looked up today).
**Before relying on them**, check public single-thread scores for the device the user names (Geekbench/Speedometer class) and set
`throttle ≈ host_score ÷ device_score`; say what you used. If the user names a specific laptop ("a Lenovo X"), look its CPU up
(WebSearch) and build a custom row.

**Calibration (do it, record it):** in the page, time a fixed CPU loop at 1× and at each throttle; the ratio must be within ±25 % of the factor.

```js
// run via javascript_tool / page.evaluate: ~ms for a fixed amount of work
(() => { const t = performance.now(); let x = 0; for (let i = 0; i < 3e7; i++) x = (x * 31 + i) | 0; return Math.round(performance.now() - t); })()
```

Throttling in Playwright (a spec you may write, `e2e/specs/perf-devices.spec.ts`, profile from `PERF_PROFILE=T2`):

```ts
const cdp = await page.context().newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await cdp.send('Performance.enable');            // getMetrics: ScriptDuration, LayoutDuration, RecalcStyleDuration, JSHeapUsedSize, Nodes
// T3 software rendering: launchOptions: { args: ['--disable-gpu', '--disable-gpu-compositing'] }
// small screen: test.use({ viewport: { width: 1366, height: 768 } })
```

**What this does not model** (state it in the report): GPU/memory bandwidth, thermal throttling after minutes, slow disk/eMMC,
background apps, battery saver, Windows/Intel driver quirks, multi-core contention. So **a pass is necessary, not sufficient.**
For a final confirmation on a real weak device, offer one of: a real low-end laptop, a Chromebook, or a cloud real-device
service (user's choice; do not sign up for anything yourself).

## 3. Measure (Tier 1, ~5–10 min)

**Use a production build**, not the dev server (dev is unminified and slower; users get the build):

```bash
cd web && npm run build && (npm run preview -- --port 5180 --strictPort &)   # or preview_start name "web-preview"
```

Run e2e against it: `E2E_TARGET=react E2E_PORT=5180 npx playwright test e2e/specs/perf.spec.ts --workers=1` (the `webServer` reuses a
running server). Give the **full spec path**: a bare filter like `perf` is a regex on the absolute path, and a worktree named
`…-perf-…` matches every spec.

The ready-made ladder for an interview-sized board is the 16-node test in `e2e/specs/perf.spec.ts` (T-088): `PERF_PROFILE=T0|T1|T2|T3`
(required: without it the test is skipped, because its budgets fail on the dev server) sets the throttle, viewport and software rendering, calibrates the throttle, checks the page is visible, and measures
drag, wheel pan, 10 s of live traffic, pan while live, and idle before/after the run (lines `PERF16 …`). Frame times come in
16.7 ms steps on a 60 Hz display, so a "≤ 33 ms" p95 budget is read as two frames (34 ms).
Run **one worker, one tab, nothing else heavy running**, and repeat each measurement 3× (report the median). Keep the browser visible
(a hidden pane gives false FPS: the old 2 fps reading came from a hidden Browser pane; assert `document.visibilityState === 'visible'`).

**Board ladder:** 5 → 15 (a normal interview) → 40 (a big one) → 100 → 150 (existing budget). Stop climbing at the first size
where a hard budget fails on T2: that is the **breakpoint** to report. Build boards by loading a saved design
(`pg.loadDesign`, see `e2e/specs/perf.spec.ts` `bigDesign`); the measurement is about rendering, not about the user's clicks.

**Scenarios** (each at each size, each on each tier): open/load the board; drag one node; pan and zoom; add a node; connect two;
«رتّب البورد»; **live traffic running 60 s**; chaos/breaking-point run; open the estimator and switch drawers; presentation slide
change; export PNG and PDF (time); switch between boards; then **stop everything and idle 10 s**.
For the feature under audit add its own interaction scenarios.

**Metrics** (frame times from a `requestAnimationFrame` recorder as in `perf.spec.ts`; CPU/heap from CDP `Performance.getMetrics`):

| Metric | Hard budget (fails the tier) | Soft budget (warn) |
|---|---|---|
| Load: production JS+CSS transferred (gzip) | ≤ 600 KB on first load | ≤ 400 KB |
| Load: interactive (T2 / T3) | ≤ 4 s / ≤ 8 s | ≤ 2.5 s / ≤ 5 s |
| Input latency (click→visible change: add node, connect, drawer) | p95 ≤ 200 ms (T2), ≤ 300 ms (T3) | ≤ 100 ms |
| Drag / pan / zoom at 15 nodes | p95 frame ≤ 33 ms (T2), ≤ 50 ms (T3) | ≤ 16 ms (T1) |
| Drag / pan / zoom at 40 nodes | p95 frame ≤ 50 ms (T2), ≤ 80 ms (T3) | ≤ 33 ms |
| Live traffic at 15 / 40 nodes | average ≥ 30 fps / ≥ 20 fps on T2 | ≥ 45 / ≥ 30 |
| Long tasks (> 50 ms) per 10 s of use | ≤ 5 on T2 | ≤ 2 |
| Any single task | ≤ 500 ms on T2 (UI looks frozen above) | ≤ 200 ms |
| Analysis / simulation compute at 40 nodes | ≤ 100 ms on T0 (→ 400–600 ms on T2/T3) | ≤ 50 ms |
| Idle after stop: CPU time in 10 s | ≤ 50 ms (no stray loops/animations), measured as the difference from the same page idle **before** the run (the rAF recorder and compositor cost ~40–50 ms per 5 s on their own at 4×) | ≈ 0 |
| JS heap after 5 min of use | within the tier's memory budget | |
| Heap growth over a 2-min live run (leak) | ≤ 10 % after a forced GC | ≤ 3 % |
| DOM nodes at 40 nodes | ≤ 8,000 | ≤ 4,000 |
| localStorage per board / total | ≤ 500 KB / ≤ 4 MB (quota is ~5 MB) | ≤ 200 KB |
| PNG / PDF export at 40 nodes | ≤ 3 s / ≤ 8 s on T2, UI not frozen | |

If a budget is wrong for the feature, say so and propose the number; do not silently relax it.

## 4. The pipeline (the small acceptance gate)

A feature is **accepted for performance** when:

1. **Tier 0:** no unconfirmed high-severity prediction; `vitest test/perf.test.ts` green.
2. **Tier 1 on T2 (common laptop):** every hard budget passes at 15 and 40 nodes, and the feature's own scenarios pass.
3. **T3 (low-end):** hard budgets pass at 15 nodes (graceful degradation at 40 is allowed but must be usable: no frozen UI > 500 ms, nothing lost).
4. **No leak, no idle burn** (the last two rows of the table above).
5. Soft-budget misses are listed, not blocking.

Per tier verdict: **smooth** (all hard + soft), **usable** (all hard), **degraded** (some hard fail, UI still responds),
**unusable** (frozen tasks, lost input, crash). State the **breakpoint size** per tier ("T2 is smooth to 40 nodes, degraded at 100").
A failed gate returns the ranked fixes; after the fixes, re-run the same ladder and compare the rows in the scorecard.

## 5. Findings

For each problem: where (feature/function/file:line), what was measured (number and tier), why (confirmed by a profile: use the
Performance metrics breakdown script vs layout vs style, or a DevTools trace via CDP `Tracing` if needed), the user-visible symptom,
the likely fix (and its cost), severity (high = a common laptop stutters or freezes in a normal use, medium = only large boards or
low-end, low = polish). Separate **measured** from **predicted-only**. Prefer the cheapest fix that moves the number
(e.g. stop a loop when idle, throttle a handler with rAF, memoize, `content-visibility`, fewer shadows/animations, a layer for the
canvas, batch DOM reads/writes, virtualise off-screen cards).

## 6. Deliver

- Write `docs/perf-<scope-slug>-<YYYY-MM-DD>.md`: scope, the device table as used (with the calibration numbers and the throttle
  rationale), predictions and their confirmation, the metric tables per tier × size, breakpoints, verdict per tier, gate result,
  ranked fixes, and **what this cannot tell you** (the "does not model" list, anything unrun).
- Append a row to `docs/perf-scorecard.md` (create with a header if missing): date, scope, build commit, T2 verdict, T3 verdict,
  breakpoint (T2), gate pass/fail, report link.
- If you wrote `perf-devices.spec.ts`, keep it parameterised by `PERF_PROFILE` so the next audit re-runs the same ladder.
- Final chat message: gate result, verdict per tier, the 3 biggest findings, the report path. Do not paste the report.
