/*
 * Build as a work simulation (docs/idea-work-simulation.md, POC: legacy/design-poc/build, the merged variant).
 * Yehia (tech lead) hands out tickets on a sprint board. Inside a ticket you can ask him scripted questions that
 * reveal hidden requirements, then draw on a clean board and submit; he reviews it with stars, XP and badges.
 * While you draw he comes up from under the board when an arrow is wrong, a component is left alone, or you're stuck.
 *
 * Pure data and logic: no React, no DOM, no storage. Graphs are plain { nodes, edges } and every helper returns
 * new values (nothing here mutates its input).
 */

/* ---------- types ---------- */
export type Pose = 'idle' | 'point' | 'think' | 'present' | 'thumbs_up' | 'cheer' | 'shrug'
export interface WNode { id: string; type: string; x: number; y: number }
export interface WEdge { from: string; to: string }
export interface WGraph { nodes: WNode[]; edges: WEdge[] }

export interface Question { id: string; q: string; a: string; reveal?: string }
export interface Requirement { id: string; label: string; test: (g: WGraph) => boolean; hidden?: boolean; miss?: string; ok?: string }
export interface Quiz { opts: string[]; right: number; ok: string; no: string }
export interface Reaction { id: string; when: (g: WGraph) => boolean; say: string; pose: Pose; quiz?: Quiz }
export type StarRule = { label: string; reqs: string[] } | { label: string; asked: string[] }
export interface Lesson { id: string; title: string; icon: string; done: boolean; today?: boolean }

export interface Task {
  id: string
  key: string
  lesson: string
  /** 1 = small, 3 = big (story points and priority come from it) */
  diff: 1 | 2 | 3
  est: string
  icon: string
  title: string
  short: string
  ask: string
  /** a component this ticket introduces (shown as «جديد» in the tray) */
  newComp?: string
  /** already shipped before the game starts, with this many stars */
  shipped?: number
  /** the system as it runs today: [id, type, x, y] and [from, to] */
  start?: { nodes: [string, string, number, number][]; edges: [string, string][] }
  intro: string[]
  questions: Question[]
  reqs: Requirement[]
  react: Reaction[]
  starRules: StarRule[]
  /** component types this ticket is about (anything else gets «مش متأكد إننا محتاجين ده») */
  uses: string[]
}

/* ---------- graph helpers ---------- */
const typeOf = (g: WGraph, id: string) => g.nodes.find((n) => n.id === id)?.type
export const G = {
  has: (g: WGraph, t: string, n = 1) => g.nodes.filter((x) => x.type === t).length >= n,
  /** an arrow between the two types, either direction */
  link: (g: WGraph, a: string, b: string) =>
    g.edges.some((e) => {
      const f = typeOf(g, e.from), t = typeOf(g, e.to)
      return (f === a && t === b) || (f === b && t === a)
    }),
  /** a request can travel from a component of type a to one of type b, following the arrows */
  reach: (g: WGraph, a: string, b: string) => {
    const seen = new Set<string>()
    const st = g.nodes.filter((n) => n.type === a).map((n) => n.id)
    while (st.length) {
      const id = st.pop() as string
      if (seen.has(id)) continue
      seen.add(id)
      if (typeOf(g, id) === b) return true
      g.edges.forEach((e) => e.from === id && st.push(e.to))
    }
    return false
  },
}

/* ---------- the main course and the tickets ---------- */
export const LESSONS: Lesson[] = [
  { id: 'mvp', title: 'الـ MVP', icon: 'user', done: true },
  { id: 'cache', title: 'Cache', icon: 'cache', done: true },
  { id: 'queue', title: 'Queue & Worker', icon: 'queue', done: true },
  { id: 'search', title: 'Search Index', icon: 'search', done: true, today: true },
  { id: 'cdn', title: 'CDN', icon: 'globe', done: false },
  { id: 'scale', title: 'Scale ×100', icon: 'trophy', done: false },
]
export const lessonById = (id: string) => LESSONS.find((l) => l.id === id)

/** The new component the Search ticket brings (registered on the board's catalog by the Build screen). */
export const SEARCH_COMP = {
  label: 'Search Index', en: 'Search Index', cost: 70, days: 2, cap: 400, icon: 'search', cat: 'data' as const, unlock: null,
  desc: 'بيدوّر في النص بسرعة، حتى لو في غلطة إملائية. الـ Database مش معمولة لكده.',
  con: 'لازم حد يحدّثه كل ما البيانات تتغير.',
}

