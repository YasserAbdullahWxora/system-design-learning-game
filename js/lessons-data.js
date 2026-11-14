/* Lessons content (Arabic, Yehia Tech voice: direct, practical, English technical terms).
 *
 * Lesson shape:
 *   problem / solution / tradeoff / quiz   -> the 4 classic steps
 *   demo                                   -> mini simulation (variants + optional traffic slider / kill mode)
 *   custom                                 -> a hand-made widget instead of `demo` (flow, dns, osi, container, cap, micro)
 *   practice                               -> hands-on step: a real editable board + a tray that slides up with the new
 *                                             component(s). `steps` are checked live against the player's graph.
 */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});

  SD.GROUPS = [
    { id: 'basics', title: 'الأساسيات', icon: 'book' },
    { id: 'journey', title: 'رحلة الموقع: من MVP لـ Scale', icon: 'hammer' },
    { id: 'reliability', title: 'الاعتمادية: نقط الضعف (SPOF)', icon: 'skull' },
    { id: 'scaling', title: 'Scaling', icon: 'bolt' },
    { id: 'arch', title: 'Architecture', icon: 'spark' },
  ];

  // helpers to build mini-board graphs
  const N = (id, type, x, y, label) => ({ id, type, x, y, label });
  const E = (from, to) => ({ from, to });
  const C = N('client', 'client', 20, 90);
  const T = (o) => Object.assign({ static: 0, read: 0, write: 0, upload: 0 }, o);
  const fanOut = (from, ids) => ids.map((t) => E(from, t));
  const fanIn = (ids, to) => ids.map((f) => E(f, to));

  SD.LESSONS = [
    /* ===================== الأساسيات ===================== */
    {
      id: 'basics', group: 'basics', title: 'ملخص الأساسيات', sub: 'Client, API Server, Database', icon: 'book', unlocks: [], custom: 'flow',
      problem: 'أي موقع بتفتحه بيتكون من 3 حاجات أساسية: المستخدم (Client) اللي بيبعت الطلب، الـ API Server اللي بيفهم الطلب وينفذ المنطق، والـ Database اللي بتحفظ البيانات. اللي بيربطهم هو الطلب والرد (Request / Response). دوس على الأزرار وتابع الطلب خطوة بخطوة.',
      solution: 'الخلاصة: الـ Client بيبعت HTTP request (زي GET لقراءة، أو POST لتغيير حاجة). الـ API Server هو العقل: بيتأكد من الطلب وبيقرر. الـ Database هي الذاكرة الدايمة: لو السيرفر اتقفل، البيانات لسه موجودة. وكل رد ليه status code (200 تمام، 404 مش موجود، 500 مشكلة في السيرفر).',
      tradeoff: { gain: ['تصميم بسيط وسهل الفهم', 'كل جزء ليه مسؤولية واحدة واضحة'], lose: ['كل جزء موجود مرة واحدة بس (لو وقع، الموقع يقف)', 'سيرفر واحد وDatabase واحدة ليهم حد للحمل'] },
      quiz: [
        { q: 'المستخدم ضغط "احجز". مين اللي بيحفظ الحجز بشكل دايم؟', opts: ['الـ Client (المتصفح)', 'الـ API Server بس', 'الـ Database'], a: 2, why: 'السيرفر بيستقبل ويتأكد، لكن التخزين الدايم مكانه الـ Database. لو اتحفظ في السيرفر بس، هيضيع لو اتقفل.' },
        { q: 'ايه الفرق بين GET وPOST غالبا؟', opts: ['GET بيقرأ، وPOST بيبعت أو بيغير بيانات', 'GET دايما أسرع', 'مفيش فرق'], a: 0, why: 'GET لقراءة بيانات، وPOST لإنشاء أو تغيير بيانات.' },
        { q: 'الرد جه بـ status 500. معناه؟', opts: ['الصفحة مش موجودة', 'في مشكلة جوه السيرفر', 'تمام، كله شغال'], a: 1, why: '4xx غلط من الطلب نفسه، و5xx مشكلة من السيرفر.' },
      ],
    },
    {
      id: 'dns', group: 'basics', title: 'DNS', sub: 'إزاي الاسم بيتحول لعنوان؟', icon: 'globe', unlocks: [], custom: 'dns',
      problem: 'الكمبيوتر مبيفهمش "example.com". هو بيفهم عنوان رقمي اسمه IP زي 93.184.216.34. فاللي بيترجم من الاسم للرقم هو الـ DNS (زي دفتر تليفونات الإنترنت). دوس "ابحث" وتابع الرحلة، وبعدين جرب تاني مرة وشوف الفرق.',
      solution: 'المتصفح بيسأل الـ Resolver (عادة بتاع الـ ISP)، والـ Resolver لو مش عارف بيسأل Root Server، وبعدين TLD Server (.com)، وبعدين الـ Authoritative Server اللي عنده الرد النهائي. الرد بيتخزن (cache) لمدة اسمها TTL، فالمرة الجاية بتبقى فورية. وده كمان اللي بيخلي اسم واحد يشاور على أكتر من سيرفر.',
      tradeoff: { gain: ['أسماء سهلة بدل أرقام', 'تقدر تنقل السيرفر لـ IP جديد من غير ما المستخدم يحس', 'الـ caching بيخلي الأغلب فوري'], lose: ['لو غيرت الـ IP، التغيير مش فوري (لحد ما الـ TTL يخلص)', 'لو الـ DNS وقع، المستخدم مش هيوصل حتى لو سيرفراتك شغالة'] },
      quiz: [
        { q: 'الـ DNS بيعمل ايه؟', opts: ['بيحول اسم الموقع لعنوان IP', 'بيشفر البيانات', 'بيخزن الصور'], a: 0, why: 'ده دفتر التليفونات: اسم ← IP.' },
        { q: 'ليه المرة التانية أسرع في فتح نفس الموقع؟', opts: ['لأن الرد اتخزن في cache', 'لأن الإنترنت بقى أسرع', 'مفيش سبب'], a: 0, why: 'المتصفح والـ Resolver بيحتفظوا بالرد لمدة TTL.' },
      ],
    },
    {
      id: 'osi', group: 'basics', title: 'الشبكات و OSI Model', sub: 'الرسالة بتمشي في طبقات', icon: 'link', unlocks: [], custom: 'osi',
      problem: 'لما تبعت طلب لموقع، الرسالة مبتروحش مرة واحدة. بتعدي على طبقات، وكل طبقة ليها شغلة واحدة وبتحط عليها غلافها. الـ OSI Model قسّمها لـ 7 طبقات. دوس على أي طبقة علشان تفهمها، ودوس "ابعت رسالة" وتابع الغلاف وهو بيتحط.',
      solution: 'مش لازم تحفظ الـ 7 طبقات، بس افهم 4 حاجات: التطبيق (HTTP/HTTPS) بيحدد شكل الطلب، والـ Transport (TCP/UDP) بيضمن إنه يوصل، والـ Network (IP) بيعرف يوصل لفين، والـ Physical/Link بينقل البتات فعليا. لما تسمع "Load Balancer Layer 7" معناها بيفهم محتوى الـ HTTP، و"Layer 4" معناها بيوزع على أساس IP وport بس.',
      tradeoff: { gain: ['كل طبقة بتتغير لوحدها من غير ما تكسر الباقي', 'بتساعدك تحدد المشكلة فين (متصفح؟ شبكة؟ سيرفر؟)'], lose: ['كل طبقة بتضيف غلاف وتأخير صغير (overhead)', 'الواقع أبسط: بنستخدم TCP/IP (4 طبقات) في الغالب'] },
      quiz: [
        { q: 'HTTP بتشتغل في أنهي طبقة؟', opts: ['Application', 'Network', 'Physical'], a: 0, why: 'HTTP بروتوكول تطبيقات: Layer 7.' },
        { q: 'الـ IP address شغله في أنهي طبقة؟', opts: ['Transport', 'Network', 'Application'], a: 1, why: 'الـ IP بيحدد الرسالة رايحة فين: Layer 3 (Network).' },
        { q: 'ايه الفرق بين TCP وUDP؟', opts: ['TCP بيضمن وصول الداتا مرتبة، UDP أسرع من غير ضمان', 'UDP أأمن', 'مفيش فرق'], a: 0, why: 'TCP للموثوقية (مواقع، APIs)، وUDP للسرعة (مكالمات فيديو، ألعاب).' },
      ],
    },
    {
      id: 'container', group: 'basics', title: 'Containers', sub: 'نسخ من التطبيق جاهزة للتكرار', icon: 'storage', unlocks: [], custom: 'container',
      problem: 'تطبيقك شغال على جهازك، وعلى السيرفر مش شغال: إصدار مختلف، مكتبة ناقصة. وكمان لما تحتاج نسخة تانية من التطبيق، تعيد التجهيز كله من الأول. الـ Container بيحل ده: بيحط التطبيق ومعاه كل اللي محتاجه في صندوق واحد (اسمه image) يشتغل بنفس الشكل في أي مكان.',
      solution: 'الـ Container (زي Docker) بيشارك نواة الـ OS مع الجهاز، فهو أخف وأسرع من Virtual Machine. الـ image هو القالب، والـ container هو نسخة شغالة منه. تقدر تشغل 2 أو 10 containers من نفس الـ image في ثواني. وده بالظبط اللي بيخلي الـ horizontal scaling سهل: تزود السعة بنسخ زيادة، ولو واحدة وقعت تشغل غيرها. ودلوقتي في الرسمة: كل App Server هو container.',
      tradeoff: { gain: ['نفس البيئة في التطوير والإنتاج', 'تشغيل نسخ جديدة في ثواني', 'استخدام أحسن للموارد من VM'], lose: ['محتاج تتعلم أدوات (Docker, Kubernetes)', 'الـ containers مبتحفظش بيانات: لازم تخزنها بره (Database أو Storage)', 'عزل أقل من VM'] },
      quiz: [
        { q: 'ليه الـ Container أخف من Virtual Machine؟', opts: ['بيشارك نواة الـ OS مع الجهاز', 'مبيحتاجش كود', 'مبيستخدمش RAM'], a: 0, why: 'الـ VM بتشغل OS كامل، والـ container بيشارك نواة الجهاز.' },
        { q: 'عايز تزود سعة التطبيق. تعمل ايه مع الـ containers؟', opts: ['تشغل نسخ زيادة من نفس الـ image', 'تعدل الكود', 'تستنى الحمل يقل'], a: 0, why: 'نسخ كتير من نفس الـ image، وLoad Balancer يوزع بينهم.' },
      ],
    },

    /* ===================== رحلة الموقع ===================== */
    {
      id: 'mvp', group: 'journey', title: 'الـ MVP', sub: 'ابدأ بأبسط حاجة تشتغل', icon: 'app', unlocks: [],
      problem: 'عندك فكرة موقع وعايز تطلقها بسرعة. السؤال الأول مش "إزاي أبني نظام ضخم"، السؤال: "ايه أقل حاجة تخلي الموقع يشتغل؟" الإجابة: مستخدم، سيرفر، وDatabase. زوّد الـ traffic وشوف الـ MVP بيستحمل لحد فين.',
      demo: {
        title: 'زوّد الـ traffic على الـ MVP', mult: { min: 1, max: 4, val: 1, step: 0.5, label: 'الـ traffic' },
        variants: [
          { key: 'mvp', label: 'MVP: سيرفر + Database', traffic: T({ static: 20, read: 30, write: 5 }),
            nodes: [C, N('a', 'app', 250, 90, 'App Server'), N('d', 'db', 470, 90)], edges: [E('client', 'a'), E('a', 'd')] },
        ],
      },
      solution: 'الـ MVP (Minimum Viable Product) هو أصغر نسخة تتطلق وتتجرب. هنا 3 مكونات بس، تكلفتها قليلة ومعقدة لحد معقول. ومش محتاج Load Balancer ولا Cache طول ما عندك 100 مستخدم: كل component زيادة بيكلف فلوس وبيعقّد الدنيا من غير فايدة (ده اسمه Over-engineering). لما الحمل يكبر، هنضيف حاجة حاجة. جرب بنفسك دلوقتي.',
      practice: {
        title: 'ابني الـ MVP بإيدك', task: 'اسحب App Server وDatabase من تحت على الـ board، ووصّلهم: المستخدم ← السيرفر ← Database.',
        tools: ['app', 'db'], traffic: T({ static: 20, read: 30, write: 5 }),
        start: { nodes: [N('client', 'client', 15, 125)], edges: [] },
        steps: [
          { label: 'ضيف App Server', test: (X) => X.n('app') >= 1 },
          { label: 'ضيف Database', test: (X) => X.n('db') >= 1 },
          { label: 'وصّل المستخدم بالسيرفر', test: (X) => X.link('client', 'app') },
          { label: 'وصّل السيرفر بالـ Database', test: (X) => X.link('app', 'db') },
          { label: 'الطلبات بتنجح 99% أو أكتر', test: (X) => X.an.success >= 0.99 },
        ],
      },
      tradeoff: { gain: ['رخيص وبسيط وتطلقه بسرعة', 'سهل تفهمه وتصلحه', 'مفيش over-engineering'], lose: ['السيرفر الواحد ليه حد للحمل', 'لو أي حاجة وقعت، الموقع كله يقف'] },
      quiz: [
        { q: 'ايه اللي المفروض يبقى في MVP لـ 100 مستخدم؟', opts: ['سيرفر + Database', 'Load Balancer + 10 سيرفرات + Cache + CDN', 'Microservices'], a: 0, why: 'ابدأ بأبسط حاجة تشتغل، وزوّد لما الحمل يطلب.' },
        { q: 'ليه نتجنب الـ Over-engineering؟', opts: ['بيزود التكلفة والتعقيد من غير فايدة', 'بيخلي الموقع أسرع', 'بيمنع الأعطال'], a: 0, why: 'كل component زيادة ليه تمن، ومفيش داعي ليه قبل ما الحمل يطلبه.' },
      ],
    },
    {
      id: 'lb', group: 'journey', title: 'Load Balancer', sub: 'وزّع الحمل على أكتر من Container', icon: 'lb', unlocks: ['lb'],
      problem: 'الموقع كبر والسيرفر الواحد بقى بيتخنق: لما الـ traffic يزيد عن قدرته الطلبات بتفشل. زوّد الـ traffic بالسلايدر وشوف السيرفر الواحد بيعمل ايه.',
      demo: {
        title: 'زوّد الـ traffic', mult: { min: 1, max: 3.5, val: 1, step: 0.5, label: 'الـ traffic' }, kill: true,
        variants: [
          { key: 'none', label: 'Container واحد', traffic: T({ static: 70, read: 20, write: 4 }),
            nodes: [C, N('a', 'app', 250, 90, 'Container'), N('d', 'db', 470, 90)], edges: [E('client', 'a'), E('a', 'd')] },
          { key: 'lb', label: 'Load Balancer + 3 Containers', traffic: T({ static: 70, read: 20, write: 4 }),
            nodes: [N('client', 'client', 10, 90), N('l', 'lb', 130, 90), N('a1', 'app', 290, 5, 'Container 1'), N('a2', 'app', 290, 90, 'Container 2'), N('a3', 'app', 290, 175, 'Container 3'), N('d', 'db', 520, 90)],
            edges: [E('client', 'l'), ...fanOut('l', ['a1', 'a2', 'a3']), ...fanIn(['a1', 'a2', 'a3'], 'd')] },
        ],
      },
      solution: 'بدل ما نكبّر السيرفر الواحد، نشغّل أكتر من نسخة منه (كل نسخة Container زي ما شفنا)، ونحط Load Balancer قدامهم يوزع الطلبات. ولو نسخة وقعت، الـ Load Balancer بيعمل health checks وبيبطل يبعتلها. جرب دلوقتي بنفسك: ضيف Load Balancer وسيرفر تاني وخلي الموقع يستحمل.',
      practice: {
        title: 'وزّع الحمل بنفسك', task: 'السيرفر الواحد مش مستحمل. ضيف Load Balancer وسيرفر (Container) تاني، ووصّل المستخدم بالـ Load Balancer، والـ Load Balancer بالسيرفرات، والسيرفرات بالـ Database.',
        tools: ['lb', 'app'], traffic: T({ static: 20, read: 100, write: 10 }),
        start: { nodes: [N('client', 'client', 15, 125), N('a1', 'app', 400, 125), N('d', 'db', 620, 125)], edges: [E('a1', 'd')] },
        steps: [
          { label: 'ضيف Load Balancer', test: (X) => X.n('lb') >= 1 },
          { label: 'ضيف Container تاني (App Server)', test: (X) => X.n('app') >= 2 },
          { label: 'وصّل المستخدم بالـ Load Balancer', test: (X) => X.link('client', 'lb') },
          { label: 'وصّل الـ Load Balancer بكل السيرفرات', test: (X) => X.fed('lb', 'app') },
          { label: 'وصّل كل السيرفرات بالـ Database', test: (X) => X.feeds('app', 'db') },
          { label: 'الطلبات بتنجح 97% أو أكتر', test: (X) => X.an.success >= 0.97 },
        ],
      },
      tradeoff: { gain: ['بتزود السعة بإضافة سيرفرات', 'بيتجاهل السيرفر اللي وقع', 'تعمل صيانة من غير توقف'], lose: ['هو نفسه ممكن يبقى نقطة ضعف (هنتكلم عنها بعد شوية)', 'التطبيق لازم يبقى stateless', 'تكلفة وتعقيد زيادة'] },
      quiz: [
        { q: 'سيرفر من التلاتة وقع. الـ Load Balancer هيعمل ايه؟', opts: ['الموقع كله يقف', 'يبعت لباقي السيرفرات', 'يستنى السيرفر يرجع'], a: 1, why: 'بيعمل health checks وبيشيل السيرفر الميت من التوزيع.' },
        { q: 'Load Balancer قدام سيرفر واحد بس. ده...', opts: ['تصميم ممتاز', 'تكلفة وتعقيد من غير فايدة', 'بيخلي السيرفر أسرع'], a: 1, why: 'من غير أكتر من سيرفر، مفيش حاجة يوزعها.' },
      ],
    },
    {
      id: 'cache', group: 'journey', title: 'Cache', sub: 'احمي الـ Database من القراءة', icon: 'cache', unlocks: ['cache'],
      problem: 'السيرفرات بقت تمام، لكن الـ Database هي أغلى وأضعف مكان في التصميم. لو كل قراءة بتروحلها، هتتخنق بسرعة. زوّد الـ traffic وراقب الـ Database.',
      demo: {
        title: 'زوّد الـ traffic', mult: { min: 1, max: 2, val: 1, step: 0.25, label: 'الـ traffic' },
        variants: [
          { key: 'no', label: 'من غير Cache', traffic: T({ read: 200, write: 10 }),
            nodes: [N('client', 'client', 10, 90), N('l', 'lb', 130, 90), N('a1', 'app', 280, 25), N('a2', 'app', 280, 155), N('d', 'db', 500, 90)],
            edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), E('a1', 'd'), E('a2', 'd')] },
          { key: 'yes', label: 'مع Cache', traffic: T({ read: 200, write: 10 }),
            nodes: [N('client', 'client', 10, 90), N('l', 'lb', 130, 90), N('a1', 'app', 270, 25), N('a2', 'app', 270, 155), N('c', 'cache', 420, 90), N('d', 'db', 580, 90)],
            edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), E('a1', 'c'), E('a2', 'c'), E('a1', 'd'), E('a2', 'd'), E('c', 'd')] },
        ],
      },
      solution: 'الـ Cache (زي Redis) بيحفظ نتايج القراءة في الرامات. الطلب المتكرر بيتجاب منه في ميلي ثانية من غير ما يلمس الـ Database. هنا حوالي 80% من القراءات بتخلص في الـ Cache، والكتابة بس بتروح للـ Database. جرب بنفسك.',
      practice: {
        title: 'احمي الـ Database', task: 'الـ Database مختنقة من القراءات. اسحب Cache من تحت، وصّل السيرفرات بيه، ووصّله بالـ Database. السيرفرات تفضل موصلة بالـ Database كمان للكتابة.',
        tools: ['cache'], traffic: T({ read: 240, write: 20 }),
        start: { nodes: [N('client', 'client', 10, 125), N('l', 'lb', 120, 125), N('a1', 'app', 270, 15), N('a2', 'app', 270, 125), N('a3', 'app', 270, 235), N('d', 'db', 620, 125)],
          edges: [E('client', 'l'), ...fanOut('l', ['a1', 'a2', 'a3']), ...fanIn(['a1', 'a2', 'a3'], 'd')] },
        steps: [
          { label: 'ضيف Cache', test: (X) => X.n('cache') >= 1 },
          { label: 'وصّل كل السيرفرات بالـ Cache', test: (X) => X.feeds('app', 'cache') },
          { label: 'وصّل الـ Cache بالـ Database', test: (X) => X.link('cache', 'db') },
          { label: 'الـ Database بقت مرتاحة (أقل من 90%)', test: (X) => X.maxUtil(['db', 'replica']) <= 0.9 },
        ],
      },
      tradeoff: { gain: ['القراءة أسرع بكتير', 'حمل أقل على الـ Database'], lose: ['ممكن يرجع data قديمة (stale)', 'لازم تقرر امتى تمسح الـ Cache (invalidation)', 'لو وقع، الحمل كله بيرجع للـ Database'] },
      quiz: [
        { q: 'أنهي بيانات الأنسب تتحط في Cache؟', opts: ['رصيد الحساب البنكي اللحظي', 'قايمة المنتجات اللي بتتغير مرة في اليوم', 'كلمات السر'], a: 1, why: 'بيانات بتتقرأ كتير وبتتغير قليل هي أنسب حاجة للـ Cache.' },
        { q: 'ايه مشكلة الـ Cache الأساسية؟', opts: ['غالي جدا', 'ممكن يرجع data قديمة', 'بيبطّأ القراءة'], a: 1, why: 'لو الداتا اتغيرت في الـ Database ولسه الـ Cache مقاليش، هيرجع القديم.' },
      ],
    },
    {
      id: 'cdn', group: 'journey', title: 'CDN', sub: 'قرّب الملفات من المستخدم', icon: 'globe', unlocks: ['cdn'],
      problem: 'الصور وملفات CSS وJS بتتحمل من سيرفراتك كل مرة، ومن بعيد. اللي في مصر والسيرفر في أوروبا بيستنى أكتر. لاحظ الـ latency والضغط على السيرفرات.',
      demo: {
        title: 'ملفات ثابتة كتير', mult: { min: 1, max: 2, val: 1, step: 0.25, label: 'الـ traffic' },
        variants: [
          { key: 'no', label: 'من غير CDN', farMs: 80, traffic: T({ static: 300, read: 30, write: 5 }),
            nodes: [N('client', 'client', 10, 90), N('l', 'lb', 150, 90), N('a1', 'app', 310, 25), N('a2', 'app', 310, 155), N('d', 'db', 530, 90)],
            edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), E('a1', 'd'), E('a2', 'd')] },
          { key: 'yes', label: 'مع CDN', farMs: 80, traffic: T({ static: 300, read: 30, write: 5 }),
            nodes: [N('client', 'client', 10, 90), N('cdn', 'cdn', 130, 90), N('l', 'lb', 270, 90), N('a1', 'app', 420, 25), N('a2', 'app', 420, 155), N('d', 'db', 580, 90)],
            edges: [E('client', 'cdn'), E('cdn', 'l'), E('l', 'a1'), E('l', 'a2'), E('a1', 'd'), E('a2', 'd')] },
        ],
      },
      solution: 'الـ CDN بيحط نسخة من الملفات الثابتة في سيرفرات قريبة من المستخدم حوالين العالم. حوالي 90% من الطلبات الثابتة بتخلص عنده، وسيرفراتك مبتشوفهاش. والمستخدم البعيد بياخد الرد من أقرب نقطة ليه. جرب بنفسك.',
      practice: {
        title: 'قرّب الملفات من المستخدم', task: 'الصور والملفات بتسافر من أوروبا وبتخنق السيرفرات. اسحب CDN من تحت وحطه بين المستخدم والـ Load Balancer.',
        tools: ['cdn'], traffic: T({ static: 300, read: 30, write: 5 }), farMs: 80,
        start: { nodes: [N('client', 'client', 10, 125), N('l', 'lb', 330, 125), N('a1', 'app', 470, 40), N('a2', 'app', 470, 210), N('d', 'db', 640, 125)],
          edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), E('a1', 'd'), E('a2', 'd')] },
        steps: [
          { label: 'ضيف CDN', test: (X) => X.n('cdn') >= 1 },
          { label: 'وصّل المستخدم بالـ CDN', test: (X) => X.link('client', 'cdn') },
          { label: 'وصّل الـ CDN بالـ Load Balancer', test: (X) => X.link('cdn', 'lb') },
          { label: 'الـ CDN شايل 70% من الملفات الثابتة أو أكتر', test: (X) => X.staticOffload() >= 0.7 },
        ],
      },
      tradeoff: { gain: ['سرعة أعلى للمستخدم البعيد', 'ضغط أقل بكتير على السيرفرات'], lose: ['التحديث مش فوري (لازم purge)', 'مش بيفيد في البيانات الشخصية المتغيرة', 'تكلفة إضافية'] },
      quiz: [
        { q: 'أنهي طلب ينفع يتخدم من CDN؟', opts: ['صورة غلاف المنتج', 'رصيد المستخدم', 'طلب الدفع'], a: 0, why: 'الملفات الثابتة اللي بتتشارك بين كل الناس هي أنسب حاجة.' },
        { q: 'غيّرت لوجو الموقع ولسه القديم بيظهر. السبب غالبا؟', opts: ['الـ Database وقعت', 'الـ CDN لسه شايل النسخة القديمة', 'الـ Load Balancer'], a: 1, why: 'محتاج تعمل purge للـ CDN أو تغير اسم الملف (versioning).' },
      ],
    },

    /* ===================== الاعتمادية ===================== */
    {
      id: 'spof', group: 'reliability', title: 'نقطة الضعف (SPOF)', sub: 'ايه اللي لو وقع الموقع يقف؟', icon: 'skull', unlocks: [],
      problem: 'SPOF معناها Single Point of Failure: أي component موجود مرة واحدة بس، ولو وقع الموقع كله يقف. والمشكلة إنها مش بس في السيرفر: ممكن تبقى في الـ Database لو واحدة، وفي الـ Cache لو واحد، وحتى في الـ Load Balancer نفسه لو واحد. اضغط على أي component في الرسمة علشان تقتله، وراقب نسبة النجاح. الـ tag الأحمر هو الـ SPOF.',
      demo: {
        title: 'اضغط على component علشان تقتله', kill: true, spofChip: true, toggleAlways: true,
        variants: [
          { key: 'single', label: 'سيرفر واحد', traffic: T({ read: 30, write: 5 }),
            nodes: [C, N('a', 'app', 230, 90), N('d', 'db', 440, 90)], edges: [E('client', 'a'), E('a', 'd')] },
          { key: 'servers', label: 'السيرفرات اتكررت', traffic: T({ read: 30, write: 5 }),
            nodes: [N('client', 'client', 20, 90), N('l', 'lb', 160, 90), N('a1', 'app', 320, 20), N('a2', 'app', 320, 160), N('d', 'db', 520, 90)],
            edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), E('a1', 'd'), E('a2', 'd')] },
          { key: 'cache', label: 'مع Cache', traffic: T({ read: 200, write: 10 }),
            nodes: [N('client', 'client', 10, 90), N('l', 'lb', 130, 90), N('a1', 'app', 270, 5), N('a2', 'app', 270, 90), N('a3', 'app', 270, 175), N('c', 'cache', 420, 90), N('d', 'db', 580, 90)],
            edges: [E('client', 'l'), ...fanOut('l', ['a1', 'a2', 'a3']), ...fanIn(['a1', 'a2', 'a3'], 'c'), ...fanIn(['a1', 'a2', 'a3'], 'd'), E('c', 'd')] },
        ],
      },
      solution: 'السؤال اللي تسأله لنفسك لكل component: لو ده وقع دلوقتي، ايه اللي يحصل؟ لو الإجابة "الموقع يقف" يبقى SPOF. لاحظ في الرسمة التانية: حتى بعد ما كررنا السيرفرات، الـ Load Balancer والـ Database لسه SPOF. وفي التالتة: الـ Cache كمان بقى SPOF، لأن من غيره الـ Database هتتخنق. المبدأ العام للحل هو التكرار (redundancy): نسخة زيادة من كل حاجة مهمة. بس كل طبقة ليها طريقتها، وده موضوع الدرس الجاي.',
      tradeoff: { gain: ['لما تعرف SPOF تقدر تحمي الأجزاء الحرجة بس', 'بتحدد أولوياتك: أنهي نقطة ضعف أخطر؟'], lose: ['كل SPOF بتشيله بيكلف فلوس (نسخة زيادة)', 'مفيش نظام من غير أي نقطة ضعف: بتختار اللي تحميه حسب أهميته'] },
      quiz: [
        { q: 'عندك سيرفر واحد وDatabase واحدة. أنهي واحد فيهم SPOF؟', opts: ['السيرفر بس', 'الـ Database بس', 'الاتنين'], a: 2, why: 'أي واحد فيهم يقع، الموقع يقف.' },
        { q: 'عندك 5 سيرفرات بس Load Balancer واحد قدامهم. هل في SPOF؟', opts: ['لا، السيرفرات كتير', 'أيوه، الـ Load Balancer نفسه', 'أيوه، السيرفرات'], a: 1, why: 'كل الطلبات بتعدي عليه. لو وقع، مفيش حد يوصّل للسيرفرات.' },
        { q: 'ليه الـ Cache الواحد ممكن يبقى SPOF؟', opts: ['لأنه غالي', 'لأن لو وقع الحمل كله يرجع على الـ Database وتتخنق', 'لأنه بطيء'], a: 1, why: 'الـ Cache شايل 80% من القراءات. من غيره الـ Database مش هتستحمل.' },
      ],
    },
    {
      id: 'redundancy', group: 'reliability', title: 'حلول الـ SPOF', sub: 'التكرار في كل طبقة', icon: 'replica', unlocks: ['replica'],
      problem: 'عرفنا إن أي طبقة ممكن تبقى SPOF. دلوقتي نحلها طبقة طبقة. دوس على الأزرار وشوف عدد الـ SPOF بينزل إزاي، واضغط على أي component علشان تقتله وتتأكد.',
      demo: {
        title: 'قلل الـ SPOF خطوة خطوة', kill: true, spofChip: true, toggleAlways: true,
        variants: [
          { key: 'v0', label: '1) الوضع الحالي', traffic: T({ read: 200, write: 10 }),
            nodes: [N('client', 'client', 5, 90), N('l', 'lb', 115, 90), N('a1', 'app', 245, 5), N('a2', 'app', 245, 90), N('a3', 'app', 245, 175), N('c', 'cache', 395, 90), N('d', 'db', 560, 90)],
            edges: [E('client', 'l'), ...fanOut('l', ['a1', 'a2', 'a3']), ...fanIn(['a1', 'a2', 'a3'], 'c'), ...fanIn(['a1', 'a2', 'a3'], 'd'), E('c', 'd')] },
          { key: 'v1', label: '2) + Cache تاني', traffic: T({ read: 200, write: 10 }),
            nodes: [N('client', 'client', 5, 90), N('l', 'lb', 105, 90), N('a1', 'app', 245, 5), N('a2', 'app', 245, 90), N('a3', 'app', 245, 175), N('c1', 'cache', 405, 20), N('c2', 'cache', 405, 160), N('d', 'db', 580, 90)],
            edges: [E('client', 'l'), ...fanOut('l', ['a1', 'a2', 'a3']), ...['a1', 'a2', 'a3'].flatMap((a) => fanOut(a, ['c1', 'c2', 'd'])), E('c1', 'd'), E('c2', 'd')] },
          { key: 'v2', label: '3) + Replica للـ Database', traffic: T({ read: 200, write: 10 }),
            nodes: [N('client', 'client', 5, 90), N('l', 'lb', 105, 90), N('a1', 'app', 215, 5), N('a2', 'app', 215, 90), N('a3', 'app', 215, 175), N('c1', 'cache', 375, 20), N('c2', 'cache', 375, 160), N('d', 'db', 560, 15), N('r', 'replica', 560, 165, 'Replica')],
            edges: [E('client', 'l'), ...fanOut('l', ['a1', 'a2', 'a3']), ...['a1', 'a2', 'a3'].flatMap((a) => fanOut(a, ['c1', 'c2', 'd', 'r'])), ...fanOut('c1', ['d', 'r']), ...fanOut('c2', ['d', 'r'])] },
          { key: 'v3', label: '4) + Load Balancer تاني', traffic: T({ read: 200, write: 10 }),
            nodes: [N('client', 'client', 0, 90), N('l1', 'lb', 95, 20, 'LB 1'), N('l2', 'lb', 95, 160, 'LB 2'), N('a1', 'app', 215, 5), N('a2', 'app', 215, 90), N('a3', 'app', 215, 175), N('c1', 'cache', 375, 20), N('c2', 'cache', 375, 160), N('d', 'db', 560, 15), N('r', 'replica', 560, 165, 'Replica')],
            edges: [E('client', 'l1'), E('client', 'l2'), ...fanOut('l1', ['a1', 'a2', 'a3']), ...fanOut('l2', ['a1', 'a2', 'a3']), ...['a1', 'a2', 'a3'].flatMap((a) => fanOut(a, ['c1', 'c2', 'd', 'r'])), ...fanOut('c1', ['d', 'r']), ...fanOut('c2', ['d', 'r'])] },
        ],
      },
      solution: 'كل طبقة ليها حلها: (1) السيرفرات: أكتر من نسخة (containers) وLoad Balancer قدامهم. (2) الـ Database: Primary وReplica؛ لو الـ Primary وقعت، الـ Replica بتبقى هي الأساسية (failover). (3) الـ Cache: أكتر من نسخة، أو Primary/Replica زي ما Redis بيدعم، فلو واحدة وقعت التانية تكمل. (4) الـ Load Balancer: اتنين، والمستخدم يتوصل بالاتنين (عن طريق DNS أو IP مشترك). والقاعدة: التكرار بيتحسب لكل طبقة لوحدها. جرب بنفسك دلوقتي.',
      practice: {
        title: 'احمي الـ Database', task: 'الـ Database حاليا SPOF. اسحب Replica من تحت وصّل السيرفرات بيها. هتلاقي عدد الـ SPOF نزل. (تحدي إضافي: خلي الـ SPOF صفر.)',
        tools: ['replica', 'lb'], traffic: T({ read: 60, write: 10 }), spof: true,
        start: { nodes: [N('client', 'client', 10, 125), N('l', 'lb', 150, 125), N('a1', 'app', 320, 40), N('a2', 'app', 320, 210), N('d', 'db', 560, 125)],
          edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), E('a1', 'd'), E('a2', 'd')] },
        steps: [
          { label: 'ضيف Read Replica', test: (X) => X.n('replica') >= 1 },
          { label: 'وصّل كل السيرفرات بالـ Replica', test: (X) => X.feeds('app', 'replica') },
          { label: 'الـ Database مبقتش SPOF: عدد الـ SPOF بقى 1 أو أقل', test: (X) => X.ev.spof <= 1 },
          { label: 'تحدي إضافي: ضيف Load Balancer تاني وخلي الـ SPOF صفر', optional: true, test: (X) => X.ev.spof === 0 && X.an.success > 0.97 },
        ],
      },
      tradeoff: { gain: ['الموقع يفضل شغال لما component يقع', 'تقدر تعمل صيانة وترقية من غير توقف'], lose: ['التكلفة بتزيد (نسخة زيادة من كل حاجة)', 'التصميم بقى أعقد', 'لازم تضمن إن النسخ متزامنة'] },
      quiz: [
        { q: 'ايه أبسط طريقة تشيل SPOF من طبقة السيرفرات؟', opts: ['سيرفر أقوى', 'أكتر من سيرفر وLoad Balancer قدامهم', 'Cache'], a: 1, why: 'سيرفر أقوى لسه واحد. التكرار هو الحل.' },
        { q: 'الـ Database الأساسية وقعت وعندك Replica. ايه اللي بيحصل؟', opts: ['الموقع يقف', 'الـ Replica تبقى هي الأساسية (failover)', 'الـ Cache يحل مكانها'], a: 1, why: 'ده بالظبط سبب وجود الـ Replica كحماية.' },
        { q: 'حطيت 3 سيرفرات وReplica وCache مكرر، بس Load Balancer واحد. لسه في SPOF؟', opts: ['لا', 'أيوه، الـ Load Balancer', 'أيوه، الـ Replica'], a: 1, why: 'التكرار بيتحسب لكل طبقة لوحدها، والـ LB لسه واحد.' },
      ],
    },
    {
      id: 'replication', group: 'reliability', title: 'Replication', sub: 'نسخ للقراءة وتوزيع الحمل', icon: 'replica', unlocks: [],
      problem: 'القراءات أكتر من الكتابات بكتير، وكلها بتروح لـ Database واحدة. فحتى لو الموقع مش هيقع، الـ Database ممكن تتخنق من الحمل. زوّد الـ traffic وراقب الـ Database.',
      demo: {
        title: 'زوّد الـ traffic أو اقتل الـ Database', mult: { min: 1, max: 2, val: 1, step: 0.25, label: 'الـ traffic' }, kill: true,
        variants: [
          { key: 'one', label: 'Database واحدة', traffic: T({ read: 200, write: 15 }),
            nodes: [N('client', 'client', 10, 90), N('l', 'lb', 130, 90), N('a1', 'app', 290, 25), N('a2', 'app', 290, 155), N('d', 'db', 500, 90)],
            edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), E('a1', 'd'), E('a2', 'd')] },
          { key: 'rep', label: 'مع Replicas', traffic: T({ read: 200, write: 15 }),
            nodes: [N('client', 'client', 10, 90), N('l', 'lb', 125, 90), N('a1', 'app', 270, 25), N('a2', 'app', 270, 155), N('d', 'db', 440, 90), N('r1', 'replica', 585, 10), N('r2', 'replica', 585, 170)],
            edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), E('a1', 'd'), E('a2', 'd'), E('a1', 'r1'), E('a1', 'r2'), E('a2', 'r1'), E('a2', 'r2')] },
        ],
      },
      solution: 'Replication بيعمل نسخ (Replicas) من الـ Database. الكتابة بتروح للـ Primary، والقراءة بتتوزع على النسخ، فكل واحدة بتشتغل أخف. وبرضه لو الأساسية وقعت نسخة منها بتبقى هي الأساسية (failover). جرب بنفسك: ضيف Replica وشوف الـ Database بتهدى.',
      practice: {
        title: 'وزّع القراءة على Replica', task: 'الـ Database محملة بالقراءات. اسحب Read Replica من تحت وصّل السيرفرات بيها، وشوف الحمل بيتقسم.',
        tools: ['replica'], traffic: T({ read: 200, write: 15 }),
        start: { nodes: [N('client', 'client', 10, 125), N('l', 'lb', 140, 125), N('a1', 'app', 300, 40), N('a2', 'app', 300, 210), N('d', 'db', 560, 125)],
          edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), E('a1', 'd'), E('a2', 'd')] },
        steps: [
          { label: 'ضيف Read Replica', test: (X) => X.n('replica') >= 1 },
          { label: 'وصّل كل السيرفرات بالـ Replica', test: (X) => X.feeds('app', 'replica') },
          { label: 'الـ Database والـ Replica شغالين على 90% أو أقل', test: (X) => X.n('replica') >= 1 && X.maxUtil(['db', 'replica']) <= 0.9 },
        ],
      },
      tradeoff: { gain: ['القراءة بتتوزع', 'الموقع بيعيش بعد وقوع الـ Database'], lose: ['النسخة ممكن تتأخر عن الأساسية (replication lag)', 'الكتابة لسه على Database واحدة', 'تكلفة وتخزين إضافي'] },
      quiz: [
        { q: 'قرأت من Replica ولقيت data أقدم من اللي لسه كاتبه. ده اسمه؟', opts: ['Replication lag', 'SPOF', 'Sharding'], a: 0, why: 'النسخ بتتحدث بعد الأساسية بوقت صغير.' },
        { q: 'الـ Replicas بتحل أنهي مشكلة أكتر؟', opts: ['كتابة كتير', 'قراءة كتير', 'ملفات كبيرة'], a: 1, why: 'الكتابة لسه كلها بتروح للأساسية. للكتابة محتاج Sharding.' },
      ],
    },

    /* ===================== Scaling ===================== */
    {
      id: 'queue', group: 'scaling', title: 'Queue & Worker', sub: 'الشغل التقيل في الخلفية', icon: 'queue', unlocks: ['queue', 'worker', 'storage'],
      problem: 'رفع فيديو بياخد ثواني من السيرفر. السيرفر مشغول بالرفع فباقي المستخدمين بيستنوا. لاحظ الـ latency مع زيادة الرفع.',
      demo: {
        title: 'زوّد الـ traffic', mult: { min: 1, max: 3, val: 1, step: 0.5, label: 'الـ traffic' },
        variants: [
          { key: 'sync', label: 'الرفع على السيرفر نفسه', traffic: T({ read: 40, write: 4, upload: 12 }),
            nodes: [N('client', 'client', 10, 100), N('l', 'lb', 130, 100), N('a1', 'app', 280, 30), N('a2', 'app', 280, 170), N('d', 'db', 450, 25), N('s', 'storage', 450, 175)],
            edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), E('a1', 'd'), E('a2', 'd'), E('a1', 's'), E('a2', 's')] },
          { key: 'q', label: 'Queue + Workers', traffic: T({ read: 40, write: 4, upload: 12 }),
            nodes: [N('client', 'client', 5, 100), N('l', 'lb', 110, 100), N('a1', 'app', 240, 30), N('a2', 'app', 240, 170), N('d', 'db', 380, 170), N('q', 'queue', 380, 25), N('w1', 'worker', 520, 5), N('w2', 'worker', 520, 90), N('s', 'storage', 580, 175)],
            edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), E('a1', 'd'), E('a2', 'd'), E('a1', 'q'), E('a2', 'q'), E('q', 'w1'), E('q', 'w2'), E('w1', 's'), E('w2', 's')] },
        ],
      },
      solution: 'السيرفر يرمي المهمة في Queue ويرد على المستخدم فورا ("استلمنا الفيديو"). الـ Workers بيسحبوا من الـ Queue ويكملوا الشغل في الخلفية، والفيديو نفسه بيتخزن في Object Storage مش في الـ Database. وزوّد الـ traffic لحد ما الـ Workers يتراكم عليهم الشغل. جرب بنفسك.',
      practice: {
        title: 'فصّل الشغل التقيل', task: 'الرفع بيخنق الـ API. اسحب Queue وWorker وObject Storage من تحت: السيرفرات ← Queue ← Worker ← Storage. وزوّد الـ Workers لحد ما يلحقوا الشغل.',
        tools: ['queue', 'worker', 'storage'], traffic: T({ read: 40, write: 4, upload: 20 }),
        start: { nodes: [N('client', 'client', 10, 125), N('l', 'lb', 120, 125), N('a1', 'app', 250, 40), N('a2', 'app', 250, 210), N('d', 'db', 400, 125)],
          edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), E('a1', 'd'), E('a2', 'd')] },
        steps: [
          { label: 'ضيف Queue', test: (X) => X.n('queue') >= 1 },
          { label: 'وصّل كل السيرفرات بالـ Queue', test: (X) => X.feeds('app', 'queue') },
          { label: 'ضيف Worker ووصّل الـ Queue بيه', test: (X) => X.link('queue', 'worker') },
          { label: 'ضيف Object Storage ووصّل الـ Worker بيه', test: (X) => X.link('worker', 'storage') },
          { label: 'الـ Workers لاحقين على الشغل (زوّد عددهم لو لسه)', test: (X) => X.an.asyncOk && X.n('worker') >= 1 && X.link('queue', 'worker') },
        ],
      },
      tradeoff: { gain: ['الـ API بيرد فورا', 'تقدر تزود Workers بسهولة', 'لو Worker وقع، الشغل مش بيضيع'], lose: ['النتيجة مش فورية', 'محتاج Workers ومراقبة', 'لازم تتعامل مع الشغل المتكرر (idempotency)'] },
      quiz: [
        { q: 'أنهي مهمة المفروض تتحط في Queue؟', opts: ['عرض الصفحة الرئيسية', 'معالجة الفيديو بعد الرفع', 'قراءة بروفايل مستخدم'], a: 1, why: 'الشغل البطيء اللي المستخدم مش لازم يستناه هو أنسب حاجة.' },
        { q: 'الـ Queue بتتراكم والـ Workers مش لاحقين. الحل؟', opts: ['نزود عدد الـ Workers', 'نشيل الـ Queue', 'نزود Cache'], a: 0, why: 'الـ Workers بيتوسعوا أفقيا بسهولة، ده سبب الفصل ده.' },
      ],
    },
    {
      id: 'sharding', group: 'scaling', title: 'Sharding', sub: 'قسّم البيانات على أكتر من Database', icon: 'db', unlocks: [],
      problem: 'لما الكتابة نفسها تزيد، الـ Replicas مش بتفيد، لأن كل الكتابة بتروح لـ Database واحدة. زوّد الـ traffic وراقب الـ Database.',
      demo: {
        title: 'زوّد الـ traffic', mult: { min: 1, max: 3, val: 1, step: 0.5, label: 'الـ traffic' },
        variants: [
          { key: 'one', label: 'Database واحدة', traffic: T({ read: 60, write: 60 }),
            nodes: [N('client', 'client', 10, 90), N('l', 'lb', 140, 90), N('a1', 'app', 300, 25), N('a2', 'app', 300, 155), N('d', 'db', 520, 90, 'Database')],
            edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), E('a1', 'd'), E('a2', 'd')] },
          { key: 'two', label: '2 Shards', traffic: T({ read: 60, write: 60 }),
            nodes: [N('client', 'client', 10, 90), N('l', 'lb', 140, 90), N('a1', 'app', 300, 25), N('a2', 'app', 300, 155), N('d1', 'db', 520, 20, 'Shard A'), N('d2', 'db', 520, 160, 'Shard B')],
            edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), E('a1', 'd1'), E('a1', 'd2'), E('a2', 'd1'), E('a2', 'd2')] },
          { key: 'three', label: '3 Shards', traffic: T({ read: 60, write: 60 }),
            nodes: [N('client', 'client', 10, 90), N('l', 'lb', 140, 90), N('a1', 'app', 300, 25), N('a2', 'app', 300, 155), N('d1', 'db', 520, 0, 'Shard A'), N('d2', 'db', 520, 90, 'Shard B'), N('d3', 'db', 520, 178, 'Shard C')],
            edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), ...fanOut('a1', ['d1', 'd2', 'd3']), ...fanOut('a2', ['d1', 'd2', 'd3'])] },
        ],
      },
      solution: 'Sharding بيقسم البيانات على أكتر من Database. كل shard مسؤول عن جزء (مثلا المستخدمين حسب الـ user id). الكتابة والقراءة بتتوزع، وكل shard بيشتغل أخف. القرار الأهم هو الـ shard key: لو اخترته غلط، shard واحد هياخد الضغط كله. جرب بنفسك.',
      practice: {
        title: 'قسّم الـ Database', task: 'الكتابة كتير على Database واحدة. اسحب Database تانية (Shard) من تحت ووصّل كل السيرفرات بالاتنين.',
        tools: ['db'], traffic: T({ read: 80, write: 80 }),
        start: { nodes: [N('client', 'client', 10, 125), N('l', 'lb', 140, 125), N('a1', 'app', 300, 40), N('a2', 'app', 300, 210), N('d', 'db', 560, 125, 'Shard A')],
          edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), E('a1', 'd'), E('a2', 'd')] },
        steps: [
          { label: 'ضيف Database تانية (Shard)', test: (X) => X.n('db') >= 2 },
          { label: 'وصّل كل السيرفرات بكل الـ Shards', test: (X) => X.mesh('app', 'db') },
          { label: 'كل الـ Databases شغالة على 90% أو أقل', test: (X) => X.n('db') >= 2 && X.maxUtil(['db']) <= 0.9 },
        ],
      },
      tradeoff: { gain: ['الكتابة بتتوزع', 'البيانات تكبر من غير سقف'], lose: ['الـ queries اللي بتجمع بين shards صعبة', 'shard key غلط يعمل shard ساخن', 'Resharding (إعادة التقسيم) مؤلم'] },
      quiz: [
        { q: 'امتى تفكر في Sharding؟', opts: ['من أول يوم في أي مشروع', 'لما الكتابة أكبر من قدرة Database واحدة حتى بعد التحسينات', 'لما تحتاج صور أسرع'], a: 1, why: 'Sharding بيزود التعقيد جدا. استنفد الحلول الأبسط الأول.' },
        { q: 'ايه خطر اختيار shard key غلط؟', opts: ['الـ Cache هيقع', 'shard واحد يتحمل ضغط أكتر من الباقي', 'الـ CDN هيبطّأ'], a: 1, why: 'ده اسمه hot shard، والتوزيع بيبقى غير متساوي.' },
      ],
    },

    /* ===================== Architecture ===================== */
    {
      id: 'cqrs', group: 'arch', title: 'CQRS', sub: 'افصل الكتابة عن القراءة', icon: 'cut', unlocks: [],
      problem: 'نفس الـ Database ونفس النموذج بيخدموا الكتابة (محتاجة صحة وقواعد) والقراءة (محتاجة سرعة وشكل مختلف). لما الاتنين يكبروا، بيتخانقوا على نفس المكان.',
      demo: {
        title: 'زوّد الـ traffic', mult: { min: 1, max: 1.5, val: 1, step: 0.25, label: 'الـ traffic' },
        variants: [
          { key: 'one', label: 'نموذج واحد', traffic: T({ read: 200, write: 30 }),
            nodes: [N('client', 'client', 10, 90), N('l', 'lb', 140, 90), N('a1', 'app', 300, 25), N('a2', 'app', 300, 155), N('d', 'db', 520, 90)],
            edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), E('a1', 'd'), E('a2', 'd')] },
          { key: 'cqrs', label: 'CQRS', traffic: T({ read: 200, write: 30 }),
            nodes: [N('client', 'client', 5, 90), N('l', 'lb', 115, 90), N('a1', 'app', 245, 25), N('a2', 'app', 245, 155), N('c', 'cache', 400, 25, 'Read Cache'), N('r', 'replica', 540, 25, 'Query DB'), N('d', 'db', 400, 170, 'Command DB')],
            edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), E('a1', 'c'), E('a2', 'c'), E('c', 'r'), E('a1', 'd'), E('a2', 'd'), E('d', 'r')],
            notes: [{ x: 430, y: 112, text: 'مسار القراءة (Query)' }, { x: 540, y: 190, text: 'مسار الكتابة (Command)' }] },
        ],
      },
      solution: 'CQRS معناها فصل الـ Commands (الكتابة) عن الـ Queries (القراءة). الكتابة بتروح لـ Database أساسية، والقراءة بتتخدم من نموذج منفصل (Cache + نسخة قراءة) بيتحدث من الأساسية. كل جانب بيتطور ويكبر لوحده.',
      tradeoff: { gain: ['كل جانب بيتحسن لوحده', 'القراءة سريعة جدا'], lose: ['Eventual consistency: القراءة ممكن تتأخر', 'كود ومكونات أكتر', 'مبالغة لو التطبيق بسيط'] },
      quiz: [
        { q: 'الـ Command في CQRS هو؟', opts: ['طلب قراءة', 'طلب بيغير حالة (كتابة)', 'طلب CDN'], a: 1, why: 'Command بيغير حاجة، وQuery بيقرأ بس.' },
        { q: 'أنهي تطبيق CQRS ممكن يكون مبالغة فيه؟', opts: ['مدونة شخصية بسيطة', 'منصة تداول بملايين الطلبات', 'تطبيق بنك ضخم'], a: 0, why: 'التعقيد مش مبرر لما الحمل بسيط.' },
      ],
    },
    {
      id: 'cap', group: 'arch', title: 'CAP Theorem', sub: 'الدقة ولا الإتاحة؟', icon: 'link', unlocks: [], custom: 'cap',
      problem: 'السيستم الموزع فيه أكتر من node. وأحيانا الشبكة بينهم بتتقطع (Partition). وقتها لازم تختار: تفضل شغال ولا تضمن إن الداتا صح؟ جرب بنفسك: اكتب على A، اقطع الشبكة، واقرأ من B.',
      solution: 'CAP بتقول إنك وقت الـ Partition مش هتقدر تجمع Consistency وAvailability مع بعض. CP: ترفض الطلب لحد ما الشبكة ترجع (زي البنك). AP: ترد بأحدث نسخة عندك حتى لو قديمة (زي عداد اللايكات). الـ Partition مش اختياري، فاختيارك الحقيقي بين C وA.',
      tradeoff: { gain: ['CP: البيانات دايما صح', 'AP: الموقع دايما شغال'], lose: ['CP: بيرفض طلبات وقت المشكلة', 'AP: ممكن تقرأ data قديمة', 'مفيش اختيار مجاني'] },
      quiz: [
        { q: 'بنك بيحول فلوس. الأنسب؟', opts: ['CP', 'AP'], a: 0, why: 'مينفعش تعرض رصيد غلط أو تسمح بسحب مرتين. الأحسن ترفض الطلب.' },
        { q: 'عداد لايكات على بوست. الأنسب؟', opts: ['CP', 'AP'], a: 1, why: 'لو الرقم اتأخر ثواني مفيش مشكلة، والمهم الموقع يفضل شغال.' },
        { q: 'ليه الـ Partition مش اختيار؟', opts: ['لأن الشبكة ممكن تتقطع في أي وقت', 'لأنه أسهل', 'لأن CAP بتقول كده'], a: 0, why: 'الشبكات بتفشل. فبتختار بين C وA وقت ما يحصل.' },
      ],
    },
    {
      id: 'micro', group: 'arch', title: 'Monolith vs Microservices', sub: 'امتى تقسّم التطبيق؟', icon: 'app', unlocks: [], custom: 'micro',
      problem: 'كل ما التطبيق يكبر، الناس بتسأل: نقسمه Microservices ولا نفضل Monolith؟ مفيش إجابة واحدة. حرّك السلايدرز وشوف الفرق يتغير إزاي.',
      solution: 'Monolith: تطبيق واحد بيتنشر مرة واحدة. بسيط وسريع في الأول. Microservices: خدمات صغيرة مستقلة، كل واحدة بتتنشر وبتكبر لوحدها. بتفيد لما الفرق والحمل يكبروا، لكن بتضيف تعقيد في الشبكة والـ debugging والـ deployments. ابدأ Monolith منظم، وقسّم لما تحتاج فعلا.',
      tradeoff: { gain: ['Microservices: فرق مستقلة وتوسع لكل خدمة', 'Monolith: بسيط وسهل في الـ debugging'], lose: ['Microservices: تعقيد الشبكة والمراقبة', 'Monolith: الـ deploy كله مرة واحدة ومع فرق كبيرة بيتعب'] },
      quiz: [
        { q: 'Startup من 3 مهندسين وأول منتج. الأنسب غالبا؟', opts: ['Microservices من أول يوم', 'Monolith منظم', '10 services'], a: 1, why: 'السرعة والبساطة أهم. قسّم لما تحتاج فعلا.' },
        { q: 'ايه علامة إنك محتاج تقسّم؟', opts: ['الكود بقى كبير بس', 'فرق كتير بتتعطل على نفس الـ deploy، وجزء محتاج scaling لوحده', 'عايز تستخدم Kubernetes'], a: 1, why: 'القسمة بتحل مشكلة تنظيم وتوسع، مش مشكلة حجم كود.' },
      ],
    },
  ];
})();
