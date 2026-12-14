/*
 * Engine parity: the same graphs go through the legacy js/engine.js (loaded in a VM) and web/src/core/engine.ts,
 * and the outputs must be identical (exact float equality, same warning texts, same bottleneck, same SPOFs).
 */
import { describe, expect, it } from 'vitest';
import { analyze, chaosVictim, evaluate, fullRun, practiceCtx } from '@/core/engine.ts';
import { LEVELS } from '@/core/levels.ts';
import { USECASES } from '@/core/usecases.ts';
import type { Graph, GraphEdge, GraphNode, Traffic, TrafficType } from '@/core/types.ts';
import { cacheAside, loadLegacy, sortedEdges } from './legacy.ts';
import { isNewNote, plain } from './normalize.ts';

const SD = loadLegacy();
const T = (s: number, r: number, w: number, u: number): Traffic => ({ static: s, read: r, write: w, upload: u });
const N = (id: string, type: string): GraphNode => ({ id, type });
const E = (from: string, to: string): GraphEdge => ({ from, to });
const PG = (spike: number) => ({ goals: [], stars: [], spike }); // what the Playground passes to evaluate

/** Hand-built graphs covering the engine's branches and edge cases. */
const HAND: Record<string, Graph> = {
  empty: { nodes: [], edges: [], traffic: T(20, 30, 5, 0) },
  'client only': { nodes: [N('client', 'client')], edges: [], traffic: T(20, 30, 5, 0) },
  'no traffic': { nodes: [N('client', 'client'), N('a', 'app'), N('d', 'db')], edges: [E('client', 'a'), E('a', 'd')], traffic: T(0, 0, 0, 0) },
  'overloaded single server': {
    nodes: [N('client', 'client'), N('a', 'app'), N('d', 'db')], edges: [E('client', 'a'), E('a', 'd')], traffic: T(100, 500, 80, 20),
  },
  'app without db': { nodes: [N('client', 'client'), N('a', 'app')], edges: [E('client', 'a')], traffic: T(10, 30, 5, 5) },
  'orphans + dangling + self-loop + duplicate edges': {
    nodes: [N('client', 'client'), N('a', 'app'), N('d', 'db'), N('lonely', 'cache'), N('w', 'worker'), N('r', 'replica')],
    edges: [E('client', 'a'), E('a', 'd'), E('a', 'd'), E('a', 'a'), E('a', 'ghost'), E('ghost', 'd'), E('w', 'r')],
    traffic: T(20, 60, 10, 3),
  },
  'apps without LB, LB with one app': {
    nodes: [N('client', 'client'), N('a1', 'app'), N('a2', 'app'), N('l', 'lb'), N('a3', 'app'), N('d', 'db')],
    edges: [E('client', 'a1'), E('client', 'a2'), E('l', 'a3'), E('a1', 'd'), E('a2', 'd'), E('a3', 'd')],
    traffic: T(30, 200, 20, 0),
  },
  'LB cycle': {
    nodes: [N('client', 'client'), N('l1', 'lb'), N('l2', 'lb'), N('a', 'app'), N('d', 'db')],
    edges: [E('client', 'l1'), E('l1', 'l2'), E('l2', 'l1'), E('l1', 'a'), E('a', 'd')],
    traffic: T(10, 50, 10, 0),
  },
  'deep LB chain (depth > 14)': {
    nodes: [N('client', 'client'), ...Array.from({ length: 16 }, (_, i) => N('l' + i, 'lb')), N('a', 'app'), N('d', 'db')],
    edges: [E('client', 'l0'), ...Array.from({ length: 15 }, (_, i) => E('l' + i, 'l' + (i + 1))), E('l15', 'a'), E('a', 'd')],
    traffic: T(5, 20, 5, 0),
  },
  'cache without db (miss falls back to parent)': {
    nodes: [N('client', 'client'), N('a', 'app'), N('c', 'cache'), N('r', 'replica')],
    edges: [E('client', 'a'), E('a', 'c'), E('a', 'r')], traffic: T(0, 300, 30, 0),
  },
  'cache dead end': {
    nodes: [N('client', 'client'), N('a', 'app'), N('c', 'cache')], edges: [E('client', 'a'), E('a', 'c')], traffic: T(0, 100, 0, 0),
  },
  'queue without worker, worker without queue': {
    nodes: [N('client', 'client'), N('a', 'app'), N('d', 'db'), N('q', 'queue'), N('w', 'worker'), N('s', 'storage')],
    edges: [E('client', 'a'), E('a', 'd'), E('a', 'q'), E('w', 's')], traffic: T(10, 50, 10, 30),
  },
  'upload straight to the app': {
    nodes: [N('client', 'client'), N('a', 'app'), N('d', 'db')], edges: [E('client', 'a'), E('a', 'd')], traffic: T(0, 20, 5, 25),
  },
  'upload to storage, worker to db': {
    nodes: [N('client', 'client'), N('a', 'app'), N('s', 'storage'), N('q', 'queue'), N('w', 'worker'), N('d', 'db'), N('a2', 'app')],
    edges: [E('client', 'a'), E('a', 's'), E('a2', 'q'), E('q', 'w'), E('w', 'd'), E('client', 'a2'), E('a2', 'd')],
    traffic: T(0, 10, 5, 40),
  },
  'replica only, replica upload': {
    nodes: [N('client', 'client'), N('a', 'app'), N('r', 'replica')], edges: [E('client', 'a'), E('a', 'r')], traffic: T(0, 80, 20, 10),
  },
  'CDN static via storage, CDN dead end': {
    nodes: [N('client', 'client'), N('cdn', 'cdn'), N('s', 'storage'), N('cdn2', 'cdn')],
    edges: [E('client', 'cdn'), E('cdn', 's'), E('client', 'cdn2')], traffic: T(500, 40, 0, 0), farMs: 80,
  },
  'CDN origin miss': {
    nodes: [N('client', 'client'), N('cdn', 'cdn')], edges: [E('client', 'cdn')], traffic: T(300, 0, 0, 0), farMs: 60,
  },
  'two clients': {
    nodes: [N('c1', 'client'), N('c2', 'client'), N('l', 'lb'), N('a1', 'app'), N('a2', 'app'), N('d', 'db')],
    edges: [E('c1', 'l'), E('c2', 'a1'), E('l', 'a1'), E('l', 'a2'), E('a1', 'd'), E('a2', 'd')],
    traffic: T(50, 150, 20, 0),
  },
};

