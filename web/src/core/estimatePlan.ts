/*
 * From the estimate to the board (A5) and next to the simulation (A6). Pure: no React, no DOM.
 *
 * A5 `planBuild`: «طبّق» builds too. It takes the board as drawn and the estimate's load (average × peak), adds the
 * cards the estimate assumes and the board lacks (CDN for static files, Cache in front of the Database, Queue +
 * Worker + Object Storage for uploads, a Load Balancer once several Apps are needed) with their arrows, then raises
 * `instances` (C3) card by card until the SIMULATION at the peak keeps every card at or under the estimate's target
 * utilization. It only ever adds: nothing the student drew is removed, moved or lowered. The plan is a proposal:
 * `graph` is the board after applying it, `steps` is what changes, so the UI can show it and ask first.
 *
 * A6 `compareWithSim`: for each kind of component, how many the ESTIMATE said (a formula with assumptions: an 80%
 * hit rate, a catalog capacity) against how many the SIMULATION needs on the planned board (what the engine
 * observes), and why they differ: requirement ← assumption ← observed (Product Design's order).
 */
import { ALL_COMP } from './data.ts';
import { HIT, analyze, instancesOf, simGraph } from './engine.ts';
import type { Estimate, SizingRow } from './estimate.ts';
import { fmtCount } from './estimate.ts';
import { MAX_INSTANCES, withConfig } from './nodeConfig.ts';
import type { Analysis, ComponentCatalog, Graph, GraphEdge, GraphNode, TrafficType } from './types.ts';

/** One change of the plan: a new card, or more instances of a card that is already there. */
export interface BuildStep {
  kind: 'add' | 'instances';
  /** the card (a new one gets its id here) */
  id: string;
  /** its type in the catalog */
  type: string;
  /** instances → from / to */
  from?: number;
  to?: number;
  /** why, in words */
  why: string;
}

export interface BuildPlan {
  steps: BuildStep[];
  /** the board after the plan (the same board when there is nothing to change) */
  graph: Graph;
  /** the simulation at the peak: before the plan, and after it */
  before: PeakSummary;
  after: PeakSummary;
  /** the board after the plan passes the simulation at the peak */
  passes: boolean;
  /** why the plan cannot (fully) make it, or what it could not do (empty = nothing) */
  notes: string[];
}

export interface PeakSummary {
  success: number;
  maxUtil: number;
  bottleneck: string | null;
  asyncOk: boolean;
}

/** The simulation passes at the peak: nearly every request is served, nothing is over capacity, background work keeps up. */
export const passesPeak = (a: PeakSummary): boolean => a.success >= 0.99 && a.maxUtil <= 1.0001 && a.asyncOk;

const summary = (a: Analysis): PeakSummary => ({ success: a.success, maxUtil: a.maxUtil, bottleneck: a.bottleneck, asyncOk: a.asyncOk });
const baseOf = (type: string, comp: ComponentCatalog) => comp[type]?.base || type;

/** The board's load: the estimate's average per second, run at the estimate's peak multiplier. */
function withLoad(g: Graph, e: Estimate): Graph {
  return { ...g, traffic: { ...e.avg } };
}

const analyzePeak = (g: Graph, e: Estimate, comp: ComponentCatalog) => analyze(withLoad(g, e), { mult: e.input.peak }, comp);

/** What one instance of this card handles: the card's own capacity, else the catalog's. */
function perInstance(n: GraphNode, comp: ComponentCatalog): number {
  return typeof n.capacity === 'number' && Number.isFinite(n.capacity) && n.capacity > 0 ? n.capacity : comp[n.type]?.cap ?? 0;
}

/** Instances this card needs so that `units` per second keeps it at `target` utilization (at least 1). */
export function neededInstances(units: number, per: number, target: number): number {
  if (!(per > 0) || !(units > 0)) return 1;
  return Math.max(1, Math.ceil(units / (per * target) - 1e-9));
}

/**
 * Plan what to build so the board stands the estimate's peak. `g` is the board (its own traffic is ignored: the
 * estimate's is used). Cards the estimate assumes are added only when the board can take them (it needs an App
 * Server, and a Database or Replica for the Cache); otherwise a note says what to draw first.
 */
