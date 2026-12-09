/*
 * What a component's card says while the design is analyzed: requests per second, how full it is, and its state.
 * Pure: reads the engine's Analysis, no React, no DOM.
 */
import type { Analysis } from './types.ts';

/** idle = nothing reaches it; ok / busy / over by how full it is; dead = taken down by Chaos. */
export type LiveState = 'idle' | 'ok' | 'busy' | 'over' | 'dead';

export interface NodeLive {
  /** Requests per second reaching it (for the user: the requests it sends). */
  rps: number;
  /** How full it is, in percent (can pass 100). The user has none. */
  pct: number;
  state: LiveState;
}

/** Above this it is getting full (accent), above OVER it chokes (red). Same thresholds as the util bar. */
export const BUSY_AT = 0.75;
export const OVER_AT = 1.02;

/** The live numbers of one component, or null when there is no analysis yet. */
export function nodeLive(an: Pick<Analysis, 'util' | 'load'> & { dead?: Set<string> } | null | undefined, id: string, isClient = false): NodeLive | null {
  if (!an) return null;
  const load = an.load[id];
  const rps = load ? Math.round(load.static + load.read + load.write + load.upload) : 0;
  if (an.dead?.has(id)) return { rps: 0, pct: 0, state: 'dead' };
  if (isClient) return { rps, pct: 0, state: rps > 0 ? 'ok' : 'idle' };
  const u = an.util[id] || 0;
  const pct = Math.round(u * 100);
  if (rps <= 0 && u <= 0) return { rps: 0, pct: 0, state: 'idle' };
  return { rps, pct, state: u > OVER_AT ? 'over' : u > BUSY_AT ? 'busy' : 'ok' };
}

/** 950 → "950", 1234 → "1.2K", 25000 → "25K". */
export function formatRps(n: number): string {
  if (n < 1000) return String(Math.round(n));
  const k = n / 1000;
  return (k < 10 ? Math.round(k * 10) / 10 : Math.round(k)) + 'K';
}

/** The small line under the name: "490 req/s · 62%", "490 req/s طالعين" for the user, or why it shows nothing. */
export function liveLine(l: NodeLive, isClient = false): string {
  if (l.state === 'dead') return 'واقع';
  if (l.state === 'idle') return 'مفيش طلبات';
  return isClient ? `${formatRps(l.rps)} req/s طالعين` : `${formatRps(l.rps)} req/s · ${l.pct}%`;
}