export const TASKS: Task[] = [
  {
    id: 't103', key: 'SDG-103', lesson: 'mvp', shipped: 3, diff: 1, est: '15 د', icon: 'user',
    title: 'أول أوردر أونلاين', short: 'الزبون يطلب من الموبايل والطلب يتحفظ.',
    ask: 'عم حسين عايز الناس تطلب من الموبايل. أبسط حاجة تشتغل، ومن غير مصاريف كتير.',
    start: { nodes: [['c', 'client', 0, 120], ['a', 'app', 260, 120], ['d', 'db', 520, 120]], edges: [['c', 'a'], ['a', 'd']] },
    intro: ['دي أول تاسك خلصتها. التصميم اللي سلمته قدامك، تقدر تلعب فيه براحتك.'],
    questions: [],
    reqs: [{ id: 'base', label: 'الطلب يوصل من المستخدم للـ Database', test: (g) => G.reach(g, 'client', 'db') }],
    react: [], starRules: [], uses: ['app', 'db'],
  },
  {
    id: 't108', key: 'SDG-108', lesson: 'cache', diff: 1, est: '15 د', icon: 'cache',
    title: 'المنيو بيفتح ببطء وقت الفطار', short: 'كل الناس بتفتح المنيو في نفس الدقيقة.',
    ask: 'قبل المغرب بربع ساعة المنيو بياخد 5 ثواني يفتح. شوف المشكلة فين وظبّطها.',
    start: { nodes: [['c', 'client', 0, 160], ['a', 'app', 260, 160], ['d', 'db', 520, 160]], edges: [['c', 'a'], ['a', 'd']] },
    intro: ['قبل المغرب بربع ساعة المنيو بياخد 5 ثواني يفتح. الـ Database بتتخنق. شوف هتعمل إيه.'],
    questions: [
      { id: 'reads', q: 'الناس بتقرا المنيو أكتر ولا بتعدّل فيه؟', a: 'بيتقرا آلاف المرات في الدقيقة، وعم حسين بيعدّله مرة في اليوم.', reveal: 'cache' },
      { id: 'stale', q: 'عادي لو السعر الجديد اتأخر دقيقة؟', a: 'عادي، دقيقة مش مشكلة.' },
    ],
    reqs: [
      { id: 'base', label: 'الطلب يوصل من المستخدم للـ Database', test: (g) => G.reach(g, 'client', 'db') },
      { id: 'cache', label: 'المنيو بيترد من Cache', test: (g) => G.has(g, 'cache') && G.link(g, 'app', 'cache'), hidden: true,
        miss: 'كل فتحة منيو لسه بتسأل الـ Database.', ok: 'المنيو بيترد من الـ Cache.' },
    ],
    react: [{ id: 'r-c', when: (g) => G.has(g, 'cache'), say: 'أيوه، المنيو مش بيتغير كتير. Cache مناسب هنا.', pose: 'thumbs_up' }],
    starRules: [{ label: 'المنيو بيفتح', reqs: ['base'] }, { label: 'فيه Cache', reqs: ['cache'] }, { label: 'سألت قبل ما ترسم', asked: ['reads'] }],
    uses: ['app', 'db', 'cache', 'lb', 'replica'],
  },
  {
    id: 't104', key: 'SDG-104', lesson: 'search', diff: 2, est: '25 د', icon: 'search', newComp: 'search',
    title: 'Search bar للمنيو', short: 'الزبون يكتب اسم الأكلة ويلاقيها.',
    ask: 'عم حسين عايز الزباين يدوّروا على الأكل بالاسم. خطط الـ design وابعتهولي أراجعه.',
    start: { nodes: [['c', 'client', 0, 160], ['l', 'lb', 240, 160], ['a', 'app', 480, 160], ['d', 'db', 740, 160]], edges: [['c', 'l'], ['l', 'a'], ['a', 'd']] },
    intro: [
      'صباح الفل! عم حسين عايز الزباين يدوّروا على الأكل بالاسم من الموقع.',
      'ده الـ system اللي شغال دلوقتي. زوّد عليه اللي محتاجه، ولو في حاجة مش واضحة <b>اسألني قبل ما ترسم</b>.',
      'وفي الدرج النهارده component جديد: <b>Search Index</b>. جرّبه.',
    ],
    questions: [
      { id: 'fuzzy', q: 'الناس ممكن تغلط في كتابة اسم الأكلة؟', a: 'أكيد. حد هيكتب «كشرى» وحد «كوشري». لازم يلاقوها الاتنين. الـ Database لوحدها مش هتعرف تعمل كده كويس.', reveal: 'index' },
      { id: 'load', q: 'البحث هيبقى كتير قد إيه؟', a: 'في الذروة حوالي 2000 بحث في الثانية، ومعظمهم بيدوّروا على نفس الـ 20 أكلة.', reveal: 'cache' },
      { id: 'fresh', q: 'المنيو بيتغير كل قد إيه؟', a: 'عم حسين بيزوّد أطباق مرة في اليوم تقريبًا. عادي لو الطبق الجديد ظهر في البحث بعد دقيقة، بس متخليش الإضافة تبطّأ الموقع.', reveal: 'sync' },
      { id: 'auto', q: 'لازم النتايج تظهر وأنا بكتب؟', a: 'يا ريت، بس ده مش في أول نسخة. ركّز في البحث نفسه الأول.' },
    ],
    reqs: [
      { id: 'base', label: 'الطلب يوصل من المستخدم للـ App', test: (g) => G.reach(g, 'client', 'app') },
      { id: 'index', label: 'Search Index بيدوّر حتى لو في غلطة إملائية', test: (g) => G.has(g, 'search') && G.link(g, 'app', 'search'), hidden: true,
        miss: 'البحث رايح على الـ Database مباشرة. مع «كوشري» مش هيلاقي حاجة.', ok: 'الـ Search Index بيستحمل الغلط في الكتابة. ممتاز.' },
      { id: 'cache', label: 'Cache للبحثات المتكررة', test: (g) => G.has(g, 'cache') && (G.link(g, 'app', 'cache') || G.link(g, 'cache', 'search')), hidden: true,
        miss: 'نفس الـ 20 بحث بيتكرروا آلاف المرات، وكل مرة بتسأل الـ Index من الأول.', ok: 'البحثات المشهورة بترجع من الـ Cache على طول.' },
      { id: 'sync', label: 'الـ Index بيتحدّث في الخلفية (Queue + Worker)', test: (g) => G.has(g, 'queue') && G.has(g, 'worker') && G.link(g, 'queue', 'worker') && G.link(g, 'worker', 'search'), hidden: true,
        miss: 'مين بيحدّث الـ Search Index لما عم حسين يزوّد طبق؟ لو الـ App بيعملها وهو بيرد، الموقع هيبطّأ.', ok: 'الطبق الجديد بيروح للـ Index في الخلفية من غير ما حد يستنى.' },
    ],
    react: [
      { id: 'r-search', when: (g) => G.has(g, 'search'), say: 'أهو الـ Search Index. وصّله بمين؟', pose: 'point' },
      { id: 'r-search-db', when: (g) => G.link(g, 'search', 'db') && !G.has(g, 'queue'), say: 'وصّلت الـ Index بالـ Database مباشرة. مين هيقول للـ Index إن في طبق جديد؟', pose: 'think' },
      { id: 'r-app-search', when: (g) => G.link(g, 'app', 'search'), say: 'تمام، الـ App هيسأل الـ Index بدل الـ Database. حلو.', pose: 'thumbs_up' },
      { id: 'r-cache', when: (g) => G.has(g, 'cache'), say: 'Cache! سؤال سريع: البحث المتخزن فيه، نمسحه إمتى؟', pose: 'think',
        quiz: { opts: ['لما المنيو يتغير', 'كل ثانية', 'عمرنا ما نمسحه'], right: 0, ok: 'مظبوط. أو نحط TTL دقيقة، وده كفاية هنا.', no: 'لأ. كده يا إما الـ Cache ملوش لازمة، يا إما الزبون مش هيشوف الطبق الجديد خالص.' } },
      { id: 'r-worker', when: (g) => G.has(g, 'worker') && !G.has(g, 'queue'), say: 'Worker من غير Queue؟ هيجيله الشغل منين؟', pose: 'shrug' },
      { id: 'r-sync', when: (g) => G.link(g, 'worker', 'search') && G.link(g, 'queue', 'worker'), say: 'أيوه كده. الـ Worker بيحدّث الـ Index، والـ App مش مستني.', pose: 'cheer' },
      { id: 'r-replica', when: (g) => G.has(g, 'replica'), say: 'Read Replica هتخفف القراية، بس مش هتحل مشكلة «كوشري».', pose: 'shrug' },
      { id: 'r-cdn', when: (g) => G.has(g, 'cdn'), say: 'الـ CDN للصور والملفات الثابتة. نتايج البحث بتتغير مع كل كلمة.', pose: 'shrug' },
    ],
    starRules: [
      { label: 'البحث شغال', reqs: ['base', 'index'] },
      { label: 'مستحمل الزحمة ومتحدّث', reqs: ['cache', 'sync'] },
      { label: 'سألت قبل ما ترسم', asked: ['fuzzy', 'load', 'fresh'] },
    ],
    uses: ['app', 'db', 'lb', 'search', 'cache', 'queue', 'worker'],
  },
  {
    id: 't105', key: 'SDG-105', lesson: 'cdn', diff: 2, est: '20 د', icon: 'storage',
    title: 'صور الأطباق في المنيو', short: 'عم حسين يرفع صورة لكل طبق.',
    ask: 'عم حسين عايز يرفع صورة لكل طبق من موبايله، والزباين يشوفوها في المنيو.',
    start: { nodes: [['c', 'client', 0, 160], ['a', 'app', 260, 160], ['d', 'db', 520, 160]], edges: [['c', 'a'], ['a', 'd']] },
    intro: ['عم حسين عايز يرفع صور الأطباق، والزباين يشوفوها في المنيو. خطط إزاي، واسألني لو محتاج.'],
    questions: [
      { id: 'where', q: 'نحفظ الصور في الـ Database؟', a: 'لأ. الـ Database للبيانات. الصور ملفات، ليها مكان تاني.', reveal: 'storage' },
      { id: 'size', q: 'الصورة حجمها قد إيه؟', a: 'من الموبايل، حوالي 4 ميجا. والمنيو بيعرضها صغيرة.', reveal: 'resize' },
      { id: 'geo', q: 'الزباين فين؟', a: 'مصر والخليج. والسيرفر في أوروبا.', reveal: 'cdn' },
    ],
    reqs: [
      { id: 'base', label: 'الطلب يوصل من المستخدم للـ App', test: (g) => G.reach(g, 'client', 'app') },
      { id: 'storage', label: 'الصور في Object Storage', test: (g) => G.has(g, 'storage') && (G.link(g, 'app', 'storage') || G.link(g, 'worker', 'storage')), hidden: true, miss: 'الصور لسه ملهاش مكان غير الـ Database.', ok: 'الصور في الـ Storage. صح.' },
      { id: 'resize', label: 'تصغير الصور في الخلفية', test: (g) => G.link(g, 'queue', 'worker') && G.link(g, 'app', 'queue'), hidden: true, miss: 'صورة 4 ميجا بتتبعت لكل زبون زي ما هي.', ok: 'الـ Worker بيصغّر الصور على جنب.' },
      { id: 'cdn', label: 'الصور قريبة من الزباين (CDN)', test: (g) => G.has(g, 'cdn') && G.link(g, 'cdn', 'storage'), hidden: true, miss: 'كل صورة بتسافر من أوروبا للخليج.', ok: 'الـ CDN بيقرّب الصور من الزباين.' },
    ],
    react: [
      { id: 'r-st', when: (g) => G.has(g, 'storage'), say: 'Object Storage. ده مكان الصور فعلًا.', pose: 'thumbs_up' },
      { id: 'r-cdn', when: (g) => G.link(g, 'cdn', 'storage'), say: 'الـ CDN بياخد من الـ Storage. تمام.', pose: 'thumbs_up' },
    ],
    starRules: [
      { label: 'الصور ليها مكان', reqs: ['base', 'storage'] },
      { label: 'سريعة وخفيفة', reqs: ['resize', 'cdn'] },
      { label: 'سألت قبل ما ترسم', asked: ['where', 'size', 'geo'] },
    ],
    uses: ['app', 'db', 'storage', 'queue', 'worker', 'cdn', 'lb'],
  },
  {
    id: 't106', key: 'SDG-106', lesson: 'queue', diff: 2, est: '20 د', icon: 'queue',
    title: 'إيميل تأكيد بعد الأوردر', short: 'كل أوردر يوصل لصاحبه إيميل.',
    ask: 'بعد كل أوردر عايزين نبعت للزبون إيميل تأكيد.',
    start: { nodes: [['c', 'client', 0, 160], ['l', 'lb', 240, 160], ['a', 'app', 480, 160], ['d', 'db', 740, 160]], edges: [['c', 'l'], ['l', 'a'], ['a', 'd']] },
    intro: ['بعد كل أوردر، الزبون لازم يوصله إيميل تأكيد. فكّر وارسم.'],
    questions: [
      { id: 'wait', q: 'الزبون يستنى الإيميل يتبعت قبل ما يشوف «تم»؟', a: 'لأ. المهم الأوردر يتسجل بسرعة. الإيميل ممكن يتأخر كام ثانية.', reveal: 'async' },
      { id: 'peak', q: 'كام أوردر في الذروة؟', a: 'ليلة العيد ممكن 300 أوردر في الدقيقة.', reveal: 'scale' },
    ],
    reqs: [
      { id: 'base', label: 'الطلب يوصل من المستخدم للـ App', test: (g) => G.reach(g, 'client', 'app') },
      { id: 'async', label: 'الإيميل بيتبعت في الخلفية', test: (g) => G.link(g, 'app', 'queue') && G.link(g, 'queue', 'worker'), hidden: true, miss: 'الزبون مستني الإيميل يتبعت عشان يشوف «تم».', ok: 'الأوردر بيتسجل والإيميل بيتبعت على جنب.' },
      { id: 'scale', label: 'أكتر من Worker للذروة', test: (g) => G.has(g, 'worker', 2), hidden: true, miss: 'Worker واحد ليلة العيد هيتأخر ساعات.', ok: 'أكتر من Worker، يعني الطابور بيخلص بسرعة.' },
    ],
    react: [{ id: 'r-q', when: (g) => G.has(g, 'queue'), say: 'Queue. مين هيسحب منها؟', pose: 'point' }],
    starRules: [
      { label: 'الإيميل بيوصل', reqs: ['base', 'async'] },
      { label: 'مستحمل ليلة العيد', reqs: ['scale'] },
      { label: 'سألت قبل ما ترسم', asked: ['wait', 'peak'] },
    ],
    uses: ['app', 'db', 'lb', 'queue', 'worker'],
  },
  {
    id: 't107', key: 'SDG-107', lesson: 'scale', diff: 3, est: '40 د', icon: 'trophy',
    title: 'عروض ليلة العيد', short: 'الزحمة ×5، وأعطال، وميزانية.', ask: 'خلّص التاسكات اللي قبلها الأول.',
    intro: [], questions: [], reqs: [], react: [], starRules: [], uses: [],
  },
]
export const taskById = (id: string | undefined) => TASKS.find((t) => t.id === id)

