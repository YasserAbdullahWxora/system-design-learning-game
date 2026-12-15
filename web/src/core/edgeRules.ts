/*
 * What kind of connection an arrow is (Real tool, R1). Pure: no React, no DOM.
 *
 * Every component has a behavior. For a known pair of behaviors (service → database, database → replica,
 * queue → worker…) the connection is decided by the system (`auto: true`) and shown as a faded label.
 * The pairs that are a real design decision (service ↔ service, service ↔ 3rd party) start as `HTTP API · sync`
 * and the student picks (`auto: false`).
 */
import { ALL_COMP } from './data.ts';
import type { BaseType, ComponentCatalog } from './types.ts';

/** How a component acts on the board, whatever it is called. */
export type Behavior =
  | 'client' // the user: sends requests
  | 'edge' // CDN, load balancer: passes requests on
  | 'service' // runs logic
  | 'store' // database, replica: the data
  | 'cache'
  | 'blob' // object storage: files
  | 'index' // search index: a copy of the data, filled in the background (R3)
  | 'queue' // each message goes to one worker
  | 'topic' // each message goes to every subscriber (R3)
  | 'worker' // background work
  | 'trigger' // cron / scheduler (R3)
  | 'external'; // 3rd-party API (R3)

export type EdgeKind = 'sync' | 'async' | 'replication';

export interface EdgeRule {
  kind: EdgeKind;
  /** The label on the arrow: `SQL`, `HTTP API`, `Consume`… */
  protocol: string;
  /** true = the system picked it; false = a design decision the student makes. */
  auto: boolean;
  /** A short note for the inspector when the arrow is unusual (e.g. a cache calling the database). */
  note?: string;
  /** The word is obvious (an app server talking SQL to the database, or to the cache): no word on the arrow. */
  quiet?: boolean;
}

export const EDGE_KINDS: readonly EdgeKind[] = ['sync', 'async', 'replication'];

/** The start of a design decision (service ↔ service, service ↔ 3rd party). */
export const DECISION_DEFAULT: EdgeRule = { kind: 'sync', protocol: 'HTTP API', auto: false };

/** The choices offered for a decision edge (R2 shows them). */
export const DECISION_PROTOCOLS: readonly { kind: EdgeKind; protocol: string }[] = [
  { kind: 'sync', protocol: 'HTTP API' },
  { kind: 'sync', protocol: 'gRPC' },
  { kind: 'async', protocol: 'Event' },
  { kind: 'async', protocol: 'Webhook' },
];

const BUILTIN_BEHAVIOR: Readonly<Record<BaseType, Behavior>> = {
  client: 'client',
  cdn: 'edge',
  lb: 'edge',
  app: 'service',
  cache: 'cache',
  db: 'store',
  replica: 'store',
  queue: 'queue',
  worker: 'worker',
  storage: 'blob',
  // the Advanced block (R3)
  gateway: 'edge',
  frontend: 'service',
  search: 'index',
  topic: 'topic',
  cron: 'trigger',
  thirdparty: 'external',
  wsgateway: 'edge',
  push: 'external',
};

/** The behavior of a component type. A custom component behaves like its `base`; an unknown type like a service. */
export function behaviorOf(type: string, comp: ComponentCatalog = ALL_COMP): Behavior {
  const own = BUILTIN_BEHAVIOR[type as BaseType];
  if (own) return own;
  const base = comp[type]?.base;
  return (base && BUILTIN_BEHAVIOR[base]) || 'service';
}

const rule = (kind: EdgeKind, protocol: string): EdgeRule => ({ kind, protocol, auto: true });

/** What a caller (service or worker) uses to reach each kind of data / async component. */
const FROM_CALLER: Partial<Record<Behavior, EdgeRule>> = {
  store: { ...rule('sync', 'SQL'), quiet: true },
  cache: { ...rule('sync', 'Cache'), quiet: true },
  blob: rule('sync', 'Object API'),
  queue: rule('async', 'Enqueue'),
  topic: rule('async', 'Publish'),
  index: rule('sync', 'Search'),
};

export const CACHE_NOTE = 'كده الـ Cache هو اللي بيروح للـ Database لما ميلاقيش الحاجة (read-through). المعتاد (cache-aside): الـ App Server يكلّم الـ Cache والـ Database هو بنفسه.';

const isCaller = (b: Behavior) => b === 'service' || b === 'worker';

/** The connection an arrow from `from` to `to` gets, by the two behaviors. */
export function ruleForBehaviors(from: Behavior, to: Behavior): EdgeRule {
  // design decisions: the student picks
  if (from === 'service' && to === 'service') return { ...DECISION_DEFAULT };
  if ((isCaller(from) && to === 'external') || (from === 'external' && isCaller(to))) return { ...DECISION_DEFAULT };

  if (from === 'client') return rule('sync', 'HTTPS');
  if (from === 'edge') return rule('sync', 'HTTP');
  if (from === 'store' && to === 'store') return rule('replication', 'Replication');
  if ((from === 'store' || from === 'blob') && (to === 'store' || to === 'cache' || to === 'blob')) return rule('async', 'Sync');
  // the search index is filled in the background (change data capture, or a worker that indexes)
  if ((from === 'store' || from === 'blob') && to === 'index') return rule('async', 'Index');
  if (from === 'worker' && to === 'index') return rule('async', 'Index');
  // cache-aside is the usual way: the app reads the cache, and on a miss reads the database itself
  if (from === 'cache' && (to === 'store' || to === 'blob')) return { ...rule('sync', 'Read-through'), note: CACHE_NOTE };
  if (from === 'queue' || from === 'topic') return rule('async', 'Consume');
  if (from === 'trigger') return rule('async', 'Schedule');
  if (isCaller(from) && FROM_CALLER[to]) return { ...FROM_CALLER[to] };
  if (from === 'worker' && to === 'service') return rule('sync', 'HTTP API');
  return rule('sync', 'HTTP');
}

