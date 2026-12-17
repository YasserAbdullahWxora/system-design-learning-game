#!/usr/bin/env node
// Task records helper: updates the spec header and the release-tracker row in one call,
// so agents never have to read or hand-edit those files for routine status changes.
//   npm run task -- next                         prints the next T-NNN (checks this tracker, all branches and all worktrees)
//   npm run task -- new <slug> "<title>" [--type Feature] [--priority P1] [--version 1]
//   npm run task -- start T-NNN                  Status In Progress (spec + tracker)
//   npm run task -- done  T-NNN [--pr <url>] [--docs "TDR-0009, DS"]     Status Shipped (+ PR, + review date in 30 days), moves the folder to docs/engineering/done/
//   npm run task -- pr    T-NNN <url>            only sets the PR link (spec + tracker)
// Notion is NOT touched here (agents use the Notion tools; see docs/engineering/notion-sync.md).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';

const ENG = 'docs/engineering';
const TRACKER = `${ENG}/release-tracker.md`;
const today = () => new Date().toISOString().slice(0, 10);
const plus30 = () => new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
const die = (m) => { console.error(`task: ${m}`); process.exit(1); };
const git = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8' }).trim(); } catch { return ''; } };

const tracker = () => readFileSync(TRACKER, 'utf8').split('\n');
const rowIdx = (lines, id) => lines.findIndex((l) => l.startsWith(`| ${id} |`));
const lastNum = (lines) => Math.max(0, ...lines.map((l) => l.match(/^\| T-(\d{3}) \|/)).filter(Boolean).map((m) => +m[1]));
// A T-NNN can be taken before it reaches main: a task branch (local or origin) or another worktree's tracker.
// Take the highest number seen anywhere, so two sessions never reserve the same id.
function takenElsewhere() {
  const nums = [];
  const grab = (s) => { for (const m of s.matchAll(/\bT-(\d{3})\b/gi)) nums.push(+m[1]); };
  const here = git('branch', '--show-current'); // the branch you reserve from is yours, not someone else's
  grab(git('branch', '-a', '--format=%(refname:short)').split('\n').filter((b) => b !== here && b !== `origin/${here}`).join('\n'));
  for (const w of git('worktree', 'list', '--porcelain').split('\n').filter((l) => l.startsWith('worktree ')).map((l) => l.slice(9))) {
    const f = `${w}/${TRACKER}`;
    if (existsSync(f)) grab(readFileSync(f, 'utf8').split('\n').filter((l) => /^\| T-\d{3} \|/.test(l)).join('\n'));
  }
  return Math.max(0, ...nums);
}
const nextId = (lines) => `T-${String(Math.max(lastNum(lines), takenElsewhere()) + 1).padStart(3, '0')}`;

function specPath(id) {
  for (const v of readdirSync(ENG).filter((d) => /^(v\d+|done)$/.test(d))) {
    const d = readdirSync(`${ENG}/${v}`).find((n) => n.startsWith(`${id}-`));
    if (d && existsSync(`${ENG}/${v}/${d}/spec.md`)) return `${ENG}/${v}/${d}/spec.md`;
  }
  return null;
}

// Shipped tasks live in docs/engineering/done/; moves the task folder there and fixes the tracker link.
function moveToDone(specFile) {
  const dir = specFile.replace(/\/spec\.md$/, ''); const name = dir.split('/').pop();
  if (dir.startsWith(`${ENG}/done/`)) return specFile;
  mkdirSync(`${ENG}/done`, { recursive: true });
  const to = `${ENG}/done/${name}`;
  if (existsSync(to)) die(`${to} already exists`);
  renameSync(dir, to);
  const t = readFileSync(TRACKER, 'utf8').replace(new RegExp(`\\]\\([^)]*/${name}/spec\\.md\\)`), `](done/${name}/spec.md)`);
  writeFileSync(TRACKER, t);
  return `${to}/spec.md`;
}

function setTrackerCols(id, { status, pr, docs }) {
  const lines = tracker(); const i = rowIdx(lines, id);
  if (i < 0) die(`${id} has no row in ${TRACKER}`);
  const p = lines[i].split('|'); // ['', id, title, date, legacy, pr, status, docs, '']
  if (pr) p[5] = ` ${pr} `;
  if (status) p[6] = ` ${status} `;
  if (docs && !p[7].includes(docs)) p[7] = `${p[7].trimEnd()} · ${docs} `.replace(/^ · /, ' ');
  lines[i] = p.join('|');
  writeFileSync(TRACKER, lines.join('\n'));
}

