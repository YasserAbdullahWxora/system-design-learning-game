/*
 * D4 + D5: bring a diagram in from somewhere else, and take the board out as Mermaid. Pure: no React, no DOM.
 *
 *   Mermaid      flowchart text, in and out. A node becomes a component when its label is a component's name
 *                (or a well-known alias: Redis, Postgres, Kafka…); anything else is a «رسم بس» shape.
 *   draw.io      mxGraph XML (plain or the compressed <diagram> body).
 *   Excalidraw   .excalidraw JSON.
 *
 * draw.io and Excalidraw shapes always arrive as «رسم بس» (the student turns the ones they want into components),
 * except a shape named exactly like the user («المستخدم» / Client / User).
 * Every parser throws `ImportError` (an Arabic message) on junk, never anything else.
 */
import type { EdgeKind } from './edgeRules.ts';
import type { ComponentCatalog } from './types.ts';

export type DiagramSource = 'mermaid' | 'drawio' | 'excalidraw';

export interface ImportedNode { id: string; type: string; label?: string; x: number; y: number; visualOnly?: boolean }
export interface ImportedEdge { from: string; to: string; kind?: EdgeKind; protocol?: string; auto?: false }
export interface ImportedDiagram {
  source: DiagramSource;
  nodes: ImportedNode[];
  edges: ImportedEdge[];
  /** Things we left out (an arrow with nothing at one end, text with no shape…). */
  skipped: number;
}

/** A readable (Arabic) reason the file could not be imported. */
export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportError';
  }
}

export const MAX_IMPORT_CHARS = 3_000_000;
export const MAX_IMPORT_NODES = 300;
/** What a shape that is not a component is drawn as: an App card marked «رسم بس». */
export const SHAPE_TYPE = 'app';
const NO_LABEL = 'شكل';

/* ---------- matching a label to a component ---------- */

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const ALIASES: Record<string, string[]> = {
  client: ['user', 'users', 'client', 'clients', 'browser', 'mobile', 'mobileapp', 'webclient', 'enduser', 'المستخدم', 'مستخدم', 'العميل'],
  cdn: ['cdn', 'cloudfront', 'cloudflare', 'akamai'],
  lb: ['lb', 'loadbalancer', 'nginx', 'haproxy', 'alb', 'elb'],
  app: ['app', 'appserver', 'server', 'api', 'apiserver', 'backend', 'webserver', 'service'],
  cache: ['cache', 'redis', 'memcached', 'memcache'],
  db: ['db', 'database', 'postgres', 'postgresql', 'mysql', 'mongodb', 'mongo', 'sql', 'primarydb', 'masterdb'],
  replica: ['replica', 'readreplica', 'dbreplica', 'slavedb'],
  queue: ['queue', 'messagequeue', 'mq', 'kafka', 'rabbitmq', 'sqs'],
  worker: ['worker', 'workers', 'consumer', 'jobworker'],
  storage: ['storage', 'objectstorage', 's3', 'blobstorage', 'bucket'],
  gateway: ['gateway', 'apigateway'],
  frontend: ['frontend', 'webapp', 'website', 'web'],
  search: ['search', 'elasticsearch', 'opensearch', 'searchindex'],
  topic: ['topic', 'pubsub', 'eventbus'],
  cron: ['cron', 'scheduler', 'cronjob'],
  thirdparty: ['thirdparty', '3rdparty', 'externalapi', 'stripe'],
};

/** The component a label names (its Arabic name, English name, id, a custom one's name or a known alias), else null. */
export function matchComponent(label: string, catalog: ComponentCatalog): string | null {
  const k = norm(label);
  if (!k) return null;
  for (const [id, d] of Object.entries(catalog)) if (norm(id) === k || norm(d.label) === k || norm(d.en) === k) return id;
  for (const [id, words] of Object.entries(ALIASES)) if (catalog[id] && words.includes(k)) return id;
  return null;
}

