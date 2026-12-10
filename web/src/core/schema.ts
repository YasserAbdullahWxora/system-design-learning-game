/*
 * Design schema v1 (Real tool, R1): the one shape a design has in a file, in an export and (from R5) in storage.
 * Pure: no React, no DOM, no storage. The UI hands in the board and gets back a board.
 *
 *   fromBoard(board)  the board as it is now → a Design (every arrow gets its kind from edgeRules)
 *   toBoard(design)   a Design → what the board opens
 *   migrate(raw)      an old save ({ nodes, edges, stickies }) or a v1 design → a v1 Design
 *   validate(raw)     the problems in a v1 design, in Arabic ([] = fine)
 *   toJSON / fromJSON the file
 */
import { ALL_COMP, CATS, basesOf } from './data.ts';
import { EDGE_KINDS, type EdgeKind } from './edgeRules.ts';
import { EDGE_SIDES, edgeInfo, isSideAt, type EdgeSide } from './edges.ts';
import type { ComponentCatalog, CustomComponent } from './types.ts';

export const DESIGN_SCHEMA = 'sd-design';
export const DESIGN_VERSION = 1;

export interface DesignNode {
  id: string;
  type: string;
  x: number;
  y: number;
  label?: string;
  /** The card's size when it was resized on the board (missing = the default card, NODE_SIZE). */
  w?: number;
  h?: number;
  /** Drawn on the board but left out of the simulation (R4). */
  visualOnly?: boolean;
}

export interface DesignEdge {
  from: string;
  to: string;
  kind: EdgeKind;
  protocol: string;
  /** true = the system picked kind and protocol; false = the student did. */
  auto: boolean;
  /** How far the arrow's middle piece was dragged from where the board puts it (px, drawing only). */
  bend?: number;
  /** The card side the arrow leaves from / arrives at, when the student picked one (drawing only). */
  fromSide?: EdgeSide;
  toSide?: EdgeSide;
  /** Where along that side the end sits (0..1, from its left / top end). */
  fromAt?: number;
  toAt?: number;
}

/** A box around nodes that says who owns them ("Order Service"). */
export interface DesignFrame { id: string; x: number; y: number; w: number; h: number; text: string }
/** A text note on the board. */
export interface DesignNote { id: string; x: number; y: number; text: string }

export interface Design {
  schema: typeof DESIGN_SCHEMA;
  version: typeof DESIGN_VERSION;
  name?: string;
  nodes: DesignNode[];
  edges: DesignEdge[];
  frames: DesignFrame[];
  notes: DesignNote[];
  /** The custom components the design uses, so it opens on another machine too. */
  custom: CustomComponent[];
}

/** The board's shape, as the Playground keeps it and as `sd2:playground` saved it. */
export interface BoardLike {
  nodes: { id: string; type: string; x?: number; y?: number; w?: number; h?: number; label?: string; visualOnly?: boolean }[];
  edges: { from: string; to: string; kind?: EdgeKind; protocol?: string; auto?: boolean; bend?: number; fromSide?: EdgeSide; toSide?: EdgeSide; fromAt?: number; toAt?: number }[];
  stickies?: { id: string; kind?: 'rect'; x: number; y: number; w?: number; h?: number; text: string }[];
}

export type Parsed = { ok: true; design: Design } | { ok: false, errors: string[] };

/* ---------- small checks ---------- */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isId = (v: unknown): v is string => isStr(v) && v.length > 0;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const num = (v: unknown, d = 0) => (isNum(v) ? v : d);

/* ---------- board ↔ design ---------- */

/** Fill in an arrow's kind: a saved choice stays, everything else follows the rule (core/edges.ts decides). */
function edgeOf(e: BoardLike['edges'][number], types: Map<string, string>, comp: ComponentCatalog): DesignEdge {
  const i = edgeInfo(e, types.get(e.from) || '', types.get(e.to) || '', comp);
  const out: DesignEdge = { from: e.from, to: e.to, kind: i.kind, protocol: i.protocol, auto: i.auto };
  if (isNum(e.bend) && e.bend !== 0) out.bend = e.bend;
  if (EDGE_SIDES.includes(e.fromSide as EdgeSide)) {
    out.fromSide = e.fromSide;
    if (isSideAt(e.fromAt)) out.fromAt = e.fromAt;
  }
  if (EDGE_SIDES.includes(e.toSide as EdgeSide)) {
    out.toSide = e.toSide;
    if (isSideAt(e.toAt)) out.toAt = e.toAt;
  }
  return out;
}

/**
 * The board → a Design. Arrows to missing nodes, repeated arrows and arrows to self are dropped.
 * `custom` = every saved custom component; only the ones the design uses go in.
 */
