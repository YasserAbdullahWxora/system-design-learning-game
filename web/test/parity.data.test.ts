/*
 * Data parity: components, categories, Build levels and use cases are identical to the legacy js/*.js
 * (Arabic copy byte for byte), and match the e2e contract in e2e/support/usecases.ts.
 */
import { describe, expect, it } from 'vitest';
import { ADVANCED_COMP, ALL_COMP, BUILTIN_COMP, CATS, PALETTE, builtinCatalog, catOf } from '@/core/data.ts';
import { LEVELS } from '@/core/levels.ts';
import { USECASES } from '@/core/usecases.ts';
import { COMPONENTS, USE_CASES } from '../../e2e/support/usecases.ts';
import { cacheAside, loadLegacy, sortedEdges } from './legacy.ts';
import { plain } from './normalize.ts';

const SD = loadLegacy();

/** Every string in a value, depth-first, with its path. */
function strings(v: unknown, path = '$', out: [string, string][] = []): [string, string][] {
  if (typeof v === 'string') out.push([path, v]);
  else if (Array.isArray(v)) v.forEach((x, i) => strings(x, `${path}[${i}]`, out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) strings(x, `${path}.${k}`, out);
  return out;
}

describe('components', () => {
  it('BUILTIN_COMP equals legacy SD.COMP (no custom components saved)', () => {
    expect(BUILTIN_COMP).toEqual(SD.COMP);
    expect(Object.keys(BUILTIN_COMP)).toEqual(Object.keys(SD.COMP));
    expect(BUILTIN_COMP.client.cap).toBe(Infinity);
  });
  it('Arabic and English copy is byte-identical', () => {
    const a = strings(BUILTIN_COMP);
    const b = strings(SD.COMP);
    expect(a).toEqual(b);
    expect(Buffer.from(JSON.stringify(a), 'utf8').equals(Buffer.from(JSON.stringify(b), 'utf8'))).toBe(true);
  });
  it('builtinCatalog() is a fresh mutable copy (basics + the Advanced block)', () => {
    const c = builtinCatalog();
    expect(c).toEqual(ALL_COMP);
    expect(Object.keys(c)).toEqual([...Object.keys(BUILTIN_COMP), ...Object.keys(ADVANCED_COMP)]);
    c.app.cap = 1;
    expect(BUILTIN_COMP.app.cap).toBe(120);
  });
  it('PALETTE and CATS equal legacy', () => {
    expect(PALETTE).toEqual(SD.PALETTE);
    expect(CATS).toEqual(SD.CATS);
  });
  it('catOf matches legacy for every type (and unknown ones)', () => {
    for (const t of [...Object.keys(BUILTIN_COMP), 'nope']) expect(catOf(t)).toEqual(SD.catOf(t));
  });
  it('matches the e2e palette contract (9 components, same labels)', () => {
    expect(COMPONENTS.length).toBe(9);
    expect(new Set(COMPONENTS.map((c) => c.type))).toEqual(new Set(PALETTE));
    for (const c of COMPONENTS) expect(BUILTIN_COMP[c.type].label).toBe(c.label);
  });
});

describe('Build levels', () => {
  it('LEVELS equal legacy SD.LEVELS (data, solutions, copy)', () => {
    expect(plain(LEVELS)).toEqual(plain(SD.LEVELS));
    expect(strings(LEVELS)).toEqual(strings(SD.LEVELS));
  });
  it('goal and star callbacks give the same answers on the same metrics', () => {
    const sample = {
      peak: { success: 0.975, latency: 115.4, asyncOk: true }, complexity: 18, cost: 240, buildDays: 9.5, dbUtil: 0.85,
      counts: { cache: 1, lb: 1, app: 2 }, staticOffload: 0.72, spof: 2, goalsMet: true, chaos: { success: 0.93 },
    };
    const bad = { ...sample, peak: { success: 0.5, latency: 400, asyncOk: false }, complexity: 90, cost: 5000, buildDays: 99, dbUtil: 2, counts: {}, staticOffload: 0, spof: 9, goalsMet: false, chaos: null };
    LEVELS.forEach((l, i) => {
      const legacy = SD.LEVELS[i];
      for (const m of [sample, bad] as never[]) {
        l.goals.forEach((g, j) => {
          expect(g.test(m)).toBe(legacy.goals[j].test(m));
          expect(g.show(m)).toBe(legacy.goals[j].show(m));
        });
        l.stars.forEach((s, j) => expect(s.test(m)).toBe(legacy.stars[j].test(m)));
      }
    });
  });
});

describe('use cases', () => {
  it('USECASES equal legacy SD.USECASES (copy byte-identical), except the cache is cache-aside', () => {
    const mine = USECASES.map((u) => ({ ...u, edges: sortedEdges(u.edges) }));
    expect(mine).toEqual(SD.USECASES.map(cacheAside));
    // the copy (titles, descriptions, notes) byte for byte; the arrows differ on purpose (checked above)
    const copy = (list: { edges?: unknown }[]) => strings(list.map(({ edges: _e, ...rest }) => rest));
    expect(copy(USECASES)).toEqual(copy(SD.USECASES));
  });
  it('no use case has the cache calling the database (cache-aside)', () => {
    for (const u of USECASES) {
      const type = new Map(u.nodes.map((n) => [n.id, n.type]));
      for (const e of u.edges) expect(type.get(e.from) === 'cache' && ['db', 'replica'].includes(type.get(e.to)!), `${u.id}: ${e.from}->${e.to}`).toBe(false);
    }
  });
  it('match the e2e contract (ids, titles, node/edge counts, types)', () => {
    expect(USECASES.map((u) => u.id)).toEqual(USE_CASES.map((u) => u.id));
    USE_CASES.forEach((exp, i) => {
      const u = USECASES[i];
      expect(u.title).toBe(exp.title);
      expect(u.en).toBe(exp.en);
      expect(u.level).toBe(exp.level);
      expect(u.nodes.length).toBe(exp.nodes);
      expect(u.edges.length).toBe(exp.edges);
      expect([...new Set(u.nodes.map((n) => n.type))]).toEqual(exp.types);
    });
  });
  it('every edge points at an existing node', () => {
    for (const u of USECASES) {
      const ids = new Set(u.nodes.map((n) => n.id));
      for (const e of u.edges) expect(ids.has(e.from) && ids.has(e.to), `${u.id}: ${e.from}->${e.to}`).toBe(true);
    }
  });
});
