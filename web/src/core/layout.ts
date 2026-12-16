/*
 * «رتّب البورد»: a layered layout of the design. Pure: no React, no DOM.
 * - Layers: each card's distance from the user (client) along the arrows; with no client, from the cards no arrow
 *   reaches. Every forward arrow points to a later layer. Arrows that loop back are ignored.
 * - Order inside a layer: barycenter sweeps (down, then up) that keep the order with the fewest crossing arrows.
 * - Rows: every card sits on a grid row, as close as it can to the cards that point at it, so a chain is one
 *   straight line. An arrow that skips layers holds its row free in the layers it crosses (T-098), so it never
 *   goes through a card.
 * - Bands: a design too long for the screen wraps into bands that snake (left → right, then right → left…), and the
 *   arrow from one band to the next turns around the end of the bands, outside every card.
 * - The cards no arrow touches are a grid after the design, one group of columns per category (T-076).
 */
/** w, h = a resized card's own size (missing = the default card size in TidyOptions). */
export interface LayoutNode { id: string; type: string; x: number; y: number; w?: number; h?: number }
export interface LayoutEdge { from: string; to: string }
export type LayoutSide = 'l' | 'r' | 't' | 'b';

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
  /** the visible board (px), so a long design wraps into bands that fit it; missing = 1440 × 900 */
  view?: { w: number; h: number };
  /** extra room per arrow that turns in a gap between layers (each gets its own lane) */
  laneGap?: number;
  /** the most bands a design wraps into */
  maxBands?: number;
}

/** How the board should draw one arrow after the layout (missing = the board's own route). */
export interface EdgeHint {
  /** the sides it leaves from / arrives at (the arrow from one band to the next turns around the end of the bands) */
  fromSide?: LayoutSide;
  toSide?: LayoutSide;
  /** where its up/down piece goes (absolute x): the gap right before its target, for an arrow that skips layers */
  bendX?: number;
}

export interface Layered {
  pos: Record<string, { x: number; y: number }>;
  /** one per edge, in the order given; null = nothing to change */
  edges: (EdgeHint | null)[];
  /** how many bands the design wrapped into (0 = no arrows at all) */
  bands: number;
}

/** The order of the categories among the cards no arrow reaches: the way a request travels. */
const CAT_ORDER = ['edge', 'compute', 'data', 'async'];

/** Longest chain of arrows from `roots` (depth 0) to every card they reach; arrows that loop back are ignored. */
function depthFrom(ids: Set<string>, edges: LayoutEdge[], roots: string[], depth = new Map<string, number>()): Map<string, number> {
  const next = new Map<string, string[]>();
  for (const e of edges) if (ids.has(e.from) && ids.has(e.to)) next.set(e.from, [...(next.get(e.from) || []), e.to]);
  // depth-first from the roots: the finish order reversed is a topological order; arrows to a card still open loop back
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
  roots.forEach((id) => !state.has(id) && visit(id));
  roots.forEach((id) => depth.set(id, 0));
  for (const id of order.reverse()) {
    if (!depth.has(id)) continue;
    for (const to of next.get(id) || []) {
      if (back.has(id + '→' + to)) continue;
      depth.set(to, Math.max(depth.get(to) ?? 0, depth.get(id)! + 1));
    }
  }
  return depth;
}

/**
 * Each component's column: the longest chain of arrows from the user, so every arrow points to a later column
 * (CDN → Load Balancer puts the Load Balancer after the CDN). Arrows that loop back are ignored.
 * Components no arrow from the user reaches are left out.
 */
export function depthFromClient(nodes: LayoutNode[], edges: LayoutEdge[]): Map<string, number> {
  const clients = nodes.filter((n) => n.type === 'client').map((n) => n.id);
  return depthFrom(new Set(nodes.map((n) => n.id)), edges, clients);
}

/**
 * Every card an arrow touches gets a layer: from the user first, then (for the cards the user's arrows never reach,
 * or a board with no client) from the cards no arrow points at. Cards with no arrow at all are left out.
 */