/* ---------- the sprint board ---------- */
export type Status = 'backlog' | 'todo' | 'doing' | 'done'
export const STORY_POINTS: Record<Task['diff'], number> = { 1: 1, 2: 3, 3: 5 }
export const PRIORITY: Record<Task['diff'], [string, string]> = { 1: ['low', 'Low'], 2: ['med', 'Medium'], 3: ['high', 'High'] }

/**
 * Backlog = its lesson isn't done yet · To do = open, untouched · In progress = you asked or drew something ·
 * Shipped = Yehia gave it at least one star. Opening a ticket and leaving keeps it in To do.
 */
export function statusOf(t: Task, stars: number, touched: boolean): Status {
  if (stars > 0) return 'done'
  if (!lessonById(t.lesson)?.done || !t.start) return 'backlog'
  return touched ? 'doing' : 'todo'
}

/* ---------- requirements, reactions, review ---------- */
/** Requirements you know about: the visible ones and the hidden ones a question revealed. */
export const knownReqs = (t: Task, revealed: string[]) => t.reqs.filter((r) => !r.hidden || revealed.includes(r.id))

export interface ReqResult { id: string; label: string; ok: boolean; hidden: boolean; asked: boolean; note: string }
export interface TaskEval { res: ReqResult[]; stars: number }

