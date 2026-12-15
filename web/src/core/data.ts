/* Components and categories (port of js/data.js). Arabic copy is byte-identical to the legacy file. */
import type { AdvancedType, BaseType, BuiltinType, Category, CategoryId, ComponentCatalog, ComponentDef } from './types.ts';

// cap = units/sec the component can handle. cost = dollars. cat drives the color strip.
export const BUILTIN_COMP: Readonly<Record<BuiltinType, ComponentDef>> = {
  client: { label: 'المستخدم', en: 'Client', cost: 0, days: 0, cap: Infinity, icon: 'user', cat: 'edge', fixed: true, unlock: null,
    desc: 'ده المستخدم اللي بيبعت الطلبات. موجود دايما.' },
  cdn: { label: 'CDN', en: 'CDN', cost: 40, days: 1, cap: 10000, icon: 'globe', cat: 'edge', unlock: 'cdn',
    desc: 'بيخزن الملفات الثابتة (صور، CSS) قريب من المستخدم. بيشيل ضغط كبير عن السيرفر.',
    con: 'التحديثات بتتأخر لحد ما الكاش القديم يخلص.' },
  lb: { label: 'Load Balancer', en: 'Load Balancer', cost: 40, days: 2, cap: 3000, icon: 'lb', cat: 'edge', unlock: 'lb',
    desc: 'بيوزع الطلبات على كذا سيرفر، وبيتجاهل السيرفر اللي وقع.',
    con: 'لو واحد بس، هو نفسه نقطة ضعف (SPOF).' },
  app: { label: 'App Server', en: 'App Server', cost: 60, days: 3, cap: 120, icon: 'app', cat: 'compute', unlock: 'mvp',
    desc: 'بينفذ منطق التطبيق. كل سيرفر بيستحمل 120 وحدة شغل في الثانية.',
    con: 'لو اتحط عليه رفع ملفات تقيلة، بيتخنق.' },
  cache: { label: 'Cache (Redis)', en: 'Cache', cost: 50, days: 2, cap: 2000, icon: 'cache', cat: 'data', unlock: 'cache',
    desc: 'بيحفظ نتايج القراءة في الرامات. 80% من القراءات بتخلص هنا من غير ما تلمس الـ Database.',
    con: 'ممكن يرجع data قديمة (stale).' },
  db: { label: 'Database', en: 'Database', cost: 100, days: 3, cap: 150, icon: 'db', cat: 'data', unlock: 'mvp',
    desc: 'المصدر الأساسي للبيانات. الكتابة عليه أغلى من القراءة.',
    con: 'أصعب حاجة في الـ scaling.' },
  replica: { label: 'Read Replica', en: 'Read Replica', cost: 80, days: 3, cap: 150, icon: 'replica', cat: 'data', unlock: 'replication',
    desc: 'نسخة من الـ Database بتخدم القراءة. ولو الأساسية وقعت بتتحول لأساسية.',
    con: 'النسخة ممكن تتأخر شوية عن الأساسية.' },
  queue: { label: 'Queue', en: 'Queue', cost: 30, days: 3, cap: 5000, icon: 'queue', cat: 'async', unlock: 'queue',
    desc: 'بياخد الشغل التقيل ويرد على المستخدم فورا. الـ Worker بيكمله بعدين.',
    con: 'النتيجة مش فورية، ومحتاج Worker.' },
  worker: { label: 'Worker', en: 'Worker', cost: 50, days: 3, cap: 15, icon: 'worker', cat: 'async', unlock: 'queue',
    desc: 'بيسحب من الـ Queue وينفذ الشغل التقيل في الخلفية (معالجة الفيديو مثلا).',
    con: 'لو الشغل أكتر من قدرته، الـ Queue بتتراكم.' },
  storage: { label: 'Object Storage', en: 'Object Storage', cost: 20, days: 1, cap: 1000, icon: 'storage', cat: 'data', unlock: 'queue',
    desc: 'مكان رخيص للملفات الكبيرة (فيديو، صور) بدل ما تتحط في الـ Database.',
    con: 'مش مناسب للبيانات اللي بتتغير كتير.' },
};

