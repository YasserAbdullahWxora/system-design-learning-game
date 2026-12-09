/*
 * Custom components: the TS registry (storage injected) behaves like the legacy SD.custom / saveCustom /
 * deleteCustom on localStorage, writes the same JSON under the same key, and the engine treats them the same.
 */
import { describe, expect, it, vi } from 'vitest';
import { CUSTOM_KEY, createCustomRegistry } from '@/core/custom.ts';
import { ADVANCED_COMP } from '@/core/data.ts';
import { evaluate } from '@/core/engine.ts';
import type { CustomComponent, Graph } from '@/core/types.ts';
import { MemoryStorage, loadLegacy, withStorage } from './legacy.ts';
import { plain } from './normalize.ts';

/** The catalog without the Advanced block (R3), which the legacy game never had. */
const basics = (comp: Record<string, unknown>) => Object.fromEntries(Object.entries(comp).filter(([k]) => !(k in ADVANCED_COMP)));

const saved: CustomComponent[] = [
  { id: 'xbig', label: 'Big App', catId: 'compute', base: 'app', cap: 400, cost: 90 },
  { id: 'xpg', label: 'Postgres', catId: 'database', base: 'db', cap: 300, cost: 140, desc: 'قاعدة بيانات بتاعتي' },
  { id: 'xbadbase', label: 'Broken', catId: 'compute', base: 'nope' as never, cap: 1, cost: 1 },
  { id: 'xbadcat', label: 'Broken 2', catId: 'nope' as never, base: 'app', cap: 1, cost: 1 },
];

describe('custom components', () => {
  it('uses the legacy storage key', () => expect(CUSTOM_KEY).toBe('sd:custom'));

  it('loads saved components like legacy (invalid ones filtered, catalog entries identical)', () => {
    const json = JSON.stringify(saved);
    const SD = loadLegacy(new MemoryStorage({ [CUSTOM_KEY]: json }));
    const reg = createCustomRegistry(new MemoryStorage({ [CUSTOM_KEY]: json }));
    expect(reg.custom).toEqual(SD.custom);
    expect(reg.custom.map((c) => c.id)).toEqual(['xbig', 'xpg']);
    expect(basics(reg.comp)).toEqual(SD.COMP);
  });

  it('empty, missing or corrupt storage → no custom components', () => {
    for (const init of [{}, { [CUSTOM_KEY]: 'not json' }, { [CUSTOM_KEY]: 'null' }] as Record<string, string>[]) {
      const SD = loadLegacy(new MemoryStorage(init));
      const reg = createCustomRegistry(new MemoryStorage(init));
      expect(reg.custom).toEqual([]);
      expect(reg.custom).toEqual(SD.custom);
    }
    expect(createCustomRegistry(null).custom).toEqual([]);
  });

  it('save, update and delete write the same JSON as legacy', () => {
    const ls = new MemoryStorage();
    const ts = new MemoryStorage();
    const SD = loadLegacy(ls);
    const reg = createCustomRegistry(ts);
    const steps: ((api: { save: (c: CustomComponent) => string; del: (id: string) => void }) => void)[] = [
      ({ save }) => save({ id: 'xa', label: 'Edge Proxy', catId: 'network', base: 'lb', cap: 5000, cost: 70 }),
      ({ save }) => save({ id: 'xb', label: 'Mongo', catId: 'database', base: 'replica', cap: 220, cost: 90, desc: '' }),
      ({ save }) => save({ id: 'xa', label: 'Edge Proxy v2', catId: 'network', base: 'cdn', cap: 9000, cost: 75 }),
      ({ del }) => del('xb'),
      ({ del }) => del('missing'),
    ];
    for (const step of steps) {
      withStorage(ls, () => step({ save: (c) => SD.saveCustom({ ...c }), del: (id) => SD.deleteCustom(id) }));
      step({ save: (c) => reg.saveCustom({ ...c }), del: (id) => reg.deleteCustom(id) });
      expect(ts.getItem(CUSTOM_KEY)).toBe(ls.getItem(CUSTOM_KEY));
      expect(reg.custom).toEqual(SD.custom);
      expect(basics(reg.comp)).toEqual(SD.COMP);
    }
  });

  it('assigns an id when missing (injectable generator)', () => {
    const genId = vi.fn(() => 'xfixed');
    const reg = createCustomRegistry(new MemoryStorage(), { genId });
    const c: CustomComponent = { label: 'Q', catId: 'messaging', base: 'queue', cap: 100, cost: 10 };
    expect(reg.saveCustom(c)).toBe('xfixed');
    expect(c.id).toBe('xfixed');
    expect(reg.comp.xfixed.label).toBe('Q');
    // default generator follows the legacy shape
    expect(createCustomRegistry(null).saveCustom({ label: 'W', catId: 'messaging', base: 'worker', cap: 5, cost: 5 })).toMatch(/^x[0-9a-z]+$/);
  });

  it('a storage that throws does not break saving', () => {
    const reg = createCustomRegistry({ getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('quota'); } });
    expect(reg.saveCustom({ id: 'xq', label: 'Q', catId: 'cache', base: 'cache', cap: 10, cost: 1 })).toBe('xq');
  });

  it('the engine evaluates graphs with custom components exactly like legacy', () => {
    const json = JSON.stringify(saved);
    const SD = loadLegacy(new MemoryStorage({ [CUSTOM_KEY]: json }));
    const reg = createCustomRegistry(new MemoryStorage({ [CUSTOM_KEY]: json }));
    const G: Graph = {
      nodes: [{ id: 'client', type: 'client' }, { id: 'l', type: 'lb' }, { id: 'b1', type: 'xbig' }, { id: 'b2', type: 'xbig' }, { id: 'p', type: 'xpg' }],
      edges: [{ from: 'client', to: 'l' }, { from: 'l', to: 'b1' }, { from: 'l', to: 'b2' }, { from: 'b1', to: 'p' }, { from: 'b2', to: 'p' }],
      traffic: { static: 50, read: 600, write: 60, upload: 0 },
    };
    for (const spike of [1, 1.5, 3]) {
      const a = evaluate(G, { goals: [], stars: [], spike }, reg.comp);
      const b = SD.evaluate(G, { goals: [], stars: [], spike });
      expect(plain(a)).toEqual(plain(b));
    }
  });
});
