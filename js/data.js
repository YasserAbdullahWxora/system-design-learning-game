/* Components + Build levels. Arabic copy follows the Yehia Tech voice guide. */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});

  // cap = units/sec the component can handle. cost = dollars. cat drives the color strip.
  SD.COMP = {
    client: { label: 'المستخدم', en: 'Client', cost: 0, cap: Infinity, icon: 'user', cat: 'edge', fixed: true, unlock: null,
      desc: 'ده المستخدم اللي بيبعت الطلبات. موجود دايما.' },
    cdn: { label: 'CDN', en: 'CDN', cost: 40, cap: 10000, icon: 'globe', cat: 'edge', unlock: 'cdn',
      desc: 'بيخزن الملفات الثابتة (صور، CSS) قريب من المستخدم. بيشيل ضغط كبير عن السيرفر.',
      con: 'التحديثات بتتأخر لحد ما الكاش القديم يخلص.' },
    lb: { label: 'Load Balancer', en: 'Load Balancer', cost: 40, cap: 3000, icon: 'lb', cat: 'edge', unlock: 'lb',
      desc: 'بيوزع الطلبات على كذا سيرفر، وبيتجاهل السيرفر اللي وقع.',
      con: 'لو واحد بس، هو نفسه نقطة ضعف (SPOF).' },
    app: { label: 'App Server', en: 'App Server', cost: 60, cap: 120, icon: 'app', cat: 'compute', unlock: null,
      desc: 'بينفذ منطق التطبيق. كل سيرفر بيستحمل 120 وحدة شغل في الثانية.',
      con: 'لو اتحط عليه رفع ملفات تقيلة، بيتخنق.' },
    cache: { label: 'Cache (Redis)', en: 'Cache', cost: 50, cap: 2000, icon: 'cache', cat: 'data', unlock: 'cache',
      desc: 'بيحفظ نتايج القراءة في الرامات. 80% من القراءات بتخلص هنا من غير ما تلمس الـ Database.',
      con: 'ممكن يرجع data قديمة (stale).' },
    db: { label: 'Database', en: 'Database', cost: 100, cap: 150, icon: 'db', cat: 'data', unlock: null,
      desc: 'المصدر الأساسي للبيانات. الكتابة عليه أغلى من القراءة.',
      con: 'أصعب حاجة في الـ scaling.' },
    replica: { label: 'Read Replica', en: 'Read Replica', cost: 80, cap: 150, icon: 'replica', cat: 'data', unlock: 'redundancy',
      desc: 'نسخة من الـ Database بتخدم القراءة. ولو الأساسية وقعت بتتحول لأساسية.',
      con: 'النسخة ممكن تتأخر شوية عن الأساسية.' },
    queue: { label: 'Queue', en: 'Queue', cost: 30, cap: 5000, icon: 'queue', cat: 'async', unlock: 'queue',
      desc: 'بياخد الشغل التقيل ويرد على المستخدم فورا. الـ Worker بيكمله بعدين.',
      con: 'النتيجة مش فورية، ومحتاج Worker.' },
    worker: { label: 'Worker', en: 'Worker', cost: 50, cap: 15, icon: 'worker', cat: 'async', unlock: 'queue',
      desc: 'بيسحب من الـ Queue وينفذ الشغل التقيل في الخلفية (معالجة الفيديو مثلا).',
      con: 'لو الشغل أكتر من قدرته، الـ Queue بتتراكم.' },
    storage: { label: 'Object Storage', en: 'Object Storage', cost: 20, cap: 1000, icon: 'storage', cat: 'data', unlock: 'queue',
      desc: 'مكان رخيص للملفات الكبيرة (فيديو، صور) بدل ما تتحط في الـ Database.',
      con: 'مش مناسب للبيانات اللي بتتغير كتير.' },
  };
  SD.PALETTE = ['app', 'db', 'lb', 'cache', 'cdn', 'replica', 'queue', 'worker', 'storage'];

  /*
   * Fixed component categories (Playground). A custom component must belong to one of these,
   * and it "behaves like" one of the category's built-in types (`bases`) in the simulation.
   * `cat` is the color strip used on the board.
   */
  SD.CATS = [
    { id: 'network', label: 'Network & Edge', ar: 'الشبكة والـ Edge', cat: 'edge', bases: ['lb', 'cdn'] },
    { id: 'compute', label: 'Compute', ar: 'التشغيل', cat: 'compute', bases: ['app'] },
    { id: 'database', label: 'Database', ar: 'قواعد البيانات', cat: 'data', bases: ['db', 'replica'] },
    { id: 'cache', label: 'Cache', ar: 'الكاش', cat: 'data', bases: ['cache'] },
    { id: 'messaging', label: 'Messaging & Async', ar: 'الرسايل والشغل في الخلفية', cat: 'async', bases: ['queue', 'worker'] },
    { id: 'storage', label: 'Storage', ar: 'تخزين الملفات', cat: 'data', bases: ['storage'] },
  ];
  SD.catOf = (t) => {
    const c = SD.COMP[t];
    if (!c) return null;
    if (c.catId) return SD.CATS.find((k) => k.id === c.catId);
    return SD.CATS.find((k) => k.bases.includes(t)) || null;
  };

  /* ---------- custom components (Playground), saved in localStorage ---------- */
  const CKEY = 'sd:custom';
  SD.custom = [];
  try { SD.custom = JSON.parse(localStorage.getItem(CKEY)) || []; } catch (e) {}
  function register(c) {
    const base = SD.COMP[c.base];
    const cat = SD.CATS.find((k) => k.id === c.catId);
    SD.COMP[c.id] = {
      label: c.label, en: c.label, cost: c.cost, cap: c.cap, icon: base.icon, cat: cat.cat, unlock: null,
      base: c.base, catId: c.catId, custom: true,
      desc: c.desc || ('Component خاص بيك. بيتصرف زي ' + base.label + ' في الـ simulation.'),
    };
  }
  SD.custom = SD.custom.filter((c) => SD.COMP[c.base] && SD.CATS.some((k) => k.id === c.catId));
  SD.custom.forEach(register);
  const saveCustom = () => { try { localStorage.setItem(CKEY, JSON.stringify(SD.custom)); } catch (e) {} };
  /** Create or update a custom component. c = { id?, label, catId, base, cap, cost, desc } */
  SD.saveCustom = function (c) {
    if (!c.id) c.id = 'x' + Date.now().toString(36) + Math.floor(Math.random() * 1e3).toString(36);
    const i = SD.custom.findIndex((x) => x.id === c.id);
    if (i >= 0) SD.custom[i] = c; else SD.custom.push(c);
    register(c);
    saveCustom();
    return c.id;
  };
  SD.deleteCustom = function (id) {
    SD.custom = SD.custom.filter((x) => x.id !== id);
    delete SD.COMP[id];
    saveCustom();
  };

  const pct = (v) => Math.round(v * 100) + '%';

  // tiny graph helpers for the reference solutions ("اعرض حل مقترح")
  const gn = (id, type, x, y) => ({ id, type, x, y });
  const ge = (from, to) => ({ from, to });
  const CL = gn('client', 'client', 15, 225);
  const appCol = (n, x, y0, step) => Array.from({ length: n }, (_, i) => gn('a' + (i + 1), 'app', x, y0 + i * step));

  SD.LEVELS = [
    {
      id: 'mvp', n: 1, title: 'MVP', sub: 'ابدأ بسيط',
      story: 'أنت بتبني موقع حجز جديد. عندك حوالي 100 مستخدم يوميا ومعاك ميزانية صغيرة. الشاطر هنا هو اللي ميعقدش الدنيا.',
      traffic: { static: 20, read: 30, write: 5, upload: 0 },
      spike: 2, chaos: false, farMs: 0, budget: 200, overAt: 5,
      requires: [],
      goals: [
        { id: 'ok', label: 'الطلبات تنجح 99% أو أكتر', test: (m) => m.peak.success >= 0.99, show: (m) => pct(m.peak.success) },
        { id: 'cx', label: 'التعقيد 30 أو أقل', test: (m) => m.complexity <= 30, show: (m) => m.complexity },
        { id: 'cost', label: 'التكلفة داخل الميزانية (200 دولار)', test: (m) => m.cost <= 200, show: (m) => '$' + m.cost },
      ],
      stars: [
        { label: 'حقق كل الأهداف', test: (m) => m.goalsMet },
        { label: 'التكلفة داخل الميزانية', test: (m) => m.cost <= 200 },
        { label: 'أبسط تصميم ممكن (تعقيد 12 أو أقل)', test: (m) => m.complexity <= 12 },
      ],
      hints: [
        'عندك 100 مستخدم بس. مش محتاج حاجة كتير.',
        'محتاج 3 حاجات بس: المستخدم، سيرفر، وDatabase.',
        'وصل المستخدم بالسيرفر، وبعدين السيرفر بالـ Database. وبكده خلصت.',
      ],
      solution: { nodes: [CL, gn('a1', 'app', 220, 225), gn('d', 'db', 430, 225)], edges: [ge('client', 'a1'), ge('a1', 'd')] },
      lesson: 'في MVP، البساطة بتكسب. كل component زيادة بيزود التكلفة والتعقيد، ومش بيفيد وانت عندك 100 مستخدم. وقت ما الحمل يكبر، هتضيف.',
    },
    {
      id: 'lb', n: 2, title: 'سيرفر مش كفاية', sub: 'Load Balancer + Containers',
      story: 'الموقع بدأ ياخد مستخدمين فعلا. السيرفر الواحد بقى بيتخنق في الذروة. شغّل أكتر من نسخة (كل نسخة Container) ووزّع الطلبات بينهم بـ Load Balancer.',
      traffic: { static: 30, read: 80, write: 10, upload: 0 },
      spike: 1.3, chaos: true, chaosType: 'app', farMs: 0, budget: 450, overAt: 6,
      requires: ['lb'],
      goals: [
        { id: 'ok', label: 'الطلبات تنجح 97% أو أكتر وقت الذروة', test: (m) => m.peak.success >= 0.97, show: (m) => pct(m.peak.success) },
        { id: 'lb', label: 'استخدم Load Balancer وسيرفرين على الأقل', test: (m) => (m.counts.lb || 0) >= 1 && (m.counts.app || 0) >= 2, show: (m) => (m.counts.app || 0) + ' سيرفر' },
        { id: 'cx', label: 'التعقيد 40 أو أقل', test: (m) => m.complexity <= 40, show: (m) => m.complexity },
      ],
      stars: [
        { label: 'حقق كل الأهداف', test: (m) => m.goalsMet },
        { label: 'التكلفة داخل الميزانية (450 دولار)', test: (m) => m.cost <= 450 },
        { label: 'نجا لما سيرفر وقع (نجاح 90% بعد الـ Chaos)', test: (m) => m.chaos && m.chaos.success >= 0.9 },
      ],
      hints: [
        'سيرفر واحد مش بيستحمل الذروة. محتاج أكتر من نسخة منه.',
        'ضيف Load Balancer قدام سيرفرين (أو تلاتة)، والمستخدم يتوصل بالـ Load Balancer بس.',
        'المستخدم ← Load Balancer ← كل السيرفرات. وكل سيرفر ← Database.',
      ],
      solution: { nodes: [CL, gn('l', 'lb', 150, 225), ...appCol(3, 330, 90, 135), gn('d', 'db', 530, 225)],
        edges: [ge('client', 'l'), ge('l', 'a1'), ge('l', 'a2'), ge('l', 'a3'), ge('a1', 'd'), ge('a2', 'd'), ge('a3', 'd')] },
      lesson: 'الـ Load Balancer بيوزع الطلبات على كذا نسخة من التطبيق، وبيتجاهل النسخة اللي وقعت. كده تزود السعة بإضافة سيرفرات (horizontal scaling) بدل ما تدور على سيرفر أكبر.',
    },
    {
      id: 'cache', n: 3, title: 'الـ Database بتتخنق', sub: 'أضف Cache',
      story: 'المستخدمين كترت والسيرفرات بقت تمام، لكن الـ Database بقت هي نقطة الاختناق: كل قراءة بتروحلها. أغلب القراءات بتتكرر، فمفيش داعي كل مرة تسأل الـ Database.',
      traffic: { static: 20, read: 200, write: 20, upload: 0 },
      spike: 1.2, chaos: false, farMs: 0, budget: 650, overAt: 8,
      requires: ['lb', 'cache'],
      goals: [
        { id: 'ok', label: 'الطلبات تنجح 97% أو أكتر وقت الذروة', test: (m) => m.peak.success >= 0.97, show: (m) => pct(m.peak.success) },
        { id: 'db', label: 'الـ Database شغالة على 90% أو أقل', test: (m) => m.dbUtil <= 0.9, show: (m) => Math.round(m.dbUtil * 100) + '%' },
        { id: 'cache', label: 'استخدم Cache قدام الـ Database', test: (m) => (m.counts.cache || 0) >= 1, show: (m) => ((m.counts.cache || 0) >= 1 ? 'تمام' : 'لسه') },
      ],
      stars: [
        { label: 'حقق كل الأهداف', test: (m) => m.goalsMet },
        { label: 'التكلفة داخل الميزانية (650 دولار)', test: (m) => m.cost <= 650 },
        { label: 'مفيش Over-engineering (التعقيد 45 أو أقل)', test: (m) => m.complexity <= 45 },
      ],
      hints: [
        'الـ Database cap بتاعها صغير. القراءات هي اللي بتخنقها.',
        'الـ Cache بيخلص 80% من القراءات من غير ما يلمس الـ Database.',
        'المستخدم ← LB ← 3 سيرفرات. السيرفرات ← Cache ← Database. والسيرفرات ← Database كمان (للكتابة).',
      ],
      solution: { nodes: [CL, gn('l', 'lb', 120, 225), ...appCol(3, 270, 90, 135), gn('c', 'cache', 420, 130), gn('d', 'db', 560, 225)],
        edges: [ge('client', 'l'), ge('l', 'a1'), ge('l', 'a2'), ge('l', 'a3'), ge('a1', 'c'), ge('a2', 'c'), ge('a3', 'c'), ge('a1', 'd'), ge('a2', 'd'), ge('a3', 'd'), ge('c', 'd')] },
      lesson: 'الـ Cache بيحمي الـ Database من القراءة المتكررة. بياخد 80% من القراءات في ميلي ثانية، فالـ Database تفضل للكتابة وللقراءات اللي مش لاقياها في الـ Cache.',
    },
    {
      id: 'cdn', n: 4, title: 'مستخدمين بعيد', sub: 'أضف CDN',
      story: 'الموقع فيه صور وملفات كتير، والمستخدمين في مصر والخليج والسيرفرات في أوروبا. كل صورة بتسافر مسافة طويلة وبتاخد من سيرفراتك مجهود.',
      traffic: { static: 260, read: 40, write: 5, upload: 0 },
      spike: 1.3, chaos: false, farMs: 80, budget: 600, overAt: 8,
      requires: ['lb', 'cdn'],
      goals: [
        { id: 'ok', label: 'الطلبات تنجح 97% أو أكتر وقت الذروة', test: (m) => m.peak.success >= 0.97, show: (m) => pct(m.peak.success) },
        { id: 'lat', label: 'متوسط الـ latency 110ms أو أقل', test: (m) => m.peak.latency <= 110, show: (m) => Math.round(m.peak.latency) + 'ms' },
        { id: 'static', label: 'CDN شايل 70% من الملفات الثابتة على الأقل', test: (m) => m.staticOffload >= 0.7, show: (m) => Math.round(m.staticOffload * 100) + '%' },
      ],
      stars: [
        { label: 'حقق كل الأهداف', test: (m) => m.goalsMet },
        { label: 'التكلفة داخل الميزانية (600 دولار)', test: (m) => m.cost <= 600 },
        { label: 'بدون Over-engineering (التعقيد 40 أو أقل)', test: (m) => m.complexity <= 40 },
      ],
      hints: [
        'الملفات الثابتة (صور، CSS) مش محتاجة تروح لسيرفراتك كل مرة.',
        'ضيف CDN بين المستخدم وباقي النظام.',
        'المستخدم ← CDN ← LB ← السيرفرات ← Database. وصل المستخدم بالـ LB كمان للطلبات الديناميكية.',
      ],
      solution: { nodes: [CL, gn('cdn', 'cdn', 130, 80), gn('l', 'lb', 250, 225), ...appCol(3, 400, 90, 135), gn('d', 'db', 570, 225)],
        edges: [ge('client', 'cdn'), ge('client', 'l'), ge('cdn', 'l'), ge('l', 'a1'), ge('l', 'a2'), ge('l', 'a3'), ge('a1', 'd'), ge('a2', 'd'), ge('a3', 'd')] },
      lesson: 'الـ CDN بيقرّب الملفات الثابتة من المستخدم وبيشيلها عن سيرفراتك خالص. النتيجة: latency أقل للمستخدم البعيد وسيرفرات أخف.',
    },
    {
      id: 'scale', n: 5, title: 'الحمل ×100', sub: 'كل حاجة مع بعض',
      story: 'الموقع انتشر! آلاف المستخدمين في مصر والخليج، والسيرفر في أوروبا. دلوقتي محتاج كل اللي اتعلمته مع بعض: Load Balancer وCache وCDN. والـ Database لو وقعت الموقع كله بيقف.',
      traffic: { static: 120, read: 300, write: 30, upload: 0 },
      spike: 1.3, chaos: true, farMs: 80, budget: 700, overAt: 99,
      requires: ['lb', 'cache', 'cdn'],
      goals: [
        { id: 'ok', label: 'الطلبات تنجح 97% أو أكتر وقت الذروة', test: (m) => m.peak.success >= 0.97, show: (m) => pct(m.peak.success) },
        { id: 'lat', label: 'متوسط الـ latency 170ms أو أقل', test: (m) => m.peak.latency <= 170, show: (m) => Math.round(m.peak.latency) + 'ms' },
        { id: 'spof', label: 'تلات نقط ضعف (SPOF) على الأكتر', test: (m) => m.spof <= 3, show: (m) => m.spof },
      ],
      stars: [
        { label: 'حقق كل الأهداف', test: (m) => m.goalsMet },
        { label: 'التكلفة داخل الميزانية (700 دولار)', test: (m) => m.cost <= 700 },
        { label: 'نجا من الـ Chaos (نجاح 95% بعد ما component يقع). تلميح: Replica', test: (m) => m.chaos && m.chaos.success >= 0.95 },
      ],
      hints: [
        'محتاج حوالي 5 سيرفرات، ومحتاج حاجة توزع عليهم.',
        'الـ LB يوزع، والـ Cache يشيل القراءات عن الـ Database، والـ CDN يشيل الملفات الثابتة. والـ Replica (من درس التكرار) بتحمي الـ Database لو وقعت.',
        'ابني: المستخدم ← CDN ← LB ← 5 سيرفرات. السيرفرات ← Cache ← Database + Replica. ووصل المستخدم بالـ LB كمان.',
      ],
      solution: { nodes: [CL, gn('cdn', 'cdn', 120, 60), gn('l', 'lb', 120, 330), ...appCol(5, 250, 5, 100), gn('c', 'cache', 400, 130), gn('d', 'db', 540, 190), gn('r', 'replica', 540, 340)],
        edges: [ge('client', 'cdn'), ge('client', 'l'), ge('cdn', 'l'),
          ...[1, 2, 3, 4, 5].flatMap((i) => [ge('l', 'a' + i), ge('a' + i, 'c'), ge('a' + i, 'd'), ge('a' + i, 'r')]), ge('c', 'd'), ge('c', 'r')] },
      lesson: 'مفيش حاجة واحدة بتحل المشكلة. الـ Load Balancer بيوزع الطلبات، والـ Cache والـ Replica بيحموا الـ Database، والـ CDN بيشيل الملفات الثابتة بعيد عن سيرفراتك خالص.',
    },
    {
      id: 'upload', n: 6, title: 'رفع الفيديو', sub: 'الـ API بقى بطيء',
      story: 'المنتج قرر يضيف رفع فيديوهات. كل رفع بياخد ثواني من السيرفر، والمستخدمين العاديين بقوا يستنوا. لازم الشغل التقيل يتفصل عن الـ API.',
      traffic: { static: 60, read: 100, write: 10, upload: 15 },
      spike: 1.3, chaos: true, farMs: 0, budget: 900, overAt: 99,
      requires: ['lb', 'cache', 'cdn', 'queue'],
      goals: [
        { id: 'ok', label: 'الطلبات تنجح 97% أو أكتر وقت الذروة', test: (m) => m.peak.success >= 0.97, show: (m) => pct(m.peak.success) },
        { id: 'lat', label: 'متوسط الـ latency 120ms أو أقل', test: (m) => m.peak.latency <= 120, show: (m) => Math.round(m.peak.latency) + 'ms' },
        { id: 'async', label: 'الـ Workers لاحقين على الشغل', test: (m) => m.peak.asyncOk, show: (m) => (m.peak.asyncOk ? 'تمام' : 'متراكم') },
      ],
      stars: [
        { label: 'حقق كل الأهداف', test: (m) => m.goalsMet },
        { label: 'التكلفة داخل الميزانية (900 دولار)', test: (m) => m.cost <= 900 },
        { label: 'نجا من الـ Chaos (نجاح 90% بعد ما component يقع)', test: (m) => m.chaos && m.chaos.success >= 0.9 },
      ],
      hints: [
        'رفع الفيديو بياخد وقت. لو السيرفر نفسه بيعمله، كل الناس بتستنى.',
        'خلي السيرفر يرمي الشغل في Queue ويرد فورا. الـ Worker هو اللي يكمل.',
        'السيرفر ← Queue ← Worker ← Object Storage. ومتنساش الـ Cache قدام الـ Database.',
      ],
      solution: { nodes: [CL, gn('l', 'lb', 90, 225), ...appCol(3, 220, 60, 160), gn('c', 'cache', 360, 5), gn('d', 'db', 360, 150), gn('q', 'queue', 360, 300), gn('w1', 'worker', 490, 250), gn('w2', 'worker', 490, 350), gn('s', 'storage', 590, 300)],
        edges: [ge('client', 'l'), ge('l', 'a1'), ge('l', 'a2'), ge('l', 'a3'), ...['a1', 'a2', 'a3'].flatMap((a) => [ge(a, 'c'), ge(a, 'd'), ge(a, 'q')]), ge('c', 'd'), ge('q', 'w1'), ge('q', 'w2'), ge('w1', 's'), ge('w2', 's')] },
      lesson: 'الشغل التقيل مكانه في الخلفية. الـ Queue بتخلي الـ API يرد فورا، والـ Workers بيشتغلوا بسرعتهم، والفيديوهات مكانها Object Storage مش الـ Database.',
    },
  ];
})();
