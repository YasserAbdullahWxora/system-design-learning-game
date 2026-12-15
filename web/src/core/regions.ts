/*
 * C20: latency between regions. A call from a component in one region to a component in another pays the distance
 * (round trip, ms): us-east ← Europe 80ms, us-east ← Asia 180ms. Inside a region, or when a card has no region, it is free.
 * Pure: no React, no DOM.
 */
import type { Graph } from './types.ts';

export interface RegionDef { id: string; label: string }
export const REGIONS: readonly RegionDef[] = [
  { id: 'us-east', label: 'us-east (أمريكا)' },
  { id: 'eu-west', label: 'eu-west (أوروبا)' },
  { id: 'asia', label: 'asia (آسيا)' },
];
/** The picker's «other» entry: the region is a free text that is not in REGIONS. */
export const OTHER_REGION = '__other';
/** What the region picker shows for a saved region string (the string itself is never changed). */
export function regionChoice(region?: string | null): { select: string; custom: string } {
  if (!region) return { select: '', custom: '' };
  return REGIONS.some((r) => r.id === region) ? { select: region, custom: '' } : { select: OTHER_REGION, custom: region };
}
/** Round-trip time between two known regions (ms). */
const RTT: Record<string, number> = { 'eu-west|us-east': 80, 'asia|us-east': 180, 'asia|eu-west': 220 };
/** A region the table does not know (a name the student typed) is this far from every other one. */
export const UNKNOWN_RTT = 100;

/** Round-trip ms between two regions: 0 when either is missing or they are the same. */
export function regionRtt(a?: string, b?: string): number {
  if (!a || !b || a === b) return 0;
  return RTT[[a, b].sort().join('|')] ?? UNKNOWN_RTT;
}

export interface CrossHop { from: string; to: string; ms: number }
/** The arrows of the design that cross regions, with what each costs (the user is not counted: its distance is «بعيد»). */
export function crossRegionHops(G: Graph): CrossHop[] {
  const byId = new Map(G.nodes.map((n) => [n.id, n]));
  const out: CrossHop[] = [];
  for (const e of G.edges) {
    const a = byId.get(e.from), b = byId.get(e.to);
    if (!a || !b || a.visualOnly || b.visualOnly || a.type === 'client') continue;
    const ms = regionRtt(a.region, b.region);
    if (ms > 0) out.push({ from: a.id, to: b.id, ms });
  }
  return out;
}
