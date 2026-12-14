/* C18: cache modes: cache-aside (the default), write-through, write-behind. */
import { describe, expect, it } from 'vitest';
import { WRITE_BEHIND_SHARE, analyze, cleanConfig, evaluate, type CacheMode, type Graph } from '@/core';

/** client → app → cache → db, plus the app's own wire to the db; 100 reads and 100 writes a second. */
const G = (mode?: CacheMode, dbCap = 500, direct = true): Graph => ({
  nodes: [
    { id: 'c', type: 'client' }, { id: 'a', type: 'app', capacity: 100000 },
    { id: 'k', type: 'cache', capacity: 100000, ...(mode ? { cacheMode: mode } : {}) }, { id: 'd', type: 'db', capacity: dbCap },
  ],
  edges: [{ from: 'c', to: 'a' }, { from: 'a', to: 'k' }, { from: 'k', to: 'd' }, ...(direct ? [{ from: 'a', to: 'd' }] : [])],
  traffic: { static: 0, read: 100, write: 100, upload: 0 },
});

describe('C18 cache modes', () => {
  it('cache-aside (no mode) is what it always was: writes go to the database, not through the cache', () => {
    const a = analyze(G());
    expect(a.load.k.write).toBe(0);
    expect(a.load.d.write).toBeCloseTo(100, 6);
    expect(a.success).toBeCloseTo(1, 6);
  });
  it('write-through: every write passes the cache and still reaches the database in full', () => {
    const a = analyze(G('through'));
    expect(a.load.k.write).toBeCloseTo(100, 6);
    expect(a.load.d.write).toBeCloseTo(100, 6);
    expect(a.success).toBeCloseTo(1, 6);
    // the extra hop costs a little time
    expect(a.latency).toBeGreaterThan(analyze(G()).latency);
  });
  it('write-behind: the cache answers the write, the database gets only a share of it', () => {
    const a = analyze(G('behind'));
    expect(a.load.k.write).toBeCloseTo(100, 6);
    expect(a.load.d.write).toBeCloseTo(100 * WRITE_BEHIND_SHARE, 6);
    // faster than writing to the database
    expect(a.latency).toBeLessThan(analyze(G()).latency);
  });
  it('write-behind spares a database that write-through and cache-aside would drown', () => {
    // writes cost the db 2 units each: 100 writes = 200 units against a db of 150
    const aside = analyze(G(undefined, 150));
    const through = analyze(G('through', 150));
    const behind = analyze(G('behind', 150));
    expect(aside.util.d).toBeGreaterThan(1);
    expect(through.util.d).toBeGreaterThan(1);
    expect(behind.util.d).toBeLessThan(1);
    expect(behind.success).toBeGreaterThan(aside.success);
  });
  it('with the cache down, the app writes to the database itself', () => {
    const a = analyze(G('behind'), { dead: new Set(['k']) });
    expect(a.load.d.write).toBeCloseTo(100, 6);
    expect(a.success).toBeGreaterThan(0.9);
  });
  it('a cache with no way on to a database says so instead of eating the write', () => {
    const g = G('through', 500, false);
    g.edges = g.edges.filter((e) => !(e.from === 'k' && e.to === 'd'));
    expect(analyze(g).success).toBeLessThan(1);
  });
  it('the warnings follow the mode: stale data for aside, lost writes for write-behind, none for write-through', () => {
    const w = (m?: CacheMode) => evaluate(G(m), { goals: [], stars: [], spike: 1 }).warnings.map((x) => x.text).join('|');
    expect(w()).toMatch(/invalidation/);
    expect(w('behind')).toMatch(/Write-behind/);
    expect(w('behind')).not.toMatch(/invalidation/);
    expect(w('through')).not.toMatch(/invalidation|Write-behind/);
  });
  it('is saved clean: aside is the default and is not saved', () => {
    expect(cleanConfig({ cacheMode: 'aside' })).toEqual({});
    expect(cleanConfig({ cacheMode: 'behind' })).toEqual({ cacheMode: 'behind' });
    expect(cleanConfig({ cacheMode: 'nope' })).toEqual({});
  });
});
