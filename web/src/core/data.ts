/* Components and categories (port of js/data.js). Arabic copy is byte-identical to the legacy file. */
import type { BuiltinType, Category, ComponentCatalog, ComponentDef } from './types.ts';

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

/** A fresh, mutable copy of the built-in catalog (custom components get registered on top of it). */
export function builtinCatalog(): ComponentCatalog {
  const out: ComponentCatalog = {};
  for (const [k, v] of Object.entries(BUILTIN_COMP)) out[k] = { ...v };
  return out;
}

/** Category of a component type (custom components carry their own `catId`). */
export function catOf(t: string, comp: ComponentCatalog = BUILTIN_COMP): Category | null {
  const c = comp[t];
  if (!c) return null;
  if (c.catId) return CATS.find((k) => k.id === c.catId) as Category; // legacy returns undefined if the id is unknown
  return CATS.find((k) => (k.bases as string[]).includes(t)) || null;
}