export function planBuild(g: Graph, e: Estimate, comp: ComponentCatalog = ALL_COMP): BuildPlan {
  const steps: BuildStep[] = [];
  const notes: string[] = [];
  const before = summary(analyzePeak(g, e, comp));
  const real = (n: GraphNode) => !n.visualOnly;
  let nodes: GraphNode[] = g.nodes.map((n) => ({ ...n }));
  let edges: GraphEdge[] = g.edges.map((x) => ({ ...x }));
  const of = (t: string) => nodes.filter((n) => real(n) && baseOf(n.type, comp) === t);
  const has = (t: string) => of(t).length > 0;
  let nextId = nodes.reduce((m, n) => Math.max(m, parseInt(String(n.id).replace(/\D/g, '') || '0', 10)), 0) + 1;
  const client = nodes.find((n) => n.type === 'client');
  const t = e.avg;
  const target = e.input.target;

  // new cards go in a row under the board, left to right
  const maxY = nodes.reduce((m, n) => Math.max(m, (n.y ?? 0) + (n.h ?? 58)), 0);
  const minX = nodes.reduce((m, n) => Math.min(m, n.x ?? 0), Infinity);
  let slot = 0;
  const add = (type: string, why: string): GraphNode => {
    const n: GraphNode = { id: 'n' + nextId++, type, x: (Number.isFinite(minX) ? minX : 0) + slot * 190, y: maxY + 90 };
    slot++;
    nodes.push(n);
    steps.push({ kind: 'add', id: n.id, type, why });
    return n;
  };
  const link = (from: string, to: string) => {
    if (from !== to && !edges.some((x) => x.from === from && x.to === to)) edges.push({ from, to });
  };
  const apps = of('app');

  if (!apps.length) {
    notes.push('مفيش App Server على البورد. ارسم الأول App Server وصّله بالمستخدم، وبعدين اضغط تاني.');
  } else {
    const entry = (): GraphNode => of('lb')[0] || apps[0];
    if (t.static > 0 && !has('cdn') && client) {
      const n = add('cdn', 'الملفات الثابتة (' + fmtCount(t.static * e.input.peak) + '/s وقت الذروة) تتخدم من الـ CDN بدل ما توصل للـ App Servers');
      link(client.id, n.id);
      link(n.id, entry().id);
    }
    const store = of('replica')[0] || of('db')[0];
    if (t.read > 0 && !has('cache') && store) {
      const n = add('cache', '80% من القراءة بتتجاوب من الـ Cache، فالـ Database ما تشيلش كل القراءة');
      apps.forEach((a) => link(a.id, n.id));
      link(n.id, store.id);
    }
    if (t.upload > 0 && !has('queue')) {
      const q = add('queue', 'الرفع بيستنى في الـ Queue، فالـ App Server ما بيقعدش مشغول بيه');
      apps.forEach((a) => link(a.id, q.id));
      const w = of('worker')[0] || add('worker', 'الـ Worker بياخد الرفع من الـ Queue ويكمله');
      link(q.id, w.id);
      const place = of('storage')[0] || add('storage', 'الملفات المرفوعة بتتحفظ في Object Storage، مش في الـ Database');
      if (!edges.some((x) => x.from === w.id && baseOf(nodes.find((n) => n.id === x.to)?.type || '', comp) === 'storage')) link(w.id, place.id);
    }
    // the estimate wants a Load Balancer once there is more than one App Server (and it should not be the only door)
    const appRow = e.sizing.find((r) => r.type === 'app');
    if (appRow && appRow.need > 1 && !has('lb') && client) {
      const lb = add('lb', 'أكتر من App Server محتاج Load Balancer يوزّع عليهم');
      // whatever pointed straight at an App (the user, the CDN) now points at the Load Balancer, which points at the Apps
      const appIds = new Set(apps.map((a) => a.id));
      const into = edges.filter((x) => appIds.has(x.to) && (x.from === client.id || baseOf(nodes.find((n) => n.id === x.from)?.type || '', comp) === 'cdn'));
      edges = edges.filter((x) => !into.includes(x));
      into.forEach((x) => link(x.from, lb.id));
      apps.forEach((a) => link(lb.id, a.id));
    }
  }

  // raise instances, card by card, until the simulation at the peak keeps every card at or under the target
  let G: Graph = { ...g, nodes, edges };
  for (let pass = 0; pass < 12; pass++) {
    const a = analyzePeak(G, e, comp);
    let changed = false;
    nodes = G.nodes.map((n) => {
      if (n.type === 'client' || n.visualOnly) return n;
      const per = perInstance(n, comp);
      const units = a.units[n.id] || 0;
      const need = Math.min(MAX_INSTANCES, neededInstances(units, per, target));
      if (need <= instancesOf(n)) return n;
      changed = true;
      return withConfig(n, { instances: need });
    });
    G = { ...G, nodes };
    if (!changed) break;
  }
  // one step per card that got more instances (a card may have been raised in several passes)
  const was = new Map(g.nodes.map((n) => [n.id, instancesOf(n)]));
  const after = analyzePeak(G, e, comp);
  G.nodes.forEach((n) => {
    if (!was.has(n.id) || n.visualOnly) return;
    const from = was.get(n.id)!, to = instancesOf(n);
    if (to > from) {
      const per = perInstance(n, comp);
      steps.push({
        kind: 'instances', id: n.id, type: n.type, from, to,
        why: fmtCount(after.units[n.id] || 0) + ' وحدة/s وقت الذروة ÷ (' + fmtCount(per) + ' × ' + Math.round(target * 100) + '%) = ' + to,
      });
    }
  });
  const afterSum = summary(after);
  if (G.nodes.some((n) => n.type !== 'client' && instancesOf(n) >= MAX_INSTANCES)) notes.push('وصلنا للحد الأقصى من الـ instances في كارت. الحمل ده محتاج تصميم تاني، مش نسخ أكتر.');
  if (e.needsSharding && has('db')) notes.push('الكتابة لوحدها أكتر من Database واحدة: زيادة الـ instances هنا معناها تقسيمها (sharding)، وده تغيير في الـ app مش بس عدد.');
  const passes = passesPeak(afterSum);
  if (!passes && !notes.length) notes.push('حتى بعد التعديلات البورد لسه مش بيعدّي: راجع الوصلات (في كارت مش موصول أو الطلب ملوش طريق).');
  return { steps, graph: G, before, after: afterSum, passes, notes };
}