export function fromBoard(board: BoardLike, comp: ComponentCatalog = ALL_COMP, custom: CustomComponent[] = [], name?: string): Design {
  const nodes: DesignNode[] = [];
  const types = new Map<string, string>();
  for (const n of board.nodes || []) {
    if (!isId(n.id) || !isId(n.type) || types.has(n.id)) continue;
    types.set(n.id, n.type);
    const node: DesignNode = { id: n.id, type: n.type, x: num(n.x), y: num(n.y) };
    if (n.label) node.label = n.label;
    if (n.w && n.w > 0) node.w = num(n.w);
    if (n.h && n.h > 0) node.h = num(n.h);
    if (n.visualOnly) node.visualOnly = true;
    nodes.push(node);
  }
  const seen = new Set<string>();
  const edges: DesignEdge[] = [];
  for (const e of board.edges || []) {
    const key = e.from + '→' + e.to;
    if (!types.has(e.from) || !types.has(e.to) || e.from === e.to || seen.has(key)) continue;
    seen.add(key);
    edges.push(edgeOf(e, types, comp));
  }
  const frames: DesignFrame[] = [];
  const notes: DesignNote[] = [];
  for (const t of board.stickies || []) {
    if (t.kind === 'rect') frames.push({ id: t.id, x: num(t.x), y: num(t.y), w: num(t.w), h: num(t.h), text: t.text || '' });
    else notes.push({ id: t.id, x: num(t.x), y: num(t.y), text: t.text || '' });
  }
  const used = new Set(nodes.map((n) => n.type));
  const design: Design = {
    schema: DESIGN_SCHEMA,
    version: DESIGN_VERSION,
    nodes,
    edges,
    frames,
    notes,
    custom: custom.filter((c) => c.id && used.has(c.id)).map((c) => ({ ...c })),
  };
  if (name) design.name = name;
  return design;
}

/** A Design → what the board opens (frames and notes go back to the board's stickies). */
export function toBoard(d: Design) {
  return {
    nodes: d.nodes.map((n) => ({ ...n })),
    edges: d.edges.map((e) => ({ ...e })),
    stickies: [
      ...d.frames.map((f) => ({ id: f.id, kind: 'rect' as const, x: f.x, y: f.y, w: f.w, h: f.h, text: f.text })),
      ...d.notes.map((t) => ({ id: t.id, x: t.x, y: t.y, text: t.text })),
    ],
  };
}

/** True when `raw` says it is a design file (any version). */
export const isDesignFile = (raw: unknown): raw is Obj => isObj(raw) && raw.schema === DESIGN_SCHEMA;

/**
 * Any saved design → v1. An old save ({ nodes, edges, stickies }, the `sd2:playground` shape) is converted:
 * every arrow gets its kind. A v1 design comes back as is (run `validate` on it). Returns null for anything else.
 */
export function migrate(raw: unknown, comp: ComponentCatalog = ALL_COMP, custom: CustomComponent[] = []): Design | null {
  if (isDesignFile(raw)) return raw.version === DESIGN_VERSION ? (raw as unknown as Design) : null;
  if (!isObj(raw) || !Array.isArray(raw.nodes)) return null;
  const board: BoardLike = {
    nodes: (raw.nodes as unknown[]).filter(isObj) as BoardLike['nodes'],
    edges: Array.isArray(raw.edges) ? ((raw.edges as unknown[]).filter(isObj) as BoardLike['edges']) : [],
    stickies: Array.isArray(raw.stickies) ? ((raw.stickies as unknown[]).filter(isObj) as BoardLike['stickies']) : [],
  };
  return fromBoard(board, comp, custom);
}

/* ---------- validation ---------- */