export function evaluateTask(t: Task, g: WGraph, asked: string[]): TaskEval {
  const res = t.reqs.map((r) => {
    const ok = r.test(g)
    const q = t.questions.find((x) => x.reveal === r.id)
    const wasAsked = q ? asked.includes(q.id) : true
    let note = ok ? r.ok || 'تمام.' : r.miss || 'لسه ناقص.'
    if (!ok && !wasAsked && q) note += ' <b>ولو كنت سألتني «' + q.q + '» كنت هقولك.</b>'
    return { id: r.id, label: r.label, ok, hidden: !!r.hidden, asked: wasAsked, note }
  })
  const okIds = res.filter((x) => x.ok).map((x) => x.id)
  let stars = 0
  t.starRules.forEach((s, i) => {
    const pass = 'reqs' in s ? s.reqs.every((id) => okIds.includes(id)) : s.asked.every((id) => asked.includes(id))
    if (pass && stars === i) stars++
  })
  if (!t.starRules.length) stars = 3
  return { res, stars }
}

/** What Yehia says after a board change: the first reaction not said yet, or a «why this?» for an off-topic component. */
export function nextReaction(t: Task, g: WGraph, fired: string[], addedType?: string): { id: string; say: string; pose: Pose; quiz?: Quiz } | null {
  const rule = t.react.find((r) => !fired.includes(r.id) && r.when(g))
  if (rule) return { id: rule.id, say: rule.say, pose: rule.pose, quiz: rule.quiz }
  if (addedType && addedType !== 'client' && !t.uses.includes(addedType)) {
    const alone: WGraph = { nodes: [{ id: 'z', type: addedType, x: 0, y: 0 }], edges: [] }
    const id = 'gen-' + addedType
    if (!fired.includes(id) && !t.react.some((r) => r.when(alone)))
      return { id, say: 'مش متأكد إننا محتاجين <b>' + compName(addedType) + '</b> في التاسك دي. هيعمل إيه هنا؟', pose: 'think' }
  }
  return null
}