/* ---------- shared: turn raw shapes into a board graph ---------- */

interface RawNode { id: string; label: string; x?: number; y?: number; type?: string; visualOnly?: boolean; w?: number; h?: number }

/** Fill in positions for nodes that have none: columns by distance from the first sources, rows inside a column. */
function layered(nodes: { id: string }[], edges: { from: string; to: string }[], x0: number, y0: number): Map<string, { x: number; y: number }> {
  const ids = new Set(nodes.map((n) => n.id));
  const next = new Map<string, string[]>();
  const hasIn = new Set<string>();
  for (const e of edges) {
    if (!ids.has(e.from) || !ids.has(e.to) || e.from === e.to) continue;
    next.set(e.from, [...(next.get(e.from) || []), e.to]);
    hasIn.add(e.to);
  }
  const depth = new Map<string, number>();
  const state = new Map<string, 1 | 2>();
  const visit = (id: string) => {
    state.set(id, 1);
    for (const to of next.get(id) || []) {
      if (state.get(to) === 1) continue; // loops back
      if (!state.has(to)) visit(to);
    }
    state.set(id, 2);
    order.push(id);
  };
  const order: string[] = [];
  const roots = nodes.filter((n) => !hasIn.has(n.id));
  [...roots, ...nodes].forEach((n) => !state.has(n.id) && visit(n.id));
  roots.forEach((n) => depth.set(n.id, 0));
  for (const id of order.reverse()) {
    if (!depth.has(id)) depth.set(id, 0);
    for (const to of next.get(id) || []) depth.set(to, Math.max(depth.get(to) ?? 0, depth.get(id)! + 1));
  }
  const rows = new Map<number, number>();
  const out = new Map<string, { x: number; y: number }>();
  for (const n of nodes) {
    const d = depth.get(n.id) ?? 0;
    const r = rows.get(d) ?? 0;
    rows.set(d, r + 1);
    out.set(n.id, { x: x0 + d * 250, y: y0 + r * 100 });
  }
  return out;
}

/**
 * Raw shapes → board nodes. `resolve`: a shape whose label names a component becomes that component (Mermaid only);
 * otherwise it is a «رسم بس» shape. The user's shape (type client) is always id `client`; a second one is a plain shape.
 */
function build(source: DiagramSource, raw: RawNode[], rawEdges: ImportedEdge[], skipped: number, catalog: ComponentCatalog, opts: { components: boolean; keepIds: boolean }): ImportedDiagram {
  if (!raw.length) throw new ImportError('مفيش أشكال في الملف ده. تأكد إنه رسمة فيها boxes وأسهم.');
  if (raw.length > MAX_IMPORT_NODES) throw new ImportError(`الرسمة كبيرة (${raw.length} شكل). الحد الأقصى ${MAX_IMPORT_NODES}.`);
  let haveClient = false;
  const idOf = new Map<string, string>();
  let counter = 0;
  const used = new Set<string>(['client']);
  const nodes: ImportedNode[] = [];
  for (const r of raw) {
    let type = r.type ?? (opts.components ? matchComponent(r.label, catalog) : null);
    // outside Mermaid only the user is recognised by name
    if (!opts.components && !r.type) type = matchComponent(r.label, catalog) === 'client' ? 'client' : null;
    let visualOnly = r.visualOnly;
    if (type === 'client') {
      if (haveClient) { type = null; visualOnly = true; } else haveClient = true;
    }
    let id: string;
    if (type === 'client') id = 'client';
    else if (opts.keepIds && !used.has(r.id)) id = r.id;
    else { do id = 'n' + ++counter; while (used.has(id)); }
    used.add(id);
    idOf.set(r.id, id);
    const node: ImportedNode = { id, type: type ?? SHAPE_TYPE, x: r.x ?? NaN, y: r.y ?? NaN };
    if (!type || (visualOnly && type !== 'client')) node.visualOnly = true;
    const def = catalog[node.type];
    const text = r.label.trim();
    if (text && (!def || text !== def.label)) node.label = text;
    else if (!text && node.visualOnly && node.type === SHAPE_TYPE) node.label = NO_LABEL;
    nodes.push(node);
  }
  const seen = new Set<string>();
  const edges: ImportedEdge[] = [];
  for (const e of rawEdges) {
    const from = idOf.get(e.from), to = idOf.get(e.to);
    if (!from || !to) { skipped++; continue; }
    const key = from + '>' + to;
    if (from === to || seen.has(key)) { skipped++; continue; }
    seen.add(key);
    edges.push({ ...e, from, to });
  }
  // positions: keep the file's own (shifted so the drawing starts at the left), or lay it out
  const placed = nodes.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y));
  const X0 = nodes.some((n) => n.type === 'client') ? 24 : 220, Y0 = 60;
  if (placed) {
    const minX = Math.min(...nodes.map((n) => n.x)), minY = Math.min(...nodes.map((n) => n.y));
    for (const n of nodes) { n.x = Math.round((n.x - minX) / 10) * 10 + X0; n.y = Math.round((n.y - minY) / 10) * 10 + Y0; }
  } else {
    const at = layered(nodes, edges, X0, Y0 + 100);
    for (const n of nodes) Object.assign(n, at.get(n.id));
  }
  return { source, nodes, edges, skipped };
}

