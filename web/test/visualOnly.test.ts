/*
 * R4: «رسم بس» nodes are drawn but not simulated, and frames say which nodes are inside them.
 */
import { describe, expect, it } from 'vitest';
import {
  analyze, chaosVictim, evaluate, findSpofs, fromBoard, fullRun, ownership, practiceCtx, simGraph,
  type Graph, type GraphEdge, type GraphNode, type Traffic,
} from '@/core';

const T = (t: Partial<Traffic>): Traffic => ({ static: 0, read: 0, write: 0, upload: 0, ...t });
const g = (nodes: [string, string, boolean?][], edges: [string, string][], traffic: Partial<Traffic>): Graph => ({
  nodes: nodes.map(([id, type, v]): GraphNode => (v ? { id, type, visualOnly: true } : { id, type })),
  edges: edges.map(([from, to]): GraphEdge => ({ from, to })),
  traffic: T(traffic),
});
const LEVEL = { goals: [], stars: [], spike: 1.5 };

// the same design twice: plain, and with «رسم بس» nodes hanging off it (a cache, a lone queue, a second App)
const plain = g([['c', 'client'], ['lb', 'lb'], ['a1', 'app'], ['a2', 'app'], ['db', 'db']],
  [['c', 'lb'], ['lb', 'a1'], ['lb', 'a2'], ['a1', 'db'], ['a2', 'db']], { read: 400, write: 60 });
const drawn = g(
  [['c', 'client'], ['lb', 'lb'], ['a1', 'app'], ['a2', 'app'], ['db', 'db'], ['ca', 'cache', true], ['q', 'queue', true], ['a3', 'app', true]],
  [['c', 'lb'], ['lb', 'a1'], ['lb', 'a2'], ['a1', 'db'], ['a2', 'db'], ['a1', 'ca'], ['lb', 'a3'], ['a3', 'db'], ['c', 'q']],
  { read: 400, write: 60 },
);
/** An evaluation without the parts that hold functions (resolve) or Sets, for comparing. */
const plainOf = (m: ReturnType<typeof evaluate>) => JSON.parse(JSON.stringify({ ...m, base: { ...m.base, resolve: 0 }, peak: { ...m.peak, resolve: 0 } }));

describe('simGraph', () => {
  it('returns the graph itself when nothing is «رسم بس»', () => {
    expect(simGraph(plain)).toBe(plain);
  });
  it('drops «رسم بس» nodes and every arrow to or from them', () => {
    const s = simGraph(drawn);
    expect(s.nodes.map((n) => n.id)).toEqual(['c', 'lb', 'a1', 'a2', 'db']);
    expect(s.edges).toEqual(plain.edges);
    expect(s.traffic).toBe(drawn.traffic);
  });
});