const NAMES: Record<string, string> = {
  client: 'المستخدم', cdn: 'CDN', lb: 'Load Balancer', app: 'App Server', cache: 'Cache', db: 'Database', replica: 'Read Replica',
  storage: 'Object Storage', search: 'Search Index', queue: 'Queue', worker: 'Worker',
}
export const compName = (type: string) => NAMES[type] || type
const nm = (type: string) => '<b>' + compName(type) + '</b>'

/* ---------- Yehia's help while you draw ---------- */
/** Arrows that make sense (from > to). Anything else is a wrong arrow. */
export const GOOD = new Set([
  'client>cdn', 'client>lb', 'client>app', 'cdn>storage', 'cdn>lb', 'cdn>app', 'lb>app', 'app>cache', 'app>db', 'app>search', 'app>queue', 'app>storage',
  'app>replica', 'cache>db', 'cache>search', 'db>replica', 'db>queue', 'queue>worker', 'worker>search', 'worker>db', 'worker>storage',
])
/** where a missing component goes, relative to the App Server (board units; a card is 160×58) */
const OFF: Record<string, [number, number]> = {
  cache: [270, -110], search: [270, 110], queue: [270, 230], worker: [530, 230], storage: [530, 0], replica: [530, -110], cdn: [-260, -130], lb: [-260, 0],
}
const CARD_W = 160, CARD_H = 58

