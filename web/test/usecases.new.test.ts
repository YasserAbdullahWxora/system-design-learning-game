/*
 * B3: the five new use cases (Chat, Payments, Search, Notifications, Ride-hailing) against the current engine.
 * As drawn each misses what its story says it should miss, the miss says what to change, and that change fixes it.
 * (Golden tests with exact numbers are C6; these only check the verdicts.)
 */
import { describe, expect, it } from 'vitest';
import { checkRequirements, evaluate, requirementsFor, simGraph, type GraphEdge, type GraphNode } from '@/core';
import { EXTRA_USECASES } from '@/core/templateCases.ts';

const N = (id: string, type: string): GraphNode => ({ id, type, x: 0, y: 0 });
const E = (from: string, to: string): GraphEdge => ({ from, to });
const ids = (p: string, n: number) => Array.from({ length: n }, (_, i) => p + (i + 1));

function check(id: string, add: GraphNode[] = [], edges: GraphEdge[] = []) {
  const u = EXTRA_USECASES.find((x) => x.id === id)!;
  const G = simGraph({ nodes: [...u.nodes, ...add], edges: [...u.edges, ...edges], traffic: u.traffic, farMs: u.farMs });
  const m = evaluate(G, { goals: [], stars: [], spike: u.spike });
  const r = checkRequirements(m, G, requirementsFor(id));
  return { m, r, missed: r.filter((x) => !x.ok).map((x) => x.id) };
}

describe('new use cases', () => {
  it('ship in order, with unique ids, a level, notes and a drawing that starts at the user', () => {
    expect(EXTRA_USECASES.map((u) => u.id)).toEqual(['chat', 'payments', 'search', 'notifications', 'ride']);
    for (const u of EXTRA_USECASES) {
      expect(['سهل', 'متوسط', 'صعب']).toContain(u.level);
      expect(u.points.length).toBeGreaterThanOrEqual(3);
      expect(u.nodes.find((n) => n.type === 'client')).toBeTruthy();
      const have = new Set(u.nodes.map((n) => n.id));
      expect(have.size).toBe(u.nodes.length);
      for (const e of u.edges) { expect(have.has(e.from)).toBe(true); expect(have.has(e.to)).toBe(true); }
    }
  });

  it('every one runs: most requests get through at the peak, with no NaN', () => {
    for (const u of EXTRA_USECASES) {
      const { m } = check(u.id);
      expect(m.peak.success).toBeGreaterThan(0.9);
      expect(Number.isFinite(m.peak.latency)).toBe(true);
    }
  });

  it('as drawn, each has something to fix, and the miss says what and where', () => {
    const expected: Record<string, string[]> = { chat: ['db'], payments: ['db'], search: ['headroom'], notifications: ['headroom'], ride: ['db', 'headroom'] };
    for (const u of EXTRA_USECASES) {
      const { r, missed } = check(u.id);
      expect(missed).toEqual(expected[u.id]);
      for (const x of r.filter((y) => !y.ok)) { expect(x.fix).toBeTruthy(); expect(x.ids.length).toBeGreaterThan(0); }
    }
  });

  it('chat: a third Database (the writes are split three ways) meets everything', () => {
    const d3 = ids('a', 5).map((a) => E(a, 'd3'));
    expect(check('chat', [N('d3', 'db')], [...d3, E('d3', 'r1')]).missed).toEqual([]);
  });

  it('payments: a second Database meets everything', () => {
    expect(check('payments', [N('d2', 'db')], [...ids('a', 4).map((a) => E(a, 'd2')), E('d2', 'r1')]).missed).toEqual([]);
  });

  it('search: a fifth App Server gives the servers room', () => {
    expect(check('search', [N('a5', 'app')], [E('l1', 'a5'), E('a5', 'c1'), E('a5', 'x1'), E('a5', 'd1')]).missed).toEqual([]);
  });

  it('notifications: two more Workers give the sending room', () => {
    const add = [N('w7', 'worker'), N('w8', 'worker')];
    expect(check('notifications', add, add.flatMap((w) => [E('q1', w.id), E(w.id, 'x1')])).missed).toEqual([]);
  });

  it('ride-hailing: a third Database meets everything', () => {
    expect(check('ride', [N('d3', 'db')], [...ids('a', 5).map((a) => E(a, 'd3')), E('d3', 'r1')]).missed).toEqual([]);
  });

  it('search: a Search Index nothing fills is flagged (the drawing has the Worker that fills it)', () => {
    const u = EXTRA_USECASES.find((x) => x.id === 'search')!;
    const G = simGraph({ nodes: u.nodes, edges: u.edges.filter((e) => e.to !== 'x1' || !e.from.startsWith('w')), traffic: u.traffic, farMs: 0 });
    const m = evaluate(G, { goals: [], stars: [], spike: u.spike });
    expect(m.warnings.some((w) => w.ids.includes('x1') && w.sev === 'bad')).toBe(true);
  });
});
