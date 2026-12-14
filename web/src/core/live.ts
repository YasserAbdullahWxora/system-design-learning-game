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

/** The small line under the name: "490 req/s · 62%", "490 req/s" for the user, or why it shows nothing. */
export function liveLine(l: NodeLive, isClient = false): string {
  if (l.state === 'dead') return 'واقع';
  if (l.state === 'idle') return 'مفيش طلبات';
  return isClient ? `${formatRps(l.rps)} req/s` : `${formatRps(l.rps)} req/s · ${l.pct}%`;
}

/** Whose numbers they are: the user and a Scheduler send work (no %), a 3rd party's % is of its rate limit. */
export type LiveRole = 'client' | 'cron' | 'external' | 'node';

/** The role of a component type for its card: by what it behaves like (`base` of a custom component). */
export function liveRole(behavesLike: string): LiveRole {
  return behavesLike === 'client' ? 'client' : behavesLike === 'cron' ? 'cron' : behavesLike === 'thirdparty' ? 'external' : 'node';
}

/** What the numbers on the card mean, for the hover card: one line per number, with this component's own values. */
export function liveHelp(l: NodeLive, role: LiveRole | boolean = 'node'): { k: string; v: string }[] {
  if (typeof role === 'boolean') role = role ? 'client' : 'node';
  const isClient = role === 'client';
  if (l.state === 'dead') return [{ k: 'واقع', v: 'الـ component ده واقع، مفيش طلبات بتعدي منه.' }];
  if (l.state === 'idle') return [{ k: 'مفيش طلبات', v: 'مفيش طلبات بتوصل له، مش متوصل بحاجة جاية من المستخدم.' }];
  const rps = formatRps(l.rps);
  if (isClient)
    return [
      {
        k: `${rps} req/s`,
        v: `مجموع الطلبات اللي كل المستخدمين بيبعتوها للسيستم في الثانية (مش سرعة النت). يعني حوالي ${formatRps(l.rps * 10)} مستخدم فاتحين في اللحظة دي، كل واحد بيبعت طلب كل 10 ثواني تقريبًا.`,
      },
    ];
  if (role === 'cron')
    return [
      {
        k: `${rps} req/s`,
        v: 'الشغل اللي الـ Scheduler بيبعته في الثانية لوحده، من غير ما مستخدم يطلب. وقت «شغّل الـ cron دلوقتي» بيبقى 300 مرة واحدة.',
      },
    ];
  const cap = l.pct > 0 ? formatRps((l.rps * 100) / l.pct) : null;
  const how =
    l.state === 'over' ? 'فوق طاقته، فطلبات بتستنى أو بتقع.' : l.state === 'busy' ? 'قرّب يتملي، فوق 75% بيبدأ يبطّأ.' : 'مرتاح.';
  if (role === 'external')
    return [
      { k: `${rps} req/s`, v: 'عدد المرات اللي سيستمك بيكلّم فيها الخدمة دي كل ثانية.' },
      { k: `${l.pct}%`, v: `قربت قد إيه من الحد اللي الخدمة بتسمح بيه (rate limit)${cap ? `، حوالي \u2068${cap} req/s\u2069` : ''}: ${how}` },
    ];
  return [
    { k: `${rps} req/s`, v: 'عدد الطلبات اللي بتوصل للـ component ده كل ثانية.' },
    { k: `${l.pct}%`, v: `هو مليان قد إيه من طاقته${cap ? ` (يقدر يشيل حوالي \u2068${cap} req/s\u2069)` : ''}: ${how}` },
  ];
}

/** C9: why requests fail at a card, in plain words: what is wrong, and what to do about it. */
export interface FailReason {
  /** Short, fits on the card: «مفيش Worker». */
  text: string;
  /** What to do. */
  fix: string;
  /** Share of all the requests that die here, in percent. */
  pct: number;
}