export function layerOf(nodes: LayoutNode[], edges: LayoutEdge[]): Map<string, number> {
  const ids = new Set(nodes.map((n) => n.id));
  const linked = new Set<string>();
  for (const e of edges) if (ids.has(e.from) && ids.has(e.to) && e.from !== e.to) { linked.add(e.from); linked.add(e.to); }
  const depth = depthFromClient(nodes, edges);
  for (const id of [...depth.keys()]) if (!linked.has(id)) depth.delete(id);
  // the rest of the design: start from the cards nothing (left) points at; a loop with no start begins at its top card
  for (;;) {
    const rest = nodes.filter((n) => linked.has(n.id) && !depth.has(n.id));
    if (!rest.length) return depth;
    const restIds = new Set(rest.map((n) => n.id));
    const sub = edges.filter((e) => restIds.has(e.from) && restIds.has(e.to));
    let roots = rest.filter((n) => !sub.some((e) => e.to === n.id)).map((n) => n.id);
    if (!roots.length) roots = [[...rest].sort((a, b) => a.y - b.y || a.x - b.x)[0].id];
    const d = depthFrom(restIds, sub, roots);
    for (const [id, v] of d) depth.set(id, v);
  }
}

/** Arrows that cross each other between two neighbouring layers (only arrows from one layer to the next count). */
export function countCrossings(order: string[][], edges: LayoutEdge[], layer: Map<string, number>): number {
  const idx = new Map<string, number>();
  order.forEach((l) => l.forEach((id, i) => idx.set(id, i)));
  let n = 0;
  for (let L = 0; L + 1 < order.length; L++) {
    const es = edges.filter((e) => layer.get(e.from) === L && layer.get(e.to) === L + 1).map((e) => [idx.get(e.from)!, idx.get(e.to)!]);
    for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
      if ((es[i][0] - es[j][0]) * (es[i][1] - es[j][1]) < 0) n++;
    }
  }
  return n;
}

/** Barycenter sweeps: each layer sorted by where the cards linked to it sit; the best order found is kept. */
function orderLayers(start: string[][], edges: LayoutEdge[], layer: Map<string, number>): string[][] {
  const fwd = edges.filter((e) => (layer.get(e.to) ?? -1) > (layer.get(e.from) ?? Infinity));
  const preds = new Map<string, string[]>(), succs = new Map<string, string[]>();
  for (const e of fwd) {
    preds.set(e.to, [...(preds.get(e.to) || []), e.from]);
    succs.set(e.from, [...(succs.get(e.from) || []), e.to]);
  }
  let order = start.map((l) => [...l]);
  let best = order.map((l) => [...l]), bestN = countCrossings(order, fwd, layer);
  const at = () => {
    const m = new Map<string, number>();
    order.forEach((l) => l.forEach((id, i) => m.set(id, i - (l.length - 1) / 2)));
    return m;
  };
  const sortBy = (L: number, links: Map<string, string[]>) => {
    const p = at();
    const keyed = order[L].map((id, i) => {
      const ls = (links.get(id) || []).filter((o) => p.has(o));
      return { id, i, k: ls.length ? ls.reduce((a, o) => a + p.get(o)!, 0) / ls.length : p.get(id)! };
    });
    keyed.sort((a, b) => a.k - b.k || a.i - b.i);
    order[L] = keyed.map((x) => x.id);
  };
  for (let it = 0; it < 4 && bestN > 0; it++) {
    for (let L = 1; L < order.length; L++) sortBy(L, preds);
    for (let L = order.length - 2; L >= 0; L--) sortBy(L, succs);
    const n = countCrossings(order, fwd, layer);
    // strictly fewer only: an order already as good stays, so a tidy board stays tidy
    if (n < bestN) { bestN = n; best = order.map((l) => [...l]); }
  }
  return best;
}

/**
 * The layered layout: new positions for every card, plus how to draw the arrows that need help (see EdgeHint).
 * Nothing else on the board moves; the design keeps its left edge and its vertical middle.
 */