const clone = (g: WGraph): WGraph => ({ nodes: g.nodes.map((n) => ({ ...n })), edges: g.edges.map((e) => ({ ...e })) })
const nextId = (g: WGraph) => 'n' + (g.nodes.reduce((m, n) => Math.max(m, parseInt(n.id.replace(/\D/g, '') || '0', 10)), 0) + 1)

/** The id of a component of this type (added next to the App Server when missing, or always with `fresh`). Mutates g. */
function findOrAdd(g: WGraph, type: string, fresh = false): string {
  const ex = !fresh && g.nodes.find((n) => n.type === type)
  if (ex) return ex.id
  const app = g.nodes.find((n) => n.type === 'app') || { x: 300, y: 160 }
  const [ox, oy] = OFF[type] || [270, 300]
  const x = app.x + ox
  let y = app.y + oy
  while (g.nodes.some((n) => Math.abs(n.x - x) < CARD_W && Math.abs(n.y - y) < CARD_H + 10)) y += 80
  const id = nextId(g)
  g.nodes.push({ id, type, x, y })
  return id
}
/** Mutates g. */
function link(g: WGraph, a: string, b: string) {
  if (!g.edges.some((e) => (e.from === a && e.to === b) || (e.from === b && e.to === a))) g.edges.push({ from: a, to: b })
}
/** One arrow per pair of components, whatever its direction. */
export const dedupeEdges = (g: WGraph): WGraph => ({
  nodes: g.nodes,
  edges: g.edges.filter((e, i, a) => a.findIndex((x) => (x.from === e.from && x.to === e.to) || (x.from === e.to && x.to === e.from)) === i),
})

/** How Yehia wires a requirement for you («وريني إزاي»). '+worker' = always a new one. */
export const FIX: Record<string, [string, string][]> = {
  base: [['client', 'app']], index: [['app', 'search']], cache: [['app', 'cache']], sync: [['app', 'queue'], ['queue', 'worker'], ['worker', 'search']],
  storage: [['app', 'storage']], resize: [['app', 'queue'], ['queue', 'worker'], ['worker', 'storage']], cdn: [['client', 'cdn'], ['cdn', 'storage']],
  async: [['app', 'queue'], ['queue', 'worker']], scale: [['queue', 'worker'], ['queue', '+worker']],
}

