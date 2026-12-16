# Performance audit: 16 nodes + simulation (T-088), 2026-12-16

**Scope:** the Playground on an interview-sized board (16 nodes, 20 edges, a chat-system shape: client → CDN/gateway → LB → 4 apps →
cache, db + replica, queue → 2 workers, storage, push) with the simulation (live traffic) running. Plus the existing 150-node / 300-edge
board (D14) at 1x for reference. Test: `e2e/specs/perf.spec.ts` (`PERF_PROFILE=T0|T1|T2|T3`, opt-in: on the dev server the drag p95 is 50 ms on T2, so the budgets are for a production build).
**Build:** production build (`npm run build` + `vite preview` on :5188) of commit `af84573` + this branch. One worker, headless Chromium,
page visible (asserted `document.visibilityState === 'visible'`), 3 runs per tier, median reported.
**Accept threshold (T-088, assumed):** live traffic average ≥ 30 fps at 16 nodes on T2 (4x CPU).

**Result: gate passes.** T0–T3 are all **smooth** at 16 nodes. The old 2 fps reading was the hidden pane, not the app.

## Device ladder as used

Host: Apple M1 Pro (1x baseline). Calibration: a fixed 3e7-iteration loop timed in the page at 1x and after `Emulation.setCPUThrottlingRate`.

| Tier | Stands for | Throttle | Calibrated ratio (3 runs) | Viewport | Rendering |
|---|---|---|---|---|---|
| T0 dev | this Mac | 1x | 1.00–1.01 (≈222 ms) | 1440×900 | GPU |
| T1 good | i5 / Ryzen 5 | 2x | 2.05–2.10 | 1536×864 | GPU |
| T2 common | i3 / Ryzen 3, Lenovo IdeaPad 3 class | 4x | 4.11–4.18 | 1366×768 | GPU |
| T3 low-end | Celeron / N-series, IdeaPad 1 class | 6x | 6.14–6.20 | 1366×768 | software (`--disable-gpu --disable-gpu-compositing`) |

All ratios within ±5 % of the factor (budget ±25 %). Multipliers are the skill's estimates, not looked up today.

## 16 nodes, simulation running (median of 3)

Frame times from a `requestAnimationFrame` recorder; display 60 Hz, so frames come in 16.7 ms steps.

| Scenario | T0 1x | T1 2x | T2 4x | T3 6x sw | Hard budget (T2 / T3) |
|---|---|---|---|---|---|
| **Live traffic 10 s: avg fps** | 60.0 | 60.0 | **60.0** | 60.0 | ≥ 30 / ≥ 20 |
| Live traffic: p95 frame / long frames | 16.7 / 0 | 16.8 / 0 | 16.7 / 0 | 16.7 / 0 | |
| Live traffic: script / style ms per 10 s | — | — | 316–339 / 340 | — | |
| Pan (wheel) while live: avg fps / p95 | 60 / 16.7 | 60 / 16.7 | 60 / 16.7 | 58 / 16.8 | p95 ≤ 50 / 75 |
| Drag one node: p95 frame (40 steps) | 16.8 | 16.8 | 33.4 | 33.3 | ≤ 33 (read as 34) / ≤ 50 |
| Drag one node: p95 frame (100 steps, final spec) | 16.7 | — | 16.8 | 16.8 | |
| Drag: worst single frame | 50–250 | 50–83 | 67–316 | 133–317 | single task ≤ 500 ms |
| Drag: script / layout ms | 44 / 19 | 89 / 38 | 188 / 75 | 278 / 113 | |
| Pan (wheel) idle board: p95 | 16.7 | 16.8 | 16.8 | 16.8 | ≤ 34 / ≤ 50 |
| Idle 5 s after stop: script ms | 5 | 3 | 4 | 5 | no stray loop |
| JS heap | 10–13 MB | 10–13 MB | 9–13 MB | 13 MB | < 300 / < 200 MB |

Verdicts at 16 nodes: **T0 smooth, T1 smooth, T2 smooth, T3 smooth** (degradation not reached). Breakpoint at 16 nodes: none.

## 150 nodes / 300 edges (existing D14 test, 1x only)

| Scenario | p95 frame | worst frame | script ms |
|---|---|---|---|
| Drag (40 steps) | 83–117 ms | 183–283 ms | ~420 |
| Wheel pan | 50–100 ms | 83–117 ms | ~60 |
| Live traffic 1.5 s | 16.7 ms | 16.8 ms | ~8 |
| Open | 246–282 ms | | |

Passes its own 250 ms budget, but already above the T2 drag budget **at 1x**. On T2 (4x) a drag would be roughly 4× the script time
(~40 ms per move): **predicted degraded on T2 at 150 nodes** (not measured with throttling).

## Predictions from the code and their confirmation

| Prediction | Why | Confirmed? |
|---|---|---|
| Live traffic is light | `features/board/liveTraffic.ts`: one canvas, sprites per dot, 60 fps cap, adaptive quality (fewer dots + 30 fps when behind) | **Confirmed**: 60 fps on T3 software rendering; the adaptive level never had to drop |
| The animation stops when the simulation stops | the loop re-schedules only while there is an analysis, dots or rings | **Confirmed**: idle script 3–6 ms per 5 s after stop, same as before the run |
| Drag cost grows with the board (React re-render + edge routing per move) | script per drag: 44 ms at 16 nodes vs ~420 ms at 150 (1x) | **Confirmed** at 1x; T2 at 150 unmeasured |

## Findings (ranked)

1. **medium (measured at 1x, predicted on T2):** dragging a node on a 150-node board: p95 83–117 ms at 1x, ~10 ms script per pointer move.
   On a common laptop this is a visibly laggy drag for big boards. Likely fix: profile the drag path (routing of all edges vs only the
   moved node's edges, React re-render of all cards). Separate task if wanted; not in T-088's scope.
2. **low (measured):** one long frame per drag, 50–317 ms, on every tier including 1x, while the drag's total script is only 44 ms at 1x.
   So it is not CPU-bound JS (probably the start/end of the drag: a layout/paint or a save). Users see a hitch when they grab or drop a
   card. Next step: a CDP trace of one drag.
3. **info:** CDP `Performance.getMetrics` `Nodes` reports 7,400–9,200 at 16 nodes, but the live document has only ~700 elements
   (2-node board: 695). The metric counts text nodes and detached nodes not yet collected, so do not read it as the DOM size.

## Gate

1. Tier 0: `vitest test/perf.test.ts` green (4/4); no unconfirmed high prediction. ✅
2. T2 at 16 nodes: every hard budget passes (fps, drag/pan p95, idle, heap). ✅ (40 nodes not run, see below)
3. T3 at 16 nodes: passes. ✅
4. No idle burn ✅; leak over a 2-minute run: not measured.

## What this cannot tell you

- CPU throttling does not model GPU/memory bandwidth, thermal throttling over minutes, eMMC, background apps, battery saver or
  Windows/Intel driver quirks. A pass is necessary, not sufficient: confirm on a real low-end laptop or Chromebook.
- Headless Chromium on a 60 Hz virtual display: fps cannot go above 60, so "60" means "keeps up", not headroom.
- Not run: 40 and 100 node sizes on T2/T3 (the breakpoint between 16 and 150 is unknown), 60 s and 2-minute live runs (leak),
  load time and bundle budget per tier, chaos/breaking point, export, drawers, presentation.
- Bundle note from the build: main JS 201 KB gzip + jspdf 130 KB + html2canvas 46 KB + others; total first load not measured.
- Other worktrees were running dev servers on the same machine during the runs; the three runs per tier agree closely.
