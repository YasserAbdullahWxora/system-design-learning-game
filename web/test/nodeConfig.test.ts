/* C3: per-node config is cleaned, saved with the board, and a board saved before it opens exactly as it was. */
import { describe, expect, it } from 'vitest';
import { ALL_COMP, analyze, cleanConfig, evaluate, hasCapacity, hasHitRate, migrateDesign, withConfig, type Graph } from '@/core';
import { fromSaved, toSaved, START } from '@/features/playground/usePlaygroundStore';
import { DEFAULT_SIM } from '@/features/playground/traffic';

describe('cleanConfig', () => {
  it('keeps only what differs from the defaults and is sane', () => {
    expect(cleanConfig({ instances: 1 })).toEqual({});
    expect(cleanConfig({ instances: 3.9, capacity: 250, hitRate: 0.5 })).toEqual({ instances: 3, capacity: 250, hitRate: 0.5 });
    expect(cleanConfig({ instances: 0, capacity: 0, hitRate: 1.2 })).toEqual({});
    expect(cleanConfig({ instances: NaN, capacity: -5, hitRate: -0.1 })).toEqual({});
    expect(cleanConfig({ instances: '3', capacity: '9', hitRate: '0.5' })).toEqual({});
    expect(cleanConfig({ instances: 5000 }).instances).toBe(99);
    expect(cleanConfig({ hitRate: 0 })).toEqual({ hitRate: 0 });
  });
  it('withConfig sets and clears fields', () => {
    const n = { id: 'a', type: 'app', x: 1, y: 2 };
    const a = withConfig(n, { instances: 3, capacity: 200 });
    expect(a).toEqual({ ...n, instances: 3, capacity: 200 });
    expect(withConfig(a, { instances: null })).toEqual({ ...n, capacity: 200 });
    expect(withConfig(a, { instances: null, capacity: null })).toEqual(n);
    expect(n).toEqual({ id: 'a', type: 'app', x: 1, y: 2 }); // the input is untouched
  });
  it('which components have a hit rate / a capacity', () => {
    expect(hasHitRate('cdn')).toBe(true);
    expect(hasHitRate('cache')).toBe(true);
    expect(hasHitRate('db')).toBe(false);
    expect(hasCapacity('app')).toBe(true);
    expect(hasCapacity('client')).toBe(false);
    expect(hasCapacity('cron')).toBe(false);
    expect(Object.keys(ALL_COMP).length).toBeGreaterThan(10);
  });
});

describe('migration of boards saved before C2 / C3', () => {
  const old = {
    layout: 'cards',
    nodes: [{ id: 'client', type: 'client', x: 0, y: 0 }, { id: 'a', type: 'app', x: 300, y: 0 }, { id: 'd', type: 'db', x: 600, y: 0 }],
    edges: [{ from: 'client', to: 'a' }, { from: 'a', to: 'd' }],
    traffic: { static: 0, read: 100, write: 10, upload: 0 },
  };
  it('opens with the same design, no new fields, and the same numbers', () => {
    const o = fromSaved(old as never, ALL_COMP);
    expect(o.design.nodes).toEqual(old.nodes);
    expect(o.design.edges).toEqual(old.edges);
    const G: Graph = { nodes: o.design.nodes, edges: o.design.edges, traffic: o.sim.traffic };
    const before = analyze({ ...G, traffic: o.sim.traffic });
    const explicit = analyze({ ...G, nodes: G.nodes.map((n) => ({ ...n, instances: 1 })) });
    expect(explicit.success).toBe(before.success);
    expect(explicit.latency).toBe(before.latency);
    expect(evaluate(G, { goals: [], stars: [], spike: 1 }).cost).toBe(60 + 100);
  });
  it('drops garbage in the new fields of a hand-edited board', () => {
    const bad = { ...old, nodes: old.nodes.map((n) => (n.id === 'a' ? { ...n, instances: -3, capacity: 'x', hitRate: 4 } : n)), edges: [{ from: 'client', to: 'a', carries: 'nonsense' }, { from: 'a', to: 'd', carries: 'write' }] };
    const o = fromSaved(bad as never, ALL_COMP);
    expect(o.design.nodes.find((n) => n.id === 'a')).toEqual({ id: 'a', type: 'app', x: 300, y: 0 });
    expect(o.design.edges).toEqual([{ from: 'client', to: 'a' }, { from: 'a', to: 'd', carries: 'write' }]);
  });
  it('a board with the new fields round-trips through save and open', () => {
    const design = {
      nodes: [{ id: 'client', type: 'client' }, { id: 'a', type: 'app', instances: 3, capacity: 200 }, { id: 'c', type: 'cache', hitRate: 0.9 }],
      edges: [{ from: 'client', to: 'a' }, { from: 'a', to: 'c', carries: 'read' as const }],
    };
    const saved = JSON.parse(JSON.stringify(toSaved(design, DEFAULT_SIM, null)));
    expect(saved.design).toBe(2);
    const o = fromSaved(saved, ALL_COMP);
    expect(o.design.nodes).toEqual(design.nodes);
    expect(o.design.edges).toEqual(design.edges);
    expect(migrateDesign(START)).toEqual({ ...START });
  });
});
