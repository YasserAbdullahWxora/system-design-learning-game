# System Design Game

Static project (HTML + CSS + JavaScript, no build step). Open `index.html` in a browser.

- `?dev` at the end of the URL (e.g. `index.html?dev`) unlocks every lesson, level and component for testing.
- Progress is saved in `localStorage` (`sd:*` keys).

## Structure

| File | Purpose |
|---|---|
| `css/styles.css` | Yehia Tech neo-brutalist tokens (sharp corners, black borders, hard shadows, light/dark) |
| `js/data.js` | Components (cost, capacity) and Build levels (goals, stars, hints) |
| `js/engine.js` | Flow model, SPOF detection, metrics, anti-patterns, chaos |
| `js/board.js` | Drag/drop canvas + animated traffic simulation |
| `js/lessons-data.js` | Lesson content (Arabic) and mini-simulation graphs |
| `js/lessons.js` | Learn track UI, CAP demo, Monolith vs Microservices widget, quizzes |
| `js/build.js` | Build track UI (palette, metrics, goals, run, results) |
| `js/sound.js` | WebAudio sound effects |
| `js/icons.js` | Inline SVG icons + mascot |
| `js/app.js` | Router, header, progress, home |
