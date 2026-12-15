/*
 * Typed data model for the game's pure logic. Framework-free: no React, no DOM, no globals.
 * Mirrors the shapes the legacy vanilla-JS files (js/data.js, js/engine.js, js/usecases.js) use.
 */

/** Built-in component type ids. Custom components get generated ids (e.g. "xk3j9a2b"). */
export type BuiltinType = 'client' | 'cdn' | 'lb' | 'app' | 'cache' | 'db' | 'replica' | 'queue' | 'worker' | 'storage';
/** The Advanced block (Playground only, R3): each one brings a behavior the basics don't have. */
export type AdvancedType = 'gateway' | 'frontend' | 'search' | 'topic' | 'cron' | 'thirdparty' | 'wsgateway' | 'push';
/** A type the engine knows how to simulate: what a custom component can behave like. */
export type BaseType = BuiltinType | AdvancedType;
export type ComponentType = BaseType | (string & {});

/** Color strip on the board. */
export type ColorCat = 'edge' | 'compute' | 'data' | 'async';

export interface ComponentDef {
  label: string;
  en: string;
  /** Dollars. */
  cost: number;
  /** Person-days to build (custom components have none). */
  days?: number;
  /** Units/sec the component can handle. */
  cap: number;
  icon: string;
  cat: ColorCat;
  fixed?: boolean;
  /** Build level id that unlocks it (null = always available). */
  unlock: string | null;
  desc: string;
  con?: string;
  /** Custom components only: the built-in type it behaves like in the simulation. */
  base?: BaseType;
  catId?: CategoryId;
  custom?: true;
  /** In the Advanced block of the drawer (R3). */
  advanced?: true;
}

export type ComponentCatalog = Record<string, ComponentDef>;

export type CategoryId = 'network' | 'compute' | 'database' | 'cache' | 'messaging' | 'storage';

export interface Category {
  id: CategoryId;
  label: string;
  ar: string;
  cat: ColorCat;
  bases: BuiltinType[];
}

/** A user-defined component as saved in storage under `sd:custom`. */
export interface CustomComponent {
  id?: string;
  label: string;
  catId: CategoryId;
  base: BaseType;
  cap: number;
  cost: number;
  desc?: string;
}

/* ---------- graph ---------- */

export interface GraphNode {
  id: string;
  type: ComponentType;
  x?: number;
  y?: number;
  /** The card's own size on the board when the student resized it (drawing only, the engine ignores it). */
  w?: number;
  h?: number;
  /** «رسم بس» (R4): drawn on the board, left out of the simulation (see simGraph in engine.ts). */
  visualOnly?: boolean;
  /** C3: how many copies of this component run side by side (missing = 1). Capacity and cost multiply by it. */
  instances?: number;
  /** C3: units/sec ONE instance handles, instead of the catalog's `cap` (missing = the catalog's). */
  capacity?: number;
  /** C3: share of requests a CDN / Cache answers itself, 0..1, instead of HIT (missing = the default). */
  hitRate?: number;
  /** C16: the component adds and removes instances by itself with the load (`instances` is then ignored: min..max). */
  autoscale?: Autoscale;
  /** C17: when a call this component makes fails, it tries again up to this many more times (missing = 0). */
  retries?: number;
  /** C17: it gives up on a call that takes longer than this (ms, missing = waits for ever). */
  timeoutMs?: number;
  /** C17 Rate Limiter: requests/sec it lets through; the rest are turned away with a 429 (missing = no limit). */
  rateLimit?: number;
  /** C17 Circuit Breaker: when what it calls fails more than half the time it stops calling (a few probes only), so that one can recover. */
  breaker?: boolean;
  /** C12 / C20: the region it runs in («us-east»، «eu»، «asia»…); a region can go down. */
  region?: string;
  /** C18: how a Cache takes writes: write-through (every write passes through it to the Database), write-behind (it answers the write and hands it to the Database later, batched). Missing = cache-aside (the app writes to the Database, the cache only fills on reads). */
  cacheMode?: CacheMode;
  /** A note attached to the card (D12): drawn next to it, moves with it, is in the exported picture; the engine ignores it. */
  note?: string;
}

