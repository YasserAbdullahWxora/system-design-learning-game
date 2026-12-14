/*
 * Requirements: what a design has to meet, so the Playground's numbers turn into decisions.
 * A requirement is plain data (a kind and a target); `checkRequirements` judges an evaluation against it and,
 * for a miss, says why and which components to look at. Each use case has its own (USECASE_REQUIREMENTS);
 * the student's own design gets DEFAULT_REQUIREMENTS.
 * Targets are picked from each use case's story, so some start out missed and need a real change
 * (shortener's own notes say the Load Balancer is still a SPOF; feed's Database runs at 91%). Each miss is fixed by
 * what its hint says (test/requirements.test.ts checks that).
 */
import { ALL_COMP } from './data.ts';
import type { ComponentCatalog, Evaluation, Graph } from './types.ts';

export type Requirement =
  /** at the peak, at least this share of requests succeed (0..1) */
  | { kind: 'success'; min: number }
  /** at the peak, a request takes at most this long (ms) */
  | { kind: 'latency'; max: number }
  /** at most this many single points of failure (0 = survives losing any one component) */
  | { kind: 'spof'; max: number }
  /** at the peak, no component runs above this share of its capacity (room to grow) */
  | { kind: 'headroom'; max: number }
  /** at the peak, the Database (and its replicas) run at most this share of capacity */
  | { kind: 'db'; max: number }
  /** heavy work (uploads) goes through a Queue to Workers, never straight through the app */
  | { kind: 'background' }
  /** at most this many components besides the user (an MVP stays simple) */
  | { kind: 'components'; max: number };

export interface RequirementResult {
  /** the requirement's kind (unique within one list) */
  id: Requirement['kind'];
  label: string;
  ok: boolean;
  /** what the design has now, e.g. "125ms" */
  value: string;
  /** for a miss: why, and what to change */
  fix?: string;
  /** the components the miss is about (the panel jumps to them) */
  ids: string[];
}

const pct = (v: number) => Math.round(v * 100) + '%';
const pctTarget = (v: number) => (Math.round(v * 1000) / 10).toString() + '%';

export const DEFAULT_REQUIREMENTS: Requirement[] = [
  { kind: 'success', min: 0.99 },
  { kind: 'latency', max: 200 },
  { kind: 'spof', max: 0 },
];

export const USECASE_REQUIREMENTS: Record<string, Requirement[]> = {
  // an MVP: it has to work and stay small; a SPOF is fine at this size
  blog: [{ kind: 'success', min: 0.99 }, { kind: 'latency', max: 150 }, { kind: 'components', max: 3 }],
  // read-heavy and public: fast, and it must not go down
  shortener: [{ kind: 'success', min: 0.999 }, { kind: 'latency', max: 150 }, { kind: 'spof', max: 0 }],
  // the Database is the thing to protect; photos are processed in the background
  feed: [{ kind: 'success', min: 0.99 }, { kind: 'latency', max: 200 }, { kind: 'db', max: 0.85 }, { kind: 'background' }],
  // heavy files: the CDN serves them, transcoding happens in the background, and the workers need room
  video: [{ kind: 'success', min: 0.99 }, { kind: 'latency', max: 150 }, { kind: 'background' }, { kind: 'headroom', max: 0.8 }],
  // a flash sale: every order counts, the spike can be bigger than planned, and nothing may take the site down
  shop: [{ kind: 'success', min: 0.999 }, { kind: 'headroom', max: 0.8 }, { kind: 'spof', max: 0 }, { kind: 'background' }],
  // chat: every message is a write, so the Database is what to protect; media is processed in the background
  chat: [{ kind: 'success', min: 0.99 }, { kind: 'latency', max: 200 }, { kind: 'db', max: 0.85 }, { kind: 'background' }],
  // payments: a payment is never lost and never fails; the outside gateway makes every request slower, so the latency target is looser
  payments: [{ kind: 'success', min: 0.999 }, { kind: 'latency', max: 400 }, { kind: 'db', max: 0.85 }, { kind: 'background' }],
  // search: reads are the whole story, and the App Servers need room for a busy day
  search: [{ kind: 'success', min: 0.99 }, { kind: 'latency', max: 150 }, { kind: 'headroom', max: 0.8 }],
  // notifications: all in the background, so the Workers decide the speed and need room
  notifications: [{ kind: 'success', min: 0.99 }, { kind: 'background' }, { kind: 'headroom', max: 0.8 }],
  // ride-hailing: the location writes outgrow one Database
  ride: [{ kind: 'success', min: 0.99 }, { kind: 'latency', max: 200 }, { kind: 'db', max: 0.85 }, { kind: 'headroom', max: 0.8 }],
  // B4: the other solutions of a use case are judged by the same requirements as the use case itself
  'shortener-cheap': [{ kind: 'success', min: 0.999 }, { kind: 'latency', max: 150 }, { kind: 'spof', max: 0 }],
  'shortener-robust': [{ kind: 'success', min: 0.999 }, { kind: 'latency', max: 150 }, { kind: 'spof', max: 0 }],
  'shop-cheap': [{ kind: 'success', min: 0.999 }, { kind: 'headroom', max: 0.8 }, { kind: 'spof', max: 0 }, { kind: 'background' }],
  'shop-robust': [{ kind: 'success', min: 0.999 }, { kind: 'headroom', max: 0.8 }, { kind: 'spof', max: 0 }, { kind: 'background' }],
  // B6: incidents open broken: these fail as drawn and hold after the fix (test/stories.test.ts)
  'incident-stampede': [{ kind: 'success', min: 0.99 }, { kind: 'latency', max: 150 }, { kind: 'db', max: 0.85 }],
  'incident-retry': [{ kind: 'success', min: 0.99 }, { kind: 'latency', max: 400 }, { kind: 'background' }, { kind: 'db', max: 0.85 }],
  'incident-region': [{ kind: 'success', min: 0.999 }, { kind: 'spof', max: 0 }, { kind: 'headroom', max: 0.8 }],
};

