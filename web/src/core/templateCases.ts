/*
 * B3: five more use cases, built from the same pieces as the first five (usecases.ts, which stays equal to the legacy
 * game's list). Each is drawn so that the current engine gives a real verdict: it meets most of its requirements and
 * misses one or two that a clear change fixes (the hint of each miss says which; test/templates.test.ts checks it).
 */
import type { BuiltinType, GraphEdge, GraphNode, UseCase } from './types.ts';

const n = (id: string, type: string, x: number, y: number): GraphNode => ({ id, type: type as BuiltinType, x, y });
const e = (from: string, to: string): GraphEdge => ({ from, to });
const many = (ids: string[], to: string) => ids.map((id) => e(id, to));
const fan = (from: string, ids: string[]) => ids.map((id) => e(from, id));
const col = (prefix: string, type: string, count: number, x: number, y0: number, step: number) =>
  Array.from({ length: count }, (_, i) => n(prefix + (i + 1), type, x, y0 + i * step));
const ids = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => prefix + (i + 1));

export const EXTRA_USECASES: UseCase[] = [
  {
    id: 'chat', title: 'تطبيق شات', en: 'Chat App', level: 'صعب',
    desc: 'رسايل فورية بين المستخدمين: كتابة كتير (كل رسالة بتتحفظ)، وقراءة للتاريخ، وصور وملفات بتتعالج في الخلفية.',
    points: ['الرسايل كتير فالكتابة لازم تتوزع على أكتر من Database', 'الـ Cache بيشيل قراءة آخر الرسايل', 'الميديا بتروح Queue والـ Workers يضغطوها'],
    traffic: { static: 20, read: 150, write: 90, upload: 8 }, farMs: 40, spike: 1.4,
    nodes: [n('client', 'client', 15, 230), n('l1', 'lb', 140, 230), ...col('a', 'app', 5, 290, 0, 100),
      n('c1', 'cache', 450, 40), ...col('d', 'db', 2, 620, 150, 130), n('r1', 'replica', 620, 30), n('q1', 'queue', 450, 440), n('w1', 'worker', 620, 440), n('s1', 'storage', 780, 300)],
    edges: [e('client', 'l1'), ...fan('l1', ids('a', 5)), ...ids('a', 5).flatMap((a) => [e(a, 'c1'), e(a, 'd1'), e(a, 'd2'), e(a, 'r1'), e(a, 'q1')]),
      e('d1', 'r1'), e('d2', 'r1'), e('q1', 'w1'), e('w1', 's1')],
  },
  {
    id: 'payments', title: 'نظام دفع', en: 'Payments', level: 'صعب',
    desc: 'كل عملية دفع لازم تتسجل ومتضيعش: كتابة أكتر من القراءة، وبوابة دفع خارجية بطيئة، والإيصالات بتتبعت في الخلفية.',
    points: ['بوابة الدفع الخارجية بتزود وقت كل طلب، فمحتاج سيرفرات كفاية', 'الإيصالات والإيميلات بتتعالج في الخلفية علشان الدفع يخلص بسرعة', 'مفيش SPOF: أي حاجة تقع، الفلوس متتأخرش'],
    traffic: { static: 10, read: 50, write: 34, upload: 10 }, farMs: 0, spike: 1.5,
    nodes: [n('client', 'client', 15, 210), n('l1', 'lb', 140, 210), ...col('a', 'app', 4, 290, 20, 110), n('x1', 'thirdparty', 450, 20),
      n('d1', 'db', 620, 170), n('r1', 'replica', 620, 310), n('q1', 'queue', 450, 400), n('w1', 'worker', 620, 440)],
    edges: [e('client', 'l1'), ...fan('l1', ids('a', 4)), ...many(ids('a', 4), 'x1'), ...many(ids('a', 4), 'd1'), ...many(ids('a', 4), 'r1'), ...many(ids('a', 4), 'q1'),
      e('d1', 'r1'), e('q1', 'w1')],
  },
  {
    id: 'search', title: 'محرك بحث', en: 'Search Engine', level: 'متوسط',
    desc: 'بحث في كتالوج كبير: قراءة كتير جدا، والـ Search Index بيتملي في الخلفية من الـ Database علشان الكتابة متتأثرش.',
    points: ['الـ Search Index بيرد على البحث بدل الـ Database', 'الـ Worker بيحدّث الـ Index لما حاجة تتغير', 'الـ CDN والـ Cache بيشيلوا الصفحات والنتايج المتكررة'],
    traffic: { static: 200, read: 300, write: 10, upload: 0 }, farMs: 0, spike: 1.3,
    nodes: [n('client', 'client', 15, 210), n('cdn1', 'cdn', 150, 20), n('l1', 'lb', 150, 260), ...col('a', 'app', 4, 300, 100, 110),
      n('c1', 'cache', 460, 20), n('x1', 'search', 620, 90), n('d1', 'db', 620, 260), n('w1', 'worker', 460, 440)],
    edges: [e('client', 'cdn1'), e('client', 'l1'), e('cdn1', 'l1'), ...fan('l1', ids('a', 4)), ...ids('a', 4).flatMap((a) => [e(a, 'c1'), e(a, 'x1'), e(a, 'd1')]),
      e('d1', 'w1'), e('w1', 'x1')],
  },
  {
    id: 'notifications', title: 'نظام إشعارات', en: 'Notification Service', level: 'متوسط',
    desc: 'ملايين الإشعارات (push وإيميل وSMS) بتتبعت بعد أحداث من باقي النظام: كله في الخلفية، والمزود الخارجي هو اللي بيحدد السرعة.',
    points: ['الطلب بيدخل Queue فمحدش بيستنى المزود الخارجي', 'عدد الـ Workers هو اللي بيحدد سرعة الإرسال', 'كل نوع إشعار ليه Queue لوحده علشان الإيميل ميعطّلش الـ push'],
    traffic: { static: 0, read: 30, write: 20, upload: 60 }, farMs: 0, spike: 1.5,
    nodes: [n('client', 'client', 15, 190), n('l1', 'lb', 140, 190), ...col('a', 'app', 2, 290, 100, 140), n('c1', 'cache', 450, 20), n('d1', 'db', 620, 20),
      n('q1', 'queue', 450, 190), ...col('w', 'worker', 6, 620, 130, 75), n('x1', 'thirdparty', 780, 260)],
    edges: [e('client', 'l1'), ...fan('l1', ids('a', 2)), ...ids('a', 2).flatMap((a) => [e(a, 'c1'), e(a, 'd1'), e(a, 'q1')]),
      ...fan('q1', ids('w', 6)), ...many(ids('w', 6), 'x1')],
  },
  {
    id: 'ride', title: 'طلب مشاوير', en: 'Ride-hailing', level: 'صعب',
    desc: 'السواقين بيبعتوا موقعهم كل كام ثانية: كتابة ضخمة، والركاب بيقروا السواقين القريبين. الـ Database الواحدة مش هتستحمل.',
    points: ['الكتابة بتتوزع على أكتر من Database (sharding بالمنطقة)', 'الـ Cache بيخزن مواقع السواقين القريبين', 'مطابقة السواق والراكب بتتم في الخلفية'],
    traffic: { static: 20, read: 200, write: 90, upload: 6 }, farMs: 30, spike: 1.4,
    nodes: [n('client', 'client', 15, 220), n('l1', 'lb', 140, 220), ...col('a', 'app', 5, 290, 0, 100),
      n('c1', 'cache', 450, 20), ...col('d', 'db', 2, 620, 130, 120), n('r1', 'replica', 620, 20), n('q1', 'queue', 450, 400), n('w1', 'worker', 620, 410)],
    edges: [e('client', 'l1'), ...fan('l1', ids('a', 5)), ...ids('a', 5).flatMap((a) => [e(a, 'c1'), e(a, 'd1'), e(a, 'd2'), e(a, 'r1'), e(a, 'q1')]),
      e('d1', 'r1'), e('d2', 'r1'), e('q1', 'w1')],
  },
];
