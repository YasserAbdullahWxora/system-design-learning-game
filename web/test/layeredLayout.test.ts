import { describe, expect, it } from 'vitest';
import { countCrossings, layerOf, layeredLayout, tidyLayout, type LayoutEdge, type LayoutNode } from '@/core/layout.ts';
import { CARD, applyTidyHints, cardRoutes } from '@/features/board/geometry';
import type { BoardEdge, BoardNode } from '@/features/board/types';

/* T-098: «رتّب البورد» on a connected design: layered, wrapped into bands, no arrow through a card. */
const cat = (t: string) => ({ cdn: 'edge', lb: 'edge', gateway: 'edge', ws: 'edge', app: 'compute', db: 'data', replica: 'data', cache: 'data', queue: 'async', worker: 'async', push: 'async' }[t] || 'other');
const O = { w: CARD.w, h: CARD.h, cat, view: { w: 1440, h: 900 } };
type Pt = [number, number];

const node = (id: string, type: string, i = 0): LayoutNode => ({ id, type, x: 100 + (i % 4) * 50, y: 40 + i * 30 });
const graph = (spec: string, types: Record<string, string> = {}) => {
  const edges: LayoutEdge[] = spec.split(/\s+/).filter(Boolean).map((p) => { const [from, to] = p.split('>'); return { from, to }; });
  const ids = [...new Set(edges.flatMap((e) => [e.from, e.to]))];
  return { nodes: ids.map((id, i) => node(id, types[id] || (id === 'c' ? 'client' : 'app'), i)), edges };
};

/** The board after «رتّب البورد»: cards moved, arrows given the layout's hints, then routed like the board does. */
function tidied(nodes: LayoutNode[], edges: LayoutEdge[]) {
  const r = layeredLayout(nodes, edges, O);
  const ns: BoardNode[] = nodes.map((n) => ({ ...n, ...r.pos[n.id] }));
  const es: BoardEdge[] = edges.map((e) => ({ ...e }));
  applyTidyHints(ns, es, r.edges, CARD);
  return { r, ns, es, routes: cardRoutes(ns, es, CARD) };
}

const box = (n: BoardNode) => ({ x0: n.x, y0: n.y, x1: n.x + (n.w || CARD.w), y1: n.y + (n.h || CARD.h) });
/** an axis-aligned segment that goes inside a card's box (a 2px margin: touching the border is fine) */
function hits(a: Pt, b: Pt, n: BoardNode) {
  const q = box(n), m = 2;
  const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
  return x1 > q.x0 + m && x0 < q.x1 - m && y1 > q.y0 + m && y0 < q.y1 - m;
}
function arrowsThroughCards(ns: BoardNode[], routes: ReturnType<typeof cardRoutes>) {
  const bad: string[] = [];
  for (const r of routes) for (const n of ns) {
    if (n.id === r.e.from || n.id === r.e.to) continue;
    for (let k = 0; k + 1 < r.pts.length; k++) if (hits(r.pts[k] as Pt, r.pts[k + 1] as Pt, n)) { bad.push(`${r.e.from}>${r.e.to} through ${n.id}`); break; }
  }
  return bad;
}
function overlaps(ns: BoardNode[]) {
  const bad: string[] = [];
  for (let i = 0; i < ns.length; i++) for (let j = i + 1; j < ns.length; j++) {
    const a = box(ns[i]), b = box(ns[j]);
    if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) bad.push(ns[i].id + '/' + ns[j].id);
  }
  return bad;
}

const chain8 = graph('c>a a>b b>d d>e e>f f>g g>h');
const T = { c: 'client', cdn: 'cdn', lb: 'lb', ws: 'ws', chat: 'app', pres: 'app', cache: 'cache', db: 'db', rep: 'replica', q: 'queue', wk: 'worker', push: 'push', media: 'app', s3: 'db', meta: 'db', auth: 'app' };
/** A WhatsApp-like chat design (the UAT's use case), 16 cards. */
const chat = graph('c>cdn c>lb lb>ws lb>auth ws>chat ws>pres chat>cache chat>db chat>q db>rep q>wk wk>push wk>db pres>cache c>media media>s3 media>meta auth>db', T);
const fixtures: Record<string, { nodes: LayoutNode[]; edges: LayoutEdge[] }> = {
  chain8,
  fanOut: graph('c>a a>b1 a>b2 a>b3 a>b4 a>b5 a>b6 b1>d b6>d'),
  fanIn: graph('c>a c>b c>d a>z b>z d>z'),
  diamond: graph('c>a a>b a>d b>e d>e e>f'),
  skip: graph('c>a a>b b>d a>d d>e c>e'),
  backEdge: graph('c>a a>b b>d d>a d>e'),
  noClient: graph('a>b b>d d>e x>b'),
  chat,
};

