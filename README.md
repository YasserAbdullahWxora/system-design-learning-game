# System Design Game

Static project (HTML + CSS + JavaScript, no build step). Open `index.html` in a browser.

- `?dev` at the end of the URL (e.g. `index.html?dev`) unlocks every lesson, level and component for testing.
- Progress is saved in `localStorage` (`sd:*` keys).

## Structure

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

## Learn path

1. **Basics**: summary (client / API server / DB), DNS, networking & OSI, containers
2. **Site journey**: MVP → Load Balancer + containers → Cache → CDN (each ends with a hands-on practice)
3. **Reliability**: SPOF (the problem only) → SPOF solutions per layer → Replication
4. **Scaling**: Queue & Worker, Sharding
5. **Architecture**: CQRS, CAP, Monolith vs Microservices

Build levels follow the same order (MVP, LB, Cache, CDN, Scale x100, Video upload).
| `js/sound.js` | WebAudio sound effects |
| `js/icons.js` | Inline SVG icons + mascot |
| `js/app.js` | Router, header, progress, home |
