/*
 * Playground: prebuilt use cases (port of js/usecases.js). Arabic copy is byte-identical to the legacy file.
 * One deliberate difference (React only, legacy is frozen): how the data side is wired.
 *   - cache-aside: the app servers talk to the cache and to the database / replica themselves; the cache never
 *     calls the database (legacy drew Cache → DB and Cache → Replica). A miss goes through the app's own arrows.
 *   - replication: Database → Replica, because the database itself streams its changes to the replica.
 * The engine gives the same numbers either way (it finishes at the database and the replica).
 */
import type { BuiltinType, GraphEdge, GraphNode, UseCase } from './types.ts';

const n = (id: string, type: BuiltinType, x: number, y: number): GraphNode => ({ id, type, x, y });
const e = (from: string, to: string): GraphEdge => ({ from, to });
const many = (ids: string[], to: string) => ids.map((id) => e(id, to));
const fan = (from: string, ids: string[]) => ids.map((id) => e(from, id));
const col = (prefix: string, type: BuiltinType, count: number, x: number, y0: number, step: number) =>
  Array.from({ length: count }, (_, i) => n(prefix + (i + 1), type, x, y0 + i * step));
const ids = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => prefix + (i + 1));

export const USECASES: UseCase[] = [
  {
    id: 'blog', title: 'مدونة بسيطة', en: 'Simple Blog (MVP)', level: 'سهل',
    desc: 'موقع صغير لسه بادئ: سيرفر واحد وDatabase. أبسط تصميم ممكن، ومناسب لحد ما الحمل يكبر.',
    points: ['مفيش Load Balancer لأن سيرفر واحد كفاية', 'كل حاجة SPOF، وده مقبول في MVP', 'جرب تزود القراءة لـ 300/s وشوف مين يتخنق'],
    traffic: { static: 20, read: 30, write: 5, upload: 0 }, farMs: 0, spike: 1.5,
    nodes: [n('client', 'client', 20, 200), n('a1', 'app', 230, 200), n('d1', 'db', 440, 200)],
    edges: [e('client', 'a1'), e('a1', 'd1')],
  },
  {
    id: 'shortener', title: 'تقصير اللينكات', en: 'URL Shortener', level: 'متوسط',
    desc: 'خدمة زي bit.ly: كل لينك بيتكتب مرة واحدة وبيتقري آلاف المرات. يعني read-heavy جدا، فالـ Cache هو البطل.',
    points: ['الـ Cache بيخلص 80% من القراءات', 'الـ Replica بتشيل باقي القراءات عن الـ Database', 'الـ Load Balancer لسه SPOF: جرب تضيف واحد تاني'],
    traffic: { static: 10, read: 300, write: 20, upload: 0 }, farMs: 0, spike: 1.3,
    nodes: [n('client', 'client', 15, 210), n('l1', 'lb', 140, 210), ...col('a', 'app', 4, 290, 30, 120), n('c1', 'cache', 450, 120), n('d1', 'db', 610, 210), n('r1', 'replica', 610, 350)],
    edges: [e('client', 'l1'), ...fan('l1', ids('a', 4)), ...many(ids('a', 4), 'c1'), ...many(ids('a', 4), 'd1'), ...many(ids('a', 4), 'r1'), e('d1', 'r1')],
  },
  {
    id: 'feed', title: 'سوشيال ميديا', en: 'Social Feed + Photos', level: 'متوسط',
    desc: 'تطبيق فيه feed وصور: قراءة كتير، ورفع صور بيتعالج في الخلفية (resize) قبل ما يتحفظ.',
    points: ['الصور بتتخدم من الـ CDN، والـ miss بيروح لـ Object Storage', 'الرفع بيروح Queue والـ Workers بيعالجوه', 'الـ Cache والـ Replica بيحموا الـ Database'],
    traffic: { static: 150, read: 250, write: 40, upload: 10 }, farMs: 60, spike: 1.3,
    nodes: [n('client', 'client', 15, 220), n('cdn1', 'cdn', 150, 40), n('l1', 'lb', 150, 330), ...col('a', 'app', 4, 300, 20, 125),
      n('c1', 'cache', 460, 90), n('d1', 'db', 620, 170), n('r1', 'replica', 620, 300), n('q1', 'queue', 460, 410), n('w1', 'worker', 620, 430), n('w2', 'worker', 780, 430), n('s1', 'storage', 780, 250)],
    edges: [e('client', 'cdn1'), e('client', 'l1'), e('cdn1', 's1'), ...fan('l1', ids('a', 4)),
      ...ids('a', 4).flatMap((a) => [e(a, 'c1'), e(a, 'd1'), e(a, 'r1'), e(a, 'q1')]), e('d1', 'r1'), e('q1', 'w1'), e('q1', 'w2'), e('w1', 's1'), e('w2', 's1')],
  },
  {
    id: 'video', title: 'منصة فيديو', en: 'Video Streaming', level: 'صعب',
    desc: 'منصة فيديوهات: أغلب الـ traffic ملفات فيديو تقيلة، والرفع محتاج transcoding بياخد وقت.',
    points: ['الـ CDN شايل أغلب الـ traffic (90% hit)', 'الـ transcoding في Workers مش في الـ API', 'الفيديوهات في Object Storage مش في الـ Database'],
    traffic: { static: 400, read: 120, write: 15, upload: 20 }, farMs: 80, spike: 1.3,
    nodes: [n('client', 'client', 15, 200), n('cdn1', 'cdn', 150, 40), n('s1', 'storage', 780, 40), n('l1', 'lb', 150, 300), ...col('a', 'app', 3, 300, 170, 110),
      n('c1', 'cache', 470, 140), n('d1', 'db', 630, 190), n('q1', 'queue', 470, 330), n('w1', 'worker', 630, 320), n('w2', 'worker', 630, 430)],
    edges: [e('client', 'cdn1'), e('client', 'l1'), e('cdn1', 's1'), ...fan('l1', ids('a', 3)),
      ...ids('a', 3).flatMap((a) => [e(a, 'c1'), e(a, 'd1'), e(a, 'q1')]), e('q1', 'w1'), e('q1', 'w2'), e('w1', 's1'), e('w2', 's1')],
  },
  {
    id: 'shop', title: 'متجر وقت العروض', en: 'E-commerce Flash Sale', level: 'صعب',
    desc: 'متجر أونلاين في يوم عروض: الـ traffic بيتضاعف فجأة، والطلبات (دفع، إيميلات) بتتعالج في الخلفية علشان الصفحة متقفش.',
    points: ['5 سيرفرات علشان ذروة x1.6', 'تأكيد الطلب بيروح Queue فالمستخدم ميستناش', 'جرب تمسح الـ Replica وشوف الـ Database هتستحمل؟'],
    traffic: { static: 200, read: 250, write: 25, upload: 15 }, farMs: 0, spike: 1.6,
    nodes: [n('client', 'client', 15, 200), n('cdn1', 'cdn', 150, 30), n('l1', 'lb', 150, 260), ...col('a', 'app', 5, 300, 10, 90),
      n('c1', 'cache', 460, 110), n('d1', 'db', 620, 150), n('r1', 'replica', 620, 280), n('q1', 'queue', 460, 370), n('w1', 'worker', 620, 400), n('w2', 'worker', 770, 400)],
    edges: [e('client', 'cdn1'), e('client', 'l1'), e('cdn1', 'l1'), ...fan('l1', ids('a', 5)),
      ...ids('a', 5).flatMap((a) => [e(a, 'c1'), e(a, 'd1'), e(a, 'r1'), e(a, 'q1')]), e('d1', 'r1'), e('q1', 'w1'), e('q1', 'w2')],
  },
];