describe('layeredLayout (T-098)', () => {
  it('a long chain wraps into bands on a 16:9 screen, each band at most half the layers', () => {
    const { r } = tidied(chain8.nodes, chain8.edges);
    expect(r.bands).toBeGreaterThanOrEqual(2);
    const xs = new Set(Object.values(r.pos).map((p) => p.x));
    expect(xs.size).toBeLessThanOrEqual(Math.ceil(8 / 2));
  });

  it('a short chain stays one straight line', () => {
    const g = graph('c>a a>b b>d');
    const { r } = tidied(g.nodes, g.edges);
    expect(r.bands).toBe(1);
    expect(new Set(Object.values(r.pos).map((p) => p.y)).size).toBe(1);
  });

  for (const [name, g] of Object.entries(fixtures)) {
    it(`${name}: no two cards on each other`, () => {
      expect(overlaps(tidied(g.nodes, g.edges).ns)).toEqual([]);
    });
    if (name !== 'backEdge') it(`${name}: no arrow goes through a card it does not link`, () => {
      const { ns, routes } = tidied(g.nodes, g.edges);
      expect(arrowsThroughCards(ns, routes)).toEqual([]);
    });
  }

  it('the arrow that skips a layer keeps its own row free (A → D over B)', () => {
    const g = graph('c>a a>b b>d a>d');
    const { ns, routes } = tidied(g.nodes, g.edges);
    expect(arrowsThroughCards(ns, routes)).toEqual([]);
  });

  it('the chat design: fewer crossings than the old one-column-per-layer order, and inside a 1440×900 view at ≥ 70%', () => {
    const layer = layerOf(chat.nodes, chat.edges);
    const by = (pos: Record<string, { x: number; y: number }>) => {
      const L = Math.max(...layer.values()) + 1, ord: string[][] = Array.from({ length: L }, () => []);
      chat.nodes.map((n) => n.id).sort((a, b) => pos[a].y - pos[b].y).forEach((id) => ord[layer.get(id)!].push(id));
      return ord;
    };
    const before = by(Object.fromEntries(chat.nodes.map((n) => [n.id, n])));
    const { r, ns } = tidied(chat.nodes, chat.edges);
    expect(countCrossings(by(r.pos), chat.edges, layer)).toBeLessThanOrEqual(countCrossings(before, chat.edges, layer));
    const b = { x0: Math.min(...ns.map((n) => n.x)), y0: Math.min(...ns.map((n) => n.y)), x1: Math.max(...ns.map((n) => n.x + CARD.w)), y1: Math.max(...ns.map((n) => n.y + CARD.h)) };
    // the board's fit leaves ~100px for the toolbox and padding on each axis
    const z = Math.min((1440 - 100) / (b.x1 - b.x0), (900 - 100) / (b.y1 - b.y0), 1);
    expect(z).toBeGreaterThanOrEqual(0.7);
  });

  it('countCrossings counts two arrows that swap order once', () => {
    const layer = new Map([['a', 0], ['b', 0], ['x', 1], ['y', 1]]);
    expect(countCrossings([['a', 'b'], ['x', 'y']], [{ from: 'a', to: 'y' }, { from: 'b', to: 'x' }], layer)).toBe(1);
    expect(countCrossings([['a', 'b'], ['y', 'x']], [{ from: 'a', to: 'y' }, { from: 'b', to: 'x' }], layer)).toBe(0);
  });

  it('a board with no client is laid out by its arrows, not as a loose grid', () => {
    const g = fixtures.noClient;
    const layer = layerOf(g.nodes, g.edges);
    expect(layer.get('a')).toBe(0);
    expect(layer.get('x')).toBe(0);
    expect(layer.get('e')).toBe(3);
    const p = tidyLayout(g.nodes, g.edges, O);
    expect(p.a.x).toBeLessThan(p.b.x);
    expect(p.b.x).toBeLessThan(p.d.x);
  });

  it('is stable: tidying a tidy board changes nothing', () => {
    for (const g of Object.values(fixtures)) {
      const p1 = tidyLayout(g.nodes, g.edges, O);
      const moved = g.nodes.map((n) => ({ ...n, ...p1[n.id] }));
      expect(tidyLayout(moved, g.edges, O)).toEqual(p1);
    }
  });

  it('the arrow from one band to the next turns around the end of the bands', () => {
    const { r } = tidied(chain8.nodes, chain8.edges);
    const turn = r.edges.filter((h) => h?.fromSide);
    expect(turn.length).toBe(r.bands - 1);
    expect(turn[0]).toMatchObject({ fromSide: 'r', toSide: 'r' });
  });

  it('60 cards lay out in well under 100ms', () => {
    const spec: string[] = [];
    for (let i = 1; i < 60; i++) spec.push(`n${Math.floor((i - 1) / 2)}>n${i}`);
    for (let i = 3; i < 60; i += 7) spec.push(`n${i}>n${Math.min(59, i + 9)}`);
    const g = graph(spec.join(' ').replace(/^n0>/, 'c>').replace(/ n0>/g, ' c>'));
    const t0 = performance.now();
    layeredLayout(g.nodes, g.edges, O);
    expect(performance.now() - t0).toBeLessThan(100);
  });
});