/* ---------- A6: the estimate next to the simulation ---------- */

/** One reason the estimate and the simulation differ, in the order: requirement ← assumption ← observed. */
export interface Reason {
  requirement: string;
  assumption: string;
  observed: string;
}

export interface CompareRow {
  type: string;
  /** how many the estimate said */
  estimated: number;
  /** how many the simulation needs (the sum over the cards of this type on the planned board) */
  simulated: number;
  /** estimate's load vs the simulation's units/s at the peak for this type */
  estLoad: number;
  simLoad: number;
  reasons: Reason[];
}

const KINDS: TrafficType[] = ['static', 'read', 'write', 'upload'];
const KIND_AR: Record<TrafficType, string> = { static: 'الملفات الثابتة', read: 'القراءة', write: 'الكتابة', upload: 'الرفع' };

/**
 * The estimate's counts next to the simulation's, per component type present on `planned` (the board after the plan,
 * so everything the estimate assumes exists). A row with the same number on both sides has no reasons.
 */
export function compareWithSim(e: Estimate, planned: Graph, comp: ComponentCatalog = ALL_COMP): CompareRow[] {
  const G = simGraph(withLoad(planned, e));
  const a = analyze(G, { mult: e.input.peak }, comp);
  const target = e.input.target;
  const rows: CompareRow[] = [];
  e.sizing.forEach((r: SizingRow) => {
    const mine = G.nodes.filter((n) => baseOf(n.type, comp) === r.type);
    if (!mine.length || r.need <= 0) return;
    const simulated = mine.reduce((s, n) => s + neededInstances(a.units[n.id] || 0, perInstance(n, comp), target), 0);
    const simLoad = mine.reduce((s, n) => s + (a.units[n.id] || 0), 0);
    rows.push({ type: r.type, estimated: r.need, simulated, estLoad: r.load, simLoad, reasons: simulated === r.need ? [] : reasonsFor(r, mine, a, e, comp) });
  });
  return rows;
}

