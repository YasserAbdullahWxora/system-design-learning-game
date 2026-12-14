/*
 * B4 and B6: more templates on top of the ten use cases.
 *
 * B4, more than one solution for the same use case: «حل رخيص» and «حل بيستحمل» of Shortener and Shop. They share the
 * use case's load, requirements and «تقدير» numbers, so the only difference is the drawing: open one, pin its run
 * (C10), open the other, and the panel says what the extra money bought.
 *
 * B6, miniature incidents: a board that opens already broken (requirements that fail at first) with a short story and
 * the real outage it is modelled on. The student fixes it. Each incident lists its intended fix as data (INCIDENT_FIXES);
 * test/stories.test.ts checks with the engine that the requirements fail as drawn and pass after the fix.
 * The engine has no regions or retries yet, so each incident is told in what it does model: a missing Cache, a
 * Third-party called inside the request, a single point of failure at every layer.
 */
import type { BuiltinType, GraphEdge, GraphNode, UseCase } from './types.ts';
import { USECASES } from './usecases.ts';

const n = (id: string, type: string, x: number, y: number): GraphNode => ({ id, type: type as BuiltinType, x, y });
const e = (from: string, to: string): GraphEdge => ({ from, to });
const many = (ids: string[], to: string) => ids.map((id) => e(id, to));
const fan = (from: string, ids: string[]) => ids.map((id) => e(from, id));
const col = (prefix: string, type: string, count: number, x: number, y0: number, step: number) =>
  Array.from({ length: count }, (_, i) => n(prefix + (i + 1), type, x, y0 + i * step));
const ids = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => prefix + (i + 1));
const base = (id: string) => USECASES.find((u) => u.id === id)!;

/** One more solution of an existing use case: same story, load and requirements, another drawing. */
export interface Solution extends UseCase {
  /** the use case it is another solution of */
  family: string;
  /** «حل رخيص» */
  variant: string;
}

const solution = (family: string, suffix: string, variant: string, desc: string, points: string[], nodes: GraphNode[], edges: GraphEdge[]): Solution => {
  const b = base(family);
  return { id: family + '-' + suffix, family, variant, title: b.title + ': ' + variant, en: b.en, level: b.level, desc, points, traffic: b.traffic, farMs: b.farMs, spike: b.spike, nodes, edges };
};

const A4 = ids('a', 4);
const A5 = ids('a', 5);

