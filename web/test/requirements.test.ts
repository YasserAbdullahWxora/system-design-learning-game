/*
 * Requirements per use case: each use case's targets, and that every miss is fixed by what its hint says.
 */
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REQUIREMENTS, USECASES, checkRequirements, evaluate, requirementLabel, requirementsFor, simGraph,
  type GraphEdge, type GraphNode, type RequirementResult,
} from '@/core';

const N = (id: string, type: string): GraphNode => ({ id, type, x: 0, y: 0 });
const E = (from: string, to: string): GraphEdge => ({ from, to });
const apps = (n: number) => Array.from({ length: n }, (_, i) => 'a' + (i + 1));

/** Check a use case's requirements, optionally with extra components and arrows. */
function check(id: string, add: GraphNode[] = [], edges: GraphEdge[] = []): Record<string, RequirementResult> {
  const u = USECASES.find((x) => x.id === id)!;
  const G = simGraph({ nodes: [...u.nodes, ...add], edges: [...u.edges, ...edges], traffic: u.traffic, farMs: u.farMs });
  const m = evaluate(G, { goals: [], stars: [], spike: u.spike });
  return Object.fromEntries(checkRequirements(m, G, requirementsFor(id)).map((r) => [r.id, r]));
}
const missed = (r: Record<string, RequirementResult>) => Object.values(r).filter((x) => !x.ok).map((x) => x.id);

describe('requirements', () => {
  it('every use case has its own; the student\'s own design gets the defaults', () => {
    for (const u of USECASES) expect(requirementsFor(u.id)).not.toBe(DEFAULT_REQUIREMENTS);
    expect(requirementsFor(null)).toBe(DEFAULT_REQUIREMENTS);
    expect(requirementsFor('nope')).toBe(DEFAULT_REQUIREMENTS);
  });

  it('labels say the target in words', () => {
    expect(requirementLabel({ kind: 'success', min: 0.999 })).toContain('99.9%');
    expect(requirementLabel({ kind: 'latency', max: 150 })).toContain('150ms');
    expect(requirementLabel({ kind: 'spof', max: 0 })).toContain('مفيش SPOF');
  });

  it('as shipped: the blog meets everything, the others each start with something to fix', () => {
    expect(missed(check('blog'))).toEqual([]);
    expect(missed(check('shortener'))).toEqual(['spof']);
    expect(missed(check('feed'))).toEqual(['db']);
    expect(missed(check('video'))).toEqual(['headroom']);
    expect(missed(check('shop'))).toEqual(['headroom', 'spof']);
  });

  it('a miss says why and points at the components', () => {
    const r = check('shortener').spof;
    expect(r.value).toBe('2 SPOF');
    expect(r.ids.sort()).toEqual(['c1', 'l1']);
    expect(r.fix).toContain('Load Balancer');
    expect(check('video').headroom.ids).toEqual(['w1']);
    expect(check('feed').db.ids).toEqual(['d1']);
  });

  it('shortener: a second Load Balancer and a second Cache remove the SPOFs', () => {
    const r = check('shortener', [N('l2', 'lb'), N('c2', 'cache')], [E('client', 'l2'), ...apps(4).map((a) => E('l2', a)), ...apps(4).map((a) => E(a, 'c2'))]);
    expect(missed(r)).toEqual([]);
  });

  it('feed: one more Read Replica brings the Database under 85%', () => {
    const r = check('feed', [N('r2', 'replica')], [E('d1', 'r2'), ...apps(4).map((a) => E(a, 'r2'))]);
    expect(missed(r)).toEqual([]);
  });

  it('video: a third Worker gives the workers room', () => {
    expect(missed(check('video', [N('w3', 'worker')], [E('q1', 'w3'), E('w3', 's1')]))).toEqual([]);
  });

  it('shop: a sixth App Server and a second Load Balancer meet everything', () => {
    const a6 = ['c1', 'd1', 'r1', 'q1'].map((t) => E('a6', t));
    const r = check('shop', [N('a6', 'app'), N('l2', 'lb')], [E('l1', 'a6'), E('client', 'l2'), E('cdn1', 'l2'), ...apps(6).map((a) => E('l2', a)), ...a6]);
    expect(missed(r)).toEqual([]);
  });

  it('a heavy upload straight through the app misses «background»', () => {
    const G = simGraph({ nodes: [N('client', 'client'), N('a', 'app'), N('d', 'db')], edges: [E('client', 'a'), E('a', 'd')], traffic: { static: 0, read: 20, write: 5, upload: 10 }, farMs: 0 });
    const m = evaluate(G, { goals: [], stars: [], spike: 1 });
    const [r] = checkRequirements(m, G, [{ kind: 'background' }]);
    expect(r.ok).toBe(false);
    expect(r.fix).toContain('Queue');
  });
});