function reasonsFor(r: SizingRow, mine: GraphNode[], a: Analysis, e: Estimate, comp: ComponentCatalog): Reason[] {
  const out: Reason[] = [];
  const target = Math.round(e.input.target * 100) + '%';
  const peakOf = (k: TrafficType) => e.avg[k] * e.input.peak;
  const req = 'الذروة ' + fmtCount(e.peakTotal) + ' req/s، وكل ' + (comp[r.type]?.label || r.type) + ' على ' + target;

  // 1. the capacity the card really has, against the catalog's the estimate used
  mine.forEach((n) => {
    const per = perInstance(n, comp);
    if (per !== r.cap) {
      out.push({ requirement: req, assumption: 'الحسبة افترضت إن الواحد بيشيل ' + fmtCount(r.cap) + '/s (من الـ catalog)', observed: 'الكارت ده capacity بتاعه ' + fmtCount(per) + '/s' });
    }
  });
  // 2. a hit rate that is not the default 90% / 80%: more or fewer misses reach what is behind it
  const hits = a.stats.hits;
  if ((r.type === 'replica' || r.type === 'db' || r.type === 'app')) {
    const seen = a.stats.typeTot.read > 0 ? hits.cache / a.stats.typeTot.read : 0;
    if (a.stats.typeTot.read > 0 && Math.abs(seen - HIT.cache) > 0.02 && hits.cache > 0) {
      out.push({
        requirement: req,
        assumption: 'الحسبة افترضت إن الـ Cache بيجاوب ' + Math.round(HIT.cache * 100) + '% من القراءة',
        observed: 'الـ simulation شافت ' + Math.round(seen * 100) + '% بيتجاوبوا من الـ Cache، فالباقي بيوصل لـ ' + (comp[r.type]?.label || r.type),
      });
    }
  }
  // 3. the engine's weights and routing give this type a different load than the formula: by kind of request
  const mineIds = new Set(mine.map((n) => n.id));
  KINDS.forEach((k) => {
    const seen = [...mineIds].reduce((s, id) => s + (a.load[id]?.[k] || 0), 0);
    const said = estimateKind(r.type, k, peakOf(k));
    if (said == null) return;
    if (Math.abs(seen - said) > Math.max(1, said * 0.05)) {
      out.push({
        requirement: req,
        assumption: 'الحسبة حسبت ' + KIND_AR[k] + ' عند ' + (comp[r.type]?.label || r.type) + ' بـ ' + fmtCount(said) + '/s',
        observed: 'الـ simulation شافت ' + fmtCount(seen) + '/s، ' + (seen > said ? 'أكتر' : 'أقل') + ' (' + whyKind(r.type, k, a) + ')',
      });
    }
  });
  // 4. whatever is left: the sum of whole instances (each card rounds up on its own) and the weights
  if (!out.length) {
    out.push({
      requirement: req,
      assumption: 'الحسبة بتقرّب عدد كلي مرة واحدة: ' + r.calc,
      observed: 'الـ simulation بتقرّب لكل كارت لوحده، والحمل عندها ' + fmtCount(mine.reduce((s, n) => s + (a.units[n.id] || 0), 0)) + '/s بدل ' + fmtCount(r.load) + '/s',
    });
  }
  return out;
}

/** The load of kind `k` the estimate gives a component type (peak units of that kind), or null when it does not say. */
function estimateKind(type: string, k: TrafficType, peak: number): number | null {
  const miss = 1 - HIT.cache;
  switch (type) {
    case 'app': return k === 'static' ? 0 : peak;
    case 'cache': return k === 'read' ? peak : 0;
    case 'replica': return k === 'read' ? peak * miss : 0;
    case 'db': return k === 'write' ? peak : 0;
    case 'cdn': return k === 'static' ? peak : 0;
    case 'worker': case 'queue': return k === 'upload' ? peak : 0;
    default: return null;
  }
}

/** A short cause for a difference of kind `k` at a component type, read off what the simulation observed. */
function whyKind(type: string, k: TrafficType, a: Analysis): string {
  if (type === 'app' && k === 'static') return 'الملفات الثابتة وصلت للـ App مش للـ CDN، يعني الـ CDN مش بيمسكها كلها';
  if (type === 'db' && k === 'read') return 'قراءة وصلت للـ Database مباشرة (Cache miss أو مفيش Cache/Replica)';
  if (type === 'db' && k === 'upload') return 'الرفع وصل للـ Database ووزنه 8 أضعاف';
  if (type === 'replica' && k === 'read') return 'نسبة الـ Cache miss الحقيقية غير الـ ' + Math.round((1 - HIT.cache) * 100) + '% المفترضة';
  if (type === 'app' && k === 'upload') return a.stats.uploadViaQueue > 0 ? 'الرفع بيعدّي بس' : 'من غير Queue الرفع بيشغل الـ App ' + 10 + ' أضعاف';
  return 'طريق الطلب في التصميم غير اللي الحسبة افترضته';
}
