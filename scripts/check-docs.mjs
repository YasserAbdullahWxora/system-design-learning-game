#!/usr/bin/env node
// Docs gate (TDR-0007): fails when a change to the product is not recorded in the docs.
//   1. UI files changed        -> docs/design-system/CHANGELOG.md must change too
//   2. any product code changed -> docs/engineering/release-tracker.md must get a new `| T-NNN |` row
//   3. the tracker itself       -> T numbers are 001.. consecutive, no gaps, no duplicates
// "Changed" = everything on this branch since it left origin/main (or main), committed or not.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
const tryGit = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };

const baseRef = ['origin/main', 'main'].find((r) => tryGit('rev-parse', '--verify', '--quiet', r));
if (!baseRef) { console.error('check:docs: no origin/main or main to compare with'); process.exit(2); }
const base = git('merge-base', baseRef, 'HEAD');

const changed = new Set([
  ...git('diff', '--name-only', base).split('\n'),
  ...git('ls-files', '--others', '--exclude-standard').split('\n'),
].filter(Boolean));

const TRACKER = 'docs/engineering/release-tracker.md';
const DS_LOG = 'docs/design-system/CHANGELOG.md';
const isUi = (f) => /^web\/src\/.*\.(tsx|css)$/.test(f) || /^legacy\/css\//.test(f) || /^web\/index\.html$/.test(f);
const isProduct = (f) => /^(web\/src|legacy|e2e)\//.test(f) && !/^legacy\/(v1|v3)\//.test(f);

const problems = [];
const ui = [...changed].filter(isUi);
if (ui.length && !changed.has(DS_LOG)) {
  problems.push(`UI files changed (${ui.slice(0, 4).join(', ')}${ui.length > 4 ? ', …' : ''}) but ${DS_LOG} did not.\n  -> update docs/design-system/ and add a CHANGELOG line (README rules).`);
}

const product = [...changed].filter(isProduct);
if (product.length) {
  const added = (tryGit('diff', base, '--', TRACKER) || '').split('\n').filter((l) => /^\+\| T-\d{3} \|/.test(l));
  const untracked = changed.has(TRACKER) && !tryGit('ls-files', '--error-unmatch', TRACKER);
  if (!added.length && !untracked) problems.push(`Product code changed (${product.length} files) but ${TRACKER} got no new "| T-NNN |" row.\n  -> add this task to the tracker.`);
}

const rows = readFileSync(TRACKER, 'utf8').split('\n').map((l) => l.match(/^\| T-(\d{3}) \|/)).filter(Boolean).map((m) => Number(m[1]));
const sorted = [...rows].sort((a, b) => a - b);
sorted.forEach((n, i) => { if (n !== i + 1 && !problems.some((p) => p.startsWith('Tracker'))) problems.push(`Tracker numbering: expected T-${String(i + 1).padStart(3, '0')} but found T-${String(n).padStart(3, '0')} (gap or duplicate).`); });

if (problems.length) {
  console.error('check:docs FAILED\n\n' + problems.map((p) => '• ' + p).join('\n') + '\n\nSee AGENTS.md and docs/engineering/README.md.');
  process.exit(1);
}
console.log(`check:docs OK (base ${baseRef}, ${changed.size} changed files, last task T-${String(sorted.at(-1)).padStart(3, '0')})`);
