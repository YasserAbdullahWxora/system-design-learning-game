/*
 * Per-node config (C3): how many copies of a component run (`instances`), what one copy handles (`capacity`) and,
 * for a CDN / Cache, how much it answers itself (`hitRate`). These fields are saved with the board, so a board
 * saved before C3 (without them) must open exactly as it was: `migrateDesign` fills nothing in and drops anything
 * that is not a sane number, so the engine's defaults (1 instance, the catalog's capacity, the default hit rate) apply.
 * Pure: no React, no DOM.
 */
import { ALL_COMP } from './data.ts';
import { isNarrow } from './edges.ts';
import type { Autoscale, CacheMode, ComponentCatalog, GraphEdge, GraphNode } from './types.ts';

/** Version of the saved board's shape: 2 = nodes may carry instances / capacity / hitRate, arrows may carry `carries`. */
export const DESIGN_VERSION = 2;
export const MAX_INSTANCES = 99;
export const MAX_RETRIES = 5;

export interface NodeConfig { instances?: number; capacity?: number; hitRate?: number; autoscale?: Autoscale; retries?: number; timeoutMs?: number; rateLimit?: number; breaker?: boolean; region?: string; cacheMode?: CacheMode }
const KEYS = ['instances', 'capacity', 'hitRate', 'autoscale', 'retries', 'timeoutMs', 'rateLimit', 'breaker', 'region', 'cacheMode'] as const;
export const DEFAULT_AUTOSCALE: Autoscale = { min: 1, max: 10, target: 0.6, warmup: 60 };

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** The fields of a node's config that are worth saving: a whole number of instances above 1, a capacity above 0, a hit rate in 0..1. */
export function cleanConfig(c: Partial<Record<keyof NodeConfig, unknown>>): NodeConfig {
  const out: NodeConfig = {};
  const i = num(c.instances);
  if (i != null && Math.floor(i) > 1) out.instances = Math.min(MAX_INSTANCES, Math.floor(i));
  const cap = num(c.capacity);
  if (cap != null && cap > 0) out.capacity = Math.round(cap * 100) / 100;
  const h = num(c.hitRate);
  if (h != null && h >= 0 && h <= 1) out.hitRate = Math.round(h * 1000) / 1000;
  const r = num(c.retries);
  if (r != null && Math.floor(r) >= 1) out.retries = Math.min(MAX_RETRIES, Math.floor(r));
  const t = num(c.timeoutMs);
  if (t != null && t > 0) out.timeoutMs = Math.min(600000, Math.round(t));
  const rl = num(c.rateLimit);
  if (rl != null && rl > 0) out.rateLimit = Math.round(rl * 100) / 100;
  if (c.breaker === true) out.breaker = true;
  if (c.cacheMode === 'through' || c.cacheMode === 'behind') out.cacheMode = c.cacheMode;
  if (typeof c.region === 'string' && /^[\w.-]{1,24}$/.test(c.region)) out.region = c.region;
  const a = c.autoscale as Partial<Record<keyof Autoscale, unknown>> | null | undefined;
  if (a && typeof a === 'object') {
    const min = num(a.min), max = num(a.max), target = num(a.target), warmup = num(a.warmup);
    if (min != null && min >= 1 && max != null) {
      const mn = Math.min(MAX_INSTANCES, Math.floor(min));
      out.autoscale = {
        min: mn, max: Math.max(mn, Math.min(MAX_INSTANCES, Math.floor(max))),
        target: Math.round(Math.min(0.95, Math.max(0.2, target ?? DEFAULT_AUTOSCALE.target)) * 100) / 100,
        warmup: Math.round(Math.min(3600, Math.max(0, warmup ?? DEFAULT_AUTOSCALE.warmup))),
      };
    }
  }
  return out;
}

/** The node with its config replaced by `patch` (a field set to null / undefined goes back to its default). */
export function withConfig<N extends GraphNode>(n: N, patch: { [K in keyof NodeConfig]?: NodeConfig[K] | null }): N {
  const merged: Partial<Record<keyof NodeConfig, unknown>> = { instances: n.instances, capacity: n.capacity, hitRate: n.hitRate, autoscale: n.autoscale, retries: n.retries, timeoutMs: n.timeoutMs, rateLimit: n.rateLimit, breaker: n.breaker, region: n.region, cacheMode: n.cacheMode, ...patch };
  const out = { ...n };
  KEYS.forEach((k) => delete out[k]);
  return Object.assign(out, cleanConfig(merged));
}

/** Does this component have a hit rate (a CDN or a Cache, or a custom one that behaves like one)? */
export function hasHitRate(type: string, comp: ComponentCatalog = ALL_COMP): boolean {
  const t = comp[type]?.base || type;
  return t === 'cdn' || t === 'cache';
}

/** Is the card a place with a capacity to set (not the user, not a Scheduler: they have none)? */
export function hasCapacity(type: string, comp: ComponentCatalog = ALL_COMP): boolean {
  const c = comp[type];
  return !!c && Number.isFinite(c.cap);
}

/** The catalog's capacity of one instance. */
export const defaultCapacity = (type: string, comp: ComponentCatalog = ALL_COMP): number => comp[type]?.cap ?? 0;

/** The fields a node saves: only the ones that differ from the defaults, so an untouched node saves exactly as before. */
export const configToSave = (n: NodeConfig): NodeConfig => cleanConfig(n);

/** Bring a saved design up to the current shape (see the top of the file). Pure: returns new arrays, never touches the input. */
export function migrateDesign<D extends { nodes: GraphNode[]; edges: GraphEdge[] }>(d: D): D {
  const nodes = d.nodes.map((n) => {
    const out = { ...n };
    KEYS.forEach((k) => delete out[k]);
    return Object.assign(out, cleanConfig(n));
  });
  const edges = d.edges.map((e) => {
    const out = { ...e };
    if (!isNarrow(e.carries)) delete out.carries;
    return out;
  });
  return { ...d, nodes, edges };
}