/** The problems in a v1 design, in Arabic. `comp` = the components this machine knows (custom ones in the file count too). */
export function validate(raw: unknown, comp: ComponentCatalog = ALL_COMP): string[] {
  const errs: string[] = [];
  if (!isDesignFile(raw)) return ['ده مش ملف design.'];
  if (raw.version !== DESIGN_VERSION) {
    return [isNum(raw.version) && raw.version > DESIGN_VERSION ? 'الملف ده من نسخة أحدث من الأداة.' : 'نسخة الملف مش معروفة.'];
  }
  for (const k of ['nodes', 'edges', 'frames', 'notes', 'custom']) if (!Array.isArray(raw[k])) errs.push(`الملف ناقصه "${k}".`);
  if (errs.length) return errs;
  if (raw.name !== undefined && !isStr(raw.name)) errs.push('اسم الـ design لازم يبقى كلام.');

  // custom components first: the nodes may use them
  const known = new Set(Object.keys(comp));
  (raw.custom as unknown[]).forEach((c, i) => {
    const ok = isObj(c) && isId(c.id) && isId(c.label) && isNum(c.cap) && c.cap >= 0 && isNum(c.cost) && c.cost >= 0
      && isStr(c.base) && CATS.some((k) => k.id === c.catId && (basesOf(k) as string[]).includes(c.base as string));
    if (ok) known.add(c.id as string);
    else errs.push(`الـ custom component رقم ${i + 1} ناقص أو غلط.`);
  });

  const ids = new Set<string>();
  (raw.nodes as unknown[]).forEach((n, i) => {
    if (!isObj(n) || !isId(n.id) || !isId(n.type) || !isNum(n.x) || !isNum(n.y)) return errs.push(`الـ node رقم ${i + 1} ناقص أو غلط.`);
    if (ids.has(n.id)) errs.push(`الـ node "${n.id}" متكرر.`);
    ids.add(n.id);
    if (!known.has(n.type)) errs.push(`الـ component "${n.type}" مش معروف.`);
    if (n.label !== undefined && !isStr(n.label)) errs.push(`اسم الـ node "${n.id}" لازم يبقى كلام.`);
    for (const k of ['w', 'h'] as const) if (n[k] !== undefined && !(isNum(n[k]) && (n[k] as number) > 0)) errs.push(`مقاس الـ node "${n.id}" لازم يبقى رقم أكبر من صفر.`);
    if (n.visualOnly !== undefined && typeof n.visualOnly !== 'boolean') errs.push(`"رسم بس" في الـ node "${n.id}" لازم يبقى true أو false.`);
  });

  const pairs = new Set<string>();
  (raw.edges as unknown[]).forEach((e, i) => {
    const at = `الوصلة رقم ${i + 1}`;
    if (!isObj(e) || !isId(e.from) || !isId(e.to)) return errs.push(`${at} ناقصة أو غلط.`);
    if (!ids.has(e.from) || !ids.has(e.to)) errs.push(`${at} رايحة لـ node مش موجود.`);
    if (e.from === e.to) errs.push(`${at} رايحة للـ node نفسه.`);
    const key = e.from + '→' + e.to;
    if (pairs.has(key)) errs.push(`${at} متكررة.`);
    pairs.add(key);
    if (!EDGE_KINDS.includes(e.kind as EdgeKind)) errs.push(`${at}: النوع لازم يبقى sync أو async أو replication.`);
    if (!isId(e.protocol)) errs.push(`${at}: الـ protocol ناقص.`);
    if (typeof e.auto !== 'boolean') errs.push(`${at}: "auto" لازم يبقى true أو false.`);
    if (e.bend !== undefined && !isNum(e.bend)) errs.push(`${at}: "bend" لازم يبقى رقم.`);
    for (const k of ['fromSide', 'toSide'] as const)
      if (e[k] !== undefined && !EDGE_SIDES.includes(e[k] as EdgeSide)) errs.push(`${at}: "${k}" لازم يبقى l أو r أو t أو b.`);
    for (const k of ['fromAt', 'toAt'] as const)
      if (e[k] !== undefined && !isSideAt(e[k])) errs.push(`${at}: "${k}" لازم يبقى رقم من 0 لـ 1.`);
  });

  (raw.frames as unknown[]).forEach((f, i) => {
    if (!isObj(f) || !isId(f.id) || !isNum(f.x) || !isNum(f.y) || !isNum(f.w) || !isNum(f.h) || !isStr(f.text)) errs.push(`الإطار رقم ${i + 1} ناقص أو غلط.`);
  });
  (raw.notes as unknown[]).forEach((t, i) => {
    if (!isObj(t) || !isId(t.id) || !isNum(t.x) || !isNum(t.y) || !isStr(t.text)) errs.push(`الملاحظة رقم ${i + 1} ناقصة أو غلط.`);
  });
  return errs;
}

/* ---------- the file ---------- */

export const toJSON = (d: Design): string => JSON.stringify(d, null, 2);

/**
 * Read a design file. A v1 file must be valid as is; an old save is converted first.
 * `comp` = the components this machine knows, so a file with a component nobody defined is refused.
 */
export function fromJSON(text: string, comp: ComponentCatalog = ALL_COMP): Parsed {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['الملف مش JSON سليم.'] };
  }
  if (isDesignFile(raw)) {
    const errors = validate(raw, comp);
    return errors.length ? { ok: false, errors } : { ok: true, design: raw as unknown as Design };
  }
  const design = migrate(raw, comp);
  if (!design) return { ok: false, errors: ['ده مش ملف design.'] };
  const errors = validate(design, comp);
  return errors.length ? { ok: false, errors } : { ok: true, design };
}

/** The custom components in a design that this machine doesn't have yet (the UI saves them before opening it). */
export function missingCustom(d: Design, comp: ComponentCatalog): CustomComponent[] {
  return d.custom.filter((c) => c.id && !comp[c.id]);
}
