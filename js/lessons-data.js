/* Lessons content (Arabic, Yehia Tech voice: direct, practical, English technical terms). */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});

  SD.GROUPS = [
    { id: 'basics', title: 'الأساسيات', icon: 'book' },
    { id: 'scaling', title: 'Scaling', icon: 'bolt' },
    { id: 'arch', title: 'Architecture', icon: 'hammer' },
  ];

  // helpers to build mini-board graphs
  const N = (id, type, x, y, label) => ({ id, type, x, y, label });
  const E = (from, to) => ({ from, to });
  const C = N('client', 'client', 20, 90);
  const T = (o) => Object.assign({ static: 0, read: 0, write: 0, upload: 0 }, o);

  SD.LESSONS = [
    {
      id: 'spof', group: 'basics', title: 'نقطة الضعف (SPOF)', sub: 'ايه اللي لو وقع الموقع يقف؟', icon: 'skull', unlocks: [],
      problem: 'SPOF معناها Single Point of Failure: أي component لو وقع، الموقع كله يقف. خلينا نشوف بنفسك. اضغط على أي component في الرسمة علشان تقتله، وراقب نسبة النجاح.',
      demo: {
        title: 'اضغط على component علشان تقتله', kill: true, spofChip: true,
        variants: [
          { key: 'single', label: 'سيرفر واحد', traffic: T({ read: 30, write: 5 }),
            nodes: [C, N('a', 'app', 230, 90), N('d', 'db', 440, 90)], edges: [E('client', 'a'), E('a', 'd')] },
          { key: 'red', label: 'سيرفرين + LB', traffic: T({ read: 30, write: 5 }),
            nodes: [N('client', 'client', 20, 90), N('l', 'lb', 160, 90), N('a1', 'app', 320, 20), N('a2', 'app', 320, 160), N('d', 'db', 520, 90)],
            edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), E('a1', 'd'), E('a2', 'd')] },
        ],
      },
      solution: 'الحل هو التكرار (redundancy): تحط أكتر من نسخة من الـ component، وحاجة توزع بينهم. لو واحد وقع، التاني يكمل. لاحظ إن الـ Load Balancer والـ Database لسه نقط ضعف في الرسمة التانية. التكرار بيتحسب لكل طبقة لوحدها.',
      tradeoff: { gain: ['الموقع يفضل شغال لما سيرفر يقع', 'تقدر تعمل صيانة من غير توقف'], lose: ['التكلفة بتزيد (نسخة زيادة)', 'التصميم بقى أعقد'] },
      quiz: [
        { q: 'عندك سيرفر واحد وDatabase واحدة. أنهي واحد فيهم SPOF؟', opts: ['السيرفر بس', 'الـ Database بس', 'الاتنين'], a: 2, why: 'أي واحد فيهم يقع، الموقع يقف.' },
        { q: 'ايه أبسط طريقة تشيل SPOF من طبقة السيرفرات؟', opts: ['سيرفر أقوى', 'أكتر من سيرفر وLoad Balancer قدامهم', 'Cache'], a: 1, why: 'سيرفر أقوى لسه واحد. التكرار هو الحل.' },
      ],
    },
    {
      id: 'lb', group: 'basics', title: 'Load Balancer', sub: 'وزّع الحمل على أكتر من سيرفر', icon: 'lb', unlocks: ['lb'],
      problem: 'السيرفر الواحد ليه حد. لما الـ traffic يزيد عن قدرته، الطلبات بتفشل. زوّد الـ traffic بالسلايدر وشوف السيرفر بيعمل ايه.',
      demo: {
        title: 'زوّد الـ traffic', mult: { min: 1, max: 3.5, val: 1, step: 0.5, label: 'الـ traffic' }, kill: true,
        variants: [
          { key: 'none', label: 'سيرفر واحد', traffic: T({ static: 70, read: 20, write: 4 }),
            nodes: [C, N('a', 'app', 250, 90), N('d', 'db', 470, 90)], edges: [E('client', 'a'), E('a', 'd')] },
          { key: 'lb', label: 'Load Balancer + 3 سيرفرات', traffic: T({ static: 70, read: 20, write: 4 }),
            nodes: [N('client', 'client', 10, 90), N('l', 'lb', 130, 90), N('a1', 'app', 290, 5), N('a2', 'app', 290, 90), N('a3', 'app', 290, 175), N('d', 'db', 520, 90)],
            edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), E('l', 'a3'), E('a1', 'd'), E('a2', 'd'), E('a3', 'd')] },
        ],
      },
      solution: 'الـ Load Balancer بيوزع الطلبات على كذا سيرفر. ولو سيرفر وقع، بيبطل يبعتله. جرب تضغط على سيرفر علشان تقتله. وبتقدر تضيف سيرفرات وقت ما الحمل يزيد (horizontal scaling).',
      tradeoff: { gain: ['بتزود السعة بإضافة سيرفرات', 'بيتجاهل السيرفر اللي وقع'], lose: ['هو نفسه ممكن يبقى SPOF', 'التطبيق لازم يبقى stateless', 'تكلفة وتعقيد زيادة'] },
      quiz: [
        { q: 'سيرفر من التلاتة وقع. الـ Load Balancer هيعمل ايه؟', opts: ['الموقع كله يقف', 'يبعت لباقي السيرفرات', 'يستنى السيرفر يرجع'], a: 1, why: 'بيعمل health checks وبيشيل السيرفر الميت من التوزيع.' },
        { q: 'Load Balancer قدام سيرفر واحد بس. ده...', opts: ['تصميم ممتاز', 'تكلفة ونقطة ضعف من غير فايدة', 'بيخلي السيرفر أسرع'], a: 1, why: 'من غير أكتر من سيرفر، مفيش حاجة يوزعها.' },
      ],
    },
    {
      id: 'cache', group: 'scaling', title: 'Cache', sub: 'احمي الـ Database من القراءة', icon: 'cache', unlocks: ['cache'],
      problem: 'الـ Database هي أغلى مكان في التصميم. لو كل قراءة بتروحلها، هتتخنق بسرعة. زوّد الـ traffic وراقب الـ Database.',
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
      solution: 'الـ Cache (زي Redis) بيحفظ نتايج القراءة في الرامات. الطلب المتكرر بيتجاب منه في ميلي ثانية من غير ما يلمس الـ Database. هنا حوالي 80% من القراءات بتخلص في الـ Cache، والكتابة بس بتروح للـ Database.',
      tradeoff: { gain: ['القراءة أسرع بكتير', 'حمل أقل على الـ Database'], lose: ['ممكن يرجع data قديمة (stale)', 'لازم تقرر امتى تمسح الـ Cache (invalidation)', 'لو وقع، الحمل كله بيرجع للـ Database'] },
      quiz: [
        { q: 'أنهي بيانات الأنسب تتحط في Cache؟', opts: ['رصيد الحساب البنكي اللحظي', 'قايمة المنتجات اللي بتتغير مرة في اليوم', 'كلمات السر'], a: 1, why: 'بيانات بتتقرأ كتير وبتتغير قليل هي أنسب حاجة للـ Cache.' },
        { q: 'ايه مشكلة الـ Cache الأساسية؟', opts: ['غالي جدا', 'ممكن يرجع data قديمة', 'بيبطّأ القراءة'], a: 1, why: 'لو الداتا اتغيرت في الـ Database ولسه الـ Cache مقاليش، هيرجع القديم.' },
      ],
    },
    {
      id: 'cdn', group: 'scaling', title: 'CDN', sub: 'قرّب الملفات من المستخدم', icon: 'globe', unlocks: ['cdn'],
      problem: 'الصور وملفات CSS وJS بتتحمل من سيرفراتك كل مرة، ومن بعيد. اللي في مصر والسيرفر في أوروبا بيستنى أكتر. الاحظ الـ latency والضغط على السيرفرات.',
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
      solution: 'الـ CDN بيحط نسخة من الملفات الثابتة في سيرفرات قريبة من المستخدم حوالين العالم. حوالي 90% من الطلبات الثابتة بتخلص عنده، وسيرفراتك مبتشوفهاش. والمستخدم البعيد بياخد الرد من أقرب نقطة ليه.',
      tradeoff: { gain: ['سرعة أعلى للمستخدم البعيد', 'ضغط أقل بكتير على السيرفرات'], lose: ['التحديث مش فوري (لازم purge)', 'مش بيفيد في البيانات الشخصية المتغيرة', 'تكلفة إضافية'] },
      quiz: [
        { q: 'أنهي طلب ينفع يتخدم من CDN؟', opts: ['صورة غلاف المنتج', 'رصيد المستخدم', 'طلب الدفع'], a: 0, why: 'الملفات الثابتة اللي بتتشارك بين كل الناس هي أنسب حاجة.' },
        { q: 'غيّرت لوجو الموقع ولسه القديم بيظهر. السبب غالبا؟', opts: ['الـ Database وقعت', 'الـ CDN لسه شايل النسخة القديمة', 'الـ Load Balancer'], a: 1, why: 'محتاج تعمل purge للـ CDN أو تغير اسم الملف (versioning).' },
      ],
    },
    {
      id: 'queue', group: 'scaling', title: 'Queue & Worker', sub: 'الشغل التقيل في الخلفية', icon: 'queue', unlocks: ['queue', 'worker', 'storage'],
      problem: 'رفع فيديو بياخد ثواني من السيرفر. السيرفر مشغول بالرفع فباقي المستخدمين بيستنوا. الاحظ الـ latency مع زيادة الرفع.',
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
      solution: 'السيرفر يرمي المهمة في Queue ويرد على المستخدم فورا ("استلمنا الفيديو"). الـ Workers بيسحبوا من الـ Queue ويكملوا الشغل في الخلفية، والفيديو نفسه بيتخزن في Object Storage مش في الـ Database. وزوّد الـ traffic لحد ما الـ Workers يتراكم عليهم الشغل.',
      tradeoff: { gain: ['الـ API بيرد فورا', 'تقدر تزود Workers بسهولة', 'لو Worker وقع، الشغل مش بيضيع'], lose: ['النتيجة مش فورية', 'محتاج Workers ومراقبة', 'لازم تتعامل مع الشغل المتكرر (idempotency)'] },
      quiz: [
        { q: 'أنهي مهمة المفروض تتحط في Queue؟', opts: ['عرض الصفحة الرئيسية', 'معالجة الفيديو بعد الرفع', 'قراءة بروفايل مستخدم'], a: 1, why: 'الشغل البطيء اللي المستخدم مش لازم يستناه هو أنسب حاجة.' },
        { q: 'الـ Queue بتتراكم والـ Workers مش لاحقين. الحل؟', opts: ['نزود عدد الـ Workers', 'نشيل الـ Queue', 'نزود Cache'], a: 0, why: 'الـ Workers بيتوسعوا أفقيا بسهولة، ده سبب الفصل ده.' },
      ],
    },
    {
      id: 'replication', group: 'scaling', title: 'Replication', sub: 'نسخ للقراءة وحماية من الوقوع', icon: 'replica', unlocks: ['replica'],
      problem: 'القراءات أكتر من الكتابات بكتير، وكلها بتروح لـ Database واحدة. وفوق كده لو وقعت، كل حاجة تقف. زوّد الـ traffic واضغط على الـ Database علشان تقتلها.',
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
      solution: 'Replication بيعمل نسخ (Replicas) من الـ Database. القراءة بتتوزع على النسخ، ولو الأساسية وقعت نسخة منها بتبقى هي الأساسية (failover). جرب تقتل الـ Database في الرسمة التانية وشوف الموقع بيكمل.',
      tradeoff: { gain: ['القراءة بتتوزع', 'الموقع بيعيش بعد وقوع الـ Database'], lose: ['النسخة ممكن تتأخر عن الأساسية (replication lag)', 'الكتابة لسه على Database واحدة', 'تكلفة وتخزين إضافي'] },
      quiz: [
        { q: 'قرأت من Replica ولقيت data أقدم من اللي لسه كاتبه. ده اسمه؟', opts: ['Replication lag', 'SPOF', 'Sharding'], a: 0, why: 'النسخ بتتحدث بعد الأساسية بوقت صغير.' },
        { q: 'الـ Replicas بتحل أنهي مشكلة أكتر؟', opts: ['كتابة كتير', 'قراءة كتير', 'ملفات كبيرة'], a: 1, why: 'الكتابة لسه كلها بتروح للأساسية. للكتابة محتاج Sharding.' },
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
            edges: [E('client', 'l'), E('l', 'a1'), E('l', 'a2'), E('a1', 'd1'), E('a1', 'd2'), E('a1', 'd3'), E('a2', 'd1'), E('a2', 'd2'), E('a2', 'd3')] },
        ],
      },
      solution: 'Sharding بيقسم البيانات على أكتر من Database. كل shard مسؤول عن جزء (مثلا المستخدمين حسب الـ user id). الكتابة والقراءة بتتوزع، وكل shard بيشتغل أخف. القرار الأهم هو الـ shard key: لو اخترته غلط، shard واحد هياخد الضغط كله.',
      tradeoff: { gain: ['الكتابة بتتوزع', 'البيانات تكبر من غير سقف'], lose: ['الـ queries اللي بتجمع بين shards صعبة', 'shard key غلط يعمل shard ساخن', 'Resharding (إعادة التقسيم) مؤلم'] },
      quiz: [
        { q: 'امتى تفكر في Sharding؟', opts: ['من أول يوم في أي مشروع', 'لما الكتابة أكبر من قدرة Database واحدة حتى بعد التحسينات', 'لما تحتاج صور أسرع'], a: 1, why: 'Sharding بيزود التعقيد جدا. استنفد الحلول الأبسط الأول.' },
        { q: 'ايه خطر اختيار shard key غلط؟', opts: ['الـ Cache هيقع', 'shard واحد يتحمل ضغط أكتر من الباقي', 'الـ CDN هيبطّأ'], a: 1, why: 'ده اسمه hot shard، والتوزيع بيبقى غير متساوي.' },
      ],
    },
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