export const SOLUTIONS: Solution[] = [
  solution('shortener', 'cheap', 'حل رخيص',
    'نفس الخدمة بأقل تكلفة: Load Balancer واحد، 4 سيرفرات، Cache وDatabase من غير Replica. بيستحمل الحمل العادي، بس أي component يقع الموقع يقف.',
    ['الأرخص: مفيش ولا نسخة احتياطية', 'بيعدّي الحمل، بس كل component فيه SPOF', 'ثبّت النتيجة وافتح «حل بيستحمل» وشوف التكلفة اشترت إيه'],
    [n('client', 'client', 15, 210), n('l1', 'lb', 140, 210), ...col('a', 'app', 4, 290, 30, 120), n('c1', 'cache', 450, 120), n('d1', 'db', 610, 210)],
    [e('client', 'l1'), ...fan('l1', A4), ...many(A4, 'c1'), ...many(A4, 'd1')]),
  solution('shortener', 'robust', 'حل بيستحمل',
    'نفس الخدمة بتستحمل وقوع أي component لوحده: اتنين Load Balancer، واتنين Cache، وReplica للـ Database. أغلى، بس مفيش SPOF.',
    ['اتنين من كل طبقة: لو واحد وقع التاني بيكمّل', 'الـ Replica بتشيل القراءة عن الـ Database', 'التكلفة أعلى: ده تمن إنه ميقعش'],
    [n('client', 'client', 15, 250), n('l1', 'lb', 140, 140), n('l2', 'lb', 140, 360), ...col('a', 'app', 4, 290, 30, 120), n('c1', 'cache', 450, 60), n('c2', 'cache', 450, 200), n('d1', 'db', 610, 210), n('r1', 'replica', 610, 350)],
    [e('client', 'l1'), e('client', 'l2'), ...fan('l1', A4), ...fan('l2', A4), ...many(A4, 'c1'), ...many(A4, 'c2'), ...many(A4, 'd1'), ...many(A4, 'r1'), e('d1', 'r1')]),
  solution('shop', 'cheap', 'حل رخيص',
    'متجر العروض بأقل تكلفة: Load Balancer واحد، 5 سيرفرات، Queue وWorker واحد، من غير CDN ومن غير Replica. بيعدّي الذروة، بس من غير هامش ولا حماية.',
    ['الطلبات لسه بتتعالج في الخلفية', 'مفيش CDN: السيرفرات هي اللي بتخدم الملفات', 'أي component يقع والمتجر يقف وقت العرض'],
    [n('client', 'client', 15, 200), n('l1', 'lb', 150, 200), ...col('a', 'app', 5, 300, 10, 90), n('c1', 'cache', 460, 110), n('d1', 'db', 620, 150), n('q1', 'queue', 460, 370), n('w1', 'worker', 620, 400)],
    [e('client', 'l1'), ...fan('l1', A5), ...A5.flatMap((a) => [e(a, 'c1'), e(a, 'd1'), e(a, 'q1')]), e('q1', 'w1')]),
  solution('shop', 'robust', 'حل بيستحمل',
    'متجر العروض اللي يستحمل: اتنين Load Balancer، 6 سيرفرات، CDN وReplica وWorkers زيادة. أغلى بحوالي 100$ في الشهر، بس بيعدّي الذروة وأي component يقع.',
    ['اتنين Load Balancer فمفيش SPOF', '6 سيرفرات تدّي هامش للذروة', 'الـ CDN والـ Replica بيشيلوا عن السيرفرات والـ Database'],
    [n('client', 'client', 15, 230), n('cdn1', 'cdn', 150, 20), n('l1', 'lb', 150, 160), n('l2', 'lb', 150, 330), ...col('a', 'app', 6, 300, 0, 80),
      n('c1', 'cache', 460, 110), n('d1', 'db', 620, 150), n('r1', 'replica', 620, 280), n('q1', 'queue', 460, 400), n('w1', 'worker', 620, 420), n('w2', 'worker', 770, 420)],
    [e('client', 'cdn1'), e('client', 'l1'), e('client', 'l2'), e('cdn1', 'l1'), ...fan('l1', ids('a', 3)), ...fan('l2', ['a4', 'a5', 'a6']),
      ...ids('a', 6).flatMap((a) => [e(a, 'c1'), e(a, 'd1'), e(a, 'r1'), e(a, 'q1')]), e('d1', 'r1'), e('q1', 'w1'), e('q1', 'w2')]),
];

/** A broken board with its story. */
export interface Incident extends UseCase {
  /** what happened, in a few lines */
  story: string;
  /** the real outage it is modelled on */
  source: string;
}

