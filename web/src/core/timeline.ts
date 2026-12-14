/*
 * C15: traffic that changes with the time. The analysis answers «what happens at this load»; a timeline asks it again
 * and again as the load moves, and lets what takes time take time: an autoscaled component asks for instances when the
 * load rises and gets them only after their warmup (C16), a Cache that just started has an empty cache (thundering herd).
 * The same stepper runs the fault experiments (C12): a schedule says what is wrong at each moment.
 * Pure: no React, no DOM.
 */
import { ALL_COMP } from './data.ts';
import { analyze, autoOf, simGraph } from './engine.ts';
import type { AnalyzeOptions, ComponentCatalog, Graph } from './types.ts';

export type ProfileId = 'spike' | 'ramp' | 'day' | 'herd';

export interface Profile {
  id: ProfileId;
  label: string;
  hint: string;
  /** seconds the whole timeline lasts */
  duration: number;
  steps: number;
}

export const PROFILES: readonly Profile[] = [
  { id: 'spike', label: 'Spike', hint: 'الحمل بيقفز فجأة (إعلان، خبر) ويرجع بعد دقيقة', duration: 300, steps: 60 },
  { id: 'ramp', label: 'Ramp', hint: 'الحمل بيزيد بالتدريج من العادي للذروة', duration: 600, steps: 60 },
  { id: 'day', label: 'يوم كامل', hint: 'الليل هادي، وفي زحمة الغدا وزحمة أكبر بالليل', duration: 86400, steps: 96 },
  { id: 'herd', label: 'Thundering herd', hint: 'الكل بيرجع مرة واحدة والكاش فاضي (بعد قطعة أو flush)', duration: 300, steps: 60 },
];
export const profileOf = (id: ProfileId): Profile => PROFILES.find((p) => p.id === id) ?? PROFILES[0];

/** What is going on at one moment: the load (× the normal one) and whatever is wrong. */
export interface Moment {
  mult: number;
  /** how much of its hit rate a CDN / Cache has (1 = warm) */
  hitScale?: number;
  dead?: string[];
  lose?: Record<string, number>;
  cronBurst?: boolean;
}

/** The load profile as a schedule: `peak` is how many times the normal load it reaches. */
export function profileMoment(id: ProfileId, peak: number): (t: number) => Moment {
  const D = profileOf(id).duration;
  const P = Math.max(1, peak);
  switch (id) {
    case 'spike':
      return (t) => ({ mult: t >= 0.4 * D && t < 0.6 * D ? P : 1 });
    case 'ramp':
      return (t) => ({ mult: 1 + (P - 1) * Math.min(1, t / D) });
    case 'day':
      return (t) => {
        const h = (t / 3600) % 24;
        const bump = (c: number, w: number) => Math.exp(-(((h - c) / w) ** 2));
        const shape = Math.min(1, 0.55 * bump(12.5, 2.5) + bump(20.5, 2.5));
        return { mult: 0.3 + (P - 0.3) * shape };
      };
    case 'herd': {
      const t0 = 0.2 * D;
      return (t) => (t < t0 ? { mult: 1 } : { mult: 1 + (P - 1) * Math.exp(-(t - t0) / (0.05 * D)), hitScale: Math.min(1, (t - t0) / (0.15 * D)) });
    }
  }
}

export interface Point {
  /** seconds from the start */
  t: number;
  mult: number;
  success: number;
  latency: number;
  p95: number;
  hitScale: number;
  /** instances running now (autoscaled components only) */
  instances: Record<string, number>;
  /** something was broken at this moment (a fault) */
  faulty: boolean;
}

const optsOf = (m: Moment): AnalyzeOptions => ({
  mult: m.mult,
  ...(m.hitScale != null && m.hitScale < 1 ? { hitScale: m.hitScale } : {}),
  ...(m.dead?.length ? { dead: new Set(m.dead) } : {}),
  ...(m.lose && Object.keys(m.lose).length ? { lose: m.lose } : {}),
  ...(m.cronBurst ? { cronBurst: true } : {}),
});

/**
 * Run the design through a schedule. An autoscaled component works as it would for real: when the load asks for more
 * instances than are running or on their way, it asks for the missing ones, which serve after their warmup; when the
 * load falls it lets them go at once.
 */
