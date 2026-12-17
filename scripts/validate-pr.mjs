#!/usr/bin/env node
// CI gate for PR metadata (TDR-0009): task number, PR template sections, screenshots for UI changes,
// and the task spec's TDR decision. Rules live in pr-metadata.mjs.
// Env (set by .github/workflows/pr-metadata.yml): PR_TITLE, PR_BODY, PR_HEAD_REF, PR_BASE_SHA.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { validatePr } from './pr-metadata.mjs';

const ENG = 'docs/engineering';
const tracker = readFileSync(`${ENG}/release-tracker.md`, 'utf8');
const specFile = (id) => {
  for (const v of readdirSync(ENG).filter((d) => /^(v\d+|done)$/.test(d))) {
    const d = readdirSync(`${ENG}/${v}`).find((n) => n.startsWith(`${id}-`));
    if (d && existsSync(`${ENG}/${v}/${d}/spec.md`)) return `${ENG}/${v}/${d}/spec.md`;
  }
  return null;
};
const taskExists = (id) => tracker.split('\n').some((l) => l.startsWith(`| ${id} |`)) && !!specFile(id);
const specOf = (id) => { const f = specFile(id); return f ? readFileSync(f, 'utf8') : null; };

const base = process.env.PR_BASE_SHA || 'origin/main';
let changedFiles = [];
try { changedFiles = execFileSync('git', ['diff', '--name-only', `${base}...HEAD`], { encoding: 'utf8' }).split('\n').filter(Boolean); }
catch { console.error(`PR metadata: cannot diff against ${base}; is the checkout full (fetch-depth: 0)?`); process.exit(2); }

const r = validatePr({
  title: process.env.PR_TITLE ?? '',
  body: process.env.PR_BODY ?? '',
  branch: process.env.PR_HEAD_REF ?? '',
  taskExists, specOf, changedFiles,
});

if (!r.valid) {
  console.error('PR metadata check FAILED\n\n' + r.errors.map((e) => `• ${e}`).join('\n') + '\n\nTemplate: .github/PULL_REQUEST_TEMPLATE.md');
  process.exit(1);
}
console.log(`PR metadata OK (${r.task}, ${changedFiles.length} changed files).`);
