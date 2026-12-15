/*
 * «رتّب البورد»: lay the design out in columns by distance from the user (left → right). Pure: no React, no DOM.
 * Column 0 = the user(s); every arrow points to a later column. Components no arrow reaches go in a last column.
 * Inside a column a card sits near its parents (then the old top-to-bottom order), centered on the old middle.
 * The cards no arrow reaches (a fresh board of loose cards) are not one tall column: they go in a grid after the
 * others, one group of columns per category (edge → compute → data → async), at most `maxRows` cards tall.
 */
/** w, h = a resized card's own size (missing = the default card size in TidyOptions). */
export interface LayoutNode { id: string; type: string; x: number; y: number; w?: number; h?: number }
export interface LayoutEdge { from: string; to: string }

export interface TidyOptions {
  /** card size */
  w: number;
  h: number;
  /** space between columns / rows */
  gapX?: number;
  gapY?: number;
  /** grid the positions snap to */
  grid?: number;
  /** a component type's category (edge / compute / data / async…): the cards no arrow reaches are grouped by it */
  cat?: (type: string) => string;
  /** the most cards in one column of the cards no arrow reaches (more go in the next column of their category) */
  maxRows?: number;
}

/** The order of the categories among the cards no arrow reaches: the way a request travels. */
const CAT_ORDER = ['edge', 'compute', 'data', 'async'];

/**
 * Each component's column: the longest chain of arrows from the user, so every arrow points to a later column
 * (CDN → Load Balancer puts the Load Balancer after the CDN). Arrows that loop back are ignored.
 * Components no arrow from the user reaches are left out.
 */
export function depthFromClient(nodes: LayoutNode[], edges: LayoutEdge[]): Map<string, number> {
  const ids = new Set(nodes.map((n) => n.id));
  const next = new Map<string, string[]>();
  for (const e of edges) if (ids.has(e.from) && ids.has(e.to)) next.set(e.from, [...(next.get(e.from) || []), e.to]);
  // depth-first from the users: the finish order reversed is a topological order; arrows to a node still open loop back
  const state = new Map<string, 1 | 2>(), order: string[] = [], back = new Set<string>();
  const visit = (id: string) => {
    state.set(id, 1);
    for (const to of next.get(id) || []) {
      if (state.get(to) === 1) back.add(id + '→' + to);
      else if (!state.has(to)) visit(to);
    }
    state.set(id, 2);
    order.push(id);
  };
  const clients = nodes.filter((n) => n.type === 'client').map((n) => n.id);
  clients.forEach((id) => !state.has(id) && visit(id));
  const depth = new Map<string, number>();
  clients.forEach((id) => depth.set(id, 0));
  for (const id of order.reverse()) {
    if (!depth.has(id)) continue;
    for (const to of next.get(id) || []) {
      if (back.has(id + '→' + to)) continue;
      depth.set(to, Math.max(depth.get(to) ?? 0, depth.get(id)! + 1));
    }
  }
  return depth;
}

/** New positions { id: { x, y } } for every component. Nothing else on the board moves. */
export function tidyLayout(nodes: LayoutNode[], edges: LayoutEdge[], o: TidyOptions): Record<string, { x: number; y: number }> {
  if (!nodes.length) return {};
  const gapX = o.gapX ?? 90, gapY = o.gapY ?? 40, grid = o.grid ?? 10;
  const snap = (v: number) => Math.round(v / grid) * grid;
  const depth = depthFromClient(nodes, edges);
  const last = Math.max(-1, ...depth.values()) + 1;
  const cols = new Map<number, LayoutNode[]>();
  const loose: LayoutNode[] = [];
  for (const n of [...nodes].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const d = depth.get(n.id);
    if (d === undefined) { loose.push(n); continue; }
    if (!cols.has(d)) cols.set(d, []);
    cols.get(d)!.push(n);
  }
  // the loose cards: a group of columns per category, in the order a request travels, each at most maxRows tall
  const maxRows = Math.max(1, o.maxRows ?? 5);
  const catOf = (n: LayoutNode) => (o.cat ? o.cat(n.type) : 'other');
  const groups = [...new Set([...CAT_ORDER, ...loose.map(catOf)])].map((c) => loose.filter((n) => catOf(n) === c)).filter((g) => g.length);
  let colKey = last;
  for (const g of groups) for (let i = 0; i < g.length; i += maxRows) cols.set(colKey++, g.slice(i, i + maxRows));
  // inside a column, a card sits near the cards that point at it (fewer crossing arrows); ties keep the old order
  const row = new Map<string, number>();
  for (const d of [...cols.keys()].sort((a, b) => a - b)) {
    const list = cols.get(d)!;
    const pull = (n: LayoutNode, i: number) => {
      const from = edges.filter((e) => e.to === n.id && row.has(e.from)).map((e) => row.get(e.from)!);
      return from.length ? from.reduce((a, b) => a + b, 0) / from.length : i - (list.length - 1) / 2; // same scale as row
    };
    const keyed = list.map((n, i) => ({ n, k: pull(n, i), i }));
    keyed.sort((a, b) => a.k - b.k || a.i - b.i);
    cols.set(d, keyed.map((x) => x.n));
    keyed.forEach((x, i) => row.set(x.n.id, i - (keyed.length - 1) / 2));
  }
  // keep the design where it is: same left edge, same vertical middle
  const left = Math.min(...nodes.map((n) => n.x));
  const mid = (Math.min(...nodes.map((n) => n.y)) + Math.max(...nodes.map((n) => n.y))) / 2;
  const out: Record<string, { x: number; y: number }> = {};
  // columns are packed in order, so an empty depth leaves no hole
  // a column is as wide as its widest card; its cards stack by their own heights, centered on the middle
  let x = left;
  [...cols.keys()].sort((a, b) => a - b).forEach((d) => {
    const list = cols.get(d)!;
    const hs = list.map((n) => n.h || o.h);
    const total = hs.reduce((a, b) => a + b, 0) + gapY * (list.length - 1);
    let y = mid + o.h / 2 - total / 2;
    list.forEach((n, i) => {
      out[n.id] = { x: snap(x), y: snap(y) };
      y += hs[i] + gapY;
    });
    x += Math.max(...list.map((n) => n.w || o.w)) + gapX;
  });
  return out;
}