/* ---------- Mermaid ---------- */

const CLOSERS: [open: string, close: string[]][] = [
  ['(((', [')))']], ['((', ['))']], ['([', ['])']], ['[(', [')]']], ['[[', [']]']], ['{{', ['}}']],
  ['[/', ['/]', '\\]']], ['[\\', ['\\]', '/]']], ['>', [']']], ['(', [')']], ['[', [']']], ['{', ['}']],
];
const SKIP_LINE = /^(%%|graph\b|flowchart\b|subgraph\b|end\b|direction\b|classDef\b|class\b|style\b|linkStyle\b|click\b|accTitle|accDescr)/i;
const OTHER_DIAGRAMS = /^(sequenceDiagram|classDiagram|stateDiagram|erDiagram|gantt|pie|journey|mindmap|timeline|gitGraph|C4Context|quadrantChart|sankey|xychart|block-beta|architecture-beta)/i;
const ARROW = /^\s*(<?)(-\.+->?|-{2,}[>xo]?|={2,}>?)\s*(?:\|([^|]*)\|)?/;
const ARROW_TEXT = /^\s*(<?)(?:--|==|-\.)\s+(.+?)\s+(-->|---|==>|===|\.->|\.-)\s*/;

/** Split a line at `;` that are not inside a quoted label. */
function splitStatements(line: string): string[] {
  const out: string[] = [];
  let cur = '', quoted = false;
  for (const ch of line) {
    if (ch === '"') quoted = !quoted;
    if (ch === ';' && !quoted) { out.push(cur); cur = ''; } else cur += ch;
  }
  return [...out, cur];
}
const cleanText = (s: string) => s.replace(/<br\s*\/?>/gi, ' ').replace(/#quot;/g, '"').replace(/#amp;/g, '&').replace(/\s+/g, ' ').trim();
const unquote = (s: string) => cleanText(s.trim().replace(/^"([\s\S]*)"$/, '$1').replace(/^`([\s\S]*)`$/, '$1'));

interface MNode { id: string; label?: string; visual?: boolean }
/** One `id`, `id[text]`, `id("text"):::class` at the start of `s`. */
function mermaidNode(s: string): { node: MNode; rest: string } | null {
  const m = /^\s*([^\s[\](){}<>|&;:"'`=-]+(?:-(?![-.>])[^\s[\](){}<>|&;:"'`=-]+)*)/u.exec(s);
  if (!m) return null;
  let rest = s.slice(m[0].length);
  const node: MNode = { id: m[1] };
  for (const [open, closes] of CLOSERS) {
    if (!rest.startsWith(open)) continue;
    let body = rest.slice(open.length);
    let end = -1, len = 0;
    if (body.startsWith('"')) {
      const q = body.indexOf('"', 1);
      if (q < 0) return null;
      for (const c of closes) { const at = body.indexOf(c, q + 1); if (at >= 0 && (end < 0 || at < end)) { end = at; len = c.length; } }
    } else {
      for (const c of closes) { const at = body.indexOf(c); if (at >= 0 && (end < 0 || at < end)) { end = at; len = c.length; } }
    }
    if (end < 0) return null;
    node.label = unquote(body.slice(0, end));
    rest = body.slice(end + len);
    break;
  }
  const cls = /^:::([\w-]+)/.exec(rest);
  if (cls) {
    if (cls[1] === 'visual') node.visual = true;
    rest = rest.slice(cls[0].length);
  }
  return { node, rest };
}

/** The component a Mermaid comment `%% sd <id> <type>` pins on a node (so a renamed component round-trips). */
const PIN = /^%%\s*sd\s+(\S+)\s+(\S+)\s*$/;

export function parseMermaid(text: string, catalog: ComponentCatalog): ImportedDiagram {
  if (text.length > MAX_IMPORT_CHARS) throw new ImportError('النص كبير قوي.');
  const nodes = new Map<string, MNode>();
  const pins = new Map<string, string>();
  const edges: ImportedEdge[] = [];
  let sawHeader = false, skipped = 0;
  const touch = (n: MNode) => {
    const old = nodes.get(n.id);
    if (!old) nodes.set(n.id, { ...n });
    else {
      if (n.label !== undefined) old.label = n.label;
      if (n.visual) old.visual = true;
    }
  };
  const group = (s: string): { ids: string[]; rest: string } | null => {
    const ids: string[] = [];
    let rest = s;
    for (;;) {
      const r = mermaidNode(rest);
      if (!r) return null;
      touch(r.node);
      ids.push(r.node.id);
      rest = r.rest;
      const amp = /^\s*&/.exec(rest);
      if (!amp) return { ids, rest };
      rest = rest.slice(amp[0].length);
    }
  };
  const lines = text.replace(/\r/g, '').split('\n');
  for (const raw of lines) {
    const t = raw.trim();
    const pin = PIN.exec(t);
    if (pin) { pins.set(pin[1], pin[2]); continue; }
    for (const stmt of t.startsWith('%%') ? [t] : splitStatements(t)) {
      const s = stmt.trim();
      if (!s) continue;
      if (OTHER_DIAGRAMS.test(s)) throw new ImportError('ده نوع تاني من رسومات Mermaid. المدعوم هنا الـ flowchart بس (graph TD أو flowchart LR).');
      if (SKIP_LINE.test(s)) { if (/^(graph|flowchart)\b/i.test(s)) sawHeader = true; continue; }
      let g = group(s);
      if (!g) { skipped++; continue; }
      for (;;) {
        let kind: EdgeKind = 'sync', label: string | undefined, rest: string, both = false;
        const a = ARROW_TEXT.exec(g.rest);
        const b = !a ? ARROW.exec(g.rest) : null;
        if (a) {
          both = a[1] === '<';
          kind = a[3].startsWith('=') ? 'replication' : a[3].includes('.') ? 'async' : 'sync';
          label = cleanText(a[2]);
          rest = g.rest.slice(a[0].length);
        } else if (b) {
          both = b[1] === '<';
          kind = b[2].startsWith('=') ? 'replication' : b[2].startsWith('-.') ? 'async' : 'sync';
          label = b[3] === undefined ? undefined : cleanText(b[3]);
          rest = g.rest.slice(b[0].length);
        } else break;
        const to = group(rest);
        if (!to) { skipped++; break; }
        const proto = label ? unquote(label) : '';
        for (const f of g.ids) for (const t2 of to.ids) {
          const e: ImportedEdge = proto ? { from: f, to: t2, kind, protocol: proto, auto: false } : { from: f, to: t2, ...(kind !== 'sync' ? { kind } : {}) };
          edges.push(e);
          if (both) edges.push({ ...e, from: t2, to: f });
        }
        g = to;
      }
    }
  }
  if (!nodes.size || (!sawHeader && !edges.length)) {
    throw new ImportError(sawHeader && !nodes.size ? 'الـ flowchart فاضي: مفيش nodes.' : 'مش لاقي flowchart في النص ده. ابدأ بـ flowchart LR أو graph TD وبعدين A --> B.');
  }
  const raw: RawNode[] = [...nodes.values()].map((n) => {
    const pinned = pins.get(n.id);
    const known = pinned && catalog[pinned] ? pinned : undefined;
    return { id: n.id, label: n.label ?? n.id, type: known, visualOnly: n.visual };
  });
  // a visual-only mark wins over the label match
  return build('mermaid', raw.map((r) => (r.visualOnly && !r.type ? { ...r, type: SHAPE_TYPE } : r)), edges, skipped, catalog, { components: true, keepIds: true });
}

/** The board as a Mermaid flowchart. Imports back to the same nodes and arrows (parseMermaid). */
export function toMermaid(
  g: { nodes: { id: string; type: string; label?: string; visualOnly?: boolean }[]; edges: { from: string; to: string; kind?: EdgeKind; protocol?: string; auto?: boolean }[] },
  catalog: ComponentCatalog,
): string {
  const q = (s: string) => '"' + s.replace(/"/g, '#quot;').replace(/\r?\n/g, ' ') + '"';
  const out = ['flowchart LR'];
  const pins: string[] = [];
  for (const n of g.nodes) {
    const def = catalog[n.type];
    const label = n.label || def?.label || n.id;
    const id = /^[\p{L}\p{N}_]+$/u.test(n.id) ? n.id : n.id.replace(/[^\p{L}\p{N}_]/gu, '_');
    out.push(`  ${id}[${q(label)}]${n.visualOnly ? ':::visual' : ''}`);
    // a component whose label would not find its type again is pinned
    if (n.visualOnly ? n.type !== SHAPE_TYPE : matchComponent(label, catalog) !== n.type) pins.push(`%% sd ${id} ${n.type}`);
  }
  for (const e of g.edges) {
    const arrow = e.kind === 'async' ? '-.->' : e.kind === 'replication' ? '==>' : '-->';
    const mid = e.auto === false && e.protocol ? `|${q(e.protocol)}|` : '';
    out.push(`  ${e.from} ${arrow}${mid} ${e.to}`);
  }
  return [...out, ...pins.map((p) => '  ' + p)].join('\n') + '\n';
}

/* ---------- draw.io ---------- */

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
/** A draw.io label: HTML (often escaped) → plain text. */
const plain = (s: string) => decode(s.replace(/<\s*(br|\/p|\/div)\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();

const attrs = (tag: string) => {
  const o: Record<string, string> = {};
  for (const m of tag.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) o[m[1]] = decode(m[2] ?? m[3] ?? '');
  return o;
};

/** The compressed body of a <diagram> (base64 → raw deflate → URI-encoded XML). */
async function inflateDrawio(b64: string): Promise<string> {
  if (typeof DecompressionStream === 'undefined' || typeof atob === 'undefined') throw new ImportError('الملف ده مضغوط ومتصفحك مش بيفكّه. في draw.io اعمل File ▸ Export as ▸ XML واتأكد إن «Compressed» مش متعلّم.');
  try {
    const bin = atob(b64.replace(/\s+/g, ''));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return decodeURIComponent(await new Response(stream).text());
  } catch {
    throw new ImportError('ملف draw.io ده مضغوط ومعرفناش نفكّه. جرّب تصدّره XML من غير ضغط (File ▸ Export as ▸ XML).');
  }
}

export async function parseDrawio(text: string, catalog: ComponentCatalog): Promise<ImportedDiagram> {
  if (text.length > MAX_IMPORT_CHARS) throw new ImportError('الملف كبير قوي.');
  let xml = text;
  if (!/<mxCell\b/i.test(xml)) {
    const body = /<diagram\b[^>]*>([\s\S]*?)<\/diagram>/i.exec(xml)?.[1]?.trim();
    if (body && !body.startsWith('<')) xml = await inflateDrawio(body);
  }
  if (!/<mxCell\b/i.test(xml)) throw new ImportError('الملف ده مفيهوش رسمة draw.io (مفيش mxCell).');
  type Cell = Record<string, string> & { _geo?: Record<string, string> };
  const cells: Cell[] = [];
  let wrapper: Record<string, string> | null = null;
  const tagRe = /<(\/?)(UserObject|object|mxCell|mxGeometry)\b([^>]*?)(\/?)>/gi;
  let cur: Cell | null = null;
  for (const m of xml.matchAll(tagRe)) {
    const [, closing, name, body, selfClose] = m;
    const lower = name.toLowerCase();
    if (lower === 'userobject' || lower === 'object') {
      wrapper = closing ? null : attrs(body);
    } else if (lower === 'mxcell') {
      if (closing) { cur = null; continue; }
      const a = attrs(body) as Cell;
      if (wrapper) { a.id = wrapper.id ?? a.id; a.value = wrapper.label ?? wrapper.value ?? a.value; }
      cells.push(a);
      cur = selfClose ? null : a;
    } else if (cur && !closing) {
      cur._geo = attrs(body);
    }
  }
  const byId = new Map(cells.map((c) => [c.id, c]));
  const isEdge = (c: Cell) => c.edge === '1';
  const raw: RawNode[] = [];
  const edgeCells: Cell[] = [];
  let skipped = 0;
  for (const c of cells) {
    if (!c.id) continue;
    if (isEdge(c)) { edgeCells.push(c); continue; }
    if (c.vertex !== '1') continue;
    // a label that belongs to an arrow
    if (/edgeLabel/.test(c.style || '') || (c.parent && byId.get(c.parent) && isEdge(byId.get(c.parent)!))) { skipped++; continue; }
    const g = c._geo;
    raw.push({ id: c.id, label: plain(c.value || ''), x: g ? (Number(g.x) || 0) * 1.3 : undefined, y: g ? (Number(g.y) || 0) * 1.2 : undefined });
  }
  if (raw.some((r) => r.x === undefined)) raw.forEach((r) => { r.x = undefined; r.y = undefined; });
  const edges: ImportedEdge[] = [];
  for (const c of edgeCells) {
    if (c.source && c.target) edges.push({ from: c.source, to: c.target, ...(/dashed=1/.test(c.style || '') ? { kind: 'async' as const } : {}) });
    else skipped++;
  }
  return build('drawio', raw, edges, skipped, catalog, { components: false, keepIds: false });
}

/* ---------- Excalidraw ---------- */

interface ExEl {
  id?: string; type?: string; x?: number; y?: number; width?: number; height?: number; text?: string; containerId?: string | null;
  isDeleted?: boolean; points?: [number, number][]; startBinding?: { elementId?: string } | null; endBinding?: { elementId?: string } | null;
}
const SHAPES = new Set(['rectangle', 'ellipse', 'diamond', 'image', 'frame', 'magicframe', 'embeddable', 'iframe']);

export function parseExcalidraw(text: string, catalog: ComponentCatalog): ImportedDiagram {
  if (text.length > MAX_IMPORT_CHARS) throw new ImportError('الملف كبير قوي.');
  let doc: unknown;
  try {
    doc = JSON.parse(text);
  } catch {
    throw new ImportError('الملف مش JSON سليم. تأكد إنه ملف .excalidraw من Excalidraw.');
  }
  const els = (doc as { elements?: unknown })?.elements;
  if (!doc || typeof doc !== 'object' || !Array.isArray(els)) throw new ImportError('الملف ده مش رسمة Excalidraw (مفيش elements).');
  const all = els.filter((e): e is ExEl => !!e && typeof e === 'object' && typeof (e as ExEl).type === 'string' && !(e as ExEl).isDeleted);
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  const shapes = all.filter((e) => e.id && SHAPES.has(e.type!));
  const box = new Map(shapes.map((s) => [s.id!, s]));
  const labels = new Map<string, string[]>();
  const loose: ExEl[] = [];
  let skipped = 0;
  const inside = (s: ExEl, px: number, py: number, pad = 0) =>
    px >= num(s.x) - pad && px <= num(s.x) + num(s.width) + pad && py >= num(s.y) - pad && py <= num(s.y) + num(s.height) + pad;
  const area = (s: ExEl) => num(s.width) * num(s.height);
  const smallestAt = (px: number, py: number, pad = 0) => shapes.filter((s) => inside(s, px, py, pad)).sort((a, b) => area(a) - area(b))[0];
  for (const e of all) {
    if (e.type !== 'text') continue;
    const t = (e.text || '').replace(/\s+/g, ' ').trim();
    if (!t) continue;
    if (e.containerId && box.has(e.containerId)) labels.set(e.containerId, [...(labels.get(e.containerId) || []), t]);
    else loose.push(e);
  }
  for (const e of loose) {
    const host = smallestAt(num(e.x) + num(e.width) / 2, num(e.y) + num(e.height) / 2);
    if (host) labels.set(host.id!, [...(labels.get(host.id!) || []), (e.text || '').replace(/\s+/g, ' ').trim()]);
    else skipped++;
  }
  const raw: RawNode[] = shapes.map((s) => ({ id: s.id!, label: (labels.get(s.id!) || []).join(' '), x: num(s.x) * 1.0, y: num(s.y) * 1.0 }));
  const edges: ImportedEdge[] = [];
  const endShape = (b: { elementId?: string } | null | undefined, a: ExEl, last: boolean) => {
    if (b?.elementId && box.has(b.elementId)) return b.elementId;
    const p = a.points?.[last ? a.points.length - 1 : 0];
    if (!p) return undefined;
    return smallestAt(num(a.x) + num(p[0]), num(a.y) + num(p[1]), 12)?.id;
  };
  for (const a of all) {
    if (a.type !== 'arrow' && a.type !== 'line') continue;
    if (a.type === 'line' && !a.startBinding && !a.endBinding) { skipped++; continue; }
    const from = endShape(a.startBinding, a, false), to = endShape(a.endBinding, a, true);
    if (from && to) edges.push({ from, to });
    else skipped++;
  }
  return build('excalidraw', raw, edges, skipped, catalog, { components: false, keepIds: false });
}

/* ---------- any of them ---------- */

/** Look at the text and pick the parser: `<…` is draw.io, `{…` is Excalidraw, anything else is Mermaid. */
export async function parseDiagram(text: string, catalog: ComponentCatalog): Promise<ImportedDiagram> {
  const t = text.replace(/^﻿/, '').trim();
  if (!t) throw new ImportError('مفيش حاجة تتعمل لها import. الصق Mermaid أو اختار ملف.');
  if (t.startsWith('{') || t.startsWith('[')) return parseExcalidraw(t, catalog);
  if (t.startsWith('<')) {
    if (/<mxfile\b|<mxGraphModel\b|<mxCell\b/i.test(t)) return parseDrawio(t, catalog);
    throw new ImportError('الملف XML بس مش draw.io. المدعوم: Mermaid وdraw.io (.drawio) وExcalidraw (.excalidraw).');
  }
  if ([...t.slice(0, 200)].some((c) => c.charCodeAt(0) < 9)) throw new ImportError('الملف ده مش نص (binary). المدعوم: Mermaid وdraw.io (.drawio) وExcalidraw (.excalidraw).');
  return parseMermaid(t, catalog);
}
