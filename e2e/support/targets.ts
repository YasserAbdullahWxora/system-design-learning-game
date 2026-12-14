/* Where each implementation lives and how to start it. Specs only talk to `target.path(...)`. */
export type TargetName = 'legacy' | 'react';

type Target = {
  name: TargetName;
  baseURL: string;
  serve: string;
  /** app route → URL path (both targets keep hash routes so old links and bookmarks keep working) */
  paths: Record<'home' | 'playground' | 'build' | 'learn', string>;
};

/** E2E_PORT lets parallel worktrees (or a dev server already on 5173) run the suite without reusing someone else's server. */
const REACT_PORT = process.env.E2E_PORT || '5173';

const TARGETS: Record<TargetName, Target> = {
  legacy: {
    name: 'legacy',
    baseURL: 'http://localhost:4173',
    serve: 'node e2e/support/serve.mjs 4173 legacy',
    paths: { home: '/#/home', playground: '/#/playground', build: '/#/build', learn: '/#/learn' },
  },
  react: {
    name: 'react',
    baseURL: `http://localhost:${REACT_PORT}`,
    serve: `npm --prefix web run dev -- --port ${REACT_PORT} --strictPort`,
    paths: { home: '/#/home', playground: '/#/playground', build: '/#/build', learn: '/#/learn' },
  },
};

const name = (process.env.E2E_TARGET || 'legacy') as TargetName;
if (!TARGETS[name]) throw new Error(`Unknown E2E_TARGET "${name}". Use one of: ${Object.keys(TARGETS).join(', ')}`);
export const target = TARGETS[name];