/** C18: a Cache's write mode (`aside` is the default and is never saved). */
export type CacheMode = 'aside' | 'through' | 'behind';

/** C16: autoscaling: keep the busiest instance near `target` utilization, between `min` and `max` instances; a new instance serves only after `warmup` seconds. */
export interface Autoscale {
  min: number;
  max: number;
  /** utilization it aims for, 0.2..0.95 */
  target: number;
  /** seconds from asking for an instance to it serving */
  warmup: number;
}

/** C2: what an arrow carries. `all` (the default) = every kind of request; `async` = only work handed on in the background. */
export type EdgeTraffic = 'all' | 'read' | 'write' | 'upload' | 'async';

export interface GraphEdge {
  from: string;
  to: string;
  /** C2: what the arrow carries (missing = all). */
  carries?: EdgeTraffic;
}

export type TrafficType = 'static' | 'read' | 'write' | 'upload';

/** Requests per second, by kind. */
export type Traffic = Record<TrafficType, number>;

export interface Graph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  traffic: Traffic;
  farMs?: number;
}

/* ---------- engine output ---------- */

export interface AnalyzeOptions {
  dead?: Set<string>;
  mult?: number;
  /** The Scheduler runs its whole batch now («شغّل الـ cron دلوقتي»), not its usual trickle. */
  cronBurst?: boolean;
  /** C3: node id → how many of its instances are down (the rest keep serving, with less capacity). */
  lose?: Record<string, number>;
  /** C16: node id → exactly this many instances run (what is running right now), instead of autoscaling to the load. */
  fixed?: Record<string, number>;
  /** C15: how much of its usual hit rate a CDN / Cache has right now (0 = cold, just started or flushed; missing = 1). */
  hitScale?: number;
}

/** A node as the engine sees it: `type` is the behavior (custom → base), `kind` is the real catalog type. */
export interface SimNode extends GraphNode {
  kind: ComponentType;
}

export type FlowAction =
  | { f: number; act: 'fwd'; to: string }
  | { f: number; act: 'fail'; why: string }
  | {
      f: number;
      act: 'finish';
      hit?: 'cdn' | 'cache';
      origin?: boolean;
      /** handed on in the background: a queue gives each message to one of them, a topic (`fanout`) to all */
      async?: string[];
      /** the kind of work handed on (default 'upload', the queue's) */
      asyncType?: TrafficType;
      fanout?: boolean;
      /** the share of the work that is handed on (a write-behind cache batches: not every write reaches the Database) */
      asyncFactor?: number;
    };

export interface TraversalStats {
  units: Record<string, number>;
  load: Record<string, Traffic>;
  total: number;
  okMass: number;
  latMass: number;
  /** C4: [path time by queueing (ms), requests] for every finished path: the p95 is read off it. */
  paths: [number, number][];
  typeTot: Traffic;
  typeOk: Traffic;
  /** C17: for each component with retries / a breaker: [requests that came back ok, requests it sent on] since the call below it. */
  retryQ: Record<string, [number, number]>;
  fails: Record<string, number>;
  /** C9: the same failures by the card they got stuck at: node id → reason → requests per second. */
  failAt: Record<string, Record<string, number>>;
  hits: { cdn: number; cache: number };
  staticAtApp: number;
  uploadViaQueue: number;
  readOffloaded: number;
  edge: Record<string, never>;
}