export type EdgeIssueKind = 'reverse' | 'client' | 'unknown'
export interface EdgeIssue { kind: EdgeIssueKind; text: string; label: string }
/** What's wrong with one arrow (null = nothing), in Yehia's words, and the button that fixes it. */
export function edgeIssue(g: WGraph, e: WEdge): EdgeIssue | null {
  const a = typeOf(g, e.from), b = typeOf(g, e.to)
  if (!a || !b || GOOD.has(a + '>' + b)) return null
  if (GOOD.has(b + '>' + a)) return { kind: 'reverse', text: 'السهم ده معكوس: الطلب بيروح من ' + nm(b) + ' لـ ' + nm(a) + '، مش العكس.', label: 'اعكسه' }
  if (a === 'client') return { kind: 'client', text: 'المستخدم مش بيكلّم الـ ' + nm(b) + ' على طول. الطلب بيعدّي على الـ App الأول.', label: 'صلّحهالي' }
  return { kind: 'unknown', text: 'مش فاهم السهم من ' + nm(a) + ' لـ ' + nm(b) + '. هيعمل إيه؟', label: 'امسحه' }
}

export type HelpFix = { kind: 'edge'; from: string; to: string } | { kind: 'orphan'; node: string; pair: [string, string] } | { kind: 'req'; id: string }
export interface Help { text: string; pose: Pose; label?: string; fix?: HelpFix; ask?: string; done?: boolean }

/** Apply one of Yehia's fixes. Returns a new graph (one arrow per pair). */
export function applyFix(g0: WGraph, fix: HelpFix): WGraph {
  const g = clone(g0)
  if (fix.kind === 'req') {
    for (const [a, b] of FIX[fix.id] || []) link(g, findOrAdd(g, a), findOrAdd(g, b.replace('+', ''), b[0] === '+'))
  } else if (fix.kind === 'orphan') {
    const n = g.nodes.find((x) => x.id === fix.node)
    if (n) {
      const [a, b] = fix.pair
      if (a === n.type) link(g, n.id, findOrAdd(g, b))
      else link(g, findOrAdd(g, a), n.id)
    }
  } else {
    const i = g.edges.findIndex((e) => e.from === fix.from && e.to === fix.to)
    const e = g.edges[i]
    const iss = e && edgeIssue(g, e)
    if (e && iss?.kind === 'reverse') g.edges[i] = { from: e.to, to: e.from }
    else if (e && iss?.kind === 'client') {
      const app = findOrAdd(g, 'app')
      const lb = g.nodes.find((n) => n.type === 'lb')
      g.edges[i] = { from: app, to: e.to }
      if (lb) {
        link(g, e.from, lb.id)
        link(g, lb.id, app)
      } else link(g, e.from, app)
    } else if (e) g.edges.splice(i, 1)
  }
  return dedupeEdges(g)
}

/** When Yehia steps in by himself (ms). */
export const HELP_AFTER = { wrongEdge: 6000, orphan: 12000, stuck: 25000 }
/** What the helper remembers while you draw: when it first saw each problem, what it already raised, when things were born. */
export interface HelpMemory { seen: Record<string, number>; helped: Record<string, true>; born: Record<string, number>; drawStart: number; lastChange: number }

/**
 * The most useful thing to say right now (or null): a wrong arrow, then a lonely component, then — after a quiet
 * stretch — a missing requirement or a question worth asking. `force` = you called him. Returns the updated memory.
 */
