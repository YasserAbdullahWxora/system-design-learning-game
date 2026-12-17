// node --test scripts/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validatePr } from './pr-metadata.mjs';

const body = (over = {}) => {
  const s = { Summary: 'Adds X.', What: '- did a', Why: '- because b', Testing: '- vitest 721 passed', ...over };
  return `Task: ${over.task ?? 'T-100'}\n\n` + Object.entries(s).filter(([k]) => k !== 'task' && s[k] !== null)
    .map(([k, v]) => `## ${k}\n\n${v}\n`).join('\n');
};
const ok = { title: 'T-100: CI gates', branch: 'claude/T-100-ai-workflow-gates' };

test('a filled PR passes', () => {
  assert.deepEqual(validatePr({ ...ok, body: body() }).errors, []);
});

test('title must start with the task number', () => {
  assert.match(validatePr({ ...ok, title: 'CI gates', body: body() }).errors.join(), /Title must start/);
});

test('body Task line is required and must match the title', () => {
  assert.match(validatePr({ ...ok, body: body().replace('Task: T-100', '') }).errors.join(), /"Task: T-NNN"/);
  assert.match(validatePr({ ...ok, body: body({ task: 'T-101' }) }).errors.join(), /says T-100 but the body says T-101/);
});

test('branch that names a task must name the same one', () => {
  assert.match(validatePr({ ...ok, branch: 'claude/T-099-x', body: body() }).errors.join(), /is for T-099/);
  assert.deepEqual(validatePr({ ...ok, branch: 'claude/cool-swanson-6f7bcb', body: body() }).errors, []);
});

test('unknown task fails', () => {
  assert.match(validatePr({ ...ok, body: body(), taskExists: () => false }).errors.join(), /not a reserved task/);
});

test('missing or empty template sections fail', () => {
  assert.match(validatePr({ ...ok, body: body({ Why: null }) }).errors.join(), /Missing section "## Why"/);
  assert.match(validatePr({ ...ok, body: body({ What: '- ' }) }).errors.join(), /"## What" is empty/);
  assert.match(validatePr({ ...ok, body: body({ Summary: '<!-- One or two lines -->' }) }).errors.join(), /"## Summary" is empty/);
});

test('the untouched template fails', () => {
  const tpl = 'Task: T-NNN\n\n## Summary\n\n<!-- x -->\n\n## What\n\n- \n\n## Why\n\n- \n\n## Testing\n\n- \n';
  const r = validatePr({ title: 'T-100: x', body: tpl });
  assert.equal(r.valid, false);
  assert.equal(r.errors.filter((e) => /is empty/.test(e)).length, 4);
});

test('UI change needs an image in Screenshots', () => {
  const ui = { ...ok, changedFiles: ['web/src/features/board/Board.tsx'] };
  assert.match(validatePr({ ...ui, body: body() }).errors.join(), /has no image/);
  assert.match(validatePr({ ...ui, body: body() + '\n## Screenshots\n\n- \n' }).errors.join(), /has no image/);
  assert.deepEqual(validatePr({ ...ui, body: body() + '\n## Screenshots\n\n![board](https://raw.githubusercontent.com/o/r/abc/x.png)\n' }).errors, []);
  assert.deepEqual(validatePr({ ...ok, changedFiles: ['web/src/core/layout.ts'], body: body() }).errors, []);
});

test('spec must decide the TDR: a link or none (reason)', () => {
  const spec = (tdr) => `| Task | T-100 |\n\nPRD: - · TDR: ${tdr} · Notion: x\n`;
  const run = (tdr) => validatePr({ ...ok, body: body(), specOf: () => spec(tdr) }).errors.join();
  assert.equal(run('[TDR-0009](../../decisions/TDR-0009-x.md)'), '');
  assert.equal(run('none (UI copy only)'), '');
  assert.match(run('[TDR-NNNN](../../decisions/TDR-NNNN-slug.md) أو none (<السبب>)'), /neither a TDR link/);
  assert.match(run('none'), /neither a TDR link/);
  assert.match(validatePr({ ...ok, body: body(), specOf: () => 'PRD: - · Notion: x' }).errors.join(), /no "TDR:" field/);
});
