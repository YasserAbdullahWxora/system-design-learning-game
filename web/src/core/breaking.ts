/*
 * C11: the breaking point: how far the load can grow before the design stops working, and who falls first.
 * «بيستحمل لحد ×3.4، وأول واحد بيقع الـ App Server». Pure: no React, no DOM.
 */
import { ALL_COMP } from './data.ts';
import { analyze, simGraph } from './engine.ts';
import type { ComponentCatalog, Graph } from './types.ts';

/** Success under this means the design fails. */
export const BREAK_SUCCESS = 0.95;
/** The search stops here: past it the design is called unbreakable. */
export const BREAK_CAP = 1000;

export interface Breaking {
  /** How many times the load can grow while success stays at 95% or more (×1 = today's load). Below 1: it already fails. */
  factor: number;
  /** The component that falls first (it is the busiest one just past the breaking point), or null when nothing is to blame. */
  first: string | null;
  /** The design never gets above 95% whatever the load (a missing Worker, a wire that leads nowhere): the load is not the problem. */
  broken: boolean;
  /** It still holds at BREAK_CAP: the load does not break it. */
  unbreakable: boolean;
}

/** `G.traffic` is the load that counts as ×1. Search is on a log scale, so ×0.01 .. ×1000 cost about 40 analyses. */
export function breakingPoint(G: Graph, comp: ComponentCatalog = ALL_COMP): Breaking {
  G = simGraph(G);
  const holds = (k: number) => analyze(G, { mult: k }, comp).success >= BREAK_SUCCESS;
  const LOW = 0.01;
  if (!holds(LOW)) return { factor: 0, first: null, broken: true, unbreakable: false };
  if (holds(BREAK_CAP)) return { factor: BREAK_CAP, first: null, broken: false, unbreakable: true };
  let lo = LOW;
  let hi = BREAK_CAP;
  for (let i = 0; i < 40; i++) {
    const mid = Math.sqrt(lo * hi);
    if (holds(mid)) lo = mid; else hi = mid;
  }
  // just past the limit, the one that is fullest is the one that gave in
  const past = analyze(G, { mult: hi * 1.05 }, comp);
  return { factor: lo, first: past.bottleneck, broken: false, unbreakable: false };
}

/** ×3.4, ×12, ×0.6: one decimal under ten, whole above. */
export const fmtFactor = (k: number): string => '×' + (k < 10 ? (Math.round(k * 10) / 10).toString() : Math.round(k).toString());
