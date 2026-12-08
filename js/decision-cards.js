/* Decision cards (v2): one per topic, shown at the end of its lesson. Each answers "when do I choose this, and when not?" in 30 seconds.
 * Cards with `soon: true` have no lesson yet (the lesson is planned, see docs/curriculum-research.md): the card is still usable on its own.
 * Fields: id, title, group, need (the requirement), use[] / avoid[] (when to choose / when not), notes[] (small points),
 *         lesson (lesson id), build (Build level id), tags[] (search words). */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});

  SD.CARDS = [
    { id: 'mvp', group: 'start', title: 'MVP: ابدأ بأبسط حاجة', lesson: 'mvp', build: 'mvp', tags: ['mvp', 'over-engineering', 'بداية'],
      need: 'عايز تطلق بسرعة وبأقل تكلفة.',
      use: ['عندك مئات المستخدمين مش ملايين', 'لسه مش عارف الحمل الحقيقي', 'الفريق صغير'],
      avoid: ['بتحل مشكلة مش موجودة لسه (over-engineering)'],
      notes: ['مستخدم ← سيرفر ← Database وخلاص.', 'كل component زيادة بيزود التكلفة والتعقيد ووقت البناء.', 'ضيف الحاجة لما القياس يطلبها، مش قبلها.'] },

    { id: 'journey', group: 'edge', title: 'رحلة الطلب: DNS وHTTPS والطبقات', lesson: 'journey', tags: ['dns', 'https', 'tls', 'osi', 'ttl', 'شبكة'],
      need: 'الموقع مش بيفتح أو بطيء: المشكلة فين؟',
      use: ['اسأل بالترتيب: DNS؟ الخط الآمن (TLS)؟ الشبكة؟ السيرفر؟ الـ Database؟'],
      avoid: ['تخمّن من غير ما تحدد الخطوة اللي بتفشل'],
      notes: ['DNS بيحوّل الاسم لـ IP وبيتخزن (cache) لمدة TTL.', 'تغيير الـ IP مش فوري: الكل شايل القديم لحد ما الـ TTL يخلص.', 'OSI Model مصطلح: HTTP فوق TCP فوق IP فوق الوصلة الفعلية.'] },

    { id: 'storage', group: 'data', lesson: 'storage', title: 'التخزين: ملف ولا Database engine؟', tags: ['json', 'excel', 'file', 'storage', 'تخزين'],
      need: 'عايز أحفظ بيانات بعد ما السيرفر يقفل.',
      use: ['ملف JSON أو Excel: بيانات قليلة، مستخدم واحد، مفيش كتابة متزامنة', 'Database engine: ناس كتير بتكتب مع بعض، بحث وعلاقات، أمان وbackup'],
      avoid: ['ملف لتطبيق فيه كتابة متزامنة (البيانات هتتلخبط)', 'engine ضخم لحاجة بتتحط في ملف'],
      notes: ['الـ Database هي أي مكان بيحفظ البيانات حتى بعد ما السيرفر يقفل.', 'ابدأ بالأبسط، وروح لـ engine لما تحتاج.'] },

    { id: 'sqlnosql', group: 'data', lesson: 'sqlnosql', title: 'SQL ولا NoSQL؟', tags: ['sql', 'nosql', 'postgres', 'mysql', 'mongodb', 'redis', 'cassandra', 'graph', 'acid'],
      need: 'شكل بياناتي وطريقة استخدامها إيه؟',
      use: ['Relational (SQL): علاقات وtransactions ودقة (مالية، طلبات)', 'Document: كيانات شكلها بيتغير (بروفايلات، محتوى)', 'Key-value: cache وsessions وسلة مشتريات', 'Wide-column: كتابة ضخمة وtime-series', 'Graph: علاقات عميقة (توصيات، fraud)'],
      avoid: ['NoSQL علشان «بيعمل scale أكتر»: Postgres مقسّم بيستحمل حمل ضخم', 'Document لبيانات كلها joins'],
      notes: ['السؤال الصح: أنهي engine؟ مش «SQL ولا NoSQL».', 'كتير من الأنظمة بتستخدم الاتنين: SQL للبيانات الأساسية وNoSQL لحالات معينة.', 'ACID للدقة، وBASE بيضحي بالاتساق اللحظي عشان الإتاحة.'] },

    { id: 'cache', group: 'data', title: 'Cache', lesson: 'cache', build: 'cache', tags: ['cache', 'redis', 'ttl', 'invalidation', 'read-heavy'],
      need: 'القراءة كتيرة وبتتكرر والـ Database بتتخنق.',
      use: ['نفس البيانات بتتقرا كتير وبتتغير قليل (قايمة منتجات)', 'عايز رد في ميلي ثانية'],
      avoid: ['بيانات لازم تبقى لحظية دايماً (رصيد)', 'الكتابة هي اللي كتيرة'],
      notes: ['Cache-aside: التطبيق بيدير الـ cache (يقرا، ولو مفيش يروح للـ DB ويخزن).', 'Write-through بيكتب في الاتنين مع بعض، وWrite-behind بيأجل الكتابة للـ DB.', 'لازم invalidation وTTL، وإلا هترجع بيانات قديمة.', 'لو الـ cache وقع الحمل كله يرجع للـ Database.'] },

    { id: 'cdn', group: 'edge', title: 'CDN', lesson: 'cdn', build: 'cdn', tags: ['cdn', 'static', 'latency', 'purge'],
      need: 'مستخدمين بعيد وملفات ثابتة كتير.',
      use: ['صور وCSS وJS وفيديو', 'مستخدمين في أكتر من منطقة'],
      avoid: ['بيانات شخصية بتتغير لكل مستخدم', 'محتوى لازم يتحدث لحظياً من غير purge'],
      notes: ['بيقرّب الملفات من المستخدم ويشيلها من سيرفرك.', 'التحديث مش فوري: لازم purge أو اسم ملف جديد.', 'cache headers هي اللي بتحدد بيتخزن قد إيه.'] },

    { id: 'lb', group: 'server', title: 'Containers وLoad Balancer', lesson: 'lb', build: 'lb', tags: ['load balancer', 'container', 'docker', 'horizontal', 'stateless', 'health check'],
      need: 'مستخدمين كتير والسيرفر الواحد مش كفاية.',
      use: ['السيرفر الواحد بيقف في الذروة', 'عايز تعمل صيانة من غير توقف'],
      avoid: ['Load Balancer قدام سيرفر واحد (تكلفة وتعقيد من غير فايدة)', 'تطبيق بيحفظ state جوه السيرفر'],
      notes: ['Container بيحزم التطبيق بكل اللي محتاجه، فالنسخ بتبقى زي بعض.', 'التطبيق لازم يبقى stateless (البيانات بره السيرفر).', 'الـ LB بيعمل health checks وبيتجاهل السيرفر الواقع.', 'الـ LB نفسه ممكن يبقى SPOF، فبنكرره.'] },

    { id: 'spof', group: 'server', title: 'SPOF: نقطة الضعف', lesson: 'lb', build: 'lb', tags: ['spof', 'redundancy', 'availability', 'single point of failure'],
      need: 'عايز الموقع يفضل شغال لو حاجة وقعت.',
      use: ['اسأل لكل component: «لو ده وقع الموقع يقف؟»', 'كرر الأجزاء الحرجة بس'],
      avoid: ['تكرار كل حاجة (كل نسخة بتكلف)'],
      notes: ['التكرار بيتحسب لكل طبقة لوحدها (سيرفرات، cache، Database، LB).', 'الحل: redundancy + health checks + failover.'] },

    { id: 'replication', group: 'data', title: 'Replication', lesson: 'replication', build: 'scale', tags: ['replication', 'replica', 'lag', 'failover', 'read replica'],
      need: 'قراءة كتيرة جداً، أو الـ Database لازم تفضل شغالة.',
      use: ['القراءة أكتر بكتير من الكتابة', 'عايز failover لو الـ primary وقع'],
      avoid: ['الكتابة هي الاختناق (الـ replicas مش هتفيد)'],
      notes: ['Leader/follower: الكتابة على الـ primary والقراءة على النسخ.', 'Replication lag: النسخة ممكن تتأخر، فاقرا من الـ primary بعد الكتابة مباشرة لو القراءة حرجة.', 'Failover: نسخة بتتحول لـ primary.'] },

    { id: 'sharding', group: 'data', title: 'Sharding', lesson: 'sharding', tags: ['sharding', 'partitioning', 'shard key', 'hot shard'],
      need: 'الكتابة نفسها كتيرة ومش بس القراءة.',
      use: ['الـ primary الواحد مش بيستحمل الكتابة حتى بعد cache وreplicas وindexes'],
      avoid: ['قبل ما تجرب الأبسط: index وcache وreplicas'],
      notes: ['الـ shard key هو أهم قرار: key سيء = hot shard.', 'الاستعلامات عبر shards صعبة.', 'إعادة التقسيم (resharding) مكلفة.'] },

    { id: 'queue', group: 'async', title: 'Queue وWorker', lesson: 'queue', build: 'upload', tags: ['queue', 'worker', 'async', 'event', 'idempotent', 'pubsub', 'email'],
      need: 'شغل تقيل أو بطيء ما ينفعش المستخدم يستناه.',
      use: ['إيميل الأوردر، معالجة فيديو، تقارير', 'عايز تمتص ذروة الحمل'],
      avoid: ['عملية لازم نتيجتها فوراً وفي نفس الطلب'],
      notes: ['السيرفر بيرمي الشغل في Queue ويرد فوراً، والـ Worker بيكمل بعدين.', 'الرسالة ممكن توصل أكتر من مرة، فالـ consumer لازم يبقى idempotent.', 'لو الـ Queue بتتراكم زوّد الـ Workers.'] },

    { id: 'apidesign', group: 'api', title: 'تصميم الـ API', lesson: 'apidesign', tags: ['api', 'rest', 'http', 'status', 'pagination', 'versioning', 'idempotency'],
      need: 'عايز التطبيقات تكلم سيرفرك بشكل واضح ومرتب.',
      use: ['أسماء حاجات (`/products`) مش أفعال', 'الطريقة الصح: GET اقرا، POST اعمل، PATCH عدّل، DELETE امسح'],
      avoid: ['تغيير شكل الرد من غير نسخة جديدة', 'رد ضخم من غير pagination'],
      notes: ['status code بيقول حصل إيه: 2xx نجاح، 4xx غلط من العميل، 5xx من السيرفر.', 'Pagination: cursor أحسن من offset للأحجام الكبيرة.', 'Idempotency key للطلبات اللي ممكن تتعاد (الدفع).', 'Versions: `/v1` و`/v2` علشان ما تكسرش القديم.'] },

    { id: 'apisecurity', group: 'api', title: 'أمان الـ API', lesson: 'apisecurity', tags: ['security', 'owasp', 'auth', 'token', 'bola', 'rate limit', 'validation'],
      need: 'الـ API مفتوح للإنترنت ولازم نحميه.',
      use: ['Authentication: إنت مين (token)', 'Authorization على **كل** endpoint: تقدر تعمل إيه', 'HTTPS وrate limiting وvalidation'],
      avoid: ['حماية الـ login بس وسايب الباقي', 'مفاتيح سرية في الكود أو الـ frontend'],
      notes: ['أخطر ثغرة في OWASP API Top 10: Broken Object Level Authorization (BOLA): مستخدم يفتح بيانات مستخدم تاني بتغيير الـ id.', 'Rate limiting بيمنع التخمين والسبام (429).', 'الأسرار في environment variables ومتتدورش كل فترة.'] },

    { id: 'protocols', group: 'api', lesson: 'protocols', title: 'REST ولا GraphQL ولا gRPC؟', tags: ['rest', 'graphql', 'grpc', 'api', 'protocol'],
      need: 'أنهي أسلوب API يناسب العملاء بتوعي؟',
      use: ['REST: API عام وCRUD وبيستفيد من HTTP caching', 'GraphQL: عملاء متنوعين (موبايل وويب) وبيانات متداخلة', 'gRPC: خدمات داخلية بأداء وعقود typed'],
      avoid: ['GraphQL لـ API بسيط (بيعقّد السيرفر: N+1 وcaching)', 'gRPC مباشرة من المتصفح (محتاج proxy)'],
      notes: ['الأنظمة الكبيرة بتخلط: REST برا وgRPC جوا.', 'القرار حسب العملاء والفريق، مش حسب الموضة.'] },

    { id: 'dockerk8s', group: 'server', lesson: 'kubernetes', title: 'Docker ولا Kubernetes؟', tags: ['docker', 'kubernetes', 'k8s', 'compose', 'orchestration'],
      need: 'عايز أشغّل وأدير containers.',
      use: ['Docker وCompose: من 1 لـ 5 services وسيرفر أو اتنين', 'Kubernetes: 3+ nodes، auto-scaling، failover، فرق كتير'],
      avoid: ['Kubernetes لمشروع صغير (منحنى تعلم حاد وتشغيل تقيل)'],
      notes: ['Docker بيشغّل containers وKubernetes بينسّق كتير منهم.', 'Compose مع reverse proxy (Nginx أو Traefik) هو الـ load balancing للمبتدئ.', 'كتير بيستخدموا Docker محلياً وفي الـ CI وKubernetes في الإنتاج.'] },

    { id: 'docker', group: 'server', lesson: 'docker', title: 'Docker من الصفر', tags: ['docker', 'container', 'image', 'dockerfile', 'compose'],
      need: '«شغال عندي» ومش شغال على السيرفر.',
      use: ['عايز نفس البيئة في التطوير والإنتاج', 'عايز تكرر النسخ بسهولة', 'عندك أكتر من service (Compose)'],
      avoid: ['تحفظ بيانات جوه الـ container', 'تحط مفاتيح سرية جوه الـ image'],
      notes: ['Image قالب، وContainer نسخة شغالة منه.', 'الـ container بيشارك نواة الجهاز فهو أخف من VM.', 'كل سطر في Dockerfile طبقة، وترتيبهم بيفرق في سرعة البناء.', 'Docker Compose بيشغّل كذا service مع بعض بملف واحد.'] },

    { id: 'multidb', group: 'data', lesson: 'multidb', title: 'ليه أكتر من Database؟', tags: ['multi', 'database', 'polyglot', 'replica', 'analytics', 'ownership'],
      need: 'Database واحدة مش كفاية، أو البيانات مختلفة النوع.',
      use: ['القراءة كتيرة (replicas)', 'بيانات مختلفة النوع (SQL وRedis ومحرك بحث)', 'تقارير تقيلة بتبطّأ الطلبات (analytics منفصلة)', 'كل service لازم تملك بياناتها'],
      avoid: ['تقسّم من أول يوم من غير سبب', 'تخلي service تقرا من database service تانية مباشرة'],
      notes: ['ابدأ بواحدة، وزوّد لما سبب حقيقي يظهر.', 'كل database زيادة = تشغيل وbackup ومراقبة.', 'معاملة بتلمس أكتر من database صعبة: بنستخدم حلول زي saga.'] },

    { id: 'async', group: 'async', lesson: 'async', title: 'الأحداث والـ async', tags: ['event', 'pubsub', 'async', 'outbox', 'idempotent', 'dead-letter'],
      need: 'شغل ما ينفعش المستخدم يستناه.',
      use: ['إيميل، فاتورة، تقرير، معالجة فيديو', 'أكتر من جهة محتاجة تتصرف على نفس الحدث (Pub/Sub)'],
      avoid: ['تأكيد الدفع أو التحقق اللي المستخدم مستني نتيجته'],
      notes: ['بنقول «حصل كذا» (حدث) ونكمل بدل ما نقول «اعمل كذا».', 'الرسالة ممكن توصل أكتر من مرة، فالـ consumer لازم يبقى idempotent.', 'الفاشل بيتعاد بانتظار، وبعدها بيروح dead-letter queue.', 'Outbox: اكتب الحدث مع البيانات في نفس الـ transaction.'] },

    { id: 'failures', group: 'arch', lesson: 'failures', title: 'الأعطال حتمية', tags: ['failure', 'chaos', 'fallacies', 'redundancy', 'resilience'],
      need: 'أي جزء هيقع: الموقع يعمل إيه؟',
      use: ['كرر الأجزاء الحرجة', 'افصل الأعطال عن بعض', 'جرّب الكسر بنفسك (Chaos)'],
      avoid: ['تفترض إن الشبكة مضمونة أو إن الـ latency صفر'],
      notes: ['مش «هتقع ولا لأ» لكن «لما تقع، يحصل إيه؟».', 'خدمة خارجية بطيئة ممكن توقف موقعك كله.', 'فشّل بسرعة بدل ما تعلّق.'] },

    { id: 'retry', group: 'arch', lesson: 'retry', title: 'Retry وTimeout وCircuit Breaker', tags: ['retry', 'timeout', 'circuit breaker', 'backoff', 'jitter', 'bulkhead', 'fallback'],
      need: 'خدمة خارجية بتبطّأ أو بتقع.',
      use: ['Timeout على كل نداء خارجي', 'Retry بـ exponential backoff وjitter وحد أقصى، لعمليات idempotent', 'Circuit Breaker لما الأخطاء تزيد', 'Bulkhead وfallback'],
      avoid: ['Retry فوري من غير حدود (retry storm)', 'استنى للأبد'],
      notes: ['Closed ثم Open ثم Half-open: القاطع بيرفض الطلبات لحد ما الخدمة تتعافى.', 'الـ fallback رد بديل مفيد: «الدفع مش متاح دلوقتي».'] },

    { id: 'observability', group: 'arch', lesson: 'observability', title: 'Observability', tags: ['metrics', 'logs', 'traces', 'alerts', 'monitoring', 'incident'],
      need: 'الموقع بطيء: المشكلة فين؟',
      use: ['Metrics: في مشكلة؟', 'Traces: فين؟', 'Logs: ليه؟', 'تنبيه على اللي بيأثر على المستخدم'],
      avoid: ['تنبيه على كل رقم', 'تعتمد على نوع واحد من التلاتة'],
      notes: ['التلاتة مع بعض بيجاوبوا: في مشكلة؟ فين؟ ليه؟', 'الـ Incident بيتحل بالقياس مش بالتخمين.'] },

    { id: 'monolith', group: 'arch', title: 'Monolith ولا Microservices؟', lesson: 'micro', tags: ['monolith', 'microservices', 'modular', 'team'],
      need: 'أقسّم التطبيق ولا لأ؟',
      use: ['Monolith أو modular monolith: فريق صغير، والـ domain لسه بيتفهم', 'Microservices: فرق مستقلة، أجزاء محتاجة scaling مختلف، ونضج تشغيل (CI/CD ومراقبة)'],
      avoid: ['Microservices كبداية', 'تقسيم علشان الموضة'],
      notes: ['Modular monolith حل وسط: حدود واضحة من غير تعقيد الشبكة.', 'القرار بالعوامل مش برقم سحري لحجم الفريق.', 'كل service جديد = distributed system: الشبكة مش مضمونة والـ latency مش صفر.'] },

    { id: 'cqrs', group: 'arch', title: 'CQRS', lesson: 'cqrs', tags: ['cqrs', 'read model', 'write model', 'materialized view', 'event sourcing'],
      need: 'القراءة والكتابة ليهم شكل وحمل مختلف جداً.',
      use: ['قراءة بتحتاج شكل مجمّع، وكتابة بتحتاج قواعد صارمة'],
      avoid: ['CRUD بسيط (هتضيف تعقيد من غير فايدة)'],
      notes: ['Model للكتابة وmodel منفصل للقراءة.', 'القراءة ممكن تتأخر شوية (eventual consistency).', 'Materialized views بتجهّز نتيجة الاستعلام مقدماً.'] },

    { id: 'cap', group: 'arch', title: 'CAP والاتساق', lesson: 'cap', tags: ['cap', 'consistency', 'availability', 'partition', 'pacelc'],
      need: 'الشبكة بين النودات انقطعت: أرفض الطلب ولا أرد بقديم؟',
      use: ['CP (الدقة أهم): مالية وطلبات ومخزون', 'AP (الإتاحة أهم): feeds وعدّادات'],
      avoid: ['تفتكر إنك تختار «تتجنب الـ partition»: هي هتحصل'],
      notes: ['الـ partition حتمي في الأنظمة الموزعة.', 'PACELC: حتى من غير partition بتختار latency مقابل consistency.'] },

    { id: 'multitenancy', group: 'arch', soon: true, title: 'Multi-tenancy', tags: ['multi-tenant', 'tenant', 'saas', 'silo', 'pool', 'bridge', 'rls', 'noisy neighbor'],
      need: 'خدمة واحدة لعملاء كتير (SaaS) من غير ما بياناتهم تتلخبط.',
      use: ['Pool (جداول مشتركة + `tenant_id`): عملاء كتير وصغيرين، أرخص', 'Silo (Database لكل tenant): عزل قوي، data residency، عميل كبير', 'Bridge (schema لكل tenant): وسط', 'Hybrid: الكبار في silo والصغار في pool (الأشيع)'],
      avoid: ['Pool من غير فرض العزل في الـ Database نفسها (Row-Level Security)', 'Silo لآلاف العملاء الصغيرين (تكلفة وتشغيل)'],
      notes: ['Noisy neighbor: tenant بيخنق الباقي، فبنحط throttling لكل tenant.', 'الـ migrations في bridge بتتنفذ N مرة (مرة لكل tenant).', 'كل model بيوازن بين العزل والتكلفة وتعقيد التشغيل.'] },

    { id: 'language', group: 'start', lesson: 'language', title: 'اللغة أداة', tags: ['language', 'php', 'node', 'go', 'kubernetes', 'لغة'],
      need: 'أختار PHP ولا Node ولا Go؟',
      use: ['مفيش قيد: اختار اللي الفريق بيتقنه', 'Go لو هتقيم أو تتحكم في Kubernetes: هو مبني بـ Go ومكتبته الرسمية (`client-go`) وأدوات توسيعه (`controller-runtime`) بـ Go'],
      avoid: ['تغيير اللغة لمجرد «إنها أسرع»'],
      notes: ['اللي بتعمله بـ PHP بتعمله بـ Node.js عادي (موقع، API، CRUD): الهدف هو المهم.', 'اللغة بتفرق لما الهدف يحتاج runtime أو مكتبة رسمية بعينها.'] },

    { id: 'slo', group: 'arch', lesson: 'slo', title: 'SLO وقياس الموثوقية', tags: ['slo', 'sli', 'sla', 'error budget', 'observability', 'monitoring'],
      need: 'موثوق كفاية قد إيه؟ وإزاي أعرف؟',
      use: ['حدد SLO (هدف داخلي) ومقاس SLI (قياس)', 'اربط الـ error budget بقرار: نطلّع ميزة ولا نصلّح؟'],
      avoid: ['SLO من غير سياسة للـ error budget (هيبقى رقم في تقرير)'],
      notes: ['SLI قياس، SLO هدف داخلي، SLA عقد مع العميل (وغالباً أرخى من الـ SLO).', '99.9% يعني حوالي 43 دقيقة توقف في الشهر.', 'Metrics للـ SLI، logs لتحليل السبب، traces لمعرفة الوقت راح فين.'] },
  ];
})();
