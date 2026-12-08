/*
 * Architecture analysis engine: flow model, SPOF detection, metrics, anti-patterns.
 * Port of js/engine.js. The arithmetic runs in the same order as the legacy file so results are bit-identical
 * (the parity tests in web/test/parity.test.ts check this). Arabic copy is byte-identical.
 *
 * Every function takes an optional component catalog (`comp`), defaulting to the built-in components.
 * Pass `registry.comp` from createCustomRegistry() when the graph may contain custom components.
 */
import { BUILTIN_COMP } from './data.ts';
import type {
  Analysis, AnalyzeOptions, ComponentCatalog, ComponentType, Concern, EvalLevel, Evaluation, FlowAction, FullRun,
  Graph, GraphNode, RunLevel, SimNode, Traffic, TrafficType, TraversalStats, Warning,
} from './types.ts';

export const TYPES: TrafficType[] = ['static', 'read', 'write', 'upload'];
const HIT = { cdn: 0.9, cache: 0.8 };
const AWARE: Record<string, 1> = { client: 1, lb: 1, app: 1, cache: 1 }; // node types that skip dead targets (health checks / failover)
const ENTRY = [['lb', 'app'], ['cdn']];
const STATIC_ENTRY = [['cdn'], ['storage'], ['lb', 'app']];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const zeroTraffic = (): Traffic => ({ static: 0, read: 0, write: 0, upload: 0 });

function weight(n: SimNode, type: TrafficType, hasQueueOut: boolean): number {
  switch (n.type) {
    case 'app': return type === 'upload' ? (hasQueueOut ? 1 : 10) : 1;
    case 'db': return type === 'write' ? 2 : type === 'upload' ? 8 : 1;
    case 'replica': return type === 'write' ? 2 : 1;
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
    default: return 0;
  }
}
const pen = (u: number) => (u <= 0.6 ? 1 : Math.min(12, 1 + (u - 0.6) * 6));

/**
 * Flow analysis of one graph under one load.
 * opts.dead = node ids that are down, opts.mult = traffic multiplier (spike).
 */
