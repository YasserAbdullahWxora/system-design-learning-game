/*
 * Board geometry parity: the React board (src/features/board/geometry.ts) must draw the same edges as the legacy
 * board (legacy/js/board.js, loaded in a VM): same card routes, and the same SVG path strings for every edge,
 * in card mode (the Playground) and tile mode (Build levels).
 */
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { CARD, TILE, cardRoutes, edgePaths, type Size } from '@/features/board/geometry.ts';
import type { BoardEdge, BoardNode } from '@/features/board/types.ts';
import { USECASES } from '@/core/usecases.ts';
import { legacySource, type LegacySD } from './legacy.ts';

/** The legacy Board class (the script only touches the DOM when a board is constructed). */
function legacyBoard(): LegacySD {
  const g = globalThis as Record<string, unknown>;
  const prev = g.SD;
  g.SD = {};
  try {
    vm.runInThisContext(legacySource('js/board.js'), { filename: 'js/board.js' });
    return (g.SD as LegacySD).Board;
  } finally {
    if (prev === undefined) delete g.SD; else g.SD = prev;
  }
}
const Board = legacyBoard();

/** A stand-in `this` for the legacy methods: just the fields they read. */
function fake(nodes: BoardNode[], edges: BoardEdge[], s: Size, cards: boolean) {
  const b = Object.create(Board.prototype);
  Object.assign(b, { nodes, edges, NW: s.w, NH: s.h, cards, id: 1, _focus: null, eg: { innerHTML: '' } });
  return b;
}
/** Every `d` attribute the legacy board wrote, in order. */
const dAttrs = (html: string) => [...html.matchAll(/ d="([^"]*)"/g)].map((m) => m[1]);

/** Deterministic pseudo-random graphs (fan-ins, fan-outs, stacked and backwards edges). */
function randomGraph(seed: number, size: number) {
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const nodes: BoardNode[] = [{ id: 'client', type: 'client', x: 40, y: 240 }];
  for (let i = 1; i < size; i++) nodes.push({ id: 'n' + i, type: 'app', x: Math.round(rnd() * 90) * 10, y: Math.round(rnd() * 60) * 10 });
  const edges: BoardEdge[] = [];
  for (let k = 0; k < size * 1.6; k++) {
    const a = nodes[Math.floor(rnd() * nodes.length)], b = nodes[Math.floor(rnd() * nodes.length)];
    if (a !== b) edges.push({ from: a.id, to: b.id });
  }
  edges.push({ from: 'n1', to: 'ghost' }); // a dangling edge is skipped by both
  return { nodes, edges };
}

const CASES: [string, { nodes: BoardNode[]; edges: BoardEdge[] }][] = [
  ...USECASES.map((u): [string, { nodes: BoardNode[]; edges: BoardEdge[] }] => [
    'use case ' + u.id,
    { nodes: u.nodes.map((n) => ({ id: n.id, type: n.type, x: n.x ?? 0, y: n.y ?? 0 })), edges: u.edges },
  ]),
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((seed): [string, { nodes: BoardNode[]; edges: BoardEdge[] }] => ['random ' + seed, randomGraph(seed, 4 + seed)]),
  ['stacked', { nodes: [{ id: 'client', type: 'client', x: 0, y: 0 }, { id: 'a', type: 'app', x: 20, y: 200 }, { id: 'b', type: 'db', x: 0, y: -200 }], edges: [{ from: 'client', to: 'a' }, { from: 'client', to: 'b' }, { from: 'a', to: 'b' }] }],
];

// T-083 spreads a crowd on one card side on purpose (own exit point and bend lane per edge); the legacy board never
// did, so the parity runs use the old single-trunk layout (spread = false).
describe('board geometry parity', () => {
  it.each(CASES)('card routes: %s', (_name, g) => {
    const legacy = fake(g.nodes, g.edges, CARD, true).cardRoutes();
    // `mid` (the bend handle) is new in React; the legacy board had no handle, so only the routes are compared
    expect(cardRoutes(g.nodes, g.edges, CARD, false).map(({ mid: _mid, ...r }) => r)).toEqual(legacy);
  });

  it.each(CASES)('card mode paths: %s', (_name, g) => {
    const b = fake(g.nodes, g.edges, CARD, true);
    b.renderEdges();
    const { paths, routes } = edgePaths(g.nodes, g.edges, CARD, true, false);
    expect(paths.flatMap((p) => [p.hit, p.line, p.head])).toEqual(dAttrs(b.eg.innerHTML));
    expect(routes).toEqual(b.routes);
  });

  it.each(CASES)('tile mode paths: %s', (_name, g) => {
    const b = fake(g.nodes, g.edges, TILE, false);
    b.renderEdges();
    const { paths } = edgePaths(g.nodes, g.edges, TILE, false);
    expect(paths.flatMap((p) => [p.hit, p.line])).toEqual(dAttrs(b.eg.innerHTML));
  });
});