export function pickHelp(t: Task, g: WGraph, revealed: string[], mem0: HelpMemory, now: number, force: boolean): { help: Help | null; mem: HelpMemory } {
  const mem: HelpMemory = { ...mem0, seen: { ...mem0.seen }, helped: { ...mem0.helped } }
  const done = (help: Help | null) => ({ help, mem })
  /* 1. an arrow that's been wrong for a while */
  for (const e of g.edges) {
    const k = e.from + '>' + e.to
    const iss = edgeIssue(g, e)
    if (!iss) continue
    mem.seen[k] = mem.seen[k] || now
    if ((force || now - mem.seen[k] > HELP_AFTER.wrongEdge) && !mem.helped[k]) {
      mem.helped[k] = true
      return done({ text: iss.text, label: iss.label, pose: 'point', fix: { kind: 'edge', from: e.from, to: e.to } })
    }
  }
  /* 2. a component left on its own */
  for (const n of g.nodes) {
    if (g.edges.some((e) => e.from === n.id || e.to === n.id)) continue
    const age = now - (mem.born[n.id] ?? mem.drawStart)
    if ((force || age > HELP_AFTER.orphan) && !mem.helped['o' + n.id]) {
      mem.helped['o' + n.id] = true
      const pair = [...GOOD].map((x) => x.split('>') as [string, string])
        .find(([a, b]) => (b === n.type && g.nodes.some((x) => x.type === a)) || (a === n.type && g.nodes.some((x) => x.type === b)))
      return done({
        text: 'الـ ' + nm(n.type) + ' ده مش متوصّل بحاجة. محدش هيوصله طلب كده.', pose: 'think',
        label: pair ? 'وصّلهولي' : undefined, fix: pair ? { kind: 'orphan', node: n.id, pair } : undefined,
      })
    }
  }
  /* 3. stuck: no change for a while and something is still missing */
  if (force || now - mem.lastChange > HELP_AFTER.stuck) {
    mem.lastChange = now
    const known = knownReqs(t, revealed)
    const miss = known.find((r) => !r.test(g) && !mem.helped['r' + r.id])
    if (miss) {
      mem.helped['r' + miss.id] = true
      return done({ text: 'شكلك واقف شوية. ناقص: <b>' + miss.label + '</b>.', pose: 'think', label: FIX[miss.id] ? 'وريني إزاي' : undefined, fix: FIX[miss.id] ? { kind: 'req', id: miss.id } : undefined })
    }
    const hid = t.reqs.find((r) => r.hidden && !revealed.includes(r.id) && !r.test(g))
    const q = hid && t.questions.find((x) => x.reveal === hid.id)
    if (q && !mem.helped['q' + q.id]) {
      mem.helped['q' + q.id] = true
      return done({ text: 'لسه فيه حاجة مش باينة لك. جرّب تسألني: «' + q.q + '»', pose: 'present', label: 'اسأله', ask: q.id })
    }
    if (force) return done({ text: known.every((r) => r.test(g)) ? 'اللي إنت عارفه كله متحقق. لو مش ناوي تسأل تاني، سلّم.' : 'كمّل، إنت ماشي صح.', pose: 'thumbs_up' })
  }
  return done(null)
}

/* ---------- XP, levels, badges ---------- */
export const LEVEL_NAMES = ['متدرب', 'Junior', 'Mid-level', 'Senior', 'Staff']
export const XP_PER_LEVEL = 500
export const levelOf = (xp: number) => {
  const i = Math.floor(xp / XP_PER_LEVEL)
  return { n: i + 1, in: xp % XP_PER_LEVEL, name: LEVEL_NAMES[Math.min(LEVEL_NAMES.length - 1, i)] }
}
export const BADGES: Record<string, { name: string; desc: string; icon: string }> = {
  first: { name: 'أول Ship', desc: 'شحنت أول تاسك', icon: 'flag' },
  ask: { name: 'سأل قبل ما يرسم', desc: 'سألت كل الأسئلة المهمة', icon: 'help' },
  solo: { name: 'لوحدك', desc: 'من غير ما يحيى يصلّح لك حاجة', icon: 'hand' },
  newc: { name: 'جرّب الجديد', desc: 'استخدمت الـ component الجديد', icon: 'spark' },
  perfect: { name: 'من أول مرة', desc: '3 نجوم من أول تسليم', icon: 'trophy' },
  fast: { name: 'سريع', desc: 'خلصت في أقل من 5 دقايق', icon: 'bolt' },
}
export const VERDICT = ['محتاجة شغل تاني', 'بداية كويسة', 'شغل حلو', 'ده يتعمله merge على طول']

export interface SubmitInput { stars: number; before: number; asked: string[]; helps: number; submits: number; secs: number; usedNew: boolean }
/** XP: 40 per new star; on the first ship +10 per question asked and +30 if Yehia fixed nothing. And the badges earned. */
export function scoreSubmit(t: Task, s: SubmitInput) {
  const firstShip = s.stars > 0 && s.before === 0
  const gain = Math.max(0, s.stars - s.before) * 40 + (firstShip ? s.asked.length * 10 + (s.helps ? 0 : 30) : 0)
  const earned: string[] = []
  if (s.stars > 0) {
    const askRule = t.starRules.find((r): r is { label: string; asked: string[] } => 'asked' in r)
    if (askRule && askRule.asked.every((q) => s.asked.includes(q))) earned.push('ask')
    if (!s.helps) earned.push('solo')
    if (t.newComp && s.usedNew) earned.push('newc')
    if (s.stars === 3 && s.submits === 1) earned.push('perfect')
    if (s.secs < 300) earned.push('fast')
  }
  return { gain, earned, firstShip }
}