const useCaseGraph = (u: (typeof USECASES)[number]): Graph => ({ nodes: u.nodes, edges: u.edges, traffic: u.traffic, farMs: u.farMs });
const legacyUseCaseGraph = (id: string): Graph => {
  const u = SD.USECASES.find((x: { id: string }) => x.id === id);
  return { nodes: u.nodes, edges: u.edges, traffic: u.traffic, farMs: u.farMs };
};

function expectSameAnalysis(G: Graph, opts?: { mult?: number; dead?: Set<string> }) {
  const a = analyze(G, opts);
  const b = SD.analyze(G, opts);
  expect(plain(a)).toEqual(plain(b));
  expect(a.bottleneck).toBe(b.bottleneck);
  expect(a.success).toBe(b.success);
  expect(a.latency).toBe(b.latency);
  // the routing function the live simulation samples must agree too
  const types: TrafficType[] = ['static', 'read', 'write', 'upload'];
  for (const n of G.nodes) for (const t of types) expect(a.resolve(n, t, null)).toEqual(b.resolve(n, t, null));
  return a;
}

function expectSameEvaluation(G: Graph, spike: number) {
  const a = evaluate(G, PG(spike));
  const b = SD.evaluate(G, PG(spike));
  expect(plain(a)).toEqual(plain(b));
  // the headline numbers, spelled out so a failure says which one drifted
  for (const k of ['performance', 'scalability', 'availability', 'soc', 'maintainability', 'complexity', 'cost', 'buildDays', 'spof', 'success', 'dbUtil', 'staticOffload'] as const)
    expect(a[k], k).toBe(b[k]);
  expect(a.warnings.filter((w) => !isNewNote(w))).toEqual(b.warnings);
  expect(a.spofIds).toEqual(b.spofIds);
  expect(a.peak.bottleneck).toBe(b.peak.bottleneck);
  expect(a.peak.util).toEqual(b.peak.util);
  expect(a.peak.latency).toBe(b.peak.latency);
  return a;
}

describe('engine parity: use cases (Playground flow)', () => {
  it('ports the same five use cases', () => {
    expect(USECASES.map((u) => u.id)).toEqual(['blog', 'shortener', 'feed', 'video', 'shop']);
  });

  for (const u of USECASES) {
    describe(u.id, () => {
      const G = useCaseGraph(u);
      // same graph as legacy, except the cache is cache-aside (React only); both engines then run this same graph
      it('graph data matches legacy (cache-aside)', () => expect({ ...G, edges: sortedEdges(G.edges) }).toEqual(cacheAside(legacyUseCaseGraph(u.id))));
      it('analyze at base load', () => { expectSameAnalysis(G, { mult: 1 }); });
      it('analyze at its spike', () => { expectSameAnalysis(G, { mult: u.spike }); });
      it('evaluate at its spike', () => {
        const m = expectSameEvaluation(G, u.spike);
        expect(m.base.success).toBeGreaterThan(0.5); // sanity: the reference designs work
      });
      it('evaluate at 1x and 3x', () => { expectSameEvaluation(G, 1); expectSameEvaluation(G, 3); });
      it('chaos victim + post-chaos analysis', () => {
        const peak = analyze(G, { mult: u.spike });
        const v = chaosVictim(G, peak);
        expect(v).toBe(SD.chaosVictim(G, SD.analyze(G, { mult: u.spike })));
        expect(v).not.toBeNull();
        expectSameAnalysis(G, { mult: u.spike, dead: new Set([v as string]) });
      });
      it('every single-node failure', () => {
        for (const n of G.nodes) expectSameAnalysis(G, { mult: u.spike, dead: new Set([n.id]) });
      });
      it('heavier traffic (x4)', () => {
        const heavy: Graph = { ...G, traffic: { static: G.traffic.static * 4, read: G.traffic.read * 4, write: G.traffic.write * 4, upload: G.traffic.upload * 4 } };
        expectSameEvaluation(heavy, u.spike);
      });
    });
  }
});

