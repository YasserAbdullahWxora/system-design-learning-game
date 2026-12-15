---
name: ux-verification
description: Audits the UX of the System Design game (the Playground first, then Build and Learn) against the Laws of UX and the game's own design system, in a real browser at desktop, large-tablet and small-tablet sizes, with screenshots as proof. Checks that the screen is not distracting (too many panels, competing buttons, noise while the simulation runs), that nothing is clipped or unreachable by touch, and that RTL Arabic and dark mode hold. Use for "UX audit", "UX verification", "is it distracting", "does it work on tablet", "review the UI against the laws", for a whole-surface audit (Playground, a lesson, a panel) or for one change you just made.
---

# UX verification

Verify the experience, not the code. The question: *can a player who has never seen this screen build,
run and read a design on a tablet, without being pulled away from the task?*

Scope is one of: **surface** (a panel, a card, a dialog), **screen** (Playground, a lesson, Build) or **platform**
(everything). Say which, and list the screens you will cover before you start.

## Hard rules

1. **Local only.** `npm --prefix web run dev` (port 5173) for the React port, `node e2e/support/serve.mjs 8765 legacy` for
   the legacy game (both are in `.claude/launch.json`: use `preview_start` with `web` or `game`). Never touch anything else.
2. **Audit, don't fix.** Findings with proof and a proposed fix. Change code only if the user asks.
3. **Every finding needs a screenshot or a measurement.** No proof = not a finding.
4. **Cite the law or the rule** for every finding, by name.
5. **Don't invent the laws.** The checks live in [laws-of-ux.md](laws-of-ux.md). Only list a law you actually checked.
6. **No commits.** Write the report to `docs/ux-audits/<yyyy-mm-dd>-<scope>.md` and leave it uncommitted.

## Workflow

```
- [ ] 1. Scope and screen list
- [ ] 2. Open the app (Arabic RTL first), seed state
- [ ] 3. Desktop 1440×900
- [ ] 4. Tablet: large landscape, tablet portrait, small tablet
- [ ] 5. Distraction pass
- [ ] 6. Design system pass
- [ ] 7. Laws of UX pass
- [ ] 8. Report
```

### 2. Open the app and seed state

Use the built-in browser (`mcp__Claude_Browser__*`; read the `built-in-browser` skill first), else Claude in Chrome.
Check the screen in the states a player really meets, not only the empty one:

| State | How |
| --- | --- |
| Empty board | new board |
| Typical design | open a use case template (Blog, URL Shortener, Social Feed…) |
| Big design | the largest template, or 30+ cards |
| Running | press Run / live traffic on, with the timeline and a fault experiment on |
| Failing | a template that opens broken (an incident template), so the failure reasons and fixes show |
| Panels open | library, simulation panel, estimator, inspector, ⚙ menu, Ctrl+K palette, Help, import dialog |

### 3–4. Sizes

| Name | Viewport | Why |
| --- | --- | --- |
| Desktop | 1440×900 | the e2e default |
| Laptop small | 1280×720 | common small laptop |
| Tablet landscape (large) | 1180×820 | iPad Air / Pro 11″ |
| Tablet landscape | 1024×768 | iPad 9.7″/10.2″ |
| Tablet portrait | 768×1024 | the main tablet check |
| Small tablet | 600×960 | 7–8″ tablets; the tightest size that must still work |

Use `resize_window` with the width and height (and touch emulation where the tool has it). Reset to desktop when done. At each size, for each state above:

- **No page-level horizontal scroll:** `document.documentElement.scrollWidth <= clientWidth`.
- Nothing clipped, overlapping, or hidden behind another panel; **panels never cover the board's working area** so the player can't reach a card.
- **Touch targets ≥ 44×44 px** for the dock, toolbox, card handles, panel buttons (measure with `getBoundingClientRect`). Small hit areas on cards, wire handles and resize strips are a finding on tablet.
- Everything done with a mouse hover has a touch route (hover cards, wire middle handle, resize edges, tooltips).
- Pan, zoom (pinch), drag from the library, connect two cards, delete: each works by touch events, not only mouse.
- Panels can be closed and reopened; the player never gets a dead end.
- Text ≥ 12 px effective; Arabic doesn't clip or truncate meaning.
- Report console errors and failed network requests per flow.

