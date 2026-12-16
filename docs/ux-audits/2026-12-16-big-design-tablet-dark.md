# UX audit: the 16-node chat board on tablets, light and dark (T-090)

- Date: 2026-12-16 · Target: React (`web`, Vite dev server) · Locale: Arabic RTL · Touch emulated (`hasTouch`, `pointer: coarse` matches)
- Board: the interview-sized chat design from T-088 (16 cards, 20 wires: client → CDN / gateway → LB → 4 apps → cache, db + replica, queue → 2 workers → storage, push)
- Sizes: 1440×900 (desktop), 1180×820 (iPad Pro landscape), 1024×768 (iPad landscape), 768×1024 (iPad portrait), 600×960 (small tablet). Each in light and dark.
- States: at rest after opening, traffic running (results panel up), a card selected with its rename field focused (card bar).
- Proof: [e2e/specs/uat-big-design-tablet-dark.spec.ts](../../e2e/specs/uat-big-design-tablet-dark.spec.ts) asserts the gates and prints every number below (`UX90 {json}`). `UX_AUDIT_SHOTS=1` saves the 30 screenshots in [2026-12-16-big-design-tablet-dark/](2026-12-16-big-design-tablet-dark/).
- Skill: `.claude/skills/ux-verification`
- **Result: Pass with findings.** At every size and in both themes the player can open, run and stop the big design: nothing is off screen, the page never scrolls sideways, Run/Stop is never covered. The findings are about **seeing** the design: on tablets the cards are too small to read after fit-to-view, and the results panel covers part of the design while traffic runs. Dark mode works but the React app has no way to turn it on.

## Result per size

| Size | Gates (bars, dock, Run on screen, no h-scroll) | Board left free (rest → running) | Cards a finger can reach (rest → running) | Zoom after open | Card name as seen | Under 44px | Result |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1440×900 | pass, light and dark | 75% → 64% | 16 → 15 | 74% | 10.2px | 4 | **Pass** |
| 1180×820 | pass, light and dark | 69% → 61% | 16 → 13 | 58% | 8.0px | 4 | **Pass with findings** (#1, #2) |
| 1024×768 | pass, light and dark | 67% → 57% | 15 → 13 | 49% | 6.7px | 5 | **Pass with findings** (#1, #2, #4) |
| 768×1024 | pass, light and dark | 63% → 48% | 16 → 12 | 33% | 4.5px | 5 | **Pass with findings** (#1, #2, #3) |
| 600×960 | pass, light and dark | 64% → 46% | 16 → **7** | 32% | 4.4px | 5 → 11 running | **Pass with findings** (#1, #2 worst here) |

"Board left free" samples the screen every 20px and counts the points that land on the board (a card, a wire or the canvas) rather than a panel. "Card name as seen" is the label's font size times the board zoom. Light and dark measured the same on every layout number; they differ only in contrast (#5, #6).

## First-glance test

- **1440 running (dark):** 1) the results panel's big numbers (100%, 63ms), 2) the red Stop, 3) the design. Same as the 2026-12-14 audit, but the design now gets most of the screen.
- **768×1024 running:** 1) the results panel (it takes the left 40%), 2) the legend sitting on the panel's bottom, 3) a small grey block of cards on the right. The design is the third thing and can't be read ([shot](2026-12-16-big-design-tablet-dark/ipad-portrait-light-2-running.jpg)).
- **600×960 running:** 1) the results sheet (top half), 2) the red Stop, 3) half the design. Nine of the 16 cards are under the sheet ([shot](2026-12-16-big-design-tablet-dark/small-tablet-dark-2-running.jpg)).

## Findings