describe('the engine skips «رسم بس» nodes', () => {
  it('analyzes the design as if they were not there', () => {
    const a = analyze(drawn, { mult: 1.5 });
    const b = analyze(plain, { mult: 1.5 });
    expect(a.success).toBe(b.success);
    expect(a.latency).toBe(b.latency);
    expect(a.util).toEqual(b.util);
    expect(a.fails).toEqual(b.fails);
  });
  it('gives them no load and no utilization', () => {
    const a = analyze(drawn);
    for (const id of ['ca', 'q', 'a3']) {
      expect(a.util[id] || 0).toBe(0);
      expect(a.units[id] || 0).toBe(0);
    }
  });
  it('counts no cost, no SPOF and no warning for them', () => {
    const a = evaluate(drawn, LEVEL);
    const b = evaluate(plain, LEVEL);
    expect(plainOf(a)).toEqual(plainOf(b));
    expect(a.cost).toBe(b.cost);
    expect(a.complexity).toBe(b.complexity);
    expect(a.warnings.flatMap((w) => w.ids)).not.toContain('q'); // a lone Queue would warn
    expect(a.spofIds).toEqual(b.spofIds);
    expect(findSpofs(drawn, analyze(drawn))).toEqual(findSpofs(plain, analyze(plain)));
  });
  it('a «رسم بس» node that would be the only path does not make the design work', () => {
    const G = g([['c', 'client'], ['a', 'app', true], ['db', 'db']], [['c', 'a'], ['a', 'db']], { read: 100 });
    expect(analyze(G).success).toBe(0);
    G.nodes[1].visualOnly = false;
    expect(analyze(G).success).toBeGreaterThan(0.99);
  });
  it('Chaos Monkey never picks one', () => {
    const G = g([['c', 'client'], ['a', 'app'], ['db', 'db'], ['big', 'db', true]], [['c', 'a'], ['a', 'db'], ['a', 'big']], { write: 300 });
    expect(chaosVictim(G, analyze(G))).not.toBe('big');
  });
  it('fullRun and the practice checks ignore them too', () => {
    const lvl = { goals: [], stars: [{ label: '', test: () => true }, { label: '', test: () => true }, { label: '', test: () => true }], spike: 1.5, chaos: true };
    const a = fullRun(drawn, lvl);
    const b = fullRun(plain, lvl);
    expect(a.victim).toBe(b.victim);
    expect(a.cost).toBe(b.cost);
    expect(practiceCtx(drawn).n('cache')).toBe(0);
    expect(practiceCtx(drawn).link('app', 'cache')).toBe(false);
  });
  it('the design file keeps the flag', () => {
    const d = fromBoard({ nodes: drawn.nodes.map((n) => ({ ...n, x: 0, y: 0 })), edges: drawn.edges });
    expect(d.nodes.filter((n) => n.visualOnly).map((n) => n.id)).toEqual(['ca', 'q', 'a3']);
  });
});

describe('ownership', () => {
  const S = { w: 100, h: 50 };
  it('says which nodes sit inside which frame (by their center)', () => {
    const frames = [{ id: 'f1', x: 0, y: 0, w: 300, h: 200 }, { id: 'f2', x: 400, y: 0, w: 300, h: 200 }];
    const nodes = [
      { id: 'a', type: 'app', x: 10, y: 10 },
      { id: 'b', type: 'db', x: 250, y: 170 }, // corner sticks out, center (300, 195) still inside
      { id: 'c', type: 'cache', x: 420, y: 20 },
      { id: 'd', type: 'queue', x: 900, y: 900 },
      { id: 'e', type: 'app', x: 260, y: 10 }, // center (310, 35): outside both
    ];
    expect(ownership(frames, nodes, S)).toEqual({ f1: ['a', 'b'], f2: ['c'] });
  });
  it('a frame inside a frame owns its nodes, the outer one keeps the rest', () => {
    const frames = [{ id: 'out', x: 0, y: 0, w: 1000, h: 1000 }, { id: 'in', x: 100, y: 100, w: 300, h: 300 }];
    const nodes = [{ id: 'a', x: 150, y: 150 }, { id: 'b', x: 700, y: 700 }];
    expect(ownership(frames, nodes, S)).toEqual({ out: ['b'], in: ['a'] });
  });
  it('never owns the user, and an empty or flat frame owns nothing', () => {
    const frames = [{ id: 'f', x: 0, y: 0, w: 500, h: 500 }, { id: 'flat', x: 0, y: 0, w: 0, h: 500 }];
    expect(ownership(frames, [{ id: 'client', type: 'client', x: 10, y: 10 }], S)).toEqual({ f: [], flat: [] });
    expect(ownership([], [{ id: 'a', x: 0, y: 0 }])).toEqual({});
  });
  it('uses the board card size by default', () => {
    // a 160×58 card at (0,0) has its center at (80, 29)
    expect(ownership([{ id: 'f', x: 70, y: 20, w: 20, h: 20 }], [{ id: 'a', x: 0, y: 0 }])).toEqual({ f: ['a'] });
  });
});
