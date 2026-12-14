/*
 * C12: fault experiments with a result. Pick one or several faults (Chaos, a 3rd party down, a cron burst, a region down,
 * a surge of traffic), run them for a while in the middle of a calm run, and read the result as a sentence:
 * «نجاح وقت الفشل 62%، ورجع؟ آه (بعد 25 ثانية)». They run in the timeline (C15), so what takes time shows: a cache that
 * comes back empty, autoscaled instances that need their warmup. Pure: no React, no DOM.
 */
import { ALL_COMP } from './data.ts';
import { analyze, chaosVictim, loseOne, simGraph } from './engine.ts';
import { fmtSeconds, runTimeline, type Moment, type Point } from './timeline.ts';
import type { ComponentCatalog, Graph } from './types.ts';

export type FaultKind = 'chaos' | 'thirdparty' | 'cron' | 'region' | 'surge';
export interface Fault {
  kind: FaultKind;
  /** region: which one goes down */
  region?: string;
  /** surge: the traffic × this */
  mult?: number;
}

export const FAULT_LABEL: Readonly<Record<FaultKind, string>> = {
  chaos: 'Chaos: أكتر component عليه ضغط يقع',
  thirdparty: 'الـ 3rd party واقع',
  cron: 'Cron burst',
  region: 'Region واقع',
  surge: 'ضغط مفاجئ ×3',
};
export const SURGE_MULT = 3;

/** The experiment's clock: a calm start, the faults for the middle stretch, then calm again (seconds). */
export const EXPERIMENT = { duration: 300, steps: 60, from: 100, to: 200, /** an empty cache fills again in this long */ cold: 45 } as const;

const baseOf = (G: Graph, id: string, comp: ComponentCatalog) => {
  const n = G.nodes.find((x) => x.id === id);
  return n ? comp[n.type]?.base || n.type : '';
};

/** Which faults make sense for this design (there must be something for the fault to hit). */
export function availableFaults(G: Graph, comp: ComponentCatalog = ALL_COMP): { kind: FaultKind; region?: string }[] {
  G = simGraph(G);
  const out: { kind: FaultKind; region?: string }[] = [];
  if (G.nodes.some((n) => (comp[n.type]?.base || n.type) !== 'client')) out.push({ kind: 'chaos' });
  if (G.nodes.some((n) => baseOf(G, n.id, comp) === 'thirdparty')) out.push({ kind: 'thirdparty' });
  if (G.nodes.some((n) => baseOf(G, n.id, comp) === 'cron')) out.push({ kind: 'cron' });
  for (const r of [...new Set(G.nodes.map((n) => n.region).filter((r): r is string => !!r))].sort()) out.push({ kind: 'region', region: r });
  out.push({ kind: 'surge' });
  return out;
}

export const faultKey = (f: Fault): string => f.kind + (f.region ? ':' + f.region : '');

/** What the faults, together, do to the design while they last. */
export function applyFaults(G: Graph, faults: Fault[], comp: ComponentCatalog = ALL_COMP): Required<Pick<Moment, 'mult' | 'dead' | 'lose' | 'cronBurst'>> & { coldCaches: boolean } {
  G = simGraph(G);
  const dead = new Set<string>();
  const lose: Record<string, number> = {};
  let mult = 1;
  let cronBurst = false;
  for (const f of faults) {
    if (f.kind === 'surge') mult *= f.mult && f.mult > 0 ? f.mult : SURGE_MULT;
    else if (f.kind === 'cron') cronBurst = true;
    else if (f.kind === 'thirdparty') G.nodes.forEach((n) => { if (baseOf(G, n.id, comp) === 'thirdparty') dead.add(n.id); });
    else if (f.kind === 'region') G.nodes.forEach((n) => { if (f.region && n.region === f.region) dead.add(n.id); });
    else if (f.kind === 'chaos') {
      const v = chaosVictim(G, analyze(G, { mult }, comp));
      if (v) {
        const o = loseOne(G, v);
        o.dead?.forEach((d) => dead.add(d));
        Object.entries(o.lose || {}).forEach(([k, c]) => (lose[k] = (lose[k] || 0) + c));
      }
    }
  }
  // chaos picked one that the other faults already took: nothing more to say
  const coldCaches = [...dead].some((id) => ['cache', 'cdn'].includes(baseOf(G, id, comp)));
  return { mult, dead: [...dead], lose, cronBurst, coldCaches };
}

export interface Experiment {
  points: Point[];
  /** seconds: the faults last from `from` to `to` */
  from: number;
  to: number;
  /** success before the faults */
  baseline: number;
  /** success while they last: the average, and the worst moment */
  during: number;
  worst: number;
  /** nothing changed: the faults did not hurt */
  unhurt: boolean;
  /** success is back to what it was before, by the end of the run */
  recovered: boolean;
  /** seconds from the end of the faults to being back (0 when it never fell) */
  recoverySec: number | null;
  /** the end of the run, for the case it did not recover */
  after: number;
  sentence: string;
}

/** Run the faults in the middle of the experiment and say what happened. With no faults, a calm run. */
export function runExperiment(G: Graph, faults: Fault[], comp: ComponentCatalog = ALL_COMP): Experiment {
  const { duration, steps, from, to, cold } = EXPERIMENT;
  const fx = faults.length ? applyFaults(G, faults, comp) : null;
  const schedule = (t: number): Moment => {
    if (!fx) return { mult: 1 };
    if (t >= from && t < to) return { mult: fx.mult, dead: fx.dead, lose: fx.lose, cronBurst: fx.cronBurst };
    // what came back from the dead starts empty
    if (t >= to && fx.coldCaches) return { mult: 1, hitScale: Math.min(1, (t - to) / cold) };
    return { mult: 1 };
  };
  const points = runTimeline(G, schedule, duration, steps, comp);
  const pre = points.filter((p) => p.t < from);
  const inside = points.filter((p) => p.t >= from && p.t < to);
  const baseline = pre.length ? pre[pre.length - 1].success : points[0].success;
  const during = inside.reduce((s, p) => s + p.success, 0) / Math.max(1, inside.length);
  const worst = inside.reduce((m, p) => Math.min(m, p.success), 1);
  const unhurt = worst >= baseline - 0.005;
  const back = points.find((p) => p.t >= to && p.success >= baseline - 0.005 - 0.01 * baseline);
  const recovered = !!back;
  const recoverySec = unhurt ? 0 : back ? back.t - to : null;
  const after = points[points.length - 1].success;
  const pct = (v: number) => Math.round(v * 100) + '%';
  const sentence = !faults.length
    ? 'اختار fault أو أكتر وشغّل التجربة.'
    : unhurt
      ? 'الفشل ده ما أثرش: النجاح فضل ' + pct(worst) + '.'
      : 'نجاح وقت الفشل ' + pct(during) + '، ورجع؟ ' + (recovered ? 'آه' + (recoverySec ? ' (بعد ' + fmtSeconds(recoverySec) + ')' : ' (على طول)') : 'لأ، لسه ' + pct(after) + ' في آخر التجربة');
  return { points, from, to, baseline, during, worst, unhurt, recovered, recoverySec, after, sentence };
}
