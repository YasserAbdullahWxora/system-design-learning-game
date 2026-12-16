/*
 * One arrow's connection as the board shows it (Real tool, R2). Pure: no React, no DOM.
 *
 * An arrow stores only what the student chose. With no choice it follows the rule for its two components
 * (core/edgeRules.ts): known pairs are auto (faded label), service ↔ service / 3rd party are a design decision that
 * starts as `HTTP API · sync`. The student can pick for a decision, override an auto one («غيّرها برضه»), or reset.
 */
import { ALL_COMP } from './data.ts';
import { EDGE_KINDS, optionsFor, ruleFor, type EdgeKind, type EdgeOption, type EdgeRule } from './edgeRules.ts';
import type { ComponentCatalog, EdgeTraffic } from './types.ts';

/** An arrow on the board. `kind` / `protocol` are kept only with `auto: false` (the student chose).
 *  `bend` = how far the student dragged the arrow's middle piece (px, drawing only). */
export interface EdgeLike {
  from: string; to: string; kind?: EdgeKind; protocol?: string; auto?: boolean; bend?: number;
  fromSide?: EdgeSide; toSide?: EdgeSide;
  /** Where along the picked side (0..1, from its left / top end) the arrow's end sits. */
  fromAt?: number; toAt?: number;
  /** C2: what the arrow carries (missing = everything). */
  carries?: EdgeTraffic;
}
/** What an arrow can carry (C2), and how the board says it. */
export const EDGE_TRAFFIC: readonly EdgeTraffic[] = ['all', 'read', 'write', 'upload', 'async'];
export const EDGE_TRAFFIC_LABEL: Readonly<Record<EdgeTraffic, string>> = { all: 'كل الطلبات', read: 'قراءة', write: 'كتابة', upload: 'رفع', async: 'async بس' };
/** A saved `carries` that narrows the arrow: one of the kinds, other than the default `all`. */
export const isNarrow = (v: unknown): v is Exclude<EdgeTraffic, 'all'> => v !== 'all' && EDGE_TRAFFIC.includes(v as EdgeTraffic);
/** The arrow with what it carries set (`all` drops the field, so an untouched board saves exactly as before). */
export function setCarries<E extends EdgeLike>(e: E, c: EdgeTraffic): E {
  const out = { ...e };
  if (isNarrow(c)) out.carries = c;
  else delete out.carries;
  return out;
}
/** A card's side (left, right, top, bottom): where an arrow leaves or arrives when the student picked it. */
export type EdgeSide = 'l' | 'r' | 't' | 'b';
export const EDGE_SIDES: readonly EdgeSide[] = ['l', 'r', 't', 'b'];
const isSide = (v: unknown): v is EdgeSide => EDGE_SIDES.includes(v as EdgeSide);
/** A spot along a side: a number from 0 to 1. */
export const isSideAt = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1;

export interface EdgeChoice { kind: EdgeKind; protocol: string }

export interface EdgeInfo extends EdgeRule {
  /** The pair is a design decision (service ↔ service, service ↔ 3rd party): the student should pick. */
  decision: boolean;
  /** The student picked something different from the rule (only meaningful on non-decision pairs). */
  overridden: boolean;
  /** What the rule says for this pair. */
  rule: EdgeRule;
  /** The label on the arrow: `Enqueue` when auto, `HTTP API · sync` when chosen or a decision, empty when obvious
   *  (an auto SQL / Cache arrow: the protocol is still kept, the board just shows no word). */
  label: string;
  /** What makes sense for this pair, best first (core/edgeRules.ts optionsFor): no Event to a replica. */
  options: EdgeOption[];
}

const chosen = (e: EdgeLike): e is EdgeLike & EdgeChoice =>
  e.auto === false && !!e.kind && EDGE_KINDS.includes(e.kind) && !!e.protocol;