### 5. Distraction pass (the focus of the audit)

The screen must let the player stay on **the board**. Count and judge, per state and per size:

1. **Competing primary actions:** how many filled/loud buttons are visible at once? Target: one primary (Run), the rest quiet.
2. **Simultaneous panels:** how many panels/cards/legends/toasts are on screen at once? Count them. Over ~4 at rest is a finding.
3. **Always-on vs on-demand:** is anything shown permanently that is only needed sometimes (legend, estimate, version list, hints)?
4. **Motion and noise while running:** animated dots, rings, blinking, toasts, color changes, all at once. What would a player look at first? Is it the thing that matters (the bottleneck or failure)?
5. **Duplicate information:** the same number or status shown in two places.
6. **First-glance test (5 seconds):** take the screenshot, say what draws the eye first, second and third. If it isn't the board and the primary action, it's a finding.
7. **Progressive disclosure:** advanced controls (⚙ node config, fault experiments, cloud names) hidden until asked.

Laws that matter most here: Cognitive Load, Hick's Law, Von Restorff, Selective Attention, Occam's Razor, Law of Prägnanz, Flow.

### 6. Design system pass

The repo's own reference is `docs/design-system/` (tokens, components, patterns). Judge against it first; the upstream files below are only for background. A real deviation from it is a finding; if the deviation is right, the fix is to update the design system and its `CHANGELOG.md`, not to leave them out of sync.

The game's look is the Yehia Tech neo-brutalist system. The tokens and components live in
`legacy/css/styles.css` (shared by the React port) plus `web/src/index.css`; the platform's reference is
`/Users/yasser/Work/Projects/yehiatech-platform/Docs/DesignSystem/` (read `02-tokens-and-theme.md` and `04-practicals-game-design-system.md` when judging a deviation).
Check, with computed styles:

- Black borders (2px standard), hard offset shadows with zero blur, no soft shadows.
- Colors from the `--primary/--accent/--destructive/--muted/...` tokens; no one-off hex values for UI chrome (cat colours on cards are allowed).
- Radius used consistently (the current component radius is 8–10px; flag anything that breaks the pattern).
- Fonts: the Arabic UI font and the mono font for numbers; numbers and code stay LTR (`unicode-bidi: isolate`).
- RTL: layout mirrors (panels on the right side of the board for Arabic, logical padding, arrow icons flip).
- Dark mode: toggle, then re-check contrast and that black borders stay visible.
- Focus ring visible on keyboard Tab; every control reachable by keyboard.
- Contrast: body text ≥ 4.5:1, muted text ≥ 4.5:1 on its real background.
- Same thing looks the same: all primary buttons, all chips, all panel headers, all close buttons.

### 7. Laws of UX pass

Read [laws-of-ux.md](laws-of-ux.md). Pick the 6–10 laws that apply to the surface, check each against the screenshots, cite by name.

### 8. Report

Write `docs/ux-audits/<yyyy-mm-dd>-<scope>.md`:

```markdown
# UX audit: <scope>
- Date · App target (react/legacy) · Sizes covered · Result: Pass | Pass with findings | Fail

## First-glance test (per size)
## Findings
| # | Severity | Where (screen, state, size, locale) | What | Law / rule | Proof | Proposed fix |
## Distraction count (panels, primary buttons, always-on items per state)
## Not tested (and why)
## Suggested order of fixes
```

Severity: 🔴 a player can't do the task (unreachable, clipped, no touch route, dead end); 🟡 distracting or off-system;
🟢 polish.

Reply with the result line, the top 5 findings, the screenshots inline, and the proposed order of fixes. Keep fixes as proposals; each becomes its own task.
