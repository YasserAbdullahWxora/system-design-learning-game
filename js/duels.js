/* Decision duels (v2): a situation with constraints, 3 options, pick the best one.
 * Options with a `graph` are scored by the real simulation engine (success at peak, latency, cost, build time, SPOF), so the verdict is shown with numbers.
 * verdict: 'best' (the right call), 'ok' (acceptable, but there is better), 'bad' (wrong here).
 * `lesson`: the duel is a step before the quiz of that lesson (duels without a lesson are not shown anywhere yet). */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  const T = (o) => Object.assign({ static: 0, read: 0, write: 0, upload: 0 }, o);
  const G = (nodes, edges) => ({ nodes: nodes.map(([id, type]) => ({ id, type })), edges: edges.map(([from, to]) => ({ from, to })) });
  const CL = ['client', 'client'];

  SD.DUELS = [
    { id: 'd-cache', lesson: 'cache', title: 'الـ Database بتتخنق: تعمل إيه؟',
      scenario: 'موقع حجوزات: قراءة كتيرة وكتابة كتيرة، والـ Database بتتخنق وقت الذروة (الـ traffic بيزيد 1.5 مرة). السيرفر الواحد لسه مكفي.',
      chips: ['ميزانية 250$', 'ذروة ×1.5'], scn: { traffic: T({ read: 45, write: 35 }), spike: 1.5, budget: 250 },
      options: [
        { label: 'سيرفر + Database بس', verdict: 'bad', graph: G([CL, ['a', 'app'], ['d', 'db']], [['client', 'a'], ['a', 'd']]),
          pros: ['أرخص وأبسط'], cons: ['الـ Database هي الاختناق وبتقع وقت الذروة'] },
        { label: 'ضيف Cache قدام الـ Database', verdict: 'best', graph: G([CL, ['a', 'app'], ['c', 'cache'], ['d', 'db']], [['client', 'a'], ['a', 'c'], ['a', 'd'], ['c', 'd']]),
          pros: ['بيشيل حوالي 80% من القراءات عن الـ Database', 'تكلفة زيادة صغيرة'], cons: ['البيانات ممكن تتأخر (stale)', 'لازم invalidation'] },
        { label: 'سيرفرين من غير Cache', verdict: 'bad', graph: G([CL, ['a1', 'app'], ['a2', 'app'], ['d', 'db']], [['client', 'a1'], ['client', 'a2'], ['a1', 'd'], ['a2', 'd']]),
          pros: ['سعة سيرفرات أكبر'], cons: ['الاختناق في الـ Database مش في السيرفر، فالمشكلة زي ما هي وبتكلف أكتر'] },
      ],
      why: 'قبل ما تزوّد حاجة، اسأل: <b>إيه اللي بيتخنق؟</b> هنا الـ Database، والقراءة المتكررة مكانها الـ Cache.' },

    { id: 'd-cdn', lesson: 'cdn', title: 'مستخدمين بعيد وملفات كتير',
      scenario: 'الصور والملفات الثابتة بتسافر من أوروبا للمستخدمين في مصر والخليج، والسيرفر الواحد بيتخنق من كتر الملفات.',
      chips: ['ميزانية 260$', 'مستخدمين بعيد', 'ملفات ثابتة كتير'], scn: { traffic: T({ static: 150, read: 20, write: 5 }), spike: 1.3, farMs: 80, budget: 260 },
      options: [
        { label: 'سيرفر تاني للملفات', verdict: 'ok', graph: G([CL, ['a1', 'app'], ['a2', 'app'], ['d', 'db']], [['client', 'a1'], ['client', 'a2'], ['a1', 'd'], ['a2', 'd']]),
          pros: ['بيشيل الضغط عن السيرفر'], cons: ['الملفات لسه بتسافر من بعيد (latency عالي)', 'بتدفع على سيرفر كامل للملفات'] },
        { label: 'ضيف CDN', verdict: 'best', graph: G([CL, ['cdn', 'cdn'], ['a', 'app'], ['d', 'db']], [['client', 'cdn'], ['cdn', 'a'], ['a', 'd']]),
          pros: ['حوالي 90% من الملفات بتخلص قريب من المستخدم', 'latency أقل وسيرفر أخف'], cons: ['التحديث مش فوري (purge)'] },
        { label: 'ضيف Cache', verdict: 'bad', graph: G([CL, ['a', 'app'], ['c', 'cache'], ['d', 'db']], [['client', 'a'], ['a', 'c'], ['a', 'd'], ['c', 'd']]),
          pros: ['بيخفف القراءة من الـ Database'], cons: ['الملفات الثابتة مبتمرش عليه، فالمشكلة لسه موجودة'] },
      ],
      why: 'المشكلة <b>ملفات ثابتة + مسافة</b>، والـ CDN مصمم بالظبط لده. الـ Cache بيحمي الـ Database، مش الملفات.' },

    { id: 'd-lb', lesson: 'lb', title: 'السيرفر الواحد مش كفاية',
      scenario: 'الموقع بيقف في الذروة، وأحياناً سيرفر بيقع. عايزين موقع يستحمل الذروة ويكمل لو سيرفر وقع.',
      chips: ['ذروة ×1.3', 'ممكن سيرفر يقع'], scn: { traffic: T({ static: 30, read: 80, write: 10 }), spike: 1.3, chaos: true, chaosType: 'app' },
      options: [
        { label: 'سيرفر واحد', verdict: 'bad', graph: G([CL, ['a', 'app'], ['d', 'db']], [['client', 'a'], ['a', 'd']]),
          pros: ['الأرخص'], cons: ['السعة مش كفاية في الذروة', 'لو وقع الموقع كله يقف'] },
        { label: 'Load Balancer + 3 سيرفرات', verdict: 'best', graph: G([CL, ['l', 'lb'], ['a1', 'app'], ['a2', 'app'], ['a3', 'app'], ['d', 'db']], [['client', 'l'], ['l', 'a1'], ['l', 'a2'], ['l', 'a3'], ['a1', 'd'], ['a2', 'd'], ['a3', 'd']]),
          pros: ['بيستحمل الذروة', 'لو سيرفر وقع الـ LB بيتجاهله'], cons: ['أغلى وأعقد', 'الـ LB نفسه ممكن يبقى SPOF'] },
        { label: 'Load Balancer + سيرفر واحد', verdict: 'bad', graph: G([CL, ['l', 'lb'], ['a', 'app'], ['d', 'db']], [['client', 'l'], ['l', 'a'], ['a', 'd']]),
          pros: ['شكله «مظبوط»'], cons: ['مفيش حاجة يوزعها: تكلفة وتعقيد من غير فايدة، وSPOF زيادة'] },
      ],
      why: 'الـ Load Balancer مالوش لازمة من غير <b>أكتر من نسخة</b> قدامه. السعة بتيجي من النسخ، والـ LB بيوزع ويتجاهل الواقع.' },

    { id: 'd-replication', lesson: 'replication', title: 'قراءة كتيرة جداً على الـ Database',
      scenario: 'منصة أخبار: 95% قراءة و5% كتابة. الـ Database الواحدة بتتخنق من القراءة، وعايزين الموقع يكمل لو وقعت.',
      chips: ['95% قراءة', 'لازم نتحمل عطل'],
      options: [
        { label: 'Sharding', verdict: 'bad', pros: ['بيقسّم البيانات'], cons: ['الكتابة مش المشكلة، وده تعقيد كبير' ] },
        { label: 'Read replicas', verdict: 'best', pros: ['بتتوزع القراءة على نسخ', 'نسخة تتحول لـ primary لو وقع'], cons: ['replication lag: النسخة ممكن تتأخر'] },
        { label: 'سيرفرات تطبيق أكتر', verdict: 'bad', pros: ['سعة تطبيق أكبر'], cons: ['الـ Database لسه واحدة وهي الاختناق'] },
      ],
      why: 'القراءة هي المشكلة، فالحل <b>نسخ للقراءة</b>. الـ Sharding للكتابة الكتيرة.' },

    { id: 'd-queue', lesson: 'queue', title: 'إيميل تأكيد الأوردر',
      scenario: 'المستخدم عمل أوردر ولازم يوصله إيميل تأكيد. إرسال الإيميل بياخد 3 ثواني.',
      chips: ['الإرسال بطيء', 'المستخدم مش لازم يستنى'],
      options: [
        { label: 'ابعته في نفس الطلب قبل الرد', verdict: 'bad', pros: ['أبسط كود'], cons: ['المستخدم بيستنى 3 ثواني كل مرة', 'لو الإيميل فشل الأوردر يفشل'] },
        { label: 'ضيفه في Queue وWorker يبعته', verdict: 'best', pros: ['الرد فوري', 'الأوردر ما بيتأثرش لو الإيميل فشل (retry)'], cons: ['محتاج Queue وWorker', 'الـ consumer لازم يبقى idempotent'] },
        { label: 'سكريبت كل ساعة (cron)', verdict: 'ok', pros: ['بسيط ومفيش Queue'], cons: ['الإيميل بيتأخر لحد ساعة', 'مبيتحسبش وقت الذروة'] },
      ],
      why: 'الشغل البطيء اللي <b>المستخدم مش محتاج نتيجته فوراً</b> مكانه الـ Queue: بترد فوراً وتكمل في الخلفية.' },

    { id: 'd-sharding', lesson: 'sharding', title: 'الكتابة خنقت الـ Database',
      scenario: 'الكتابة وصلت 5000 في الثانية والـ primary وصل حده، حتى بعد الـ cache والـ replicas.',
      chips: ['الكتابة هي الاختناق'],
      options: [
        { label: 'جهاز أكبر لنفس الـ Database', verdict: 'ok', pros: ['أسهل وأسرع تنفيذاً'], cons: ['ليه سقف، وبيأجل المشكلة بس'] },
        { label: 'Sharding بـ user_id', verdict: 'best', pros: ['الكتابة بتتوزع على أكتر من Database'], cons: ['الـ shard key هو أهم قرار (hot shard)', 'استعلامات عبر shards صعبة'] },
        { label: 'زوّد الـ replicas', verdict: 'bad', pros: ['بتخدم القراءة'], cons: ['الكتابة كلها لسه على primary واحد'] },
      ],
      why: 'الـ replicas بتحل <b>القراءة</b>. لما الكتابة نفسها هي الحمل، لازم تقسّم البيانات (sharding).' },

    { id: 'd-apidesign', lesson: 'apidesign', title: 'إنشاء طلب جديد: أنهي API أحسن؟',
      scenario: 'عايز endpoint ينشئ طلب جديد (order).',
      chips: ['REST', 'اسم الحاجة مش الفعل'],
      options: [
        { label: 'POST /createOrder', verdict: 'bad', pros: ['واضح'], cons: ['الفعل جوه الرابط، والطريقة (POST) بتقوله أصلاً'] },
        { label: 'POST /orders ← 201 Created', verdict: 'best', pros: ['اسم الحاجة + الطريقة الصح', 'status code بيقول اتعمل'], cons: [] },
        { label: 'GET /orders/new?item=5', verdict: 'bad', pros: ['سهل تجربه من المتصفح'], cons: ['GET المفروض مبيغيّرش حاجة، وممكن يتعمل منه طلب بالغلط'] },
      ],
      why: 'الرابط بيسمّي <b>الحاجة</b> (`/orders`)، والطريقة بتقول الفعل (`POST` ينشئ). وGET للقراءة بس.' },

    { id: 'd-apisecurity', lesson: 'apisecurity', title: 'مستخدم بيشوف طلب حد تاني',
      scenario: 'مستخدم لاحظ إنه لو غيّر الرابط من `/orders/7` لـ `/orders/9` بيشوف طلب مستخدم تاني.',
      chips: ['ثغرة BOLA', 'OWASP API #1'],
      options: [
        { label: 'اخفي الأرقام (استخدم UUID)', verdict: 'ok', pros: ['أصعب في التخمين'], cons: ['لو الرقم اتسرب لسه بيفتح (مفيش تحقق حقيقي)'] },
        { label: 'تحقق في السيرفر إن الطلب ده بتاع المستخدم ده', verdict: 'best', pros: ['بيمنع المشكلة من أصلها (Authorization على كل object)'], cons: ['لازم يتعمل في كل endpoint'] },
        { label: 'حط rate limit', verdict: 'bad', pros: ['بيبطّأ التخمين'], cons: ['مبيمنعش مستخدم يشوف طلب واحد مش بتاعه'] },
      ],
      why: 'الحماية الحقيقية <b>تحقق صلاحية على كل object</b>. إخفاء الأرقام أو الـ rate limit بيصعّبوا بس.' },

    { id: 'd-monolith', lesson: 'micro', title: 'فريق صغير ومنتج جديد',
      scenario: 'فريق من 4 مهندسين بيبني منتج جديد، والـ domain لسه بيتفهم والمتطلبات بتتغير كل أسبوع.',
      chips: ['4 مهندسين', 'منتج جديد'],
      options: [
        { label: 'Monolith', verdict: 'best', pros: ['أسرع تطوير وأبسط تشغيل'], cons: ['ممكن يتلخبط لو من غير حدود'] },
        { label: 'Modular monolith', verdict: 'best', pros: ['حدود واضحة جوه تطبيق واحد', 'سهل تقسّمه بعدين'], cons: ['محتاج انضباط في الحدود'] },
        { label: 'Microservices', verdict: 'bad', pros: ['استقلال في النشر'], cons: ['تعقيد الشبكة والتشغيل قبل ما تحتاجه', 'الحدود لسه مش واضحة فهتقسم غلط'] },
      ],
      why: 'ابدأ <b>بسيط</b>. Microservices بتكلّف تشغيل وشبكة، وبتفيد لما تبقى فرق مستقلة وأجزاء بـ scaling مختلف.' },

    { id: 'd-storage', lesson: 'storage', title: 'تطبيق ملاحظات شخصي: أنهي تخزين؟',
      scenario: 'تطبيق ملاحظات على جهازك: مستخدم واحد وحوالي 200 ملاحظة، وعايز تطلقه النهارده.',
      chips: ['مستخدم واحد', '200 ملاحظة', 'عايز أطلق بسرعة'],
      options: [
        { label: 'ملف JSON', verdict: 'best', pros: ['بسيط وبيكفي تماماً', 'تطلق النهارده'], cons: ['لو بقوا ناس كتير بتكتب هتحتاج engine'] },
        { label: 'PostgreSQL على سيرفر', verdict: 'ok', pros: ['جاهز للكبر'], cons: ['تشغيل وتكلفة ومشاكل نسخ احتياطي لحاجة صغيرة (over-engineering)'] },
        { label: 'Excel sheet', verdict: 'bad', pros: ['مألوف'], cons: ['مش مناسب كمخزن لتطبيق: كتابة وبحث وشكل بيانات'] },
      ],
      why: 'ابدأ <b>بالأبسط اللي بيكفي</b>. الـ engine لما تحتاج ناس كتير تكتب مع بعض أو بحث وعلاقات.' },

    { id: 'd-container-why', lesson: 'docker', title: '«شغال عندي» ومش شغال على السيرفر',
      scenario: 'التطبيق شغال على جهازك ويقع على السيرفر: إصدار Node مختلف ومكتبة ناقصة. وعايز تكرر نفس البيئة بسهولة على أكتر من سيرفر.',
      chips: ['بيئات مختلفة', 'عايز أكرر النسخ'],
      options: [
        { label: 'اكتب خطوات التثبيت في README', verdict: 'ok', pros: ['بسيط'], cons: ['الخطوات بتتنسي أو بتتنفذ غلط، والبيئات بتفضل مختلفة'] },
        { label: 'ابني Docker image وشغّله على كل سيرفر', verdict: 'best', pros: ['نفس البيئة في أي مكان', 'تشغيل نسخ جديدة في ثواني'], cons: ['محتاج تتعلم Docker', 'البيانات لازم تكون بره الـ container'] },
        { label: 'Virtual Machine كاملة لكل نسخة', verdict: 'ok', pros: ['عزل قوي'], cons: ['تقيلة وبطيئة في التشغيل مقارنة بالـ container'] },
      ],
      why: 'الـ image بيحزم <b>الكود مع بيئته</b>، فبيشتغل زي بعض في أي مكان وبشكل أخف من VM.' },

    { id: 'd-multidb', lesson: 'multidb', title: 'تقرير تقيل بيبطّأ الموقع',
      scenario: 'موقع بيبيع. تقرير المبيعات الشهري بيشتغل على نفس الـ Database بتاعة الطلبات وبيبطّأ الموقع وقت ما يشتغل.',
      chips: ['تقرير تقيل', 'الطلبات حساسة للسرعة'],
      options: [
        { label: 'شغّل التقرير على نفس الـ Database بالليل بس', verdict: 'ok', pros: ['من غير تغيير في التصميم'], cons: ['مش بيحل المشكلة لو الموقع شغال 24 ساعة، والتقارير بتكبر'] },
        { label: 'Database منفصلة للتحليلات بتتزامن مع الأساسية', verdict: 'best', pros: ['التقارير مبتأثرش على الطلبات', 'تقدر تختار engine مناسب للتحليلات'], cons: ['تشغيل زيادة', 'البيانات بتتأخر شوية عن الأساسية'] },
        { label: 'حط التقرير في Cache', verdict: 'bad', pros: ['القراءة المتكررة أسرع'], cons: ['أول مرة بتحسب الـ query التقيل برضو، وده اللي بيبطّأ الموقع'] },
      ],
      why: 'الشغل التقيل المختلف بنعزله: <b>التحليلات في مكان منفصل</b> علشان الطلبات تفضل سريعة.' },

    { id: 'd-idempotent', lesson: 'async', title: 'الإيميل اتبعت 3 مرات',
      scenario: 'عملاء بيشتكوا إن إيميل تأكيد الأوردر بيوصلهم 2 أو 3 مرات. الإيميل بيتبعت من Worker بياخد من Queue.',
      chips: ['at-least-once', 'رسائل بتتكرر'],
      options: [
        { label: 'اخلي الـ Worker idempotent (يتجاهل الـ id اللي شافه قبل كده)', verdict: 'best', pros: ['بيحل المشكلة من أصلها حتى لو الرسالة اتكررت'], cons: ['محتاج تخزن الـ ids اللي اتعالجت'] },
        { label: 'اقفل الـ retry خالص', verdict: 'bad', pros: ['مفيش تكرار'], cons: ['رسايل هتضيع لو فشلت مرة واحدة'] },
        { label: 'قلل عدد الـ Workers', verdict: 'bad', pros: ['أبسط'], cons: ['مبيمنعش وصول الرسالة مرتين'] },
      ],
      why: 'الرسالة ممكن توصل <b>مرة على الأقل</b> (يعني ممكن أكتر)، فالمعالجة لازم تتحمل التكرار: <bdi class="latin">idempotent consumer</bdi>.' },

    { id: 'd-failover', lesson: 'failures', title: 'الـ Database لو وقعت الموقع يقف',
      scenario: 'عندك 3 سيرفرات تطبيق وLoad Balancer، لكن Database واحدة. أول ما وقعت الموقع كله وقف.',
      chips: ['SPOF في الـ Database', 'لازم نتحمل عطل'],
      options: [
        { label: 'Replica بتتحول لـ primary لو الأساسية وقعت (failover)', verdict: 'best', pros: ['الموقع يكمل لو الـ primary وقع'], cons: ['تكلفة زيادة', 'replication lag'] },
        { label: 'سيرفرات تطبيق أكتر', verdict: 'bad', pros: ['سعة تطبيق أكبر'], cons: ['الـ Database لسه نقطة ضعف واحدة'] },
        { label: 'backup يومي', verdict: 'ok', pros: ['بيحمي من ضياع البيانات'], cons: ['الاستعادة بتاخد وقت، والموقع واقف في الأثناء'] },
      ],
      why: 'التكرار بيتحسب <b>لكل طبقة</b>. التطبيق متكرر والـ Database لأ، فهي الـ SPOF. الـ backup بيحمي البيانات مش الإتاحة.' },

    { id: 'd-retry', lesson: 'retry', title: 'خدمة الدفع بتبطّأ',
      scenario: 'خدمة دفع خارجية بتبطّأ وبتقع أحياناً، وكل ما بتبطّأ الموقع كله بيعلّق.',
      chips: ['خدمة خارجية', 'الموقع بيعلّق'],
      options: [
        { label: 'Retry فوري 10 مرات', verdict: 'bad', pros: ['بيجرّب كتير'], cons: ['بيضغط على خدمة بتتعب (retry storm) وبيعلّق أكتر'] },
        { label: 'Timeout + retry محدود بـ backoff + Circuit Breaker', verdict: 'best', pros: ['بيفشّل بسرعة', 'بيدّي الخدمة فرصة تتعافى', 'الموقع يفضل شغال (مع fallback)'], cons: ['محتاج ضبط الأرقام'] },
        { label: 'زوّد عدد الـ threads', verdict: 'bad', pros: ['بيأجل المشكلة شوية'], cons: ['هيتملوا برضو، والخدمة لسه بتتعب'] },
      ],
      why: '<b>فشّل بسرعة</b> (timeout)، وأعد المحاولة بانتظار وبحد (backoff)، واقطع (Circuit Breaker) لما الخدمة تتعب.' },

    { id: 'd-slo', lesson: 'slo', title: 'المنتج عايز «100% uptime»',
      scenario: 'مدير المنتج طلب من الفريق وعد للعملاء بـ 100% uptime.',
      chips: ['وعد للعملاء', 'ميزانية محدودة'],
      options: [
        { label: 'نوعد بـ 100%', verdict: 'bad', pros: ['شكله قوي'], cons: ['مستحيل، وأي توقف بيكسر الوعد'] },
        { label: 'SLO داخلي 99.9% + SLA أرخى للعميل + error budget', verdict: 'best', pros: ['هدف واقعي', 'الميزانية بتحدد نطلّع ميزة ولا نصلّح'], cons: ['لازم monitoring يقيس الـ SLI'] },
        { label: 'من غير هدف: «هنحاول»', verdict: 'bad', pros: ['مفيش التزام'], cons: ['مفيش مقياس ولا قرار مبني على رقم'] },
      ],
      why: 'الوعد الواقعي مع <b>SLO وميزانية أخطاء</b> بيحوّل الموثوقية لقرار، مش لأمنية.' },

    { id: 'i-slow', lesson: 'observability', title: 'Incident: الموقع بطيء بعد الـ deploy',
      scenario: 'بعد deploy الساعة 10:02 بقى الموقع بطيء جداً. ده الـ dashboard والـ logs. السبب الجذري إيه؟',
      chips: ['Incident replay', 'deploy v142'],
      dash: { metrics: [['latency p95', '2.4s', 'bad'], ['DB CPU', '97%', 'bad'], ['cache hit rate', '9% (كان 80%)', 'bad'], ['errors', '0.4%', 'ok']],
        logs: '<span class="c-d">10:02:11</span> deploy v142 finished\n<span class="c-d">10:02:12</span> cache flushed (FLUSHALL)\n<span class="c-bad">10:02:40</span> slow query: SELECT * FROM products\n<span class="c-bad">10:03:05</span> db connections: 98/100' },
      options: [
        { label: 'السيرفرات قليلة', verdict: 'bad', pros: [], cons: ['الـ CPU عالي على الـ Database مش على السيرفرات'] },
        { label: 'الـ cache اتفضى مع الـ deploy فكل القراءات راحت للـ Database', verdict: 'best', pros: ['بيفسر hit rate 9% وCPU 97% والـ slow queries'], cons: [] },
        { label: 'الشبكة ضعيفة', verdict: 'bad', pros: [], cons: ['مفيش أخطاء اتصال، والـ latency عالية بسبب الـ DB'] },
      ],
      why: 'الـ metrics قالت <b>في مشكلة</b> (latency وCPU)، والـ logs قالت <b>ليه</b>: <bdi class="latin">FLUSHALL</bdi> مسح الـ cache. الحل: تسخين الـ cache وعدم مسحه مع الـ deploy.' },

    { id: 'd-sqlnosql', lesson: 'sqlnosql', title: 'متجر: أنهي Database؟',
      scenario: 'متجر إلكتروني: طلبات ومخزون ومدفوعات، ولازم الأرقام تتطابق دايماً (مفيش بيع منتج خلصان).',
      chips: ['دقة البيانات أهم', 'علاقات بين الجداول'],
      options: [
        { label: 'PostgreSQL (relational)', verdict: 'best', pros: ['transactions وACID', 'علاقات وjoins'], cons: ['شكل البيانات لازم يتحدد قبل'] },
        { label: 'MongoDB (document)', verdict: 'ok', pros: ['شكل مرن'], cons: ['العلاقات والـ transactions أصعب لبيانات زي دي'] },
        { label: 'Redis كـ Database أساسية', verdict: 'bad', pros: ['سريع جداً'], cons: ['مش مصمم للتخزين الأساسي لبيانات مالية'] },
      ],
      why: 'الدقة والعلاقات تعني <b>relational + transactions</b>. وNoSQL مش «أسرع»: هو مختلف في نموذج البيانات.' },

    { id: 'd-docker', lesson: 'kubernetes', title: 'Docker ولا Kubernetes؟',
      scenario: '3 services على سيرفر واحد، وفريق من 3 أشخاص مفيش حد فيهم شغال Kubernetes قبل كده.',
      chips: ['3 services', 'سيرفر واحد'],
      options: [
        { label: 'Docker Compose', verdict: 'best', pros: ['بسيط، وبيكفي 1 إلى 5 services', 'مع Nginx كـ reverse proxy'], cons: ['مفيش auto-scaling ولا failover بين أجهزة'] },
        { label: 'Kubernetes', verdict: 'bad', pros: ['auto-scaling وself-healing'], cons: ['منحنى تعلم حاد وتشغيل تقيل على حاجة صغيرة'] },
        { label: 'من غير containers', verdict: 'ok', pros: ['أبسط في البداية'], cons: ['«شغال عندي» هترجع، وصعب تكرر البيئة'] },
      ],
      why: 'Kubernetes بيستاهل لما تبقى <b>3+ أجهزة وauto-scaling وfailover وفرق كتير</b>. غير كده Compose كفاية.' },

    { id: 'd-multitenant', title: 'Multi-tenancy: 5000 عميل صغير',
      scenario: 'منتج SaaS عنده 5000 عميل صغير، وكل عميل بياناته قليلة. أمان العزل مهم.',
      chips: ['5000 tenant', 'بيانات صغيرة', 'العزل مهم'],
      options: [
        { label: 'Database لكل عميل (silo)', verdict: 'bad', pros: ['أقوى عزل'], cons: ['5000 database: تكلفة وتشغيل ضخم لبيانات قليلة'] },
        { label: 'جداول مشتركة + tenant_id + Row-Level Security', verdict: 'best', pros: ['أرخص وأكتر كثافة', 'العزل مفروض في الـ Database نفسها'], cons: ['أي query من غير tenant_id خطر، لولا الـ RLS', 'عميل بيخنق الباقي (noisy neighbor)'] },
        { label: 'schema لكل عميل (bridge)', verdict: 'ok', pros: ['عزل أحسن من المشترك'], cons: ['الـ migrations بتتنفذ 5000 مرة'] },
      ],
      why: 'للعملاء الكتير الصغيرين الأنسب <b>pool مع فرض العزل في الـ DB</b>. والعملاء الكبار ممكن ينفصلوا في silo (hybrid).' },

    { id: 'd-language', lesson: 'language', title: 'اللغة أداة: أداة للـ Kubernetes',
      scenario: 'عايز تكتب أداة بتقيم وتتحكم في cluster Kubernetes على الـ cloud.',
      chips: ['Kubernetes', 'أدوات cloud'],
      options: [
        { label: 'Go', verdict: 'best', pros: ['Kubernetes مبني بـ Go', 'مكتبته الرسمية (client-go) وأدوات توسيعه (controller-runtime) بـ Go'], cons: ['لو الفريق مش بيعرف Go هتتعلمها'] },
        { label: 'PHP', verdict: 'ok', pros: ['الفريق بيعرفها'], cons: ['ممكن، لكن مش الأقرب: مفيش مكتبة رسمية بنفس القوة'] },
        { label: 'أي لغة، مفيش فرق', verdict: 'bad', pros: ['لأن اللغة أداة'], cons: ['اللغة بتفرق لما الهدف يحتاج مكتبة رسمية أو runtime بعينه'] },
      ],
      why: 'اللغة أداة لهدف. هنا الهدف مربوط بـ <b>مكتبات Kubernetes الرسمية</b>، وهي بـ Go. لو مفيش قيد اختار اللي الفريق بيتقنه.' },

    { id: 'd-protocols', lesson: 'protocols', title: 'REST ولا GraphQL؟',
      scenario: 'تطبيق موبايل وويب بيعرضوا بيانات متداخلة (مستخدم، طلباته، منتجات كل طلب)، والموبايل ضعيف الشبكة ومحتاج طلبات أقل.',
      chips: ['عملاء متنوعين', 'بيانات متداخلة', 'شبكة ضعيفة'],
      options: [
        { label: 'REST', verdict: 'ok', pros: ['بسيط وبيستفيد من HTTP caching'], cons: ['الشاشة الواحدة ممكن تحتاج كذا طلب'] },
        { label: 'GraphQL', verdict: 'best', pros: ['طلب واحد بياخد بالظبط اللي الشاشة محتاجاه'], cons: ['التعقيد بيروح للسيرفر (N+1، caching، حدود للـ query)'] },
        { label: 'gRPC مباشرة من المتصفح', verdict: 'bad', pros: ['سريع وtyped'], cons: ['المتصفح مش بيدعمه مباشرة (محتاج proxy)'] },
      ],
      why: 'لما العملاء متنوعين والبيانات متداخلة، GraphQL بيقلل الطلبات. لكن <b>REST يفضل الافتراضي</b> لأي API عام وبسيط.' },
  ];
})();