| # | Sev | Where | What | Law / rule | Proof | Proposed fix |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 🟡 | 1180 and below, every state | Fit-to-view shrinks 16 cards to 58% / 49% / 33% zoom. The card name a reader sees is 8px on an iPad Pro, 6.7px on an iPad landscape and 4.5px on an iPad portrait, under the 12px floor. An interviewer on an iPad can't read the design without zooming in. | Text ≥ 12px effective (skill rule); Cognitive Load | `labelPx` in the spec output; [ipad-portrait rest](2026-12-16-big-design-tablet-dark/ipad-portrait-light-1-rest.jpg) | On a tablet, cap fit-to-view at the zoom where the name is 11–12px and let the board pan, or switch cards to a compact "name only" look below ~60% zoom so the name can be bigger. |
| 2 | 🟡 | All sizes, traffic running | Starting traffic opens the results panel over the left (RTL: the start of the flow) of the design without refitting, so the client, CDN and gateway go under it. Reachable cards drop to 15 (1440), 13 (1180, 1024), 12 (768) and **7 of 16** (600, where the sheet covers the top half). | Law of Common Region; "panels never cover the board's working area" | `nodesReachable` running vs rest; [desktop dark running](2026-12-16-big-design-tablet-dark/desktop-dark-2-running.jpg), [600 running](2026-12-16-big-design-tablet-dark/small-tablet-dark-2-running.jpg) | Refit the view (with the existing `fitPad`, which already knows the panel and sheet sizes) when the results panel opens and closes. |
| 3 | 🟡 | 768×1024 and 600×960, running | The legend sits on top of the results panel's bottom and hides the «ثبّت النتيجة دي» box text. | Law of Proximity; nothing overlaps | [ipad-portrait running](2026-12-16-big-design-tablet-dark/ipad-portrait-light-2-running.jpg) | In compact layouts put the legend inside the dock row or fold it into a «؟» chip; at least keep it out of the panel's rectangle. |
| 4 | 🟡 | 1024 and below, at rest | The «قبل ما تشغّل: في مشكلة» card and the «ملاحظة» bar take ~170px over the board's lower middle and cover a card (Queue / Worker at 1024×768). | Selective Attention; Flow | 15/16 reachable at rest on 1024; [ipad-landscape rest](2026-12-16-big-design-tablet-dark/ipad-landscape-dark-1-rest.jpg) | Fold it to a one-line chip on the Run button on compact layouts (same fix as #7 of the 2026-12-14 audit). |
| 5 | 🟡 | Dark, running, every size | The requirement fix line («لو Load Balancer أو API Gateway وقع…») is dark red `rgb(147,37,37)` on the dark panel: contrast **1.71:1**. The SPOF value «3 SPOF» is also low (2.17:1). In light both pass. | Contrast ≥ 4.5:1 (design system) | `lowSample` in the dark running rows; [ipad-portrait dark running](2026-12-16-big-design-tablet-dark/ipad-portrait-dark-2-running.jpg) | Use the `--destructive` token with a dark-mode value (a lighter red) instead of the fixed red. |
| 6 | 🟡 | Dark, every size | The cards' 2px black border and black offset shadow on the near-black board measure **1.35:1**, so the card edge comes only from the slightly lighter card fill. The neo-brutalist border disappears; cards look flat and blend with each other where they are close (the 4 app servers). | Design system: "dark mode: black borders stay visible" | `nodeBorderVsBoard` 1.35 dark vs 19.15 light | In `.dark` give cards a light border (`hsl(var(--foreground) / .7)`) or a lighter shadow, the way the legacy companion figure does. |
| 7 | 🟡 | React app, all screens | There is no way to turn dark mode on in the React app: no toggle, and it doesn't read the legacy `sd:theme` choice, so a learner who picked dark in the old app gets light. Dark mode was tested by adding the `.dark` class. | Mental Model; consistency with the legacy menu | `grep` for `sd:theme` / `dark` in `web/src`: no match | Port the theme switch (light / dark, saved in `sd:theme`) to the React header. |
| 8 | 🟢 | All sizes | Touch targets: the `pointer: coarse` rules work, only 4–5 chrome controls stay under 44px: layers and minimap toggles (38×44), Chaos (39×44 on compact), the validation and notes toggles (28px high), the results fold (28×28) and the pin (18px high). On 600 wide the requirement rows (39px) and timeline profile chips (18px) are added. | Fitts's Law | `smallNames` in the spec output | Add those selectors to the existing `@media (pointer: coarse)` block. |
| 9 | 🟢 | 1180 and below | The view bar is wider than its buttons and drops «عرض» alone onto a second row (768) or leaves a 2-row bar (600), so it is ~110px tall for 5 controls. | Law of Prägnanz | [ipad-portrait rest](2026-12-16-big-design-tablet-dark/ipad-portrait-light-1-rest.jpg) | Put «عرض» in the same row or make it an icon; let the bar shrink to its content. |
| 10 | 🟢 | Light and dark | «اتحفظ» in the file bar is green at 3.32:1 (light) and 4.02:1 (dark). | Contrast ≥ 4.5:1 | `lowSample` desktop rows | A darker green in light, a lighter one in dark. |

## Edge cases from the spec

- **iPad portrait and landscape:** covered (768×1024, 1024×768, 1180×820). All gates pass; findings #1–#4 apply.
- **Dark + RTL together:** every shot is Arabic RTL. Layout mirrors correctly in dark; numbers stay LTR. Contrast issues are #5, #6, #10.
- **The on-screen keyboard covering the card bar:** the card bar sits just above the selected card, and the card stays near the middle after fit, so the focused rename field ends 149px (768×1024) to 137px (600×960) above where an iPad keyboard starts (≈33% of the height in portrait, ≈45% in landscape). **Not covered at any size.** This is a model of the keyboard, not a real one (see Not tested); a card near the bottom of the screen would still be covered.
- **Touch targets:** finding #8.

## Distraction count (running)

- 1440: results panel, file bar, view bar, legend, dock, rail, zoom: 7 groups. Loud buttons: Import, Export (yellow), Simulation (yellow), Stop (red): 4.
- 768×1024: the same 7 groups plus the legend over the panel; the design is the smallest thing on screen.
- 600×960: results sheet, file bar, view bar, legend, dock, bottom rail: 6 groups and half the board.

## Laws checked

Cognitive Load, Selective Attention, Fitts's Law, Law of Common Region, Law of Proximity, Law of Prägnanz, Flow, Mental Model, plus the design system's contrast and dark-mode border rules.

## Not tested (and why)

- **Real touch and a real iPad.** Playwright emulates a touch screen (taps, `pointer: coarse`), but not pinch zoom, two-finger pan, long-press, Safari's own toolbars or the real keyboard. The keyboard check above is a geometric model.
- **English LTR**, the 30+ card case and the incident templates: out of this task's scope (16 nodes, RTL).
- **Panels open** other than the results (library, estimator, help, ⚙ menu, Ctrl+K) at tablet sizes: covered by the 2026-12-14 audit and `tablet.spec.ts`.

## Suggested order of fixes

1. #2: refit when the results panel opens (small, fixes the worst tablet case: 7 of 16 cards).
2. #1: a readable zoom floor on tablets (decide: cap the fit or a compact card look).
3. #5 and #6: dark-mode contrast for the fix line and the card border (tokens only).
4. #7: the dark-mode toggle in React (needed before #5/#6 reach anyone).
5. #3, #4: legend and "before you run" card out of the way on compact layouts.
6. #8, #9, #10: polish.