export function analyze(G: Graph, opts?: AnalyzeOptions | null, comp: ComponentCatalog = BUILTIN_COMP): Analysis {
  opts = opts || {};
  const dead = opts.dead || new Set<string>();
  const mult = opts.mult || 1;
  // custom components behave like their `base` type but keep their own capacity (kind = real type)
  const nodes: SimNode[] = G.nodes.map((n) => {
    const c = comp[n.type];
    return c && c.base ? Object.assign({}, n, { kind: n.type, type: c.base }) : Object.assign({ kind: n.type }, n);
  });
  const byId: Record<string, SimNode> = {};
  const outs: Record<string, string[]> = {};
  nodes.forEach((n) => { byId[n.id] = n; outs[n.id] = []; });
  G.edges.forEach((e) => {
    if (byId[e.from] && byId[e.to] && e.from !== e.to && !outs[e.from].includes(e.to)) outs[e.from].push(e.to);
  });
  const traffic = {} as Traffic;
  TYPES.forEach((t) => (traffic[t] = (G.traffic[t] || 0) * mult));
  const clients = nodes.filter((n) => n.type === 'client');
  const hasOut = (n: SimNode, type: ComponentType) => outs[n.id].some((id) => byId[id].type === type);

  function pick(n: SimNode, groups: string[][]): string[] {
    const aware = !!AWARE[n.type];
    let fallback: string[] | null = null;
    for (const grp of groups) {
      const ids = outs[n.id].filter((id) => grp.includes(byId[id].type));
      if (!ids.length) continue;
      if (!aware) return ids;
      const alive = ids.filter((id) => !dead.has(id));
      if (alive.length) return alive;
      if (!fallback) fallback = ids;
    }
    return fallback || [];
  }
  const fwd = (n: SimNode, groups: string[][], f: number): FlowAction[] | null => {
    const ids = pick(n, groups);
    return ids.length ? ids.map((id) => ({ f: f / ids.length, act: 'fwd' as const, to: id })) : null;
  };
  const FAIL = (why: string, f?: number | null): FlowAction[] => [{ f: f == null ? 1 : f, act: 'fail', why }];

  function resolve(node: { id: string; type?: ComponentType }, type: TrafficType, parent?: string | null): FlowAction[] {
    const n = (byId[node.id] || node) as SimNode;
    switch (n.type) {
      case 'client':
        return fwd(n, type === 'static' ? STATIC_ENTRY : ENTRY, 1) || FAIL('no-path');
      case 'cdn':
        if (type === 'static') {
          const miss = fwd(n, [['lb', 'app'], ['storage']], 1 - HIT.cdn);
          return ([{ f: HIT.cdn, act: 'finish', hit: 'cdn' }] as FlowAction[]).concat(miss || [{ f: 1 - HIT.cdn, act: 'finish', origin: true }]);
        }
        return fwd(n, [['lb', 'app'], ['storage']], 1) || FAIL('cdn-dead-end');
      case 'lb':
        return fwd(n, [['app', 'lb']], 1) || FAIL('lb-dead-end');
      case 'app':
        if (type === 'static') return [{ f: 1, act: 'finish' }];
        if (type === 'read') return fwd(n, [['cache'], ['replica', 'db']], 1) || FAIL('no-db');
        if (type === 'write') return fwd(n, [['db'], ['replica']], 1) || FAIL('no-db');
        return fwd(n, [['queue'], ['storage'], ['db']], 1) || FAIL('no-store');
      case 'cache': {
        if (type !== 'read') return FAIL('cache-write');
        const miss = fwd(n, [['replica', 'db']], 1 - HIT.cache) ||
          (parent && byId[parent] ? fwd(byId[parent], [['replica', 'db']], 1 - HIT.cache) : null);
        return ([{ f: HIT.cache, act: 'finish', hit: 'cache' }] as FlowAction[]).concat(miss || FAIL('cache-miss-dead-end', 1 - HIT.cache));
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
      default: return FAIL('unknown');
    }
  }

  /** penUtil: utilization from the previous pass, used for the latency penalty (legacy: nsurv.__util). */
  function traverse(nsurv: Record<string, number>, penUtil: Record<string, number> | null): TraversalStats {
    const out: TraversalStats = {
      units: {}, load: {}, total: 0, okMass: 0, latMass: 0, typeTot: zeroTraffic(), typeOk: zeroTraffic(),
      fails: {}, hits: { cdn: 0, cache: 0 }, staticAtApp: 0, uploadViaQueue: 0, readOffloaded: 0, edge: {},
    };
    nodes.forEach((n) => { out.units[n.id] = 0; out.load[n.id] = zeroTraffic(); });

    function visit(id: string, type: TrafficType, amt: number, surv: number, lat: number, parent: string | null, depth: number, path: Set<string>, isAsync: boolean): void {
      const n = byId[id];
      if (depth > 14 || path.has(id)) { if (!isAsync) fail(type, amt, 'cycle'); return; }
      const q = hasOut(n, 'queue');
      out.units[id] += amt * surv * weight(n, type, q);
      out.load[id][type] += amt * surv;
      const s = surv * nsurv[id];
      const l = lat + nodeLat(n, type, q) * (penUtil ? pen(penUtil[id] || 0) : 1);
      path.add(id);
      const acts = resolve(n, type, parent);
      for (const a of acts) {
        const m = amt * a.f;
        if (a.act === 'fail') {
          if (!isAsync) fail(type, m, a.why);
        } else if (a.act === 'finish') {
          if (!isAsync) {
            out.typeTot[type] += m;
            out.total += m;
            const ok = m * s;
            out.okMass += ok;
            out.typeOk[type] += ok;
            out.latMass += ok * (l + (a.hit === 'cdn' ? 0 : (G.farMs || 0)));
            if (a.hit) out.hits[a.hit] += ok;
            if (type === 'static' && n.type === 'app') out.staticAtApp += ok;
            if (type === 'upload' && n.type === 'queue') out.uploadViaQueue += ok;
            if (type === 'read' && (n.type === 'cache' || n.type === 'replica')) out.readOffloaded += ok;
          }
          const asyncIds = a.async;
          if (asyncIds) asyncIds.forEach((wid) => visit(wid, 'upload', m / asyncIds.length, s, 0, id, depth + 1, new Set(), true));
        } else {
          visit(a.to, type, m, s, l, id, depth + 1, path, isAsync);
        }
      }
      path.delete(id);
    }
    function fail(type: TrafficType, m: number, why: string) {
      out.typeTot[type] += m;
      out.total += m;
      if (why) out.fails[why] = (out.fails[why] || 0) + m;
    }
    clients.forEach((c) => {
      TYPES.forEach((t) => {
        if (traffic[t] > 0) visit(c.id, t, traffic[t] / clients.length, 1, 0, null, 0, new Set(), false);
      });
    });
    return out;
  }

  const survOf = (res: TraversalStats) => {
    const next: Record<string, number> = {};
    nodes.forEach((n) => {
      if (dead.has(n.id)) { next[n.id] = 0; return; }
      const u = res.units[n.id] / comp[n.kind].cap;
      next[n.id] = u > 1 ? 1 / u : 1;
    });
    return next;
  };
  let nsurv: Record<string, number> = {};
  nodes.forEach((n) => (nsurv[n.id] = dead.has(n.id) ? 0 : 1));
  let res!: TraversalStats;
  for (let i = 0; i < 6; i++) { res = traverse(nsurv, null); nsurv = survOf(res); }
  const util: Record<string, number> = {};
  nodes.forEach((n) => (util[n.id] = n.type === 'client' ? 0 : res.units[n.id] / comp[n.kind].cap));
  res = traverse(nsurv, util);
  nodes.forEach((n) => (util[n.id] = n.type === 'client' ? 0 : res.units[n.id] / comp[n.kind].cap));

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
    util, units: res.units, load: res.load, nsurv,
    typeSuccess: TYPES.reduce((o, t) => ((o[t] = res.typeTot[t] > 0 ? res.typeOk[t] / res.typeTot[t] : 1), o), {} as Traffic),
    maxUtil: maxU, bottleneck: maxId,
    headroom: maxU > 0 ? 1 / maxU : 99,
    asyncOk, fails: res.fails, stats: res, traffic,
    resolve, // for the visual simulation sampler
    dead,
  };
}