function setSpec(id, { status, pr, review }) {
  const f = specPath(id); if (!f) { console.warn(`task: no spec folder for ${id}, tracker only`); return; }
  let s = readFileSync(f, 'utf8');
  const row = (k, v) => { s = s.replace(new RegExp(`^\\| ${k} \\|.*\\|[ \\t]*$`, 'm'), `| ${k} | ${v} |`); };
  if (status) row('Status', status);
  if (pr) row('PR', pr);
  row('Last updated', today());
  if (review) s = s.replace(/^- Review date: .*$/m, `- Review date: ${plus30()}`);
  writeFileSync(f, s);
  return f;
}

const [cmd, ...rest] = process.argv.slice(2);
const flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i >= 0 ? rest[i + 1] : d; };
const norm = (x) => { const m = String(x || '').match(/(\d{1,3})/); return m ? `T-${m[1].padStart(3, '0')}` : die('give a task id like T-079'); };

if (cmd === 'next') {
  console.log(nextId(tracker()));
} else if (cmd === 'start') {
  const id = norm(rest[0]);
  setTrackerCols(id, { status: 'in progress' });
  console.log(`${id} -> In Progress (${setSpec(id, { status: 'In Progress' }) ?? 'tracker only'}). Now set Notion Status = In Progress.`);
} else if (cmd === 'done') {
  const id = norm(rest[0]); const pr = flag('pr');
  setTrackerCols(id, { status: 'shipped', pr, docs: flag('docs') });
  const shipped = setSpec(id, { status: 'Shipped', pr, review: true });
  const moved = shipped ? moveToDone(shipped) : null;
  console.log(`${id} -> Shipped (${moved ?? 'tracker only'}). Now set Notion Status = Shipped${pr ? ' and PR' : ''}.`);
} else if (cmd === 'pr') {
  const id = norm(rest[0]); const pr = rest[1] || die('give the PR url');
  setTrackerCols(id, { pr }); setSpec(id, { pr });
  console.log(`${id} PR = ${pr}. Now set Notion PR.`);
} else if (cmd === 'new') {
  const [slug, title] = rest;
  if (!slug || !title || slug.startsWith('--')) die('usage: new <slug> "<title>" [--type Feature] [--priority P1] [--version N]');
  const lines = tracker(); const id = nextId(lines);
  const versions = readdirSync(ENG).filter((d) => /^v\d+$/.test(d)).sort((a, b) => +a.slice(1) - +b.slice(1));
  const ver = flag('version') ? `v${flag('version')}` : versions.at(-1);
  const dir = `${ENG}/${ver}/${id}-${slug}`;
  if (existsSync(dir)) die(`${dir} already exists`);
  const tpl = readFileSync(`${ENG}/task-template.md`, 'utf8');
  const block = [...tpl.matchAll(/```markdown\n([\s\S]*?)\n```/g)].at(-1)?.[1] ?? die('no template block in task-template.md');
  const who = git('config', 'user.name') || '-';
  let s = block.replace('# T-NNN: <Title>', `# ${id}: ${title}`).replace(/T-NNN/g, id)
    .replace('| Reporter | <اسم> |', `| Reporter | ${who} |`).replace('| Assignee | <اسم أو -> |', `| Assignee | ${who} |`)
    .replace('| Priority | P0 / P1 / P2 / Measure |', `| Priority | ${flag('priority', 'P1')} |`)
    .replace('| Type | Fix / Feature / Measure / Docs |', `| Type | ${flag('type', 'Feature')} |`)
    .replace('| PR | <url أو -> |', '| PR | - |')
    .replace(/YYYY-MM-DD/g, today());
  mkdirSync(dir, { recursive: true }); writeFileSync(`${dir}/spec.md`, s + '\n');
  const row = `| ${id} | ${title} | ${today()} | - | - | planned | [spec](${ver}/${id}-${slug}/spec.md) |`;
  lines.splice(lastRowEnd(lines) + 1, 0, row); writeFileSync(TRACKER, lines.join('\n'));
  console.log(`${id} reserved: ${dir}/spec.md (+ tracker row). Fill the spec, then add the Notion row (reporter: ${who}).`);
} else die('commands: next | new | start | done | pr');

function lastRowEnd(lines) { let k = -1; lines.forEach((l, i) => { if (/^\| T-\d{3} \|/.test(l)) k = i; }); return k; }
