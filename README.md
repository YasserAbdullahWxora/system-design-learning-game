# System Design Game

The game is being migrated from vanilla JS to React, one screen at a time. Both live in this repo:

```
legacy/        the current vanilla-JS game (HTML + CSS + JS, no build step): index.html, theme.html, css/, js/, v1/, v3/
  assets ->    symlink to web/public/assets (one copy of the art for both versions)
web/           the React port (Vite + React + TypeScript): src/core (game logic), src/features (screens), public/assets (art)
e2e/           one Playwright suite that runs against both versions
docs/          plans, research, specs
  design-system/  the UI reference (tokens, components, patterns): read it before any UI change
  engineering/    TDRs (decisions), PRDs, and the release tracker (T-001...)
AGENTS.md      the rules every AI agent follows here (CLAUDE.md imports it)
```

Run the legacy game with `npm run serve:legacy` (http://localhost:4173) or open `legacy/index.html` directly. Run React with `npm --prefix web run dev`.

## Legacy game (`legacy/`)

- `?dev` at the end of the URL (e.g. `index.html?dev`) unlocks every lesson, level and component for testing.
- Progress is saved in `localStorage` (`sd:*` keys).

### Files (paths inside `legacy/`)

| File | Purpose |
|---|---|
| `css/styles.css` | Yehia Tech neo-brutalist tokens (sharp corners, black borders, hard shadows, light/dark) |
| `js/data.js` | Components (cost, capacity) and the 6 Build levels (goals, stars, hints, reference `solution`) |
| `js/engine.js` | Flow model, SPOF detection, metrics, anti-patterns, chaos, `practiceCtx` (live checks for lesson practice) |
| `js/board.js` | Drag/drop canvas + animated traffic simulation + `SD.paletteDrag` (shared drag-from-tray) |
| `js/lessons-data.js` | Lesson content (Arabic): 16 lessons in 5 groups, mini-simulation graphs, `practice` specs |
| `js/lessons.js` | Learn track UI: practice step (tray + editable board), flow/DNS/OSI/Containers/CAP/Micro widgets, quizzes |
| `js/build.js` | Build track UI (palette, metrics, goals, run, results, onboarding tour, board zoom, suggested solution) |
| `js/usecases.js` | Playground prebuilt use cases (Blog, URL Shortener, Social Feed, Video Streaming, Flash Sale) |
| `js/playground.js` | Playground (`#/playground`): full-window whiteboard. Floating library (Components / Use cases tabs), simulation panel (traffic, metrics, warnings), live sim + Chaos, full screen, custom components |

Board toolbox (Build + Playground, tldraw-style): V select, H hand, C connect, R rectangle/frame (drag to draw, double-click the title to name it, corner handle resizes), T note, E eraser (or 1-6), Ctrl+Z / Ctrl+Shift+Z undo/redo, Ctrl+D duplicate, Delete, Shift+1 fit, `?` shortcuts. Drag on empty canvas = box select (Shift adds), selected items move/delete/duplicate together, Ctrl+A, arrow keys nudge. Zoom: Ctrl+wheel / pinch, `+` `-`, Shift+0. Playground only: plain wheel pans, `F` full screen. Custom components belong to one fixed category (`SD.CATS` in `data.js`) and behave like one of its built-in types in the engine.

### Learn path (Version 2)

Each lesson starts from a requirement ("reads are heavy", "users are far") and teaches the pattern that satisfies it.

- **Basics**: *الصورة الكبيرة* (guided, on an empty page), *رحلة الطلب* (DNS + network layers, OSI as a term).
- **Student profile: one ordered path, MVP to Scale**: MVP → API design → Cache → CDN → Containers + Load Balancer (SPOF inside) → API security → Replication → Queue & Worker → Sharding. Each lesson ends with a Build mission (1 star) before the next one opens.
- **Backend / free profiles: tracks by where the solution lives, all open**: Database (Cache, Replication, Sharding), Server (Containers + Load Balancer), API (design and security), Edge and network (رحلة الطلب, CDN), Async (Queue & Worker).
- **Architecture**: CQRS, CAP, Monolith vs Microservices.

Build levels follow the student order: MVP, Cache, CDN, Load Balancer, Scale x100, Video upload (Cache and CDN levels use a single app server, no load balancer).

| `js/sound.js` | WebAudio sound effects |
| `js/icons.js` | Inline SVG icons + mascot |
| `js/app.js` | Router, header, progress, home |

### Versions

- `v1/` is a frozen copy of the original game (as of 2026-11-15). Open `v1/index.html`.
- `legacy/` itself is **Version 2** (onboarding v2, see `docs/plan-onboarding-v2.md`). It uses `sd2:*` localStorage keys, so its progress is separate from v1 (`sd:*`). Theme, sound and Test Mode are shared.
- Switch from the header dropdown (mode / version / admin). `SD.VERSIONS` in `js/app.js` is the registry.
- `web/public/assets/companion/*.webp` (also reachable as `legacy/assets/...`) are the Yehia Tech companion figures (for the v2 guide character and the work simulation).

## E2E tests and the React migration

The game is moving to React screen by screen (`web/`, Vite + React + TypeScript). One Playwright suite runs against both versions:

```bash
npm install && npx playwright install chromium
npm --prefix web install
npm run test:e2e:legacy   # current vanilla-JS game (must stay green)
npm run test:e2e:react    # React port (a screen is done when its specs pass here too)
```

Plan and contract (test ids, localStorage keys, routes): [docs/plan-react-migration.md](docs/plan-react-migration.md).
