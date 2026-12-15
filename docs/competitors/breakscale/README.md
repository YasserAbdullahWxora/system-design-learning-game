# Breakscale

| | |
|---|---|
| **Site** | https://breakscale.tech (docs: https://docs.breakscale.tech) |
| **Source** | https://github.com/workersio/breakscale (MIT, open source, TypeScript, Bun) |
| **Type** | Simulator + challenges. Discrete-event engine, runs in the browser, VS Code and an AI assistant |
| **Price / account** | Free, no account. Designs stay in the browser unless shared |
| **Last verified** | 2026-12-15 (README read in full except the "run locally" tail; **the app itself was not used by us in this pass**) |
| **Why it matters to us** | The most serious simulator, the only one with an **MCP server** and a VS Code extension: the closest picture of our "AI builder" future |

## In one paragraph

"Build a system, load it until it breaks, watch why." 33 components on a canvas, a real discrete-event simulation (requests are
objects, finite server slots, gamma-distributed service times, measured p50/p95/p99), faults you can inject and undo, a
search that finds the smallest set of faults that breaks your design, correctness checks (charged twice? lost write?),
24 worked examples, 19 challenges, 6 real incidents, and a 49-step learning path.

## Three ways to use it

1. **Browser:** pick an example, raise the traffic slider until something turns red.
2. **VS Code extension:** the same simulator in a panel next to the code, works offline; `.breakscale` files and share links move designs between the editor and the website.
3. **MCP server** (hosted at `https://mcp.breakscale.tech/mcp`, or `npx -y breakscale-mcp --stdio`): Claude, Copilot, Cursor and Codex can read a repo, build a design, run it through the same engine and come back with measured numbers and a link that opens it. In clients that support MCP Apps the design opens as a **live canvas inside the chat** and edits made there go back to the assistant.
   Prompts they suggest: "read this repo and turn its architecture into a design, and tell me which numbers you guessed"; "design a URL shortener for 2,000 rps and show where it breaks"; "double the traffic, what fails first?".

## Sources

- README: https://raw.githubusercontent.com/workersio/breakscale/main/README.md (read 2026-12-15)
- Earlier notes on it: [../../research-competitors.md](../../research-competitors.md)

See [features.md](features.md) for the feature list and the user experience.
