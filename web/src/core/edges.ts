/*
 * One arrow's connection as the board shows it (Real tool, R2). Pure: no React, no DOM.
 *
 * An arrow stores only what the student chose. With no choice it follows the rule for its two components
 * (core/edgeRules.ts): known pairs are auto (faded label), service ↔ service / 3rd party are a design decision that
 * starts as `HTTP API · sync`. The student can pick for a decision, override an auto one («غيّرها برضه»), or reset.
 */
import { BUILTIN_COMP } from './data.ts';
import { DECISION_PROTOCOLS, EDGE_KINDS, ruleFor, type EdgeKind, type EdgeRule } from './edgeRules.ts';
import type { ComponentCatalog } from './types.ts';

/** An arrow on the board. `kind` / `protocol` are kept only with `auto: false` (the student chose). */
export interface EdgeLike { from: string; to: string; kind?: EdgeKind; protocol?: string; auto?: boolean }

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
}

const chosen = (e: EdgeLike): e is EdgeLike & EdgeChoice =>
  e.auto === false && !!e.kind && EDGE_KINDS.includes(e.kind) && !!e.protocol;

export const labelOf = (r: { kind: EdgeKind; protocol: string; auto: boolean }) => (r.auto ? r.protocol : `${r.protocol} · ${r.kind}`);

/** The arrow's connection: the student's choice if there is one, else the rule for its two component types. */
export function edgeInfo(e: EdgeLike, fromType: string, toType: string, comp: ComponentCatalog = BUILTIN_COMP): EdgeInfo {
  const rule = ruleFor(fromType, toType, comp);
  const decision = !rule.auto;
  const r: EdgeRule = chosen(e) ? { kind: e.kind, protocol: e.protocol, auto: false } : rule;
  const overridden = !decision && chosen(e) && (e.kind !== rule.kind || e.protocol !== rule.protocol);
  return { ...r, decision, overridden, rule, label: r.auto && rule.quiet ? '' : labelOf(r) };
}

/** What the inspector offers: the decision protocols, plus (for an auto pair) what the rule says, first. */
export function choicesFor(info: EdgeInfo): EdgeChoice[] {
  const list: EdgeChoice[] = info.decision ? [] : [{ kind: info.rule.kind, protocol: info.rule.protocol }];
  for (const c of DECISION_PROTOCOLS) if (!list.some((x) => x.kind === c.kind && x.protocol === c.protocol)) list.push({ ...c });
  return list;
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

/** Only the fields worth saving: from/to, plus kind/protocol/auto when the student chose. */
export function edgeToSave(e: EdgeLike): EdgeLike {
  return chosen(e) ? { from: e.from, to: e.to, kind: e.kind, protocol: e.protocol, auto: false } : { from: e.from, to: e.to };
}
