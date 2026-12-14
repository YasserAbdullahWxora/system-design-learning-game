/** Fields the new engine has and the frozen legacy one never did (C4): left out so parity still compares the rest. */
const NEW_FIELDS = new Set(['p95', 'paths', 'failAt', 'instances', 'scaling', 'attempts', 'limited', 'breakerOpen', 'retryQ', 'queues']);

/** Notes the new engine adds that the frozen legacy one never said (C19: a backlog that grows): left out of the parity comparison. */
export const isNewNote = (w: { text?: string }) => typeof w?.text === 'string' && /backlog/.test(w.text);

/** Deep-copy a value for comparison: functions dropped, Sets turned into arrays, everything else kept as-is. */
export function plain(v: unknown): unknown {
  if (typeof v === 'function') return undefined;
  if (v instanceof Set) return [...v].map(plain);
  if (Array.isArray(v)) return v.map(plain);
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) {
      if (typeof x === 'function' || NEW_FIELDS.has(k)) continue;
      out[k] = k === 'warnings' && Array.isArray(x) ? plain(x.filter((w) => !isNewNote(w))) : plain(x);
    }
    return out;
  }
  return v;
}