/** One choice the connect picker / inspector offers: a protocol, its kind, and a one-line why. */
export interface EdgeOption { kind: EdgeKind; protocol: string; hint: string }

const opt = (kind: EdgeKind, protocol: string, hint: string): EdgeOption => ({ kind, protocol, hint });

const O = {
  http: opt('sync', 'HTTP API', 'الأشهر: request وبيستنى الـ response.'),
  grpc: opt('sync', 'gRPC', 'أسرع وأخف بين services جوه السيستم.'),
  event: opt('async', 'Event', 'بيبعت حدث ويكمّل، التاني يشتغل براحته.'),
  webhook: opt('async', 'Webhook', 'الطرف التاني هو اللي بيكلّمك لما حاجة تحصل.'),
};

/** Extra choices that make sense for a pair beyond what the rule says (never ones that don't, like Event to a replica). */
function extrasFor(from: Behavior, to: Behavior): EdgeOption[] {
  if (from === 'client') return [opt('sync', 'WebSocket', 'وصلة مفتوحة على طول: للـ realtime (chat، notifications).')];
  if (from === 'edge') return [opt('sync', 'gRPC', 'لو الـ service جوه بتتكلم gRPC.')];
  if (from === 'store' && to === 'store') return [opt('replication', 'Sync replication', 'الـ write مايخلصش غير لما النسخة تاخده: أبطأ، بس مفيش داتا بتضيع.')];
  if (from === 'cache' && to === 'store') {
    return [
      opt('sync', 'Write-through', 'كل write بيروح للـ Cache والـ Database مع بعض.'),
      opt('async', 'Write-behind', 'الـ Cache بيكتب في الـ Database بعدين: أسرع، بس ممكن داتا تضيع.'),
    ];
  }
  if (isCaller(from) && to === 'blob') return [opt('sync', 'Signed URL', 'الـ client بيرفع / ينزّل الملف على طول بلينك مؤقت.')];
  if (from === 'worker' && to === 'service') return [O.grpc];
  return [];
}

const RULE_HINT: Partial<Record<string, string>> = {
  HTTPS: 'المستخدم بيبعت request عادي.',
  HTTP: 'بيعدّي الـ request للي وراه.',
  SQL: 'query: بيقرا أو يكتب ويستنى النتيجة.',
  Cache: 'بيقرا من الذاكرة الأول، أسرع بكتير.',
  'Object API': 'بيرفع أو ينزّل ملفات.',
  Enqueue: 'بيحط message في الطابور ويكمّل.',
  Publish: 'بيبعت message لكل المشتركين.',
  Search: 'بيسأل الـ search index.',
  Replication: 'النسخة بتتنقل لوحدها في الخلفية (async).',
  Sync: 'الداتا بتتنسخ في الخلفية.',
  Index: 'الـ index بيتملي في الخلفية.',
  'Read-through': 'لو الـ Cache مالقاش الحاجة، بيجيبها هو من الـ Database.',
  Consume: 'الـ worker بياخد الـ messages ويشتغل عليها.',
  Schedule: 'بيشغّل الشغل في ميعاد ثابت.',
};

/** What makes sense to connect `from` → `to` with, best first. Decision pairs offer the decision protocols. */
export function optionsForBehaviors(from: Behavior, to: Behavior): EdgeOption[] {
  if (from === 'service' && to === 'service') return [O.http, O.grpc, O.event, O.webhook];
  // a 3rd party reaches you with a webhook (or calls your API); you reach it with its API
  if (from === 'external' && isCaller(to)) return [O.webhook, O.http];
  if (isCaller(from) && to === 'external') return [O.http, O.grpc, O.webhook];
  const r = ruleForBehaviors(from, to);
  const first = opt(r.kind, r.protocol, RULE_HINT[r.protocol] || 'ده الطبيعي بين الاتنين دول.');
  return [first, ...extrasFor(from, to).filter((x) => x.protocol !== first.protocol)];
}

/** The choices for an arrow between two component types (custom components follow their base). */
export function optionsFor(fromType: string, toType: string, comp: ComponentCatalog = ALL_COMP): EdgeOption[] {
  const list = optionsForBehaviors(behaviorOf(fromType, comp), behaviorOf(toType, comp));
  // a read replica only serves reads: nothing writes into it but replication
  const replica = toType === 'replica' || comp[toType]?.base === 'replica';
  return replica ? list.filter((o) => !WRITES.has(o.protocol)) : list;
}

const WRITES = new Set(['Write-through', 'Write-behind']);

/** The connection an arrow between two component types gets (custom components follow their base). */
export function ruleFor(fromType: string, toType: string, comp: ComponentCatalog = ALL_COMP): EdgeRule {
  return ruleForBehaviors(behaviorOf(fromType, comp), behaviorOf(toType, comp));
}