/** The requirements for the use case on the board (null = the student's own design). */
export function requirementsFor(useCase: string | null | undefined): Requirement[] {
  return (useCase && USECASE_REQUIREMENTS[useCase]) || DEFAULT_REQUIREMENTS;
}

/** What a requirement asks, in words (the use case card lists these before anything runs). */
export function requirementLabel(r: Requirement): string {
  switch (r.kind) {
    case 'success': return 'الطلبات تنجح ' + pctTarget(r.min) + ' أو أكتر وقت الذروة';
    case 'latency': return 'الطلب ياخد ' + r.max + 'ms أو أقل وقت الذروة';
    case 'spof': return r.max === 0 ? 'يستحمل وقوع أي component لوحده (مفيش SPOF)' : 'مش أكتر من ' + r.max + ' SPOF';
    case 'headroom': return 'كل component شغال على ' + pct(r.max) + ' أو أقل وقت الذروة';
    case 'db': return 'الـ Database شغالة على ' + pct(r.max) + ' أو أقل وقت الذروة';
    case 'background': return 'الشغل التقيل (الرفع) بيتعالج في الخلفية';
    case 'components': return 'مش أكتر من ' + r.max + ' components';
  }
}

/** Judge an evaluation against requirements. `G` is the graph that was evaluated (for names and ids). */
export function checkRequirements(m: Evaluation, G: Graph, reqs: Requirement[], comp: ComponentCatalog = ALL_COMP): RequirementResult[] {
  const byId = new Map(G.nodes.map((n) => [n.id, n]));
  const name = (id: string | null | undefined) => {
    const n = id ? byId.get(id) : undefined;
    return n ? comp[n.type]?.label || n.type : '';
  };
  const behaves = (type: string) => comp[type]?.base || type;
  const real = G.nodes.filter((n) => n.type !== 'client');
  const p = m.peak;
  const bn = p.bottleneck;

  return reqs.map((r): RequirementResult => {
    const label = requirementLabel(r);
    switch (r.kind) {
      case 'success': {
        const ok = p.success >= r.min;
        return {
          id: r.kind, label, ok, value: pct(p.success), ids: !ok && bn ? [bn] : [],
          fix: ok ? undefined : bn && p.util[bn] > 1.02
            ? 'الطلبات بتقع عند ' + name(bn) + ' (شغال على ' + pct(p.util[bn]) + '). زوّد منه أو خفّف عنه بـ Cache.'
            : 'في طلبات مش لاقية طريق تكمّل. شوف الملاحظات تحت.',
        };
      }
      case 'latency': {
        const ok = p.latency <= r.max;
        return {
          id: r.kind, label, ok, value: p.latency > 9000 ? '--' : Math.round(p.latency) + 'ms', ids: [],
          fix: ok ? undefined : 'كل خطوة في الطريق بتزود وقت. Cache قدام الـ Database أو CDN للملفات بيقصّروا الطريق.',
        };
      }
      case 'spof': {
        const ok = m.spof <= r.max;
        return {
          id: r.kind, label, ok, value: m.spof ? m.spof + ' SPOF' : 'مفيش', ids: ok ? [] : m.spofIds,
          fix: ok ? undefined : 'لو ' + m.spofIds.map(name).join(' أو ') + ' وقع، الموقع يقف. حط من كل واحد اتنين.',
        };
      }
      case 'headroom': {
        const ok = p.maxUtil <= r.max;
        return {
          id: r.kind, label, ok, value: pct(p.maxUtil), ids: !ok && bn ? [bn] : [],
          fix: ok ? undefined : name(bn) + ' شغال على ' + pct(p.maxUtil) + ' وقت الذروة. أي زيادة صغيرة هتوقعه: زوّد منه.',
        };
      }
      case 'db': {
        const dbs = G.nodes.filter((n) => ['db', 'replica'].includes(behaves(n.type)))
        const ok = m.dbUtil <= r.max;
        const hot = dbs.reduce<string | null>((a, n) => (a && (p.util[a] || 0) >= (p.util[n.id] || 0) ? a : n.id), null);
        return {
          id: r.kind, label, ok, value: dbs.length ? pct(m.dbUtil) : '--', ids: !ok && hot ? [hot] : [],
          fix: ok ? undefined : dbs.length
            ? name(hot) + ' شغالة على ' + pct(m.dbUtil) + '. زوّد Read Replica تشيل جزء من القراءة عنها (الكتابة كلها لازم تروح للـ Database).'
            : 'مفيش Database في التصميم.',
        };
      }
      case 'background': {
        const up = m.base.traffic.upload || 0;
        const share = up ? m.base.stats.uploadViaQueue / up : 1;
        const ok = share >= 0.9;
        return {
          id: r.kind, label, ok, value: up ? pct(share) : 'مفيش رفع', ids: [],
          fix: ok ? undefined : 'الرفع بيعدّي على الـ App والمستخدم مستني. ودّيه Queue، والـ Workers يخلّصوه في الخلفية.',
        };
      }
      case 'components': {
        const ok = real.length <= r.max;
        return {
          id: r.kind, label, ok, value: String(real.length), ids: [],
          fix: ok ? undefined : 'عندك ' + real.length + ' components. في MVP كل زيادة تكلفة وتعقيد من غير فايدة.',
        };
      }
    }
  });
}
