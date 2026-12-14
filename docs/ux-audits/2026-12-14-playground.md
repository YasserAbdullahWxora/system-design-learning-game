# UX audit: Playground (React port)

- Date: 2026-12-14 · Target: React (`web`, Vite) · Locale: Arabic RTL, light mode
- Sizes: 1440×900, 1180×820, 1024×768, 768×1024, 600×960 (emulated, no touch events)
- State tested: Social Feed template, traffic running, library (Use cases) and simulation panel both open
- Skill used: `.claude/skills/ux-verification` (laws copied from the platform repo's `verify-task`; lawsofux.com itself was unreachable)
- **Result: Fail on tablets.** Desktop works with findings. The Playground has no tablet layout.

## What we measured

| Size | Page h-scroll | Board width left | Panels cut off the screen | Run / Stop button |
| --- | --- | --- | --- | --- |
| 1440×900 | no | ~600px | none | reachable, but a toast covers it while it shows |
| 1180×820 | no | ~330px | none | reachable |
| 1024×768 | no | ~250px | none, but the file bar overlaps the simulation panel | reachable |
| 768×1024 | no | ~50px (a sliver between two panels) | the view toolbar is 84px off-screen; the live-traffic legend is 67px off-screen | reachable, sits under the panels' edge |
| 600×960 | no | 0 (the library is full width and covers the board) | file bar 254px off-screen, view toolbar fully off-screen, **dock (Run / Stop / Chaos) fully off-screen** | **not reachable** |

The only responsive rules in the Playground are `max-width: 900px` (file bar) and `max-width: 600px` (the simulation panel). Everything else keeps its desktop width: the library is 300px, the simulation panel 300px, the file bar 392px and the view toolbar 416px.

## Findings

| # | Sev | Where | What | Law / rule | Proposed fix |
| --- | --- | --- | --- | --- | --- |
| 1 | 🔴 | 600×960 | The dock (Run, Chaos, hint) sits at x = −149…−34, so on a small tablet the player can't start or stop the traffic. The file bar (Import / Export / board name) and the view toolbar (Design / Simulation, names, layers) are also off-screen. | Fitts's Law, Flow; "panels never cover the working area" | Below ~700px anchor the dock, file bar and view toolbar to the viewport (`left: 50%; transform` is probably based on the board centre between panels). Make one row at the top and one at the bottom. |
| 2 | 🔴 | 768×1024 | The library (300px) + simulation panel (300px) + rail (92px) leave about 50px of board. The player can't see or touch the design. The view toolbar and the legend are clipped on the left. | Cognitive Load, Law of Common Region, Prägnanz | Below ~1100px only one side panel may be open at a time; opening one collapses the other to its tab. The simulation panel becomes a bottom sheet (peek: the 4 numbers) on portrait tablets. |
| 3 | 🔴 | 1024×768 | The two panels leave ~250px of board. The file bar overlaps the top of the simulation panel and hides its first requirement line. | Law of Proximity, Occam's Razor | Same one-panel rule. Shift the file bar and view toolbar so they sit over the board only, never over a panel. |
| 4 | 🔴 | 600×960 | The library takes the full width and covers the board. A card can't be dragged from the library onto a board you can't see. | Mental Model, Fitts's Law | On a small tablet the library is a bottom sheet about 45% of the height. Tapping a component adds it at the centre of the view, and drag still works. |
| 5 | 🟡 | All sizes | Toolbox buttons are 42×33 px, the zoom buttons 32×34 px and the file bar buttons about 32px high. The sizes we have are under the 44×44 touch target on a tablet. 65 controls are under 44px at 768 wide. | Fitts's Law | A `@media (pointer: coarse)` rule that raises `.tb`, `.fb-btn`, `.pbtn` and chips to 44px with more spacing. There are no `pointer: coarse` rules today. |
| 6 | 🟡 | 1440 and 1180, running | Three big panels and a legend at once: the simulation panel (about 15 numbers and rows), the library with the open template's full brief, and the legend. The board shrinks to 43% zoom and the cards are hard to read. The eye goes first to the big red Stop button and the numbers, not the board. | Cognitive Load, Selective Attention, Von Restorff, Occam's Razor | Auto-collapse the library to its rail when the traffic starts. In the simulation panel show the verdict, the failing requirement and the breaking point first, with «details» for the rest. |
| 7 | 🟡 | 1440, just after opening a template | A green toast («افتح: سوشيال ميديا...») covers the Run button, and the "before you run: in trouble" card sits on the dock at the same moment. The two are about the same thing and both block the primary action. | Flow, Von Restorff | Toasts go to the top, not on the dock. Show the "before you run" warning as a small chip on the Run button instead of a card. |
| 8 | 🟡 | Running | The simulation panel repeats information: «3/4 المطلوب», the checklist and the four numbers show success and latency twice (the checklist says «134ms» and the grid says «134ms»). The plan's C13 meant to remove this. | Occam's Razor, Prägnanz | Keep the checklist (it has the cause and the fix) and drop the matching tiles. |
| 9 | 🟡 | Library, open template | The open template card shows the full brief (functional, non-functional, scale, read/write) inside the list, so the list jumps and the other templates move down. | Chunking, Hick's Law | Show the brief in a drawer or inline only on the second tap; keep the list stable. |
| 10 | 🟡 | Running, 768 | The legend is a single non-wrapping row (`white-space: nowrap`) wider than the screen. | Prägnanz | Let it wrap, or fold it into an «؟» chip. |
| 11 | 🟢 | All | Hover-only help: the card hover tip, the wire middle handle (shows on hover), and the resize strips are 10px wide with only a cursor change. There is no touch route found for them. | Paradox of the Active User, Fitts's Law | A long-press or tap-to-select shows the same tip and handles. Make the selected state show visible handles on touch. |
| 12 | 🟢 | All | The `pointer-events` are mostly pointer events (good), and `touch-action: none` is set on the board and the library items. But pinch zoom and two-finger pan were not tested with real touch input. | | See "Not tested". |

## First glance (desktop 1440, running)

1. The simulation panel on the left, because of the large numbers («134ms», «629ms», «100%»).
2. The red Stop button at the bottom.
3. The library on the right, with the open template.

The board, where the design is, comes fourth. It should come first.

## Distraction count (Social Feed, running, 1440)

- Panels on screen at once: 5 (library, simulation panel, file bar, view toolbar, toolbox), plus dock, legend and zoom control: 8 groups.
- Loud (filled) buttons: Import and Export (yellow), the template tag, Stop (red), the Simulation toggle. Five compete.
- Always on, needed only sometimes: the legend, the library brief, the file bar's Import / Export.

## Laws checked

Cognitive Load, Hick's Law, Selective Attention, Von Restorff Effect, Occam's Razor, Law of Prägnanz, Flow, Fitts's Law, Law of Common Region, Law of Proximity, Chunking, Mental Model, Paradox of the Active User. Laws such as Peak-End and Zeigarnik need the lesson flow and weren't checked here.

## Not tested

- Real touch: pinch zoom, two-finger pan, drag from the library, drawing a wire, long-press. The browser emulates a size but the events are still mouse events.
- Dark mode, English LTR, keyboard Tab order and focus ring.
- Estimator, Help, Import dialog, the ⚙ node menu, Ctrl+K palette, presentation mode.
- Build and Learn screens (they're still the legacy game, outside this audit).
- Computed-style checks against the design system (borders, shadows, contrast). The screenshots look consistent: black 2px borders, hard shadows, one radius. Nothing was measured.

## Suggested order of fixes

1. One side panel at a time below ~1100px, and the simulation panel as a bottom sheet on portrait (findings 2, 3, 4).
2. Anchor the file bar, view toolbar and dock to the viewport on small screens (1).
3. `pointer: coarse` sizes (5).
4. Auto-collapse the library on run, and slim the simulation panel (6, 8).
5. Toast and warning placement (7), the library brief (9), the legend (10).
6. Real-touch pass on an actual tablet or Playwright with touch emulation, and a Playwright test at 768 and 600 that checks the dock is inside the viewport.
