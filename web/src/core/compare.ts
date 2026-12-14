/*
 * C10: before and after. A run is pinned as a small summary; a later run is compared to it, so a change to the design
 * answers "what did it do?": «+ Cache: latency −60ms، DB −70%، التكلفة +$50». Pure: no React, no DOM.
 */
import { ALL_COMP } from './data.ts';
import type { ComponentCatalog, Evaluation, Graph } from './types.ts';

/** What a pinned run remembers. */
export interface RunSummary {
  /** share of the requests that succeed, 0..1 */
  success: number;
  /** ms */
  latency: number;
  /** ms */
  p95: number;
  spof: number;
  /** work the Database and the Replicas do in total (units per second) */
  dbLoad: number;
  /** USD per month, as the caller prices it */
  cost: number;
  /** how many of each component type the design has (the user not counted) */
  counts: Record<string, number>;
}

/** The numbers worth comparing, off one evaluation of the design. `cost` is priced by the caller (monthly USD). */
export function summarizeRun(G: Graph, m: Evaluation, cost: number): RunSummary {
  const counts: Record<string, number> = {};
  G.nodes.forEach((n) => { if (n.type !== 'client') counts[n.type] = (counts[n.type] || 0) + 1; });
  const dbLoad = G.nodes.filter((n) => n.type === 'db' || n.type === 'replica').reduce((s, n) => s + (m.base.units[n.id] || 0), 0);
  return { success: m.base.success, latency: m.base.latency, p95: m.base.p95, spof: m.spof, dbLoad, cost, counts };
}

export interface Delta {
  key: 'success' | 'latency' | 'p95' | 'db' | 'spof' | 'cost';
  /** «latency −60ms» */
  text: string;
  /** better / worse for the design (a higher cost is worse) */
  tone: 'good' | 'bad';
}

export interface Comparison {
  /** What changed in the design: «+ Cache»، «− CDN»، or a plain sentence when only wires or settings changed. */
  change: string;
  /** Only the numbers that moved. */
  deltas: Delta[];
  /** The whole sentence: «+ Cache: latency −60ms، DB −70%». */
  line: string;
}

const MINUS = '−';
const signed = (v: number, unit: string, d = 0) => {
  const r = Math.abs(v).toFixed(d);
  return (v < 0 ? MINUS : '+') + (unit === '$' ? '$' + r : r + unit);
};

/** The parts that came and went between two designs, as «+ Cache  − CDN». */
export function changeOf(before: Record<string, number>, after: Record<string, number>, comp: ComponentCatalog = ALL_COMP): string {
  const out: string[] = [];
  for (const t of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const d = (after[t] || 0) - (before[t] || 0);
    const name = (comp[t]?.label || t).replace(/\s*\(.*\)$/, ''); // «Cache (Redis)» → «Cache»
    if (d > 0) out.push('+ ' + (d > 1 ? d + ' ' : '') + name);
    else if (d < 0) out.push(MINUS + ' ' + (d < -1 ? -d + ' ' : '') + name);
  }
  return out.join('  ');
}

/** What the later run did to the numbers of the pinned one. Only what moved is listed. */
export function compareRuns(before: RunSummary, after: RunSummary, comp: ComponentCatalog = ALL_COMP): Comparison {
  const deltas: Delta[] = [];
  const num = (v: number) => Number.isFinite(v) && v < 9000;
  const dSucc = (after.success - before.success) * 100;
  if (Math.abs(dSucc) >= 1) deltas.push({ key: 'success', text: 'نجاح الطلبات ' + signed(dSucc, '%'), tone: dSucc > 0 ? 'good' : 'bad' });
  for (const k of ['latency', 'p95'] as const) {
    if (!num(before[k]) || !num(after[k])) continue;
    const d = after[k] - before[k];
    if (Math.abs(d) >= 1) deltas.push({ key: k, text: (k === 'p95' ? 'p95 ' : 'latency ') + signed(d, 'ms'), tone: d < 0 ? 'good' : 'bad' });
  }
  if (before.dbLoad > 0) {
    const d = ((after.dbLoad - before.dbLoad) / before.dbLoad) * 100;
    if (Math.abs(d) >= 1) deltas.push({ key: 'db', text: 'DB ' + signed(d, '%'), tone: d < 0 ? 'good' : 'bad' });
  }
  if (after.spof !== before.spof) deltas.push({ key: 'spof', text: 'SPOF ' + signed(after.spof - before.spof, ''), tone: after.spof < before.spof ? 'good' : 'bad' });
  const dCost = after.cost - before.cost;
  if (Math.abs(dCost) >= 1) deltas.push({ key: 'cost', text: 'التكلفة ' + signed(dCost, '$'), tone: dCost < 0 ? 'good' : 'bad' });
  const change = changeOf(before.counts, after.counts, comp) || 'تعديل في الوصلات أو الإعدادات';
  return { change, deltas, line: change + ': ' + (deltas.length ? deltas.map((d) => d.text).join('، ') : 'مفيش فرق في الأرقام') };
}
