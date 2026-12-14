/*
 * Architecture analysis engine: flow model, SPOF detection, metrics, anti-patterns.
 * Port of js/engine.js. The arithmetic runs in the same order as the legacy file so results are bit-identical
 * (the parity tests in web/test/parity.test.ts check this). Arabic copy is byte-identical.
 *
 * Every function takes an optional component catalog (`comp`), defaulting to the built-in + Advanced components.
 * Pass `registry.comp` from createCustomRegistry() when the graph may contain custom components.
 *
 * The Advanced block (R3) adds behaviors on top, and a graph with none of them runs exactly as before:
 *   gateway / frontend   more ways in: the gateway routes to the services, the frontend serves pages itself
 *   search               a derived store: filled in the background by an async arrow (from the Database, a Worker or
 *                        a Topic), it answers SEARCH_SHARE of the reads of an App linked to it; empty, those reads fail
 *   topic                fan-out: every subscriber gets a full copy (a queue splits the messages among its workers)
 *   cron                 makes background work on its own (CRON_RPS, or CRON_BURST when it runs its batch now)
 *   thirdparty           a sync call an App / Worker waits for on every request: EXT_LAT slower, and when it is
 *                        down the request fails (unless a Queue and a Worker stand between them)
 *
 * «رسم بس» (R4): a node with `visualOnly: true` is only drawn. Every function here first drops it and its arrows
 * (simGraph), so it gets no load, no cost, no SPOF and no warning. A graph without one is passed through untouched.
 */
import { ALL_COMP } from './data.ts';
import { crossRegionHops, regionRtt } from './regions.ts';
import type {
  Analysis, AnalyzeOptions, ComponentCatalog, ComponentType, Concern, EvalLevel, Evaluation, FlowAction, FullRun,
  Autoscale, EdgeTraffic, Graph, GraphNode, RunLevel, ScalingReport, SimNode, Traffic, TrafficType, TraversalStats, Warning,
} from './types.ts';

export const TYPES: TrafficType[] = ['static', 'read', 'write', 'upload'];
/** How much a CDN / a Cache serves without passing the request on (core/estimate.ts sizes with the same numbers). */
export const HIT = { cdn: 0.9, cache: 0.8 };
const AWARE: Record<string, 1> = { client: 1, lb: 1, app: 1, cache: 1, gateway: 1, frontend: 1 }; // node types that skip dead targets (health checks / failover)
const ENTRY = [['lb', 'app', 'gateway'], ['frontend'], ['cdn']];
const STATIC_ENTRY = [['cdn'], ['frontend'], ['storage'], ['lb', 'app', 'gateway']];
/** Share of an App's reads that are searches, when it is linked to a Search Index. */
export const SEARCH_SHARE = 0.3;
/** Jobs per second a Scheduler sends usually, and when it runs its whole batch now. */
export const CRON_RPS = 10;
/** C18: the share of the writes a write-behind Cache hands on to the Database (it batches and merges the rest). */
export const WRITE_BEHIND_SHARE = 0.4;
export const CRON_BURST = 300;
/** How long a 3rd-party API takes to answer (ms). */
export const EXT_LAT = 250;
/** Who can fill a Search Index (an async arrow from one of these). */
const FEEDS_SEARCH = new Set(['db', 'replica', 'worker', 'topic', 'storage']);
/** Who waits for a 3rd-party API it is linked to, on every request it handles. */
const CALLS_EXTERNAL = new Set(['app', 'worker']);
/**
 * The graph the simulation sees: without the «رسم بس» nodes and the arrows to or from them.
 * With none on the board it returns `G` itself, so every analysis of such a graph stays exactly as it was.
 */