const FAIL_WHY: Record<string, [string, string]> = {
  'no-path': ['مفيش طريق للطلب', 'وصّل المستخدم بـ App أو Load Balancer.'],
  'cdn-dead-end': ['الـ CDN مش موصول بحاجة بعده', 'وصّله بالسيرفر أو الـ Storage اللي هيجيب منه الملفات.'],
  'lb-dead-end': ['مفيش App بعد الـ Load Balancer', 'وصّله بسيرفر App واحد على الأقل.'],
  'gateway-dead-end': ['مفيش App بعد الـ Gateway', 'وصّله بالسيرفرات اللي بيوزّع عليها.'],
  'frontend-no-api': ['مش موصول بـ API', 'وصّله بـ Gateway أو Load Balancer أو App.'],
  'no-db': ['مفيش Database', 'وصّله بـ Database، أو راجع نوع الطلب اللي الوصلة بتسمح بيه.'],
  'no-store': ['مفيش مكان للرفع', 'وصّله بـ Queue أو Storage.'],
  'cache-write': ['الـ Cache مش بياخد كتابة', 'خلّي الكتابة تروح للـ Database مباشرة (الوصلة تبقى read بس).'],
  'cache-miss-dead-end': ['الـ Cache مش موصول بـ Database', 'وصّل الـ Cache بالـ Database علشان الـ miss يلاقي حاجة.'],
  'replica-upload': ['الـ Replica مش بتاخد رفع', 'وجّه الرفع لـ Storage أو Queue بدل الـ Replica.'],
  'queue-no-worker': ['مفيش Worker', 'وصّل الـ Queue بـ Worker يسحب منها.'],
  'topic-no-sub': ['مفيش مشترك في الـ Topic', 'وصّل الـ Topic بـ Worker أو App يستقبل منه.'],
  'search-write': ['الـ Search Index مش بياخد الكتابة دي', 'غذّيه بوصلة async من الـ Database.'],
  'search-empty': ['الـ Search Index فاضي', 'وصّل له وصلة async من الـ Database أو Worker.'],
  'cron-no-target': ['الـ Scheduler مش موصول بحاجة', 'وصّله بـ Queue أو Worker.'],
  'external-down': ['الخدمة الخارجية واقعة', 'حط Queue و Worker بين الـ App والخدمة، علشان الطلب ميستناهاش.'],
  timeout: ['الـ call أبطأ من الـ timeout', 'زوّد الـ timeout، أو سرّع اللي وراه (Cache، نسخ أكتر).'],
  'rate-limited': ['الـ Rate Limiter رفض الزيادة (429)', 'ارفع الـ limit لو اللي وراه يستحمل، أو زوّد قدرته.'],
  'circuit-open': ['الـ Circuit Breaker مفتوح: اللي وراه فاشل', 'قوّي اللي وراه علشان يرجع يشتغل، والـ breaker هيقفل.'],
  cycle: ['الطلب بيلف في دايرة', 'شيل الوصلة اللي بترجّع الطلب لورا.'],
  unknown: ['نوع component مش معروف', 'بدّله بـ component من المكتبة.'],
};

/**
 * Why a card fails requests, or null when it fails none (or is idle / dead: its own state says that).
 * A broken connection says what is missing; a card that is simply too small says it is over its capacity.
 */
export function failReason(
  an: Pick<Analysis, 'util' | 'failAt'> & { dead?: Set<string>; stats?: { total: number } } | null | undefined,
  id: string,
): FailReason | null {
  if (!an || an.dead?.has(id)) return null;
  const total = an.stats?.total || 0;
  const at = an.failAt?.[id];
  if (at) {
    let top: string | null = null;
    for (const [why, m] of Object.entries(at)) if (m > 1e-9 && (!top || m > at[top])) top = why;
    if (top) {
      const [text, fix] = FAIL_WHY[top] || ['الطلبات بتقع هنا', 'راجع وصلات الـ component ده.'];
      return { text, fix, pct: total > 0 ? Math.round((at[top] / total) * 100) : 0 };
    }
  }
  const u = an.util?.[id] || 0;
  if (u > OVER_AT) return {
    text: 'فوق طاقته: ' + Math.round((1 - 1 / u) * 100) + '% بتقع',
    fix: 'زوّد الـ instances أو الـ capacity، أو شيل عنه حمل بـ Cache أو Queue.',
    pct: 0,
  };
  return null;
}