/*
 * The Advanced block (R3, Playground only). Kept apart from BUILTIN_COMP so the basics stay exactly the legacy game's.
 * Each one brings a behavior the engine simulates:
 *   gateway     one door for every API: routes requests to the services
 *   frontend    serves the pages itself, sends data requests on to the API
 *   search      a derived store: filled by an async arrow, answers the share of reads that are searches
 *   topic       every message goes to every subscriber (a queue gives it to one)
 *   cron        makes work on a schedule, with no user asking
 *   thirdparty  outside the system: slow to answer, has a limit, and can go down
 */
export const ADVANCED_COMP: Readonly<Record<AdvancedType, ComponentDef>> = {
  gateway: { label: 'API Gateway', en: 'API Gateway', cost: 50, days: 2, cap: 4000, icon: 'gateway', cat: 'edge', unlock: null, advanced: true,
    desc: 'باب واحد لكل الـ APIs: بيتأكد من المستخدم (auth)، وبيحدد عدد الطلبات (rate limit)، وبيوجّه كل طلب للـ service بتاعته.',
    con: 'خطوة زيادة على كل طلب، ولو واحد بس بيبقى SPOF.' },
  frontend: { label: 'Web Frontend', en: 'Web Frontend', cost: 40, days: 2, cap: 800, icon: 'frontend', cat: 'compute', unlock: null, advanced: true,
    desc: 'السيرفر اللي بيرجّع صفحات الموقع (زي Next.js). الصفحات بتخلص عنده، وطلبات الداتا بيبعتها للـ API.',
    con: 'لو اتحط فيه منطق التطبيق، بيتقل ويصعب تكبّره.' },
  search: { label: 'Search Index', en: 'Search Index', cost: 70, days: 3, cap: 600, icon: 'search', cat: 'data', unlock: null, advanced: true,
    desc: 'بيدوّر في النصوص بسرعة (زي Elasticsearch). مش المصدر الأساسي: بيتملي من الـ Database أو من Worker بوصلة async. لما الـ App يوصله، 30% من القراءات بتبقى بحث وبتروح له.',
    con: 'النتايج بتتأخر شوية عن الـ Database. ومن غير وصلة تملاه، بيبقى فاضي.' },
  topic: { label: 'Topic', en: 'Topic (Pub/Sub)', cost: 30, days: 2, cap: 5000, icon: 'topic', cat: 'async', unlock: null, advanced: true,
    desc: 'كل رسالة بتتنشر عليه بتوصل نسخة منها لكل المشتركين، مش لواحد بس زي الـ Queue.',
    con: 'كل مشترك جديد بياخد كل الرسايل، فالشغل بيتضاعف.' },
  cron: { label: 'Scheduler', en: 'Cron / Scheduler', cost: 10, days: 1, cap: Infinity, icon: 'clock', cat: 'async', unlock: null, advanced: true,
    desc: 'بيشغّل شغل في ميعاد ثابت (كل دقيقة، كل ليلة) من غير ما حد يطلب. عادة بيبعت 10 jobs في الثانية، ووقت التشغيل بيبعت 300 مرة واحدة.',
    con: 'لو كل الشغل نزل مرة واحدة على الـ Database، المستخدمين بيحسوا.' },
  thirdparty: { label: '3rd-party API', en: '3rd-party API', cost: 20, days: 1, cap: 500, icon: 'plug', cat: 'edge', unlock: null, advanced: true,
    desc: 'خدمة برّه سيستمك (دفع، SMS، خرايط). بتاخد حوالي 250ms علشان ترد، وليها حد للطلبات، وممكن تقع وانت مالكش إيد.',
    con: 'لو الـ App مستنيها في كل طلب، وقوعها بيوقّعك. حط Queue و Worker قدامها.' },
  // T-082: cards that behave exactly like an existing type (`base`): the engine, edge rules, SPOF and drawing follow the base
  wsgateway: { label: 'WebSocket Gateway', en: 'WebSocket Gateway', cost: 60, days: 2, cap: 4000, icon: 'gateway', cat: 'edge', unlock: null, advanced: true, base: 'gateway',
    desc: 'باب للـ connections المفتوحة (chat، live updates): بيمسك آلاف الـ WebSocket ويوجّه الرسايل للـ App. بيتصرف زي الـ API Gateway.',
    con: 'كل connection بتفضل مفتوحة وبتاكل ذاكرة، فلازم تكبّره أفقيًا. ولو واحد بس بيبقى SPOF.' },
  push: { label: 'Push Notification', en: 'Push Notification', cost: 20, days: 1, cap: 500, icon: 'plug', cat: 'edge', unlock: null, advanced: true, base: 'thirdparty',
    desc: 'خدمة برّه سيستمك بتبعت إشعارات للموبايل (FCM / APNs). بتتصرف زي الـ 3rd-party: بطيئة، ليها حد، وممكن تقع.',
    con: 'لو الـ App مستنيها في كل طلب، وقوعها بيوقّعك. ابعت من Worker بعد Queue.' },
};