export function simGraph<G extends Graph>(G: G): G {
  if (!G.nodes.some((n) => n.visualOnly)) return G;
  const nodes = G.nodes.filter((n) => !n.visualOnly);
  const ids = new Set(nodes.map((n) => n.id));
  return { ...G, nodes, edges: G.edges.filter((e) => ids.has(e.from) && ids.has(e.to)) };
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** C16: the autoscale settings of a node when they make sense (min ≥ 1, max ≥ min, target 0.2..0.95, warmup ≥ 0), else null. */
export function autoOf(n: { autoscale?: Autoscale }): Autoscale | null {
  const a = n.autoscale;
  if (!a || typeof a !== 'object') return null;
  const f = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const min = clamp(Math.floor(f(a.min, 1)), 1, 1000);
  const max = clamp(Math.floor(f(a.max, min)), min, 1000);
  return { min, max, target: clamp(f(a.target, 0.6), 0.2, 0.95), warmup: clamp(f(a.warmup, 60), 0, 3600) };
}
/** C17: the retries / timeout / limit of a node when they are sane (else 0 / 0 / 0). */
export const retriesOf = (n: { retries?: number }): number => (typeof n.retries === 'number' && Number.isFinite(n.retries) ? clamp(Math.floor(n.retries), 0, 10) : 0);
export const timeoutOf = (n: { timeoutMs?: number }): number => (typeof n.timeoutMs === 'number' && Number.isFinite(n.timeoutMs) && n.timeoutMs > 0 ? n.timeoutMs : 0);
export const limitOf = (n: { rateLimit?: number }): number => (typeof n.rateLimit === 'number' && Number.isFinite(n.rateLimit) && n.rateLimit > 0 ? n.rateLimit : 0);
/** Share of the calls a half-open Circuit Breaker still lets through as probes while it is open. */
export const BREAKER_PROBE = 0.1;
/** Below this success of what it calls, a Circuit Breaker opens. */
export const BREAKER_AT = 0.5;
/** Expected tries of one call with `r` retries when one try works with probability `q` (the retry storm's multiplier). */
export const attemptsFor = (q: number, r: number): number => (q > 1e-9 ? (1 - Math.pow(1 - q, r + 1)) / q : r + 1);
/** C19: Workers needed to take `inRate` messages/sec and also work off `backlog` messages within `drainSec`, at `target` utilization. */
export const workersNeeded = (inRate: number, perWorker: number, backlog = 0, drainSec = 60, target = 0.8): number =>
  perWorker > 0 ? Math.max(1, Math.ceil((inRate + backlog / Math.max(1, drainSec)) / (perWorker * target) - 1e-9)) : 0;
/** C3: how many copies of a component run (a whole number ≥ 1; a missing or bad value is 1). */
export const instancesOf = (n: { instances?: number; autoscale?: Autoscale }): number => {
  const a = autoOf(n);
  if (a) return a.min;
  const v = n.instances;
  return typeof v === 'number' && Number.isFinite(v) && v >= 1 ? Math.min(1000, Math.floor(v)) : 1;
};
/** C3: how much of the requests a CDN / Cache answers itself: the node's own hit rate, else the default. */
const hitOf = (n: { hitRate?: number }, def: number): number =>
  typeof n.hitRate === 'number' && Number.isFinite(n.hitRate) && n.hitRate >= 0 && n.hitRate <= 1 ? n.hitRate : def;
/** C3: units/sec of the whole component: one instance's capacity (its own, else the catalog's) × the instances still up. */
const perOf = (n: SimNode, comp: ComponentCatalog): number =>
  typeof n.capacity === 'number' && Number.isFinite(n.capacity) && n.capacity > 0 ? n.capacity : comp[n.kind].cap;
/** (`inst`: how many instances run right now; C16 changes it with the load) */
const capOf = (n: SimNode, comp: ComponentCatalog, lost = 0, inst = instancesOf(n)): number => perOf(n, comp) * Math.max(0, inst - lost);
/** What a node falling would cost: with several instances one of them goes, alone it is the whole component. */
export function loseOne(G: Graph, id: string): AnalyzeOptions {
  const n = G.nodes.find((x) => x.id === id);
  return n && instancesOf(n) > 1 ? { lose: { [id]: 1 } } : { dead: new Set([id]) };
}
/** C2: may an arrow carry this kind of request? `async` ones only carry background work (and the hand-off to a queue / topic). */
const carries = (c: EdgeTraffic | undefined, type: TrafficType, background: boolean): boolean =>
  !c || c === 'all' || (c === 'async' ? background : c === type);

/**
 * C4: how many times slower a hop gets at utilization ρ (queueing: time ÷ (1 − ρ)). Soft near the top: from 90% the
 * curve flattens before it reaches its ceiling, so an overloaded node is slow, not infinite.
 */
export function queueFactor(rho: number): number {
  if (!(rho > 0)) return 1;
  let r = Math.min(rho, 0.99);
  if (rho > 0.9) { const t = Math.min(1, (rho - 0.9) / 0.1); r = 0.9 + 0.09 * t * t * (3 - 2 * t); }
  return 1 / (1 - r);
}
const zeroTraffic = (): Traffic => ({ static: 0, read: 0, write: 0, upload: 0 });

function weight(n: SimNode, type: TrafficType, hasQueueOut: boolean): number {
  switch (n.type) {
    case 'app': return type === 'upload' ? (hasQueueOut ? 1 : 10) : 1;
    case 'db': return type === 'write' ? 2 : type === 'upload' ? 8 : 1;
    case 'replica': return type === 'write' ? 2 : 1;
    case 'search': return type === 'write' ? 2 : 1; // indexing costs more than a search
    default: return 1;
  }
}
function nodeLat(n: SimNode, type: TrafficType, hasQueueOut: boolean): number {
  switch (n.type) {
    case 'client': return 20;
    case 'cdn': return 8;
    case 'lb': return 3;
    case 'app': return type === 'static' ? 8 : type === 'upload' ? (hasQueueOut ? 10 : 1200) : 35;
    case 'cache': return 2;
    case 'db': return type === 'write' ? 35 : type === 'upload' ? 400 : 20;
    case 'replica': return type === 'write' ? 35 : 20;
    case 'storage': return type === 'upload' ? 150 : 40;
    case 'queue': return 4;
    case 'gateway': return 5;
    case 'frontend': return type === 'static' ? 10 : 5;
    case 'search': return type === 'write' ? 30 : 15;
    case 'topic': return 4;
    case 'thirdparty': return EXT_LAT;
    default: return 0;
  }
}
/** What one instance of a node (as the board has it, not yet a SimNode) handles. */
const perOfNode = (n: GraphNode, comp: ComponentCatalog): number =>
  typeof n.capacity === 'number' && Number.isFinite(n.capacity) && n.capacity > 0 ? n.capacity : comp[n.type].cap;
const pen = (u: number) => (u <= 0.6 ? 1 : Math.min(12, 1 + (u - 0.6) * 6));

/**
 * Flow analysis of one graph under one load.
 * opts.dead = node ids that are down, opts.mult = traffic multiplier (spike).
 */
export function analyze(G: Graph, opts?: AnalyzeOptions | null, comp: ComponentCatalog = ALL_COMP): Analysis {
  G = simGraph(G);
  opts = opts || {};
  const mult = opts.mult || 1;
  // custom components behave like their `base` type but keep their own capacity (kind = real type)
  const nodes: SimNode[] = G.nodes.map((n) => {
    const c = comp[n.type];
    return c && c.base ? Object.assign({}, n, { kind: n.type, type: c.base }) : Object.assign({ kind: n.type }, n);
  });
  // C3: a node with every instance down is down
  const lose = opts.lose || {};
  const dead = new Set(opts.dead || []);
  // C16: instances running now: autoscaled nodes start at their min and follow the load (unless `fixed` says what runs)
  const fixed = opts.fixed || {};
  const inst: Record<string, number> = {};
  const scaled = new Set<string>();
  // C17: what retries, timeouts, Rate Limiters and Circuit Breakers learn from the previous pass
  const retrying = nodes.filter((n) => retriesOf(n) > 0 || limitOf(n) > 0 || n.breaker);
  const hasTimeout = nodes.some((n) => timeoutOf(n) > 0);
  const qd: Record<string, number> = {};
  const limF: Record<string, number> = {};
  const brk: Record<string, number> = {};
  nodes.forEach((n) => { qd[n.id] = 1; limF[n.id] = 1; brk[n.id] = 0; });
  nodes.forEach((n) => {
    const f = fixed[n.id];
    inst[n.id] = typeof f === 'number' && Number.isFinite(f) && f >= 0 ? Math.floor(f) : instancesOf(n);
    if (autoOf(n) && !(typeof f === 'number')) scaled.add(n.id);
  });
  nodes.forEach((n) => { if (lose[n.id] > 0 && lose[n.id] >= inst[n.id]) dead.add(n.id); });
  const byId: Record<string, SimNode> = {};
  const outs: Record<string, string[]> = {};
  const ins: Record<string, string[]> = {};
  nodes.forEach((n) => { byId[n.id] = n; outs[n.id] = []; ins[n.id] = []; });
  const lane: Record<string, EdgeTraffic | undefined> = {};
  G.edges.forEach((e) => {
    if (byId[e.from] && byId[e.to] && e.from !== e.to && !outs[e.from].includes(e.to)) {
      outs[e.from].push(e.to); ins[e.to].push(e.from);
      if (e.carries && e.carries !== 'all') lane[e.from + '>' + e.to] = e.carries;
    }
  });
  /** May the arrow a → b carry this request? (a hand-off to a queue / topic is where background work starts) */
  const allowed = (a: string, b: string, type: TrafficType, background: boolean) =>
    carries(lane[a + '>' + b], type, background || byId[b].type === 'queue' || byId[b].type === 'topic');
  const hs = typeof opts.hitScale === 'number' && Number.isFinite(opts.hitScale) ? clamp(opts.hitScale, 0, 1) : 1;
  const cronRate = opts.cronBurst ? CRON_BURST : CRON_RPS;
  const outsOfType = (n: SimNode, types: string[], type: TrafficType, background: boolean) =>
    outs[n.id].filter((id) => types.includes(byId[id].type) && allowed(n.id, id, type, background));
  /** A Search Index has something filling it in the background. */
  const fed = (n: SimNode) => ins[n.id].some((id) => FEEDS_SEARCH.has(byId[id].type));
  const traffic = {} as Traffic;
  TYPES.forEach((t) => (traffic[t] = (G.traffic[t] || 0) * mult));
  const clients = nodes.filter((n) => n.type === 'client');
  const hasOut = (n: SimNode, type: ComponentType) => outs[n.id].some((id) => byId[id].type === type);

  /** `cx`: what is being routed (the kind of request, and whether it is background work), so an arrow can refuse it (C2). */
  type Cx = { type: TrafficType; bg: boolean };
  function pickOf(n: SimNode, groups: string[][], cx: Cx): string[] {
    const aware = !!AWARE[n.type];
    let fallback: string[] | null = null;
    for (const grp of groups) {
      const ids = outs[n.id].filter((id) => grp.includes(byId[id].type) && allowed(n.id, id, cx.type, cx.bg));
      if (!ids.length) continue;
      if (!aware) return ids;
      const alive = ids.filter((id) => !dead.has(id));
      if (alive.length) return alive;
      if (!fallback) fallback = ids;
    }
    return fallback || [];
  }
  const fwdOf = (n: SimNode, groups: string[][], f: number, cx: Cx): FlowAction[] | null => {
    const ids = pickOf(n, groups, cx);
    return ids.length ? ids.map((id) => ({ f: f / ids.length, act: 'fwd' as const, to: id })) : null;
  };
  const FAIL = (why: string, f?: number | null): FlowAction[] => [{ f: f == null ? 1 : f, act: 'fail', why }];

  function resolve(node: { id: string; type?: ComponentType }, type: TrafficType, parent?: string | null, isAsync = false): FlowAction[] {
    const n = (byId[node.id] || node) as SimNode;
    const cx: Cx = { type, bg: isAsync || n.type === 'queue' || n.type === 'topic' };
    const fwd = (nn: SimNode, groups: string[][], f: number) => fwdOf(nn, groups, f, cx);
    const pick = (nn: SimNode, groups: string[][]) => pickOf(nn, groups, cx);
    switch (n.type) {
      case 'client':
        return fwd(n, type === 'static' ? STATIC_ENTRY : ENTRY, 1) || FAIL('no-path');
      case 'cdn':
        if (type === 'static') {
          const hit = hitOf(n, HIT.cdn) * hs;
          const miss = fwd(n, [['lb', 'app', 'gateway', 'frontend'], ['storage']], 1 - hit);
          return ([{ f: hit, act: 'finish', hit: 'cdn' }] as FlowAction[]).concat(miss || [{ f: 1 - hit, act: 'finish', origin: true }]);
        }
        return fwd(n, [['lb', 'app', 'gateway', 'frontend'], ['storage']], 1) || FAIL('cdn-dead-end');
      case 'lb':
        return fwd(n, [['app', 'lb', 'gateway', 'frontend']], 1) || FAIL('lb-dead-end');
      case 'gateway':
        if (type === 'static') return fwd(n, [['frontend'], ['storage'], ['app', 'lb']], 1) || FAIL('gateway-dead-end');
        return fwd(n, [['app', 'lb']], 1) || FAIL('gateway-dead-end');
      case 'frontend':
        if (type === 'static') return [{ f: 1, act: 'finish' }];
        return fwd(n, [['gateway', 'lb', 'app']], 1) || FAIL('frontend-no-api');
      case 'app':
        if (type === 'static') return [{ f: 1, act: 'finish' }];
        if (type === 'read') {
          const search = pick(n, [['search']]);
          if (!search.length) return fwd(n, [['cache'], ['replica', 'db']], 1) || FAIL('no-db');
          const rest = 1 - SEARCH_SHARE;
          return search.map((id) => ({ f: SEARCH_SHARE / search.length, act: 'fwd' as const, to: id } as FlowAction))
            .concat(fwd(n, [['cache'], ['replica', 'db']], rest) || FAIL('no-db', rest));
        }
        if (type === 'write') {
          // C18: a Cache in write-through / write-behind mode takes the writes (when it is up; else the app writes to the Database itself)
          const wc = pick(n, [['cache']]).filter((id) => !dead.has(id) && (byId[id].cacheMode === 'through' || byId[id].cacheMode === 'behind'));
          if (wc.length) return wc.map((id) => ({ f: 1 / wc.length, act: 'fwd' as const, to: id }));
          return fwd(n, [['db'], ['replica']], 1) || FAIL('no-db');
        }
        return fwd(n, [['queue', 'topic'], ['storage'], ['db']], 1) || FAIL('no-store');
      case 'cache': {
        if (type === 'write' && (n.cacheMode === 'through' || n.cacheMode === 'behind')) {
          const home = (nn: SimNode) => pick(nn, [['db'], ['replica']]);
          const ids = home(n).length ? home(n) : parent && byId[parent] ? home(byId[parent]) : [];
          if (!ids.length) return FAIL('cache-miss-dead-end');
          if (n.cacheMode === 'through') return ids.map((id) => ({ f: 1 / ids.length, act: 'fwd' as const, to: id }));
          return [{ f: 1, act: 'finish', async: ids, asyncType: 'write', asyncFactor: WRITE_BEHIND_SHARE }];
        }
        if (type !== 'read') return FAIL('cache-write');
        const hit = hitOf(n, HIT.cache) * hs;
        const miss = fwd(n, [['replica', 'db']], 1 - hit) ||
          (parent && byId[parent] ? fwd(byId[parent], [['replica', 'db']], 1 - hit) : null);
        return ([{ f: hit, act: 'finish', hit: 'cache' }] as FlowAction[]).concat(miss || FAIL('cache-miss-dead-end', 1 - hit));
      }
      case 'db': return [{ f: 1, act: 'finish' }];
      case 'replica': return type === 'upload' ? FAIL('replica-upload') : [{ f: 1, act: 'finish' }];
      case 'storage': return [{ f: 1, act: 'finish' }];
      case 'queue': {
        const ids = pick(n, [['worker']]);
        if (!ids.length) return FAIL('queue-no-worker');
        return [{ f: 1, act: 'finish', async: ids }];
      }
      case 'worker':
        return fwd(n, [['storage'], ['db']], 1) || [{ f: 1, act: 'finish' }];
      case 'topic': {
        const subs = outs[n.id].filter((id) => byId[id].type !== 'client' && !dead.has(id) && allowed(n.id, id, type, true));
        if (!subs.length) return FAIL('topic-no-sub');
        return [{ f: 1, act: 'finish', async: subs, asyncType: type, fanout: true }];
      }
      case 'search':
        if (type === 'write') return [{ f: 1, act: 'finish' }]; // being filled
        if (type !== 'read') return FAIL('search-write');
        return fed(n) ? [{ f: 1, act: 'finish' }] : FAIL('search-empty');
      case 'cron':
        return fwd(n, [['queue', 'topic'], ['worker', 'app', 'gateway', 'lb'], ['db']], 1) || FAIL('cron-no-target');
      case 'thirdparty': return [{ f: 1, act: 'finish' }];
      default: return FAIL('unknown');
    }
  }

  /** penUtil: utilization from the previous pass, used for the latency penalty (legacy: nsurv.__util). */
  function traverse(nsurv: Record<string, number>, penUtil: Record<string, number> | null): TraversalStats {
    const out: TraversalStats = {
      units: {}, load: {}, total: 0, okMass: 0, latMass: 0, paths: [], typeTot: zeroTraffic(), typeOk: zeroTraffic(),
      retryQ: {}, fails: {}, failAt: {}, hits: { cdn: 0, cache: 0 }, staticAtApp: 0, uploadViaQueue: 0, readOffloaded: 0, edge: {},
    };
    nodes.forEach((n) => { out.units[n.id] = 0; out.load[n.id] = zeroTraffic(); });

    /** C17: the components above the current one that retry / time out / break: what they need to learn how their calls fared. */
    const stack: { id: string; sAfter: number; l0: number; timeout: number; tries: number }[] = [];
    function visit(id: string, type: TrafficType, amt: number, surv: number, lat: number, lat95: number, parent: string | null, depth: number, path: Set<string>, isAsync: boolean): void {
      const n = byId[id];
      if (depth > 14 || path.has(id)) { if (!isAsync) fail(type, amt, 'cycle', id); return; }
      const q = hasOut(n, 'queue');
      out.units[id] += amt * surv * weight(n, type, q);
      out.load[id][type] += amt * surv;
      let s = surv * nsurv[id];
      let l = lat + nodeLat(n, type, q) * (penUtil ? pen(penUtil[id] || 0) : 1);
      let l95 = lat95 + nodeLat(n, type, q) * (penUtil ? queueFactor(penUtil[id] || 0) : 1);
      // C17: a Rate Limiter turns the extra requests away; an open Circuit Breaker lets a few probes through; retries try again
      const l0 = lat95;
      if (limF[id] < 1) {
        const lost = s * (1 - limF[id]);
        if (!isAsync && lost > 0) { out.fails['rate-limited'] = (out.fails['rate-limited'] || 0) + amt * lost; blame(id, 'rate-limited', amt * lost); }
        s *= limF[id];
      }
      if (brk[id] > 0) {
        const adm = 1 - brk[id] * (1 - BREAKER_PROBE);
        const lost = s * (1 - adm);
        if (!isAsync && lost > 0) { out.fails['circuit-open'] = (out.fails['circuit-open'] || 0) + amt * lost; blame(id, 'circuit-open', amt * lost); }
        s *= adm;
      }
      const tries = retriesOf(n) > 0 ? attemptsFor(qd[id], retriesOf(n)) : 1;
      s *= tries;
      const watch = retriesOf(n) > 0 || n.breaker || timeoutOf(n) > 0;
      if (watch) stack.push({ id, sAfter: s, l0, timeout: timeoutOf(n), tries });
      // a 3rd-party API this node waits for: every request it handles calls it, and fails when it can't answer
      if (CALLS_EXTERNAL.has(n.type) && type !== 'static') {
        for (const x of outsOfType(n, ['thirdparty'], type, isAsync)) {
          out.units[x] += amt * s;
          out.load[x][type] += amt * s;
          const lost = s * (1 - nsurv[x]);
          if (!isAsync && lost > 0) { out.fails['external-down'] = (out.fails['external-down'] || 0) + amt * lost; blame(id, 'external-down', amt * lost); }
          s *= nsurv[x];
          l += EXT_LAT * (penUtil ? pen(penUtil[x] || 0) : 1);
          l95 += EXT_LAT * (penUtil ? queueFactor(penUtil[x] || 0) : 1);
        }
      }
      // work handed on in the background, besides the answer: a write lands in the Database, which fills a Search
      // Index; an App publishes its writes on a Topic; a Worker indexes what it made
      const side: string[] = [];
      if (type === 'write' && (n.type === 'db' || n.type === 'app')) side.push(...outsOfType(n, n.type === 'db' ? ['search', 'topic'] : ['topic'], 'write', true));
      if (n.type === 'worker') side.push(...outsOfType(n, ['search', 'topic'], 'write', true));
      // (they carry the path, so App → Topic → the same App stops instead of going round)
      side.forEach((sid) => visit(sid, 'write', amt, s, 0, 0, id, depth + 1, new Set(path).add(id), true));
      path.add(id);
      const acts = resolve(n, type, parent, isAsync);
      for (const a of acts) {
        const m = amt * a.f;
        if (a.act === 'fail') {
          if (!isAsync) fail(type, m, a.why, id);
        } else if (a.act === 'finish') {
          if (!isAsync) {
            out.typeTot[type] += m;
            out.total += m;
            let ok = stack.length ? Math.min(m, m * s) : m * s;
            const far = a.hit === 'cdn' ? 0 : (G.farMs || 0);
            if (stack.length) {
              // a caller that gave up before the answer came: the request failed (and, with retries, was tried again)
              const slow = stack.find((e) => e.timeout > 0 && l95 + far - e.l0 > e.timeout);
              if (slow && ok > 0) {
                out.fails.timeout = (out.fails.timeout || 0) + ok;
                blame(slow.id, 'timeout', ok);
              }
              if (s > 0) {
                for (const e of stack) {
                  const r = (out.retryQ[e.id] ||= [0, 0]);
                  r[0] += slow ? 0 : ok;
                  r[1] += m * e.sAfter;
                }
              }
              if (slow) ok = 0;
            }
            out.okMass += ok;
            out.typeOk[type] += ok;
            out.latMass += ok * (l + far);
            if (ok > 0) out.paths.push([l95 + far, ok]);
            if (a.hit && ok > 0) out.hits[a.hit] += ok;
            if (type === 'static' && n.type === 'app') out.staticAtApp += ok;
            if (type === 'upload' && (n.type === 'queue' || n.type === 'topic')) out.uploadViaQueue += ok;
            if (type === 'read' && (n.type === 'cache' || n.type === 'replica' || n.type === 'search')) out.readOffloaded += ok;
          }
          const asyncIds = a.async;
          // a queue splits the messages among its workers; a topic gives every subscriber a full copy
          if (asyncIds) asyncIds.forEach((wid) => visit(wid, a.asyncType || 'upload', (a.fanout ? m : m / asyncIds.length) * (a.asyncFactor ?? 1), s, 0, 0, id, depth + 1, a.fanout ? new Set(path) : new Set(), true));
        } else {
          // C20: a call to another region pays the distance
          const hop = regionRtt(n.region, byId[a.to]?.region);
          visit(a.to, type, m, s, l + hop, l95 + hop, id, depth + 1, path, isAsync);
        }
      }
      path.delete(id);
      if (watch) stack.pop();
    }
    /** C9: who the failed requests are blamed on (the card where the request got stuck), by reason. */
    function blame(id: string, why: string, m: number) {
      const at = (out.failAt[id] ||= {});
      at[why] = (at[why] || 0) + m;
    }
    function fail(type: TrafficType, m: number, why: string, id: string) {
      out.typeTot[type] += m;
      out.total += m;
      if (why) { out.fails[why] = (out.fails[why] || 0) + m; blame(id, why, m); }
    }
    clients.forEach((c) => {
      TYPES.forEach((t) => {
        if (traffic[t] > 0) visit(c.id, t, traffic[t] / clients.length, 1, 0, 0, null, 0, new Set(), false);
      });
    });
    // Schedulers make background work on their own: it loads what it reaches, but no user waits for it
    nodes.forEach((c) => { if (c.type === 'cron' && !dead.has(c.id)) visit(c.id, 'write', cronRate, 1, 0, 0, null, 0, new Set(), true); });
    return out;
  }

  /** C16: every autoscaled node asks for the instances that keep it at its target utilization. */
  const scaleStep = (res: TraversalStats) => {
    nodes.forEach((n) => {
      if (!scaled.has(n.id)) return;
      const a = autoOf(n)!;
      inst[n.id] = clamp(Math.ceil(res.units[n.id] / (perOf(n, comp) * a.target) - 1e-9), a.min, a.max);
    });
  };
  const survOf = (res: TraversalStats) => {
    const next: Record<string, number> = {};
    nodes.forEach((n) => {
      if (dead.has(n.id)) { next[n.id] = 0; return; }
      const u = res.units[n.id] / capOf(n, comp, lose[n.id] || 0, inst[n.id]);
      next[n.id] = u > 1 ? 1 / u : 1;
    });
    return next;
  };
  /** C17: retries, breakers and limiters read how the last pass went (damped, so the passes settle). */
  const learn = (res: TraversalStats) => {
    retrying.forEach((n) => {
      const r = res.retryQ[n.id];
      if (r && r[1] > 1e-12) {
        const q = clamp(r[0] / r[1], 0, 1);
        qd[n.id] = 0.5 * qd[n.id] + 0.5 * q;
        if (n.breaker) brk[n.id] = 0.5 * brk[n.id] + 0.5 * (q < BREAKER_AT ? 1 : 0);
      }
      const L = limitOf(n);
      if (L > 0) {
        const into = TYPES.reduce((x, t) => x + res.load[n.id][t], 0);
        limF[n.id] = into > L ? L / into : 1;
      }
    });
  };
  const utilNow = (res: TraversalStats) => {
    const u: Record<string, number> = {};
    nodes.forEach((n) => (u[n.id] = n.type === 'client' ? 0 : res.units[n.id] / capOf(n, comp, lose[n.id] || 0, inst[n.id])));
    return u;
  };
  let nsurv: Record<string, number> = {};
  nodes.forEach((n) => (nsurv[n.id] = dead.has(n.id) ? 0 : 1));
  let res!: TraversalStats;
  const passes = retrying.length || hasTimeout ? 14 : 6;
  let lastUtil: Record<string, number> | null = null;
  for (let i = 0; i < passes; i++) {
    res = traverse(nsurv, hasTimeout ? lastUtil : null);
    if (hasTimeout) lastUtil = utilNow(res);
    scaleStep(res); learn(res); nsurv = survOf(res);
  }
  const util: Record<string, number> = {};
  nodes.forEach((n) => (util[n.id] = n.type === 'client' ? 0 : res.units[n.id] / capOf(n, comp, lose[n.id] || 0, inst[n.id])));
  res = traverse(nsurv, util);
  nodes.forEach((n) => (util[n.id] = n.type === 'client' ? 0 : res.units[n.id] / capOf(n, comp, lose[n.id] || 0, inst[n.id])));

  let maxU = 0;
  let maxId: string | null = null;
  nodes.forEach((n) => {
    if (n.type === 'client' || dead.has(n.id) || res.units[n.id] <= 0) return;
    if (util[n.id] > maxU) { maxU = util[n.id]; maxId = n.id; }
  });
  const workers = nodes.filter((n) => n.type === 'worker');
  const hasQueueAny = () => nodes.some((n) => n.type === 'queue');
  const asyncOk = !(traffic.upload > 0 && hasQueueAny()) || (workers.length > 0 && workers.every((w) => util[w.id] <= 1.02));

  const success = res.total > 0 ? res.okMass / res.total : 0;
  return {
    success,
    latency: res.okMass > 0 ? res.latMass / res.okMass : 9999,
    p95: res.okMass > 0 ? tail(res.paths, 0.95) : 9999,
    util, instances: inst,
    queues: Object.fromEntries(nodes.filter((n) => n.type === 'queue' && !dead.has(n.id)).map((q) => {
      const ws = outs[q.id].filter((id) => byId[id].type === 'worker' && !dead.has(id));
      return [q.id, { in: TYPES.reduce((x, t) => x + res.load[q.id][t], 0), drain: ws.reduce((x, id) => x + capOf(byId[id], comp, lose[id] || 0, inst[id]), 0), workers: ws }];
    })),
    attempts: Object.fromEntries(nodes.filter((n) => retriesOf(n) > 0).map((n) => [n.id, attemptsFor(qd[n.id], retriesOf(n))])),
    limited: Object.fromEntries(nodes.filter((n) => limitOf(n) > 0).map((n) => [n.id, TYPES.reduce((x, t) => x + res.load[n.id][t], 0) * (1 - limF[n.id])])),
    breakerOpen: Object.fromEntries(nodes.filter((n) => n.breaker).map((n) => [n.id, brk[n.id]])),
    units: res.units, load: res.load, nsurv,
    typeSuccess: TYPES.reduce((o, t) => ((o[t] = res.typeTot[t] > 0 ? res.typeOk[t] / res.typeTot[t] : 1), o), {} as Traffic),
    maxUtil: maxU, bottleneck: maxId,
    headroom: maxU > 0 ? 1 / maxU : 99,
    asyncOk, fails: res.fails, failAt: res.failAt, stats: res, traffic,
    resolve, // for the visual simulation sampler
    dead,
    // only with a Scheduler on the board, so an analysis of the basics stays exactly the legacy one
    ...(nodes.some((n) => n.type === 'cron') ? { cronRate } : {}),
  };
}

/** The value that `q` of the requests stay under, from [value, requests] pairs. */
export function tail(pairs: [number, number][], q: number): number {
  const sorted = [...pairs].sort((a, b) => a[0] - b[0]);
  const total = sorted.reduce((s, p) => s + p[1], 0);
  let cum = 0;
  for (const [v, m] of sorted) { cum += m; if (cum >= q * total - 1e-12) return v; }
  return sorted.length ? sorted[sorted.length - 1][0] : 0;
}

/** Pick the busiest alive non-client node (Chaos Monkey victim). */
export function chaosVictim(G: Graph, base: Analysis, onlyType?: ComponentType | null): string | null {
  G = simGraph(G);
  let best: string | null = null;
  let bu = -1;
  G.nodes.forEach((n) => {
    if (n.type === 'client') return;
    if (onlyType && n.type !== onlyType) return; // early levels: chaos only hits a layer the player has learned to protect
    const u = base.util[n.id] || 0;
    if (base.units[n.id] > 0 && u > bu) { bu = u; best = n.id; }
  });
  return best;
}

/** Ids of single points of failure: removing the node drops success noticeably. */
export function findSpofs(G: Graph, base: Analysis, comp: ComponentCatalog = ALL_COMP): string[] {
  G = simGraph(G);
  const spofIds: string[] = [];
  if (base.success > 0.05) {
    G.nodes.filter((n) => n.type !== 'client').forEach((n) => {
      if (base.units[n.id] <= 0) return;
      const r = analyze(G, loseOne(G, n.id), comp);
      if (r.success < base.success * 0.9 - 0.005) spofIds.push(n.id);
    });
  }
  return [...new Set(spofIds)];
}

export function evaluate(G: Graph, level: EvalLevel, comp: ComponentCatalog = ALL_COMP): Evaluation {
  G = simGraph(G);
  const base = analyze(G, { mult: 1 }, comp);
  const peak = analyze(G, { mult: level.spike || 1 }, comp);
  const real = G.nodes.filter((n) => n.type !== 'client');

  // SPOF: removing a node drops success noticeably.
  const spofIds = findSpofs(G, base, comp);

  const edges = G.edges.filter((e) => e.from !== e.to).length;
  const complexity = Math.min(100, Math.round(real.length * 4 + edges * 1.5));
  const cost = real.reduce((s, n) => s + comp[n.type].cost * (base.instances[n.id] ?? instancesOf(n)), 0);
  // time to build (person-days): each component has a build time, every wire costs a little, and tangled designs (complexity > 30) slow everyone down
  const buildDays = Math.round((real.reduce((s, n) => s + (comp[n.type].days || 0), 0) + edges * 0.25 + Math.max(0, complexity - 30) * 0.1) * 10) / 10;

  // C16: autoscaled components: what the spike asks for, and the first seconds before the new instances serve
  const scalers = real.filter((n) => autoOf(n));
  const cold = scalers.length && (level.spike || 1) > 1 ? analyze(G, { mult: level.spike || 1, fixed: base.instances }, comp) : null;
  const scaling: ScalingReport[] = scalers.map((n) => {
    const a = autoOf(n)!;
    const c = comp[n.type].cost;
    const need = peak.units[n.id] / (perOfNode(n, comp) * a.target);
    return {
      id: n.id, min: a.min, max: a.max, base: base.instances[n.id], peak: peak.instances[n.id], capped: need > a.max + 1e-9, warmup: a.warmup,
      warmupSuccess: cold ? cold.success : base.success, costBase: c * base.instances[n.id], costPeak: c * peak.instances[n.id],
    };
  });

  // warnings
  const warnings: Warning[] = [];
  const byId: Record<string, GraphNode> = {};
  G.nodes.forEach((n) => (byId[n.id] = n));
  const outsOf = (id: string) => G.edges.filter((e) => e.from === id).map((e) => byId[e.to]).filter(Boolean);
  const insOf = (id: string) => G.edges.filter((e) => e.to === id).map((e) => byId[e.from]).filter(Boolean);
  G.nodes.forEach((n) => {
    if (n.type !== 'client' && !insOf(n.id).length && !outsOf(n.id).length)
      warnings.push({ sev: 'warn', ids: [n.id], text: comp[n.type].label + ' مش موصول بحاجة.' });
    if (n.type === 'lb' && outsOf(n.id).filter((o) => o.type === 'app').length < 2)
      warnings.push({ sev: 'bad', ids: [n.id], text: 'Load Balancer قدام سيرفر واحد بس. هو نفسه بقى نقطة ضعف من غير فايدة.' });
    if (n.type === 'queue' && !outsOf(n.id).some((o) => o.type === 'worker'))
      warnings.push({ sev: 'bad', ids: [n.id], text: 'الـ Queue من غير Worker. الشغل هيتراكم ومحدش هيكمله.' });
    if (n.type === 'worker' && !insOf(n.id).some((o) => o.type === 'queue'))
      warnings.push({ sev: 'warn', ids: [n.id], text: 'الـ Worker مش واخد شغل من Queue.' });
    if (n.type === 'replica' && !G.nodes.some((x) => x.type === 'db'))
      warnings.push({ sev: 'bad', ids: [n.id], text: 'Replica من غير Database أساسي.' });
    if (n.type === 'app' && !outsOf(n.id).some((o) => ['db', 'cache', 'replica', 'queue', 'storage', 'search', 'topic'].includes(o.type)) && (G.traffic.read || G.traffic.write))
      warnings.push({ sev: 'warn', ids: [n.id], text: 'App Server مش موصول بـ Database ولا Cache.' });
  });
  // the Advanced block (R3): a custom component is checked like the type it behaves like
  const as = (n: GraphNode) => comp[n.type]?.base || n.type;
  G.nodes.forEach((n) => {
    const t = as(n);
    if (t === 'search' && !insOf(n.id).some((o) => FEEDS_SEARCH.has(as(o))))
      warnings.push({ sev: 'bad', ids: [n.id], text: 'الـ Search Index مش بيتملي من حاجة. وصّل له وصلة async من الـ Database أو من Worker، وإلا البحث هيرجع فاضي.' });
    if (t === 'topic' && !outsOf(n.id).some((o) => o.type !== 'client'))
      warnings.push({ sev: 'bad', ids: [n.id], text: 'الـ Topic مفيش حد مشترك فيه. الرسايل اللي بتتنشر عليه بتضيع.' });
    if (t === 'cron' && !outsOf(n.id).length)
      warnings.push({ sev: 'warn', ids: [n.id], text: 'الـ Scheduler مش موصول بحاجة يشغّلها.' });
  });
  // a 3rd-party API is one weak spot however many Apps call it (C5): one note for it, naming every App that waits for it
  G.nodes.filter((n) => as(n) === 'thirdparty').forEach((x) => {
    const callers = insOf(x.id).filter((o) => as(o) === 'app');
    if (callers.length)
      warnings.push({ sev: 'warn', ids: [...callers.map((a) => a.id), x.id], text: 'الـ App مستني الـ 3rd-party API في كل طلب (حوالي ' + EXT_LAT + 'ms). لو وقع، طلباتك بتقع معاه. حط Queue و Worker بينهم.' });
  });
  if (base.fails['frontend-no-api'])
    warnings.push({ sev: 'warn', ids: G.nodes.filter((n) => as(n) === 'frontend').map((n) => n.id), text: 'الـ Web Frontend مش موصول بـ API، فطلبات الداتا مش لاقية تروح فين.' });
  if (base.fails['search-empty'])
    warnings.push({ sev: 'bad', ids: [], text: 'في عمليات بحث بتفشل علشان الـ Search Index فاضي.' });

  const clientOut = G.nodes.filter((n) => n.type === 'client').flatMap((c) => outsOf(c.id));
  const appsDirect = clientOut.filter((o) => o.type === 'app');
  if (appsDirect.length > 1 && !G.nodes.some((n) => n.type === 'lb'))
    warnings.push({ sev: 'warn', ids: appsDirect.map((a) => a.id), text: 'كذا سيرفر من غير Load Balancer. المستخدم هو اللي بيختار السيرفر.' });
  const behind = G.nodes.filter((n) => n.type === 'cache' && n.cacheMode === 'behind');
  if (behind.length && G.traffic.write > 0)
    warnings.push({ sev: 'warn', ids: behind.map((n) => n.id), text: 'Write-behind: الـ Cache بيرد على الكتابة قبل ما تتسجل في الـ Database. لو وقع قبل ما يكتبها، آخر الكتابات بتضيع.' });
  if (G.nodes.some((n) => n.type === 'cache' && !n.cacheMode) && G.traffic.write > 0)
    warnings.push({ sev: 'info', ids: G.nodes.filter((n) => n.type === 'cache' && !n.cacheMode).map((n) => n.id), text: 'الـ Cache ممكن يرجع data قديمة بعد الكتابة. لازم تعمل invalidation.' });
  if (level.overAt && real.length > level.overAt)
    warnings.push({ sev: 'bad', ids: [], text: 'Over-engineering: ' + real.length + ' components لحمل بسيط. ده بيزود التكلفة والتعقيد.' });
  if (base.fails['no-path'] || (base.success === 0 && G.nodes.length))
    warnings.push({ sev: 'bad', ids: [], text: 'مفيش طريق كامل من المستخدم لـ Database. وصّل المكونات ببعض.' });
  if (base.fails['no-db'] && base.success > 0)
    warnings.push({ sev: 'warn', ids: [], text: 'في طلبات القراءة أو الكتابة مش لاقية Database.' });
  if (base.fails['queue-no-worker'])
    warnings.push({ sev: 'bad', ids: [], text: 'الرفع بيروح لـ Queue من غير Worker.' });
  if (peak.bottleneck && peak.util[peak.bottleneck] > 1.02)
    warnings.push({ sev: 'bad', ids: [peak.bottleneck], text: comp[byId[peak.bottleneck].type].label + ' هو الـ bottleneck: شغال على ' + Math.round(peak.util[peak.bottleneck] * 100) + '% وقت الذروة.' });
  // C20: calls that cross regions: every one adds the distance to the request
  crossRegionHops(G).forEach((h) => {
    if (h.ms >= 80)
      warnings.push({ sev: 'warn', ids: [h.from, h.to], text: comp[byId[h.from].type].label + ' (' + byId[h.from].region + ') بيندهل ' + comp[byId[h.to].type].label + ' (' + byId[h.to].region + '): +' + h.ms + 'ms في كل طلب بيعدّي على الوصلة دي. حط نسخة قريبة منه (Replica أو Cache في نفس الـ region).' });
  });
  // C19: a Queue whose Workers cannot keep up: the backlog grows, by how much, and how many Workers it needs
  G.nodes.filter((n) => n.type === 'queue').forEach((q) => {
    const b = base.queues[q.id], p = peak.queues[q.id];
    if (b && b.workers.length && b.in > b.drain * 1.001)
      warnings.push({ sev: 'warn', ids: [q.id, ...b.workers], text: 'الـ Workers مش لاحقين: الرسايل بتيجي ' + Math.round(b.in) + '/ث والـ Workers بيخلّصوا ' + Math.round(b.drain) + '/ث، فالـ backlog بيكبر ' + Math.round(b.in - b.drain) + ' رسالة كل ثانية.' });
    else if (p && p.workers.length && p.in > p.drain * 1.001)
      warnings.push({ sev: 'warn', ids: [q.id, ...p.workers], text: 'وقت الذروة الـ backlog بيكبر ' + Math.round(p.in - p.drain) + ' رسالة كل ثانية (الـ Workers بيخلّصوا ' + Math.round(p.drain) + '/ث من ' + Math.round(p.in) + '). زوّد الـ Workers أو خليهم autoscale.' });
  });
  // C17: retries that pile load on what is already short (a retry storm), a Rate Limiter turning requests away, a breaker that opened
  const retriers = G.nodes.filter((n) => retriesOf(n) > 0);
  if (retriers.length) {
    const noRetry = analyze({ ...G, nodes: G.nodes.map((n) => (retriesOf(n) > 0 ? { ...n, retries: 0 } : n)) }, { mult: level.spike || 1 }, comp);
    retriers.forEach((n) => {
      const k = peak.attempts[n.id] || 1;
      if (k < 1.25) return;
      const worse = peak.success < noRetry.success - 0.005;
      warnings.push({
        sev: worse ? 'bad' : 'warn', ids: [n.id],
        text: 'Retry storm: ' + comp[n.type].label + ' بيعيد الطلب اللي بيفشل (' + retriesOf(n) + ' مرات بحد أقصى)، فاللي وراه بيستقبل ×' + (Math.round(k * 10) / 10) + ' من الطلبات.' +
          (worse ? ' وده خلّى النجاح أقل (' + Math.round(peak.success * 100) + '% بدل ' + Math.round(noRetry.success * 100) + '% من غير retries).' : '') + ' قلّل الـ retries أو حط Circuit Breaker.',
      });
    });
  }
  G.nodes.forEach((n) => {
    if (limitOf(n) > 0 && (peak.limited[n.id] || 0) > 0.5)
      warnings.push({ sev: 'info', ids: [n.id], text: 'الـ Rate Limiter على ' + comp[n.type].label + ' بيرفض ' + Math.round(peak.limited[n.id]) + ' req/s وقت الذروة (429). ده بيحمي اللي وراه، بس المستخدمين دول بيفشلوا.' });
    if (n.breaker && (peak.breakerOpen[n.id] || 0) > 0.1)
      warnings.push({ sev: 'warn', ids: [n.id], text: 'الـ Circuit Breaker على ' + comp[n.type].label + ' بيفتح وقت الذروة (حوالي ' + Math.round(peak.breakerOpen[n.id] * 100) + '% من الوقت): اللي بيندهله فاشل أكتر من النص.' });
  });
  spofIds.forEach((id) => warnings.push({ sev: 'warn', ids: [id], text: comp[byId[id].type].label + ' نقطة ضعف (SPOF): لو وقع الموقع يقف.' }));

  // separation of concerns
  const T = G.traffic;
  const concerns: Concern[] = [{ key: 'data', ok: !!base.load && G.nodes.some((n) => n.type === 'db') && G.edges.some((e) => byId[e.from] && byId[e.from].type !== 'client' && byId[e.to] && byId[e.to].type === 'db') }];
  const st = base.stats;
  if ((T.static || 0) >= 100) concerns.push({ key: 'static', ok: base.traffic.static > 0 && st.staticAtApp / base.traffic.static < 0.5 });
  if ((T.upload || 0) > 0) concerns.push({ key: 'upload', ok: st.uploadViaQueue / base.traffic.upload > 0.9 });
  if ((T.read || 0) >= 100) concerns.push({ key: 'reads', ok: st.readOffloaded / base.traffic.read > 0.5 });
  const soc = Math.round((100 * concerns.filter((c) => c.ok).length) / concerns.length);

  const badCount = warnings.filter((w) => w.sev === 'bad').length;
  const latScore = clamp(100 - Math.max(0, base.latency - 80) / 9, 0, 100);
  const metrics: Evaluation = {
    performance: Math.round(base.success > 0 ? latScore * (0.4 + 0.6 * base.success) : 0),
    scalability: Math.round(base.success > 0 ? clamp(Math.log10(Math.max(1, base.headroom)) * 100, 0, 100) : 0),
    availability: Math.round(clamp(base.success * 100 - 30 * spofIds.length, 0, 100)),
    soc,
    maintainability: Math.round(clamp(100 - complexity * 0.6 - badCount * 8, 0, 100)),
    complexity,
    cost,
    buildDays,
    spof: spofIds.length,
    spofIds, warnings, concerns,
    base, peak, scaling,
    success: base.success,
    counts: {},
    dbUtil: 0,
    staticOffload: 1,
    goals: [],
    goalsMet: false,
  };
  // component counts (only nodes that actually carry traffic) + data-tier pressure at peak, used by level goals
  G.nodes.forEach((n) => { if (n.type === 'client' || base.units[n.id] > 0) metrics.counts[n.type] = (metrics.counts[n.type] || 0) + 1; });
  metrics.dbUtil = G.nodes.filter((n) => n.type === 'db' || n.type === 'replica').reduce((mx, n) => Math.max(mx, peak.util[n.id] || 0), 0);
  metrics.staticOffload = base.traffic.static > 0 ? 1 - base.stats.staticAtApp / base.traffic.static : 1;
  const works = base.success > 0.01;
  if (!works) { metrics.soc = 0; metrics.maintainability = 0; }
  metrics.goals = (level.goals || []).map((g) => ({ id: g.id, label: g.label, ok: works && !!g.test(metrics), value: g.show(metrics) }));
  metrics.goalsMet = metrics.goals.length > 0 && metrics.goals.every((g) => g.ok);
  return metrics;
}

/** Full run summary including the chaos phase (Build levels). */
export function fullRun(G: Graph, level: RunLevel, comp: ComponentCatalog = ALL_COMP): FullRun {
  G = simGraph(G);
  const m = evaluate(G, level, comp) as FullRun;
  const victim = level.chaos ? chaosVictim(G, m.peak, level.chaosType) : null;
  m.victim = victim;
  m.chaos = victim ? analyze(G, { ...loseOne(G, victim), mult: 1 }, comp) : null;
  m.stars = level.stars.map((s) => !!s.test(m));
  m.starCount = m.goalsMet ? m.stars.filter(Boolean).length : 0;
  // 1 star requires goals; the rest only count when goals are met.
  if (m.goalsMet) {
    m.stars[0] = true;
    m.starCount = m.stars.filter(Boolean).length;
  } else {
    m.stars = [false, false, false];
    m.starCount = 0;
  }
  return m;
}

export interface PracticeCtx {
  G: Graph;
  an: Analysis;
  ev: Evaluation;
  n: (t: ComponentType) => number;
  link: (a: ComponentType, b: ComponentType) => boolean;
  feeds: (a: ComponentType, b: ComponentType) => boolean;
  fed: (a: ComponentType, b: ComponentType) => boolean;
  mesh: (a: ComponentType, b: ComponentType) => boolean;
  maxUtil: (types: ComponentType[]) => number;
  staticOffload: () => number;
}

/** Context handed to a lesson practice step's test(X): live analysis of the learner's graph + small graph queries. */
export function practiceCtx(G: Graph, comp: ComponentCatalog = ALL_COMP): PracticeCtx {
  G = simGraph(G);
  const an = analyze(G, { mult: 1 }, comp);
  const ev = evaluate(G, { goals: [], stars: [], spike: 1 }, comp);
  const type: Record<string, ComponentType> = {};
  G.nodes.forEach((n) => (type[n.id] = n.type));
  const of = (t: ComponentType) => G.nodes.filter((n) => n.type === t);
  const has = (from: string, to: string) => G.edges.some((e) => e.from === from && e.to === to);
  return {
    G, an, ev,
    n: (t) => of(t).length,
    link: (a, b) => G.edges.some((e) => type[e.from] === a && type[e.to] === b),
    feeds: (a, b) => of(a).length > 0 && of(a).every((x) => G.edges.some((e) => e.from === x.id && type[e.to] === b)),
    fed: (a, b) => of(b).length > 0 && of(b).every((x) => G.edges.some((e) => e.to === x.id && type[e.from] === a)),
    mesh: (a, b) => of(a).length > 0 && of(b).length > 0 && of(a).every((x) => of(b).every((y) => has(x.id, y.id))),
    maxUtil: (types) => G.nodes.filter((n) => types.includes(n.type)).reduce((m, n) => Math.max(m, an.util[n.id] || 0), 0),
    staticOffload: () => (an.traffic.static > 0 ? 1 - an.stats.staticAtApp / an.traffic.static : 1),
  };
}