describe('engine parity: hand-built graphs', () => {
  for (const [name, G] of Object.entries(HAND)) {
    describe(name, () => {
      it('analyze (1x, 1.5x)', () => { expectSameAnalysis(G); expectSameAnalysis(G, { mult: 1.5 }); });
      it('evaluate (1x, 2x)', () => { expectSameEvaluation(G, 1); expectSameEvaluation(G, 2); });
      it('chaos victim', () => {
        const a = analyze(G, { mult: 1.3 });
        expect(chaosVictim(G, a)).toBe(SD.chaosVictim(G, SD.analyze(G, { mult: 1.3 })));
        expect(chaosVictim(G, a, 'app')).toBe(SD.chaosVictim(G, SD.analyze(G, { mult: 1.3 }), 'app'));
      });
      it('practiceCtx', () => {
        const a = practiceCtx(G);
        const b = SD.practiceCtx(G);
        expect(plain(a.an)).toEqual(plain(b.an));
        expect(plain(a.ev)).toEqual(plain(b.ev));
        const types = ['client', 'lb', 'app', 'db', 'cache', 'replica', 'cdn', 'queue', 'worker', 'storage'];
        for (const x of types) {
          expect(a.n(x)).toBe(b.n(x));
          for (const y of types) {
            expect(a.link(x, y)).toBe(b.link(x, y));
            expect(a.feeds(x, y)).toBe(b.feeds(x, y));
            expect(a.fed(x, y)).toBe(b.fed(x, y));
            expect(a.mesh(x, y)).toBe(b.mesh(x, y));
          }
        }
        expect(a.maxUtil(['app', 'db'])).toBe(b.maxUtil(['app', 'db']));
        expect(a.staticOffload()).toBe(b.staticOffload());
      });
    });
  }

  it('empty graph: no success, the "no path" warning, metrics zeroed', () => {
    const m = evaluate(HAND.empty, PG(1));
    expect(m.success).toBe(0);
    expect(m.spof).toBe(0);
    expect(m.complexity).toBe(0);
    expect(m.warnings).toEqual([]);
  });

  it('overloaded single server: the app is the bottleneck, with a bottleneck warning', () => {
    const m = evaluate(HAND['overloaded single server'], PG(1.5));
    expect(m.peak.bottleneck).toBe('a');
    expect(m.peak.util.a).toBeGreaterThan(1.02);
    expect(m.warnings.some((w) => w.sev === 'bad' && w.ids[0] === 'a' && w.text.includes('bottleneck'))).toBe(true);
    expect(m.spofIds).toEqual(['a', 'd']);
  });

  it('client only: the no-path warning', () => {
    const m = evaluate(HAND['client only'], PG(1));
    expect(m.warnings.map((w) => w.text)).toEqual(['مفيش طريق كامل من المستخدم لـ Database. وصّل المكونات ببعض.']);
  });
});

describe('engine parity: Build levels', () => {
  for (const level of LEVELS) {
    const legacyLevel = SD.LEVELS.find((l: { id: string }) => l.id === level.id);
    const graphs: Record<string, Graph> = {
      solution: { nodes: level.solution.nodes, edges: level.solution.edges, traffic: level.traffic, farMs: level.farMs },
      'client + app + db': { nodes: [N('client', 'client'), N('a', 'app'), N('d', 'db')], edges: [E('client', 'a'), E('a', 'd')], traffic: level.traffic, farMs: level.farMs },
      empty: { nodes: [], edges: [], traffic: level.traffic, farMs: level.farMs },
    };
    for (const [name, G] of Object.entries(graphs)) {
      it(`${level.id}: fullRun on ${name} (goals, stars, chaos victim)`, () => {
        const a = fullRun(G, level);
        const b = SD.fullRun(G, legacyLevel);
        expect(plain(a)).toEqual(plain(b));
        expect(a.goals).toEqual(b.goals);
        expect(a.stars).toEqual(b.stars);
        expect(a.starCount).toBe(b.starCount);
        expect(a.victim).toBe(b.victim);
        if (name === 'solution') expect(a.goalsMet).toBe(true); // the reference solutions pass their own level
      });
    }
  }
});