/** T-086: an arrow's direction in words. An arrow glyph (← / →) reads backwards for half the readers of an RTL page. */
export const EDGE_SENDS = 'يبعت لـ';
/** «Worker يبعت لـ Object Storage». Each name sits in a bidi isolate (FSI…PDI), so a Latin, Arabic or custom name
 *  never drags the words around it in a plain-text place (a toast); JSX wraps the names in <bdi> instead. */
export const edgeSentence = (from: string, to: string) => `\u2068${from}\u2069 ${EDGE_SENDS} \u2068${to}\u2069`;
/** What the board says when an arrow is added: «اتوصّل: App Server يبعت لـ Read Replica (SQL)». */
export const connectedToast = (from: string, to: string, protocol: string) => `اتوصّل: ${edgeSentence(from, to)} (${protocol})`;
export const labelOf = (r: { kind: EdgeKind; protocol: string; auto: boolean }) => (r.auto ? r.protocol : `${r.protocol} · ${r.kind}`);

/** The arrow's connection: the student's choice if there is one, else the rule for its two component types. */
export function edgeInfo(e: EdgeLike, fromType: string, toType: string, comp: ComponentCatalog = ALL_COMP): EdgeInfo {
  const rule = ruleFor(fromType, toType, comp);
  const decision = !rule.auto;
  const r: EdgeRule = chosen(e) ? { kind: e.kind, protocol: e.protocol, auto: false } : rule;
  const overridden = !decision && chosen(e) && (e.kind !== rule.kind || e.protocol !== rule.protocol);
  const options = optionsFor(fromType, toType, comp);
  return { ...r, decision, overridden, rule, label: r.auto && rule.quiet ? '' : labelOf(r), options };
}

/** What the inspector offers: only what makes sense for the pair, plus the arrow's current choice if it is not one. */
export function choicesFor(info: EdgeInfo): EdgeOption[] {
  const list = [...info.options];
  if (!list.some((x) => x.kind === info.kind && x.protocol === info.protocol)) list.push({ kind: info.kind, protocol: info.protocol, hint: '' });
  return list;
}

/** The arrow for a new connection with the option picked in the connect picker: the rule's own pick stays auto. */
export function edgeWithChoice<E extends EdgeLike>(e: E, c: EdgeChoice, fromType: string, toType: string, comp: ComponentCatalog = ALL_COMP): E {
  const rule = ruleFor(fromType, toType, comp);
  return rule.auto && rule.kind === c.kind && rule.protocol === c.protocol ? resetEdge(e) : chooseEdge(e, c);
}

/** The arrow with the student's choice saved. */
export function chooseEdge<E extends EdgeLike>(e: E, c: EdgeChoice): E {
  return { ...e, kind: c.kind, protocol: c.protocol, auto: false };
}

/** The arrow back to what the rule says (the choice is dropped). */
export function resetEdge<E extends EdgeLike>(e: E): E {
  const out = { ...e };
  delete out.kind;
  delete out.protocol;
  delete out.auto;
  return out;
}

/** A saved bend: a finite number other than 0 (0 = the arrow sits where the board puts it). */
const bendOf = (e: EdgeLike) => ({
  ...(isNarrow(e.carries) ? { carries: e.carries } : {}),
  ...(typeof e.bend === 'number' && Number.isFinite(e.bend) && e.bend !== 0 ? { bend: e.bend } : {}),
  ...(isSide(e.fromSide) ? { fromSide: e.fromSide, ...(isSideAt(e.fromAt) ? { fromAt: e.fromAt } : {}) } : {}),
  ...(isSide(e.toSide) ? { toSide: e.toSide, ...(isSideAt(e.toAt) ? { toAt: e.toAt } : {}) } : {}),
});

/** Only the fields worth saving: from/to, plus kind/protocol/auto when the student chose, plus its shape (bend, sides) if set. */
export function edgeToSave(e: EdgeLike): EdgeLike {
  return chosen(e)
    ? { from: e.from, to: e.to, kind: e.kind, protocol: e.protocol, auto: false, ...bendOf(e) }
    : { from: e.from, to: e.to, ...bendOf(e) };
}