/** Order of the Advanced block in the drawer. */
export const ADVANCED: AdvancedType[] = ['gateway', 'wsgateway', 'frontend', 'search', 'topic', 'cron', 'thirdparty', 'push'];

/** Advanced cards that are an alias of another type: listed in a category of the drawer, but never a base a custom component can pick. */
export const ALIASED: Readonly<Record<CategoryId, AdvancedType[]>> = {
  network: ['wsgateway'], compute: ['push'], database: [], cache: [], messaging: [], storage: [],
};

/** Every type the engine can simulate (basics + Advanced): the default catalog of the engine and the edge rules. */
export const ALL_COMP: Readonly<Record<BaseType, ComponentDef>> = { ...BUILTIN_COMP, ...ADVANCED_COMP };

/** Palette order in the Build screens. */
export const PALETTE: BuiltinType[] = ['app', 'db', 'lb', 'cache', 'cdn', 'replica', 'queue', 'worker', 'storage'];

/*
 * Fixed component categories (Playground). A custom component must belong to one of these,
 * and it "behaves like" one of the category's built-in types (`bases`) in the simulation.
 * `cat` is the color strip used on the board.
 */
export const CATS: Category[] = [
  { id: 'network', label: 'Network & Edge', ar: 'الشبكة والـ Edge', cat: 'edge', bases: ['lb', 'cdn'] },
  { id: 'compute', label: 'Compute', ar: 'التشغيل', cat: 'compute', bases: ['app'] },
  { id: 'database', label: 'Database', ar: 'قواعد البيانات', cat: 'data', bases: ['db', 'replica'] },
  { id: 'cache', label: 'Cache', ar: 'الكاش', cat: 'data', bases: ['cache'] },
  { id: 'messaging', label: 'Messaging & Async', ar: 'الرسايل والشغل في الخلفية', cat: 'async', bases: ['queue', 'worker'] },
  { id: 'storage', label: 'Storage', ar: 'تخزين الملفات', cat: 'data', bases: ['storage'] },
];

/**
 * The Advanced types a custom component of each category can also behave like («بيتصرف زي إيه؟»).
 * Apart from CATS, which must stay the legacy game's.
 */
export const ADVANCED_BASES: Readonly<Record<CategoryId, AdvancedType[]>> = {
  network: ['gateway'],
  compute: ['frontend', 'thirdparty'],
  database: ['search'],
  cache: [],
  messaging: ['topic', 'cron'],
  storage: [],
};

/** Everything a custom component of a category can behave like: its basics, then its Advanced ones. */
export const basesOf = (k: Category): BaseType[] => [...k.bases, ...ADVANCED_BASES[k.id]];

/** A fresh, mutable copy of the built-in catalog, Advanced included (custom components get registered on top of it). */
export function builtinCatalog(): ComponentCatalog {
  const out: ComponentCatalog = {};
  for (const [k, v] of Object.entries(ALL_COMP)) out[k] = { ...v };
  return out;
}

/** Category of a component type (custom components carry their own `catId`). */
export function catOf(t: string, comp: ComponentCatalog = BUILTIN_COMP): Category | null {
  const c = comp[t];
  if (!c) return null;
  if (c.catId) return CATS.find((k) => k.id === c.catId) as Category; // legacy returns undefined if the id is unknown
  return CATS.find((k) => (k.bases as string[]).includes(t)) || CATS.find((k) => (ADVANCED_BASES[k.id] as string[]).includes(t)) || CATS.find((k) => (ALIASED[k.id] as string[]).includes(t)) || null;
}
