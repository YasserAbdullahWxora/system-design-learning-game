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
    replica: { label: 'Read Replica', en: 'Read Replica', cost: 80, cap: 150, icon: 'replica', cat: 'data', unlock: 'replication',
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

  const pct = (v) => Math.round(v * 100) + '%';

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
      lesson: 'في MVP، البساطة بتكسب. كل component زيادة بيزود التكلفة والتعقيد، ومش بيفيد وانت عندك 100 مستخدم. وقت ما الحمل يكبر، هتضيف.',
    },
    {
      id: 'scale', n: 2, title: 'الحمل ×100', sub: 'السيرفر بيقع',
      story: 'الموقع انتشر! بقى عندك آلاف المستخدمين في مصر والخليج، والسيرفر في أوروبا. السيرفر الواحد مش هيستحمل، والـ Database بتتخنق.',
      traffic: { static: 120, read: 300, write: 30, upload: 0 },
      spike: 1.3, chaos: true, farMs: 80, budget: 700, overAt: 99,
      requires: ['lb', 'cache', 'cdn'],
      goals: [
        { id: 'ok', label: 'الطلبات تنجح 97% أو أكتر وقت الذروة', test: (m) => m.peak.success >= 0.97, show: (m) => pct(m.peak.success) },
        { id: 'lat', label: 'متوسط الـ latency 150ms أو أقل', test: (m) => m.peak.latency <= 150, show: (m) => Math.round(m.peak.latency) + 'ms' },
        { id: 'spof', label: 'نقطتين ضعف (SPOF) على الأكتر', test: (m) => m.spof <= 2, show: (m) => m.spof },
      ],
      stars: [
        { label: 'حقق كل الأهداف', test: (m) => m.goalsMet },
        { label: 'التكلفة داخل الميزانية (700 دولار)', test: (m) => m.cost <= 700 },
        { label: 'نجا من الـ Chaos (نجاح 95% بعد ما component يقع)', test: (m) => m.chaos && m.chaos.success >= 0.95 },
      ],
      hints: [
        'سيرفر واحد مش هيكفي. محتاج كذا App Server ومحتاج حاجة توزع عليهم.',
        'الـ Load Balancer يوزع، والـ Cache يشيل القراءات عن الـ Database، والـ CDN يشيل الملفات الثابتة.',
        'ابني: المستخدم ← CDN ← Load Balancer ← 5 سيرفرات. السيرفرات ← Cache ← Database + Replica. ووصل المستخدم بالـ Load Balancer كمان.',
      ],
      lesson: 'مفيش حاجة واحدة بتحل المشكلة. الـ Load Balancer بيوزع الطلبات، والـ Cache والـ Replica بيحموا الـ Database، والـ CDN بيشيل الملفات الثابتة بعيد عن سيرفراتك خالص.',
    },
    {
      id: 'upload', n: 3, title: 'رفع الفيديو', sub: 'الـ API بقى بطيء',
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
      lesson: 'الشغل التقيل مكانه في الخلفية. الـ Queue بتخلي الـ API يرد فورا، والـ Workers بيشتغلوا بسرعتهم، والفيديوهات مكانها Object Storage مش الـ Database.',
    },
  ];
})();