/** Pick the busiest alive non-client node (Chaos Monkey victim). */
export function chaosVictim(G: Graph, base: Analysis, onlyType?: ComponentType | null): string | null {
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
export function findSpofs(G: Graph, base: Analysis, comp: ComponentCatalog = BUILTIN_COMP): string[] {
  const spofIds: string[] = [];
  if (base.success > 0.05) {
    G.nodes.filter((n) => n.type !== 'client').forEach((n) => {
      if (base.units[n.id] <= 0) return;
      const r = analyze(G, { dead: new Set([n.id]) }, comp);
      if (r.success < base.success * 0.9 - 0.005) spofIds.push(n.id);
    });
  }
  return spofIds;
}

export function evaluate(G: Graph, level: EvalLevel, comp: ComponentCatalog = BUILTIN_COMP): Evaluation {
  const base = analyze(G, { mult: 1 }, comp);
  const peak = analyze(G, { mult: level.spike || 1 }, comp);
  const real = G.nodes.filter((n) => n.type !== 'client');

  // SPOF: removing a node drops success noticeably.
  const spofIds = findSpofs(G, base, comp);

  const edges = G.edges.filter((e) => e.from !== e.to).length;
  const complexity = Math.min(100, Math.round(real.length * 4 + edges * 1.5));
  const cost = real.reduce((s, n) => s + comp[n.type].cost, 0);
  // time to build (person-days): each component has a build time, every wire costs a little, and tangled designs (complexity > 30) slow everyone down
  const buildDays = Math.round((real.reduce((s, n) => s + (comp[n.type].days || 0), 0) + edges * 0.25 + Math.max(0, complexity - 30) * 0.1) * 10) / 10;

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
    if (n.type === 'app' && !outsOf(n.id).some((o) => ['db', 'cache', 'replica', 'queue', 'storage'].includes(o.type)) && (G.traffic.read || G.traffic.write))
      warnings.push({ sev: 'warn', ids: [n.id], text: 'App Server مش موصول بـ Database ولا Cache.' });
  });
  const clientOut = G.nodes.filter((n) => n.type === 'client').flatMap((c) => outsOf(c.id));
  const appsDirect = clientOut.filter((o) => o.type === 'app');
  if (appsDirect.length > 1 && !G.nodes.some((n) => n.type === 'lb'))
    warnings.push({ sev: 'warn', ids: appsDirect.map((a) => a.id), text: 'كذا سيرفر من غير Load Balancer. المستخدم هو اللي بيختار السيرفر.' });
  if (G.nodes.some((n) => n.type === 'cache') && G.traffic.write > 0)
    warnings.push({ sev: 'info', ids: G.nodes.filter((n) => n.type === 'cache').map((n) => n.id), text: 'الـ Cache ممكن يرجع data قديمة بعد الكتابة. لازم تعمل invalidation.' });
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
    base, peak,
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
export function fullRun(G: Graph, level: RunLevel, comp: ComponentCatalog = BUILTIN_COMP): FullRun {
  const m = evaluate(G, level, comp) as FullRun;
  const victim = level.chaos ? chaosVictim(G, m.peak, level.chaosType) : null;
  m.victim = victim;
  m.chaos = victim ? analyze(G, { dead: new Set([victim]), mult: 1 }, comp) : null;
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
export function practiceCtx(G: Graph, comp: ComponentCatalog = BUILTIN_COMP): PracticeCtx {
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
