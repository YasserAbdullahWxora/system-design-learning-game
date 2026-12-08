/**
 * Playground (React port), step 0: shell only.
 * Contract: render the same data-testids as js/playground.js (see e2e/pages/playground.ts)
 * and read/write the same localStorage keys (see e2e/support/fixtures.ts → STORAGE).
 * Plan: docs/plan-react-migration.md
 */
export function Playground() {
  return (
    <div className="pg-shell" data-testid="pg-shell">
      <div className="pg-canvas" data-testid="pg-board" />
    </div>
  )
}
