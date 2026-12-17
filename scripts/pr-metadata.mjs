// PR metadata rules (TDR-0009), pure so they can be unit tested; scripts/validate-pr.mjs runs them in CI.
//   - the title starts with the task number: "T-NNN: <title>"
//   - the body has "Task: T-NNN", the same number
//   - a branch that names a task (claude/T-NNN-<slug>) names the same one
//   - the task exists: a tracker row and a spec folder (checked by the caller with taskExists)
//   - the body has the template sections Summary, What, Why and Testing, none of them empty
//   - a PR that changes UI files has at least one image in "## Screenshots"
//   - the task's spec says whether it took a technical decision: "TDR: [TDR-NNNN](..)" or "TDR: none (<reason>)"
export const SECTIONS = ['Summary', 'What', 'Why', 'Testing'];
export const isUi = (f) => /^web\/src\/.*\.(tsx|css)$/.test(f) || /^legacy\/css\//.test(f) || /^web\/index\.html$/.test(f);
const IMAGE = /!\[[^\]]*\]\([^)\s]+\)|<img\s[^>]*src=/i;

// The spec header line "PRD: .. · TDR: .. · Notion: ..": TDR is a link to a TDR, or "none (<reason>)".
export function tdrField(spec) {
  const m = String(spec ?? '').match(/(?:^|·)\s*TDR:\s*([^·\n]+)/m);
  if (!m) return { ok: false, why: 'no "TDR:" field' };
  const v = m[1].trim();
  if (/\[TDR-\d{4}\]\([^)]+\)/.test(v) && !/TDR-NNNN/.test(v)) return { ok: true };
  if (/^none\s*\(\s*[^)<\s][^)]*\)/i.test(v)) return { ok: true };
  return { ok: false, why: `"TDR: ${v}" is neither a TDR link nor "none (<reason>)"` };
}

const ID = /\bT-(\d{3})\b/i;
const norm = (m) => (m ? `T-${m[1]}` : null);

// Text of a "## Name" section, without HTML comments, empty bullets and blank lines.
export function sectionText(body, name) {
  const lines = String(body ?? '').replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/);
  const start = lines.findIndex((l) => new RegExp(`^##\\s+${name}\\s*$`, 'i').test(l.trim()));
  if (start < 0) return null;
  const out = [];
  for (const l of lines.slice(start + 1)) {
    if (/^##\s/.test(l.trim())) break;
    const t = l.trim().replace(/^[-*]\s*(\[[ x]\]\s*)?/i, '').trim();
    if (t) out.push(t);
  }
  return out.join('\n');
}

export function validatePr({ title = '', body = '', branch = '', taskExists = () => true, changedFiles = [], specOf = () => null }) {
  const errors = [];
  const titleId = /^T-\d{3}:\s*\S/i.test(title.trim()) ? norm(title.match(ID)) : null;
  if (!titleId) errors.push('Title must start with the task number: "T-NNN: <title>".');

  const bodyMatch = String(body).replace(/<!--[\s\S]*?-->/g, '').match(/^Task:\s*(T-\d{3})\s*$/im);
  const bodyId = bodyMatch ? bodyMatch[1].toUpperCase() : null;
  if (!bodyId) errors.push('Body must have a "Task: T-NNN" line (see .github/PULL_REQUEST_TEMPLATE.md).');
  if (titleId && bodyId && titleId !== bodyId) errors.push(`Title says ${titleId} but the body says ${bodyId}.`);

  const branchId = norm(String(branch).match(ID));
  const id = titleId ?? bodyId;
  if (branchId && id && branchId !== id.toUpperCase()) errors.push(`Branch ${branch} is for ${branchId}, not ${id}.`);
  if (id && !taskExists(id.toUpperCase())) errors.push(`${id} is not a reserved task: no row in docs/engineering/release-tracker.md or no spec folder (npm run task -- new).`);

  for (const s of SECTIONS) {
    const text = sectionText(body, s);
    if (text === null) errors.push(`Missing section "## ${s}".`);
    else if (!text) errors.push(`Section "## ${s}" is empty.`);
  }

  const ui = changedFiles.filter(isUi);
  if (ui.length && !IMAGE.test(sectionText(body, 'Screenshots') ?? '')) {
    errors.push(`UI files changed (${ui.slice(0, 3).join(', ')}${ui.length > 3 ? ', …' : ''}) but "## Screenshots" has no image of the change.`);
  }

  const spec = id ? specOf(id.toUpperCase()) : null;
  if (spec !== null) {
    const t = tdrField(spec);
    if (!t.ok) errors.push(`${id} spec: ${t.why}. Decide it with the record-tdr skill, or write "TDR: none (<reason>)" in the spec header.`);
  }
  return { valid: errors.length === 0, errors, task: id?.toUpperCase() ?? null };
}
