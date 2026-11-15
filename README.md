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

## Learn path (Version 2)

Each lesson starts from a requirement ("reads are heavy", "users are far") and teaches the pattern that satisfies it.

- **Basics**: *الصورة الكبيرة* (guided, on an empty page), *رحلة الطلب* (DNS + network layers, OSI as a term).
- **Student profile: one ordered path, MVP to Scale**: MVP → API design → Cache → CDN → Containers + Load Balancer (SPOF inside) → API security → Replication → Queue & Worker → Sharding. Each lesson ends with a Build mission (1 star) before the next one opens.
- **Backend / free profiles: tracks by where the solution lives, all open**: Database (Cache, Replication, Sharding), Server (Containers + Load Balancer), API (design and security), Edge and network (رحلة الطلب, CDN), Async (Queue & Worker).
- **Architecture**: CQRS, CAP, Monolith vs Microservices.

Build levels follow the student order: MVP, Cache, CDN, Load Balancer, Scale x100, Video upload (Cache and CDN levels use a single app server, no load balancer).

| `js/sound.js` | WebAudio sound effects |
| `js/icons.js` | Inline SVG icons + mascot |
| `js/app.js` | Router, header, progress, home |

## Versions

- `v1/` is a frozen copy of the original game (as of 2026-11-15). Open `v1/index.html`.
- The repo root is **Version 2** (onboarding v2, see `docs/plan-onboarding-v2.md`). It uses `sd2:*` localStorage keys, so its progress is separate from v1 (`sd:*`). Theme, sound and Test Mode are shared.
- Switch from the header dropdown (mode / version / admin). `SD.VERSIONS` in `js/app.js` is the registry.
- `assets/companion/*.webp` are the Yehia Tech companion figures (for the v2 guide character and the work simulation).