export interface Analysis {
  success: number;
  latency: number;
  /** C4: the slow tail (95% of the successful requests are faster), by queueing: each hop's time ÷ (1 − utilization). */
  p95: number;
  util: Record<string, number>;
  /** C16: how many instances of each node run in this analysis (autoscaled ones: what the load asks for). */
  instances: Record<string, number>;
  /** C19: for each Queue: messages/sec arriving, messages/sec its Workers can take (those that are up), and who they are. In > drain means a backlog that grows. */
  queues: Record<string, { in: number; drain: number; workers: string[] }>;
  /** C17: how many times each component with retries tries a call, on average (1 = no retries needed; more = a retry storm builds). */
  attempts: Record<string, number>;
  /** C17: requests/sec a Rate Limiter turned away, and how much of the time a Circuit Breaker is open (0..1). */
  limited: Record<string, number>;
  breakerOpen: Record<string, number>;
  units: Record<string, number>;
  load: Record<string, Traffic>;
  nsurv: Record<string, number>;
  typeSuccess: Traffic;
  maxUtil: number;
  bottleneck: string | null;
  headroom: number;
  asyncOk: boolean;
  fails: Record<string, number>;
  /** C9: the failures by the card they got stuck at (node id → reason → requests per second). */
  failAt: Record<string, Record<string, number>>;
  stats: TraversalStats;
  traffic: Traffic;
  /** Per-node routing decision, used by the visual simulation sampler. */
  resolve: (n: { id: string; type?: ComponentType }, type: TrafficType, parent?: string | null, isAsync?: boolean) => FlowAction[];
  dead: Set<string>;
  /** Jobs per second each Scheduler sends in this analysis (background work, not users). Only with a Scheduler. */
  cronRate?: number;
}

export type Severity = 'bad' | 'warn' | 'info';

export interface Warning {
  sev: Severity;
  ids: string[];
  text: string;
}

/** C16: one autoscaled component: how many instances at the normal load and at the spike, and what the warmup costs. */
export interface ScalingReport {
  id: string;
  min: number;
  max: number;
  /** instances the normal load asks for / the spike asks for (capped at max) */
  base: number;
  peak: number;
  /** the spike needs more than `max`: the cap, not the scaling, is what limits it */
  capped: boolean;
  warmup: number;
  /** success in the first seconds of the spike, while the instances that were running are all there is */
  warmupSuccess: number;
  /** USD per month at the normal load / at the spike */
  costBase: number;
  costPeak: number;
}

export interface Concern {
  key: 'data' | 'static' | 'upload' | 'reads';
  ok: boolean;
}

export interface GoalResult {
  id: string;
  label: string;
  ok: boolean;
  value: string | number;
}

export interface Evaluation {
  performance: number;
  scalability: number;
  availability: number;
  soc: number;
  maintainability: number;
  complexity: number;
  cost: number;
  buildDays: number;
  spof: number;
  spofIds: string[];
  warnings: Warning[];
  concerns: Concern[];
  base: Analysis;
  peak: Analysis;
  /** C16: what each autoscaled component does between the normal load and the spike (empty with none). */
  scaling: ScalingReport[];
  success: number;
  counts: Record<string, number>;
  dbUtil: number;
  staticOffload: number;
  goals: GoalResult[];
  goalsMet: boolean;
  /* set by fullRun */
  victim?: string | null;
  chaos?: Analysis | null;
  stars?: boolean[];
  starCount?: number;
}

export interface FullRun extends Evaluation {
  victim: string | null;
  chaos: Analysis | null;
  stars: boolean[];
  starCount: number;
}

/* ---------- levels & use cases ---------- */

export interface Goal {
  id: string;
  label: string;
  test: (m: Evaluation) => boolean;
  show: (m: Evaluation) => string | number;
}

export interface Star {
  label: string;
  test: (m: Evaluation) => boolean | null | undefined;
}

/** The subset of a level `evaluate` reads. The Playground passes `{ goals: [], stars: [], spike }`. */
export interface EvalLevel {
  goals?: Goal[];
  stars?: Star[];
  spike?: number;
  overAt?: number;
}

export interface RunLevel extends EvalLevel {
  stars: Star[];
  chaos?: boolean;
  chaosType?: ComponentType;
}

export interface Solution {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface Level extends RunLevel {
  id: string;
  n: number;
  title: string;
  sub: string;
  story: string;
  traffic: Traffic;
  spike: number;
  chaos: boolean;
  farMs: number;
  budget: number;
  deadlineDays?: number;
  overAt: number;
  requires: string[];
  goals: Goal[];
  stars: Star[];
  hints: string[];
  solution: Solution;
  lesson: string;
}

export interface UseCase {
  id: string;
  title: string;
  en: string;
  level: string;
  desc: string;
  points: string[];
  traffic: Traffic;
  farMs: number;
  spike: number;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

/* ---------- storage ---------- */

/** Minimal key/value storage. `window.localStorage` satisfies it; core never touches it directly. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