/** What the student has to add to fix an incident (checked by the golden test; never shown as a button). */
export interface IncidentFix {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export const INCIDENTS: Incident[] = [
  {
    id: 'incident-stampede', title: 'Cache stampede: الـ Database وقعت', en: 'Incident: Cache Stampede', level: 'متوسط',
    desc: 'صفحة مشهورة بتتقري آلاف المرات في الثانية، وكل قراءة بتروح للـ Database علطول. أول ما الضغط عدّى طاقتها، الطلبات بقت بتقع، والمستخدمين بيحاولوا تاني، فالحمل زاد أكتر.',
    story: 'الـ Cache اتمسح (أو وقع) في وقت الذروة، فكل الطلبات راحت للـ Database مرة واحدة. الـ Database اتخنقت، والتطبيق بقى بطيء ووقع. البورد دي بتبدأ من اللحظة دي: مفيش Cache قدام الـ Database.',
    source: 'مستوحى من: Facebook، سبتمبر 2010 («More Details on Today\'s Outage»): قيمة غلط في الـ cache خلّت كل العملاء يروحوا للـ Database في نفس الوقت.',
    points: ['شوف الـ Database شغالة على كام %', 'القراءة المتكررة مكانها الـ Cache مش الـ Database', 'الـ Cache لازم يبقى بين السيرفرات والـ Database'],
    traffic: { static: 10, read: 200, write: 15, upload: 0 }, farMs: 0, spike: 1.5,
    nodes: [n('client', 'client', 15, 200), n('l1', 'lb', 150, 200), ...col('a', 'app', 4, 300, 20, 120), n('d1', 'db', 480, 200)],
    edges: [e('client', 'l1'), ...fan('l1', A4), ...many(A4, 'd1')],
  },
  {
    id: 'incident-retry', title: 'Retry storm: مزود خارجي بطيء', en: 'Incident: Retry Storm', level: 'صعب',
    desc: 'الرفع والإشعارات بتكلم مزود خارجي جوه الطلب نفسه. لما المزود بقى بطيء، السيرفرات فضلت مستنية، والعملاء عملوا retry، فالحمل اتضاعف على نفس النظام المخنوق.',
    story: 'المزود الخارجي بدأ يرد ببطء. كل طلب رفع ماسك سيرفر مستني المزود، فالسيرفرات اتملت، والعملاء اتضايقوا وعملوا retry، فالحمل زاد على نظام واقع أصلا. البورد دي بتبدأ والرفع ماشي جوه الطلب نفسه.',
    source: 'مستوحى من: AWS DynamoDB، سبتمبر 2015 (post-event summary): الـ retries زوّدت الحمل على خدمة الـ metadata وهي أصلا مخنوقة.',
    points: ['الطلب مش لازم يستنى المزود الخارجي', 'الشغل الطويل مكانه Queue و Workers في الخلفية', 'الـ Queue بتشيل الزيادة بدل ما تنتقل للمستخدم'],
    traffic: { static: 10, read: 60, write: 8, upload: 40 }, farMs: 0, spike: 1.5,
    nodes: [n('client', 'client', 15, 200), n('l1', 'lb', 150, 200), ...col('a', 'app', 4, 300, 20, 120), n('x1', 'thirdparty', 480, 60), n('d1', 'db', 480, 300)],
    edges: [e('client', 'l1'), ...fan('l1', A4), ...many(A4, 'x1'), ...many(A4, 'd1')],
  },
  {
    id: 'incident-region', title: 'Region down: كل حاجة في مكان واحد', en: 'Incident: Region Down', level: 'صعب',
    desc: 'كل طبقة في النظام نسخة واحدة: Load Balancer واحد، سيرفر واحد، Cache وDatabase. أي حاجة منهم تقع والموقع كله يقف.',
    story: 'منطقة (region) كاملة وقعت وكل النظام كان فيها، ومفيش نسخة تانية في مكان تاني. الموقع وقف ساعات. البورد دي بتبدأ كل طبقة فيها مكان واحد. (الـ simulation لسه ما بيفصلش المناطق، فالعلاج هنا: اتنين من كل طبقة.)',
    source: 'مستوحى من: AWS S3، 28 فبراير 2017 (post-event summary): خدمة في region واحد وقعت، ومواقع كتير اعتمدت عليها وقعت معاها.',
    points: ['«مفيش SPOF» معناها اتنين من كل طبقة', 'السيرفر الواحد بيشيل الحمل كله فبيتخنق', 'كل Load Balancer وكل Cache وكل سيرفر يتضاف يشيل عن التاني'],
    traffic: { static: 10, read: 100, write: 15, upload: 0 }, farMs: 0, spike: 1.5,
    nodes: [n('client', 'client', 15, 200), n('l1', 'lb', 150, 200), n('a1', 'app', 300, 200), n('c1', 'cache', 460, 100), n('d1', 'db', 460, 300)],
    edges: [e('client', 'l1'), e('l1', 'a1'), e('a1', 'c1'), e('a1', 'd1')],
  },
];

export const INCIDENT_FIXES: Record<string, IncidentFix> = {
  'incident-stampede': { nodes: [n('c1', 'cache', 480, 80)], edges: many(A4, 'c1') },
  'incident-retry': {
    nodes: [n('q1', 'queue', 480, 180), n('w1', 'worker', 640, 120), n('w2', 'worker', 640, 240)],
    edges: [...many(A4, 'q1'), e('q1', 'w1'), e('q1', 'w2'), e('w1', 'x1'), e('w2', 'x1')],
  },
  'incident-region': {
    nodes: [n('l2', 'lb', 150, 330), n('a2', 'app', 300, 330), n('a3', 'app', 300, 70), n('c2', 'cache', 460, 20), n('r1', 'replica', 460, 400)],
    edges: [e('client', 'l2'), e('l1', 'a2'), e('l2', 'a2'), e('l2', 'a3'), e('l1', 'a3'),
      ...['a2', 'a3'].flatMap((a) => [e(a, 'c1'), e(a, 'd1')]), ...['a1', 'a2', 'a3'].flatMap((a) => [e(a, 'c2'), e(a, 'r1')]), e('d1', 'r1')],
  },
};