export function runTimeline(G: Graph, schedule: (t: number) => Moment, duration: number, steps: number, comp: ComponentCatalog = ALL_COMP): Point[] {
  G = simGraph(G);
  const scalers = G.nodes.filter((n) => autoOf(n));
  const run: Record<string, number> = {};
  const pending: Record<string, { ready: number; n: number }[]> = {};
  const dt = duration / steps;
  const out: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i * dt;
    const m = schedule(t);
    const want = analyze(G, optsOf(m), comp);
    let a = want;
    if (scalers.length) {
      for (const n of scalers) {
        if (run[n.id] == null) { run[n.id] = want.instances[n.id]; pending[n.id] = []; }
        const q = pending[n.id];
        const release = () => { for (let k = q.length - 1; k >= 0; k--) if (q[k].ready <= t) { run[n.id] += q[k].n; q.splice(k, 1); } };
        release();
        const coming = q.reduce((x, p) => x + p.n, 0);
        const need = want.instances[n.id];
        if (need < run[n.id] + coming) {
          // the load fell: what was asked for and not here yet is cancelled first, then what runs is let go
          let over = run[n.id] + coming - need;
          while (over > 0 && q.length) { const last = q[q.length - 1]; const d = Math.min(last.n, over); last.n -= d; over -= d; if (last.n <= 0) q.pop(); }
          run[n.id] -= over;
        } else if (need > run[n.id] + coming) {
          q.push({ ready: t + autoOf(n)!.warmup, n: need - run[n.id] - coming });
          release();
        }
      }
      a = analyze(G, { ...optsOf(m), fixed: { ...run } }, comp);
    }
    out.push({
      t, mult: m.mult, success: a.success, latency: a.latency, p95: a.p95, hitScale: m.hitScale ?? 1,
      instances: Object.fromEntries(scalers.map((n) => [n.id, a.instances[n.id]])),
      faulty: !!(m.dead?.length || (m.lose && Object.keys(m.lose).length) || m.cronBurst),
    });
  }
  return out;
}

export interface TimelineSummary {
  /** the worst success of the whole run, and when (seconds) */
  minSuccess: number;
  minAt: number;
  /** seconds spent under `threshold` success */
  secondsBelow: number;
  threshold: number;
  /** the slowest p95 among the moments that worked (ms) */
  worstP95: number;
  /** highest load (× normal) */
  peakMult: number;
  /** instances each autoscaled component reached at most */
  maxInstances: Record<string, number>;
}

export function summarizeTimeline(points: Point[], threshold = 0.95): TimelineSummary {
  let minS = 1, minAt = 0, below = 0, p95 = 0, peak = 0;
  const maxI: Record<string, number> = {};
  const dt = points.length > 1 ? points[1].t - points[0].t : 0;
  for (const p of points) {
    if (p.success < minS) { minS = p.success; minAt = p.t; }
    if (p.success < threshold) below += dt;
    if (p.success > 0 && p.p95 < 9000) p95 = Math.max(p95, p.p95);
    peak = Math.max(peak, p.mult);
    for (const [id, v] of Object.entries(p.instances)) maxI[id] = Math.max(maxI[id] || 0, v);
  }
  return { minSuccess: minS, minAt, secondsBelow: below, threshold, worstP95: p95, peakMult: peak, maxInstances: maxI };
}

/** 45 ثانية، 3 دقايق، 6 ساعات: a duration the way a person says it. */
export function fmtSeconds(s: number): string {
  const r = Math.round(s);
  if (r < 90) return r + ' ثانية';
  if (r < 5400) return Math.round(r / 60) + ' دقيقة';
  return Math.round(r / 3600) + ' ساعة';
}
/** The clock time of a point on the «يوم كامل» profile: 20:30. */
export const fmtClock = (s: number): string => {
  const m = Math.round(s / 60);
  return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
};

/** The timeline in one sentence: «أقل نجاح 74% عند دقيقتين، وفضل تحت 95% لمدة 40 ثانية». */
export function describeTimeline(s: TimelineSummary, id: ProfileId): string {
  const at = id === 'day' ? fmtClock(s.minAt) : fmtSeconds(s.minAt);
  const pct = Math.round(s.minSuccess * 100);
  if (s.minSuccess >= s.threshold) return 'استحمل كل الوقت: أقل نجاح ' + pct + '%.';
  return 'أقل نجاح ' + pct + '% عند ' + (id === 'day' ? 'الساعة ' : '') + at + '، وفضل تحت ' + Math.round(s.threshold * 100) + '% لمدة ' + fmtSeconds(s.secondsBelow) + '.';
}