export function layeredLayout(nodes: LayoutNode[], edges: LayoutEdge[], o: TidyOptions): Layered {
  const hints: (EdgeHint | null)[] = edges.map(() => null);
  if (!nodes.length) return { pos: {}, edges: hints, bands: 0 };
  const gapX = o.gapX ?? 90, gapY = o.gapY ?? 40, grid = o.grid ?? 10, laneGap = o.laneGap ?? 10;
  const view = o.view ?? { w: 1440, h: 900 };
  const snap = (v: number) => Math.round(v / grid) * grid;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const W = (id: string) => byId.get(id)!.w || o.w, Hh = (id: string) => byId.get(id)!.h || o.h;
  const layer = layerOf(nodes, edges);
  const nL = layer.size ? Math.max(...layer.values()) + 1 : 0;
  const sorted = [...nodes].sort((a, b) => a.y - b.y || a.x - b.x || (a.id < b.id ? -1 : 1));
  const start: string[][] = Array.from({ length: nL }, () => []);
  for (const n of sorted) if (layer.has(n.id)) start[layer.get(n.id)!].push(n.id);
  const order = orderLayers(start, edges, layer);
  const fwd = edges.map((e, i) => ({ e, i })).filter(({ e }) => byId.has(e.from) && byId.has(e.to) && (layer.get(e.to) ?? -1) > (layer.get(e.from) ?? Infinity));
  // keep the design where it is: same left edge, same vertical middle
  const left = Math.min(...nodes.map((n) => n.x));
  const mid = (Math.min(...nodes.map((n) => n.y)) + Math.max(...nodes.map((n) => n.y))) / 2;
  // a row is a whole number of grid steps, so the rows stay evenly spaced after snapping
  const pitch = Math.ceil((Math.max(o.h, ...nodes.map((n) => n.h || o.h)) + gapY) / grid) * grid;

  /** One try with the layers split into `nb` bands: rows, then x/y. */
  const attempt = (nb: number) => {
    const per = Math.ceil(nL / nb);
    const band = (L: number) => Math.floor(L / per);
    const bands = nL ? band(nL - 1) + 1 : 0;
    const row = new Map<string, number>();
    const taken: Set<number>[] = Array.from({ length: nL }, () => new Set());
    const chainRow = new Map<number, number>(); // edge index → the row it holds free in the layers it skips
    for (let L = 0; L < nL; L++) {
      let prev = -Infinity;
      order[L].forEach((id, i) => {
        const ps = fwd.filter(({ e, i: k }) => e.to === id && row.has(e.from) && (band(layer.get(e.from)!) === band(L) || chainRow.has(k))).map(({ e, i: k }) => chainRow.get(k) ?? row.get(e.from)!).sort((a, b) => a - b);
        const want = ps.length ? ps[Math.floor((ps.length - 1) / 2)] : prev === -Infinity ? i : prev + 1;
        let r = Math.max(prev + 1, want);
        while (taken[L].has(r)) r++;
        row.set(id, r);
        taken[L].add(r);
        prev = r;
        // arrows from here that skip layers (in this band) hold this row free in the layers between
        for (const { e, i: k } of fwd) {
          if (e.from !== id) continue;
          const T = layer.get(e.to)!;
          if (band(T) === band(L) + 1) {
            // to the next band: out along this row to the end of the band, round, and in along a free row of the next
            const last = Math.min(nL, (band(L) + 1) * per) - 1, first = band(T) * per;
            let ok = true;
            for (let j = L + 1; j <= last; j++) if (taken[j].has(r)) ok = false;
            if (!ok) continue;
            let r2 = r;
            const busy = (q: number) => { for (let j = first; j < T; j++) if (taken[j].has(q)) return true; return false; };
            while (busy(r2)) r2++;
            for (let j = L + 1; j <= last; j++) taken[j].add(r);
            for (let j = first; j < T; j++) taken[j].add(r2);
            chainRow.set(k, r2);
            continue;
          }
          if (T - L < 2 || band(T) !== band(L)) continue;
          let free = true;
          for (let j = L + 1; j < T; j++) if (taken[j].has(r)) free = false;
          if (!free) continue;
          for (let j = L + 1; j < T; j++) taken[j].add(r);
          chainRow.set(k, r);
        }
      });
    }
    // each band starts at its own top row
    const minRow = Array.from({ length: bands }, () => Infinity), maxRow = Array.from({ length: bands }, () => -Infinity);
    for (const [id, r] of row) { const b = band(layer.get(id)!); minRow[b] = Math.min(minRow[b], r); maxRow[b] = Math.max(maxRow[b], r); }
    for (let L = 0; L < nL; L++) for (const r of taken[L]) { const b = band(L); maxRow[b] = Math.max(maxRow[b], r); }
    // the gap before each layer grows with the arrows that turn in it (each gets a lane)
    const turns = Array.from({ length: nL }, () => 0);
    for (const { e } of fwd) {
      const T = layer.get(e.to)!;
      if (band(T) === band(layer.get(e.from)!) && row.get(e.from) !== row.get(e.to)) turns[T]++;
    }
    const colW = order.map((l) => Math.max(...l.map(W)));
    const gapBefore = (L: number) => gapX + laneGap * Math.max(0, turns[L] - 2);
    const bandW: number[] = [], offs: number[] = [];
    for (let L = 0; L < nL; L++) {
      const b = band(L), first = L === b * per;
      const x0 = first ? 0 : offs[L - 1] + colW[L - 1] + gapBefore(L);
      offs[L] = x0;
      bandW[b] = x0 + colW[L];
    }
    const wMax = Math.max(0, ...bandW);
    const bandGap = gapY + 2 * laneGap + 20;
    const bandTop: number[] = [];
    let y = 0;
    for (let b = 0; b < bands; b++) { bandTop[b] = y; y += (maxRow[b] - minRow[b] + 1) * pitch - gapY + bandGap; }
    const height = bands ? y - bandGap : 0;
    // snake: odd bands run right to left, lined up on the right edge
    const colX = (L: number) => {
      const b = band(L);
      return b % 2 === 0 ? offs[L] : wMax - offs[L] - colW[L];
    };
    const pos: Record<string, { x: number; y: number }> = {};
    for (let L = 0; L < nL; L++) for (const id of order[L]) {
      const b = band(L);
      pos[id] = { x: colX(L) + (colW[L] - W(id)) / 2, y: bandTop[b] + (row.get(id)! - minRow[b]) * pitch };
    }
    const hs: (EdgeHint | null)[] = edges.map(() => null);
    const turnLanes: number[] = [];
    for (const { e, i } of fwd) {
      const F = layer.get(e.from)!, T = layer.get(e.to)!;
      if (band(T) !== band(F)) {
        // to the next band: around the end of the bands, each arrow on a lane of its own just outside them
        if (band(T) !== band(F) + 1) continue;
        const b = band(F), lane = (turnLanes[b] = (turnLanes[b] ?? -1) + 1);
        hs[i] = b % 2 === 0 ? { fromSide: 'r', toSide: 'r', bendX: wMax + 24 + lane * laneGap } : { fromSide: 'l', toSide: 'l', bendX: -24 - lane * laneGap };
        continue;
      }
      if (T - F >= 2 && chainRow.has(i) && chainRow.get(i) !== row.get(e.to)) {
        // skips layers on its own row, then turns in the gap right before its target
        const b = band(T), g = gapBefore(T);
        hs[i] = { bendX: b % 2 === 0 ? colX(T) - g / 2 : colX(T) + colW[T] + g / 2 };
      }
    }
    return { pos, hints: hs, width: wMax, height, bands };
  };

  let best = attempt(1), bestZ = 0;
  const zoomOf = (w: number, h: number) => Math.min(view.w / Math.max(1, w), view.h / Math.max(1, h), 1);
  const maxBands = Math.max(1, Math.min(o.maxBands ?? 3, Math.floor(nL / 2)));
  // loose cards go in columns after the design (T-076), so they count in the width
  const loose = sorted.filter((n) => !layer.has(n.id));
  const maxRows = Math.max(1, o.maxRows ?? 5);
  const catOf = (n: LayoutNode) => (o.cat ? o.cat(n.type) : 'other');
  const groups = [...new Set([...CAT_ORDER, ...loose.map(catOf)])].map((c) => loose.filter((n) => catOf(n) === c)).filter((g) => g.length);
  const looseCols: LayoutNode[][] = [];
  for (const g of groups) for (let i = 0; i < g.length; i += maxRows) looseCols.push(g.slice(i, i + maxRows));
  const looseW = looseCols.reduce((a, c) => a + Math.max(...c.map((n) => n.w || o.w)) + gapX, 0);
  const looseH = Math.max(0, ...looseCols.map((c) => c.reduce((a, n) => a + (n.h || o.h) + gapY, -gapY)));
  bestZ = zoomOf(best.width + looseW, Math.max(best.height, looseH));
  for (let nb = 2; nb <= maxBands; nb++) {
    const t = attempt(nb);
    const z = zoomOf(t.width + looseW, Math.max(t.height, looseH));
    // another band only when it shows the design clearly bigger
    if (z > bestZ * 1.1) { best = t; bestZ = z; }
  }

  const top = snap(mid + o.h / 2 - Math.max(best.height, looseH) / 2);
  const out: Record<string, { x: number; y: number }> = {};
  for (const [id, p] of Object.entries(best.pos)) out[id] = { x: snap(left + p.x), y: snap(top + p.y) };
  // the loose cards: a group of columns per category, after the design, from its top
  let x = left + (best.bands ? best.width + gapX : 0);
  for (const col of looseCols) {
    let y = top;
    for (const n of col) { out[n.id] = { x: snap(x), y: snap(y) }; y += (n.h || o.h) + gapY; }
    x += Math.max(...col.map((n) => n.w || o.w)) + gapX;
  }
  const hs = best.hints.map((h) => (h && h.bendX !== undefined ? { ...h, bendX: left + h.bendX } : h));
  return { pos: out, edges: hs, bands: best.bands };
}

/** New positions { id: { x, y } } for every component. Nothing else on the board moves. */
export function tidyLayout(nodes: LayoutNode[], edges: LayoutEdge[], o: TidyOptions): Record<string, { x: number; y: number }> {
  return layeredLayout(nodes, edges, o).pos;
}
