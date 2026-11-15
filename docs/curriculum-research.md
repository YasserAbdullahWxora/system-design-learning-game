# بحث المنهج: مسارين (مبتدئ + باك إند متعمّق) للعبة System Design

> حالة الوثيقة: **بحث وتخطيط فقط، مفيش تنفيذ.** تاريخ البحث: 2026-11-15.
> الهدف: منهج فيه تفاصيل حقيقية، وفي نفس الوقت **لعبة** (drag & drop وsimulation وChaos)، وبيخدم اتنين:
> **(أ)** طالب كمبيوتر ساينس لسه داخل ومحتاج يفهم من الأول. **(ب)** مهندس باك إند عايز يتعمق أو يراجع نقط معينة.
> مبني على اللي موجود فعلاً في v2 (راجع §6 للمقارنة).

---

## 1) خلاصة البحث (إيه اللي لقيته)

### 1.1 المناهج الموجودة بتتفق على شكل واحد
- **ترتيب شائع:** أساسيات مجانية (System Design Primer) ← تطبيقات وحالات دراسية (Alex Xu) ← نظرية عميقة (DDIA). والـ reliability والـ observability بتتوزع على كل المراحل.
- **Educative** مقسمها 5 مراحل: building blocks ← بيانات وأداء ← distributed systems ← reliability وscale ← أبعد من الأساسيات.
- **roadmap.sh/system-design** بيعدّ المكونات: اختيار اللغة، Databases، CDNs، Load balancers، Caches، Proxies، Queues، Web servers، App servers، Search engines، Logging وmonitoring، Scaling، ومعاها architectural patterns وsecurity. (الصفحة بتقول إنها «مجموعة جزئية».)
- **DDIA** مقسم 3 أجزاء: (1) أساسيات أنظمة البيانات: موثوقية وscalability وmaintainability، نماذج البيانات، التخزين، encoding. (2) البيانات الموزعة: replication، partitioning، transactions، مشاكل الـ distributed systems، consistency وconsensus. (3) البيانات المشتقة: batch وstream processing.
- **Computer Science Curricula 2023 (ACM/IEEE/AAAI)** بيحط Networking (NC) وOperating Systems (OS) وData Management (DM) وParallel & Distributed Computing (PDC) وSecurity (SEC) تحت «Systems Development». يعني الطالب محتاج الأساسيات دي قبل distributed systems.
- **self-study roadmaps:** أرشيتكتشر الحاسب والبرمجة (C) أولاً ← OS (OSTEP) ← networking (Top-Down Approach) ← databases ← وبعدين distributed systems (DDIA / MIT 6.824).

### 1.2 «اختار حسب المشكلة مش حسب التكنولوجيا»
- كتالوج **Azure Cloud Design Patterns** بيقول بوضوح: *اختار pattern حسب المشكلة أو القيد اللي عندك، مش حسب التكنولوجيا اللي نفسك فيها*، وكل pattern له trade-offs، والمهم **ليه** تختاره مش **إزاي** تنفذه. وبيقول إن الـ patterns بتتركب (Retry + Circuit Breaker، Queue-Based Load Leveling + Competing Consumers، Saga فوق Compensating Transaction).
- ده **بالظبط نفس فكرتك**: كل درس يبدأ بمتطلب والـ pattern هو الحل. فنعتمدها كقاعدة المنهج.
- الكتالوج بيحط **fallacies of distributed computing** (الشبكة مضمونة، الـ latency صفر، الـ bandwidth لا نهائي...) كخلفية لكل pattern. ده درس لوحده.

### 1.3 مواضيع طلبتها بالاسم
| الموضوع | اللي لقيته (مصدر + درجة الثقة) |
|---|---|
| **SQL vs NoSQL** | السؤال الصح مش «SQL ولا NoSQL» لكن «أنهي engine: relational / document / key-value / wide-column / graph». كتير من الفرق بتستخدم الاتنين. ومقولة «NoSQL بيعمل scale وSQL لأ» غلط: Postgres مقسّم بيستحمل حمل ضخم. المحور الحقيقي: نموذج البيانات وأنماط الوصول. (مدونات: ثقة متوسطة.) |
| **أنواع NoSQL** | key-value: cache وsessions وسلة مشتريات. document: بروفايلات ومحتوى. wide-column: كتابة ضخمة وtime-series (Cassandra). graph: علاقات وتوصيات وfraud. (مدونات.) |
| **ACID/BASE** | ACID حيث الدقة أهم (مالية وطلبات). BASE بيضحي بالاتساق اللحظي عشان الإتاحة والكتابة. (مدونات.) |
| **ليه أكتر من Database؟** | read replicas للقراءة، sharding للكتابة، وreplication lag فخ: اقرا من الـ primary بعد الكتابة مباشرة لو القراءة حرجة. وكمان **polyglot persistence**: كل نوع بيانات في الـ engine المناسب. |
| **Multi-tenancy** | AWS بتوصف **silo / bridge / pool** على طيف: silo = عزل أقوى وأغلى وأعقد في التشغيل (DB لكل tenant)، pool = أرخص وأقل عزل (جداول مشتركة + `tenant_id`)، bridge = schema لكل tenant. أغلب المصادر بتنصح **hybrid** (عملاء كبار في silo والصغار في pool). في pool لازم تفرض العزل في الـ DB نفسها (Postgres Row-Level Security) مش في الكود بس. الـ migrations في bridge بتتنفذ N مرة. (AWS: مصدر موثوق. أرقام «كام tenant» مدونات وبتختلف، **نتجنبها**.) |
| **Docker/Kubernetes** | Docker بيشغّل containers وKubernetes بينسّقهم. Docker Compose كفاية لـ 1 إلى 5 services وreverse proxy (Nginx/Traefik) هو الـ load balancing للمبتدئ. Kubernetes بيستاهل لما: أكتر من جهاز (3+ nodes)، auto-scaling، failover، وفرق كتير. ومنحنى تعلمه حاد. (مدونات. اتفاق كبير بينهم.) |
| **API best practices** | اختار guideline واحد والتزم بيه (Microsoft REST API Guidelines / Google API Design Guide / Zalando). أخطاء machine-readable بـ **RFC 9457**. pagination: cursor أحسن من offset للأحجام الكبيرة. **idempotency keys** للطلبات اللي بتتعاد. versioning: URL أو header. (مدونات + إشارات لمصادر رسمية.) |
| **REST/GraphQL/gRPC** | REST افتراضي وللـ public APIs وبيستفيد من HTTP caching. GraphQL للعملاء المتنوعين (موبايل/frontend) والتكلفة بتنتقل للسيرفر (N+1 وcaching). gRPC لخدمات داخلية بأداء وعقود typed، وبيحتاج proxy للمتصفح. أحسن أنظمة بتخلط: REST برا وgRPC جوا. |
| **API security** | **OWASP API Security Top 10 (2023):** BOLA، Broken Authentication، BOPLA، Unrestricted Resource Consumption، BFLA، Unrestricted Access to Sensitive Business Flows، SSRF، Security Misconfiguration، Improper Inventory Management، Unsafe Consumption of APIs. (ثقة عالية في القايمة؛ المصادر ثانوية فنراجعها على موقع OWASP.) |
| **Caching** | cache-aside (التطبيق يدير)، read-through، write-through (كتابة متزامنة)، write-behind (كتابة مؤجلة). الغالب بيتخلطوا. cache-aside عرضة لـ thundering herd. (مدونات. LRU وstampede لسه محتاجين مصدر.) |
| **Monolith vs microservices** | الاتفاق: ابدأ monolith أو **modular monolith**، وقسّم لما الفريق أو الـ scaling يبررها. أرقام حجم الفريق **بتختلف جداً** بين المصادر (من 8 لـ 50)، فنعلّم **العوامل** مش الرقم. (Fowler/Newman مش اتلاقوا، من الذاكرة بس.) |
| **اللغة أداة** | القصد (من المالك): لو بتقيم أو بتتحكم في **cluster Kubernetes على أي cloud**، فـ Kubernetes نفسه **مبني بـ Go**، ومكتبته الرسمية (`client-go`) وأدوات توسيعه (`controller-runtime` للـ operators) بـ Go، فاللغة دي الأقرب لو هتكتب أدوات أو controllers عليه. موقع Go الرسمي بيعدّد Kubernetes وDocker وTerraform وEtcd وPrometheus ضمن اللي مكتوب بـ Go، والـ concurrency والـ networking بتناسب أدوات الـ cloud. (موقع Go وpkg.go.dev: موثوق. الباقي مدونات.) |
| **Reliability** | SLI = القياس، SLO = الهدف الداخلي، SLA = العقد مع العميل (وغالباً أرخى من الـ SLO). error budget = 100% − SLO (99.9% يعني حوالي 43 دقيقة توقف في الشهر). metrics للـ SLIs، logs لتحليل السبب، traces لمعرفة الوقت راح فين. (SRE Workbook: مصدر رسمي، والباقي ثانوي.) |

### 1.4 ألعاب System Design موجودة (إلهام)
SystemQuest (canvas + simulation engine بيقيّم latency وcost + hints)، Cloud Code (تحديات بصعوبة متدرجة + تقدير تكلفة لحظي + مسار مبتدئ)، AWS Card Clash (كروت خدمات + مسارات حسب الدور)، Server Survival (3D + ميزانية)، System Design Arcade (مستويات 60 ثانية). **اللي مميز عندنا:** المتطلب أول ثم الحل، والقيود (ميزانية ووقت)، والـ Chaos، ومعاها شخصية (الكومبانيون).

### 1.5 تحذيرات عن جودة المصادر
- أغلب المصادر **مدونات وصفحات شركات**، فاعتبر الأرقام (حجم فريق، عدد tenants) **قواعد تقريبية** ومتعلمهاش كحقايق.
- **موثوق:** كتالوج Azure patterns، إرشادات AWS للـ multi-tenancy، SRE Workbook، تقرير CS2023، موقع Go، مواقع OWASP الرسمية (نراجع منها).
- **لسه ناقص:** مرجع رسمي لـ LRU/stampede، نقطة عزل الـ transactions (isolation levels) من توثيق Postgres، مقارنة Go بغيره، وPACELC من ورقة Abadi. (مثال Kubernetes وGo اتوضّح وبقى مدعوم بموقع Go وpkg.go.dev.)

---

## 2) مبادئ المنهج (قرارات تصميم)

1. **متطلب ← حل ← لعبة ← امتى تختار؟** كل موضوع بنفس القالب (5 إلى 8 دقايق).
2. **القرار هو الدرس، مش الأداة.** كل درس ينتهي بـ «بطاقة قرار» (decision card): *امتى أختار X؟ وامتى لأ؟* بجدول صغير.
3. **اللغة والـ framework أدوات.** نفس الهدف يتحقق بـ PHP أو Node أو Go. بنختار حسب: إيه اللي بنتحكم فيه (runtime / cloud SDK)، الـ ecosystem، الفريق، الأداء. مثال Go في §4.5.
4. **ملاحظات صغيرة مش محاضرات.** سلايدات قصيرة بصور (زي رحلة الطلب)، وكل «نقطة» سطرين.
5. **اللعب هو المنهج:** drag & drop على الـ board، simulation للترافيك، Chaos، ميزانية ووقت، ومهمة Build في آخر كل مرحلة.
6. **مسارين، نفس المحرك:** المبتدئ مسار واحد مرتب. الباك إند مسارات حسب الحل وكلها مفتوحة، ومعاها «مراجعة سريعة».
7. **من MVP لـ Scale دايماً:** حتى في مسارات الباك إند، كل موضوع بيبدأ من «النظام الصغير اللي اتخنق».

### قالب الدرس (للمسارين)
`المتطلب (قصة قصيرة بأرقام) ← الصورة (سلايد أو رسمة) ← الحل ← لعبة (Build/Playground/تحدي) ← بطاقة قرار ← اختبار 3 إلى 5 أسئلة`

### أنواع «اللعب» (مفردات اللعبة)
| النوع | وصفه | موجود؟ |
|---|---|---|
| **Build mission** | ابني تصميم يحقق أهداف تحت ميزانية ووقت، 3 نجوم. | موجود |
| **Practice** | خطوات حية على board صغير داخل الدرس. | موجود |
| **Chaos** | component يقع وتشوف هيعدّي ولا لأ. | موجود |
| **Decision duel** *(جديد)* | تصميمين جاهزين، وقيود، واختار الأنسب. والـ engine بيقيّم ويشرح. | جديد |
| **Find the bottleneck** *(جديد)* | تصميم جاهز بيقع. دوس على الأضعف وصلّحه. | جديد |
| **Cost cutter** *(جديد)* | قلل التكلفة 30% من غير ما تكسر الـ SLO. | جديد |
| **Incident replay** *(جديد)* | سيناريو عطل: اقرا metrics/logs ودوّر على السبب. | جديد |
| **Tenant lab** *(جديد)* | silo/bridge/pool بسلايدر: عزل vs تكلفة، وnoisy neighbor. | جديد |
| **Whiteboard mode** *(جديد)* | تصميم حر لحالة (URL shortener...) بتايمر، وتقييم على المتطلبات. | جديد |

---

## 3) المسار (أ): المبتدئ / طالب الكمبيوتر ساينس

**مين:** لسه داخل كلية، أو أول سنة شغل، ومعاه برمجة أساسية. مش لازم يعرف شبكات أو OS.
**الفكرة:** مسار **واحد مرتب** (زي ما هو في الـ student path)، كل مرحلة بتخلص بمهمة Build، والدرس اللي بعدها بيتقفل لحد ما المهمة تخلص. ~40 درس × 5 إلى 8 دقايق ≈ 6 ساعات.

### مرحلة 0: الصورة الكبيرة *(موجود)*
| الدرس | الحالة |
|---|---|
| الصورة الكبيرة (guided على صفحة فاضية) | موجود |
| رحلة الطلب (DNS، خط آمن، طبقات OSI كمصطلح) | موجود |

### مرحلة 1: التخزين واللغة *(جديد)*
| الدرس | المتطلب | الفكرة بدون تعقيد | لعبة |
|---|---|---|---|
| **التخزين: ملف ولا Database؟** | «عايز أحفظ بيانات» | JSON/Excel/Database engine: مكان بيحفظ البيانات بعد ما السيرفر يقفل. إمتى الملف يكفي وإمتى لازم engine (ناس كتير بتكتب، بحث، أمان). | Decision duel: ملف JSON vs Postgres لتطبيقين مختلفين. |
| **SQL ولا NoSQL؟** | «شكل بياناتي إيه؟» | جداول وعلاقات (relational) مقابل document / key-value / wide-column / graph، ومثال لكل واحد. **السؤال الصح: نموذج البيانات وطريقة الوصول.** | 4 تطبيقات (متجر، شات، سجل حرارة، شبكة أصدقاء) ورتّبهم على الـ engine المناسب. |
| **اللغة أداة** | «أتعلم PHP ولا Node ولا Go؟» | نفس الهدف بتحققه بأي لغة. اللغة بتتغير لما تحتاج runtime أو library بعينها. | بطاقة قرار + 3 سيناريوهات (موقع، API، أداة تتحكم في cloud). |

### مرحلة 2: MVP والـ API
| الدرس | الحالة |
|---|---|
| MVP + مهمة Build | موجود |
| تصميم الـ API (أسماء، methods، status codes، JSON، pagination، versions) | موجود |
| **REST ولا GraphQL ولا gRPC؟** | جديد: بطاقة قرار + Decision duel |
| أمان الـ API (token، authorization، HTTPS، rate limit، validation، secrets) | موجود (يتمدد بـ OWASP Top 10 في مسار الباك إند) |

### مرحلة 3: القراءة كتيرة
| الدرس | الحالة |
|---|---|
| Cache + مهمة Build | موجود |
| CDN + مهمة Build | موجود |
| **ليه عندنا أكتر من Database؟** *(جديد)* | read replica للقراءة، وdatabase لكل نوع بيانات (polyglot)، وإمتى أفصل. + مهمة قصيرة: «قراءة تقيلة على الـ DB» |
| Replication | موجود |

### مرحلة 4: السيرفر والحاويات
| الدرس | الحالة |
|---|---|
| Containers + Load Balancer + SPOF + مهمة Build | موجود |
| **Docker من الصفر** *(جديد)*: image، container، Dockerfile (سطر سطر)، Compose، ليه «شغال عندي» بيخلص | جديد، تمرين: رتّب Dockerfile |
| **Kubernetes: امتى أحتاجه؟** *(جديد)*: مش شرط. Compose + reverse proxy كفاية لـ 1 إلى 5 services. K8s لما يبقى 3+ nodes، auto-scaling، failover، فرق كتير. | جديد: Decision duel |

### مرحلة 5: الشغل التقيل والكتابة
| الدرس | الحالة |
|---|---|
| Queue & Worker + مهمة Build | موجود |
| **الشغل اللي المستخدم ما يستناهوش** *(جديد)*: إيميل الأوردر event في Queue والنتيجة تظهر فوراً. (قصة يحيى تك موجودة في الدرس 1). | جديد: لعبة قصيرة |
| Sharding | موجود |

### مرحلة 6: الموثوقية *(جديد، تبسيط من SRE)*
| الدرس | الفكرة |
|---|---|
| **الأعطال حتمية** | fallacies الشبكة (مضمونة؟ latency صفر؟). Chaos بسيط. |
| **Health checks وتجربة تانية (Retry/Timeout)** | retry من غير circuit breaker بيوقّع السيرفر. |
| **SLO بالبساطة** | «99.9% يعني 43 دقيقة توقف في الشهر»، وربطه بالميزانية. |
| **أنا شايف إيه؟ (Observability)** | metrics وlogs وtraces بمثال: الموقع بطيء، فين؟ (Incident replay مبسط). |

### مرحلة 7: الأرشيتكتشر
| الدرس | الحالة |
|---|---|
| Monolith vs Microservices (+ modular monolith) | موجود، يتمدد بـ «العوامل» مش الأرقام |
| CQRS | موجود |
| CAP | موجود |
| **المشروع الختامي: صمّم منصة تعليمية زي يحيى تك** | جديد، guided خطوة خطوة على الـ board: مستخدمين، auth، دفع، فيديو، async، analytics |

**حصيلة المبتدئ:** 16 درس موجود، و~14 درس جديد (أغلبهم سلايدات + لعبة قصيرة).

---

## 4) المسار (ب): الباك إند المتعمّق / المراجعة

**مين:** شغال باك إند، عارف الأساسيات، عايز يتعمق أو يراجع نقطة بعينها (قبل interview أو قرار تصميم).
**الفكرة:** **7 مسارات حسب مكان الحل، كلها مفتوحة** (زي ما اتفقنا)، وكل مسار مرتب من الأبسط للأعقد، وبيبدأ من «النظام الصغير اللي اتخنق». وفي أول الصفحة **«مراجعة سريعة»**: دوس على موضوع وخد بطاقة قرار (دقيقة) + تحدي قصير.

### 4.1 مسار الـ API والعقود
| الموضوع | النقط الصغيرة (best practices) | لعبة |
|---|---|---|
| **Resource modeling** | أسماء حاجات، nesting معقول، ثبات في التسمية | اصلح API سيء (naming) |
| **Idempotency والـ retries** | `PUT/DELETE` idempotent، و`POST` بـ idempotency key، ومشكلة الدفع مرتين | Incident: الدفع اتخصم مرتين |
| **Pagination وfiltering** | cursor مقابل offset، حدود قصوى، الـ sort ثابت | Find the bottleneck: صفحة 5000 |
| **الأخطاء** | شكل ثابت machine-readable (RFC 9457)، status code صح، ما تسربش تفاصيل داخلية | Decision duel: 3 ردود غلط |
| **Versioning والتوافق** | additive changes، deprecate، URL/header | مهمة: غيّر الـ API من غير ما تكسر العملاء |
| **REST/GraphQL/gRPC** | بطاقة قرار، وبيتخلطوا (REST برا، gRPC جوا) | Decision duel |
| **API gateway وBFF** | gateway routing/aggregation/offloading، BFF لكل frontend | Build: gateway قدام 3 services |
| **API security (OWASP Top 10)** | BOLA، Broken auth، BOPLA (data exposure وmass assignment)، resource consumption، BFLA، business-flow abuse، SSRF، misconfiguration، inventory، unsafe consumption | «اصطد الثغرة»: كل سيناريو فيه ثغرة |
| **Rate limiting وthrottling** | per user / per tenant / per key، 429 وRetry-After | Build + chaos: عميل واحد بيخنق الباقي |

### 4.2 مسار الداتابيز
| الموضوع | نقط صغيرة | لعبة |
|---|---|---|
| **Data modeling** | normalization مقابل denormalization حسب القراءة/الكتابة | Decision duel: join ولا تكرار؟ |
| **Indexing** | B-tree للـ OLTP والـ ranges، LSM للكتابة الكتيرة، index بيبطّأ الكتابة، composite order | Find the bottleneck: query بطيء، أضف index صح |
| **Transactions وisolation** | ACID، MVCC، مشاكل (dirty/non-repeatable/phantom/lost update)، امتى serializable | Incident: رصيدين اتسحبوا |
| **SQL vs NoSQL بعمق** | 5 أنواع، وبنختار حسب access pattern، وACID/BASE | Decision duel × 5 |
| **ليه أكتر من Database؟** | polyglot، بيانات مختلفة، فصل التحليلات عن الـ OLTP، data ownership لكل service | Build: افصل التحليلات |
| **Replication** | leader/follower، lag، read-your-writes (قراءة بعد الكتابة من الـ primary)، failover | Chaos: الـ primary يقع |
| **Sharding** | shard key، hot shard، resharding، cross-shard queries | Find the bottleneck: hot shard |
| **Consistency (CAP وPACELC)** | في الظروف العادية بنختار latency مقابل consistency، مش بس وقت الـ partition | CAP demo موجود + PACELC |
| **Caching strategies** | cache-aside / read-through / write-through / write-behind، invalidation، TTL، thundering herd | Build: cache stampede |
| **Search engines** | inverted index، متى Elasticsearch، والـ sync مع الـ DB | Build: بحث (مهمة Search bar اللي اتكلمنا عنها) |
| **Migrations بدون توقف** | expand/contract، backfill، feature flags | مهمة: غيّر عمود من غير downtime |
| **Backup/DR** | RPO/RTO، backup اتجرّب | Incident: اتمسح جدول |

### 4.3 مسار السيرفر والـ Infra
| الموضوع | نقط | لعبة |
|---|---|---|
| **Containers وDocker** | image layers، Dockerfile محترم، stateless، env vars | رتّب Dockerfile |
| **Orchestration وKubernetes** | Pods وDeployments وServices وautoscaling وself-healing، وإمتى لأ | Decision duel: Compose ولا K8s |
| **Load balancing بعمق** | L4/L7، round-robin/least-connections/consistent hashing، health checks، sticky sessions (ليه مضرّة) | Build: LB مع server بطيء |
| **Auto scaling وcapacity** | metrics بتحرّك الـ scaling، back-of-envelope (req/s ← عدد سيرفرات) | Cost cutter |
| **CDN والحافة** | cache headers، purge، geo | Build موجود (CDN) |
| **Config وsecrets** | 12-factor، external config store، تدوير المفاتيح | اصطد التسريب |
| **IaC (Terraform)** | state، plan/apply، drift | اقرا plan وحدد المخاطرة |
| **Cloud SDKs واللغة كأداة** | شوف §4.5 | Decision duel لغة |

### 4.4 مسار الـ Async والموزّع
| الموضوع | نقط | لعبة |
|---|---|---|
| **Queues وpub/sub** | Queue-based load leveling، competing consumers، priority queue | Build موجود (Queue) + مستويات |
| **Delivery semantics** | at-least-once، idempotent consumer، «exactly-once» أسطورة غالباً | Incident: الإيميل اتبعت 3 مرات |
| **Outbox pattern** | اكتب الحدث والبيانات في نفس الـ transaction، وrelay يبعت (زي ما يحيى تك بيعمل: outbox ← relay ← Pub/Sub ← worker) | Build: outbox |
| **Saga وcompensating transactions** | معاملة موزعة بدون 2PC | Build: ريزرفيشن (رحلة + فندق + دفع) |
| **Event sourcing وCQRS** | الأحداث مصدر الحقيقة، وmaterialized views | CQRS موجود + توسيع |
| **Leader election وcoordination** | ليه نحتاج leader، وزمن الساعات | Chaos |
| **Fallacies of distributed computing** | الشبكة مش مضمونة، الـ latency مش صفر... | سيناريو لكل fallacy |

### 4.5 درس «اللغة أداة» (القصد بعد توضيح المالك)
- **القاعدة:** *اللغة وسيلة لهدف.* اللي بتعمله بـ PHP بتعمله بـ Node.js عادي (موقع، API، CRUD). مفيش «لغة أحسن» بالمطلق.
- **إمتى اللغة بتفرق؟** لما الهدف محتاج حاجة موجودة في لغة وناقصة في التانية:
  - **التحكم في Kubernetes (أي cloud):** Kubernetes مبني بـ Go، فمكتباته الرسمية (`client-go`) وأدوات توسيعه (`controller-runtime` لكتابة operators) بـ Go. لو هتقيم cluster أو تكتب controller بيتحكم فيه، Go مربوطة بيه طبيعياً. **ومش لازم PHP أو Node يعملوه.** (مدعوم: موقع Go الرسمي + pkg.go.dev. أي كلام عن SDK بتاع AWS/GCP **مش في الدرس** لأننا ما لقيناش مصدر.)
  - **Runtime وأداء:** concurrency عالية أو latency صارمة، أو binary واحد سهل التوزيع (CLIs).
  - **الفريق والـ ecosystem:** مين هيصين الكود؟ في libraries؟ توظيف؟
- **بطاقة قرار:** اسأل: (1) الهدف إيه؟ (2) في حاجة لازمة (مكتبة رسمية/runtime/أداء)؟ (3) الفريق بيعرف إيه؟ ← لو مفيش قيد، اختار اللي الفريق بيتقنه.
- **لعبة:** 4 سيناريوهات: موقع بسيط، API بملايين الطلبات، أداة بتقيم وتتحكم في cluster Kubernetes، تطبيق real-time. اختار اللغة ولأنهي سبب.

### 4.6 مسار الأرشيتكتشر
| الموضوع | نقط | لعبة |
|---|---|---|
| **Monolith / modular monolith / microservices** | العوامل: استقلال النشر، اختلاف الـ scaling، نضج التشغيل، حجم الفريق (بدون رقم سحري) | Decision duel (موجود جزئياً) |
| **Multi-tenancy** | silo / bridge / pool، hybrid، RLS للعزل، noisy neighbor، throttling per tenant، migrations N مرة في bridge، deployment stamps | **Tenant lab** (جديد) |
| **Strangler Fig وAnti-corruption layer** | هجرة تدريجية من نظام قديم | Build: استبدل جزء |
| **Boundaries وDDD المختصر** | تقسّم على أساس الـ domain مش الجدول | Decision duel |
| **Backends for Frontends / Gateway** | موجود في مسار الـ API | — |
| **Cost والـ trade-offs** | تكلفة الـ cloud، العزل مقابل الكثافة | Cost cutter |

### 4.7 مسار الموثوقية والتشغيل
SLI/SLO/SLA وerror budget، observability (metrics/logs/traces)، retry + circuit breaker + bulkhead، health endpoint monitoring، chaos، DR، capacity planning. لعبة: **Incident replay** (سيناريو عطل، تقرا dashboards وتحدد السبب وتصلح).

### 4.8 مسار الحالات الدراسية (Whiteboard mode)
URL shortener، rate limiter، chat، news feed، notifications، search autocomplete، منصة فيديو/تعليم (يحيى تك). كل حالة: متطلبات (F/NF بأرقام) ← back-of-envelope ← تصميم ← deep-dive على نقطة ← تقييم من الـ engine.

### 4.9 «مراجعة سريعة» (لمين جاي يراجع نقطة)
مدخل في أول صفحة الباك إند: **ابحث في الموضوع** (مثلاً «idempotency» أو «sharding»)، وبتلاقي: بطاقة قرار (30 ثانية) + نقاط صغيرة + تحدي 2 إلى 3 دقايق + رابط للدرس الكامل. من غير ما يمشي المسار.

---

## 5) ازاي ده يبقى «لعبة» مش كورس

- **XP ونجوم وميزانية ووقت** (موجودين). نضيف **ألقاب** للمسار (Junior ← Mid ← Senior ← Staff) حسب الـ missions.
- **Decision duel** هو العمود الفقري لـ «امتى أختار؟»: اختيار تحت قيود، والـ engine بيحكم، والكومبانيون بيشرح ليه.
- **الكومبانيون بيتغير حسب المسار:** مع المبتدئ بيمسك إيده، ومع الباك إند بيبقى «زميل» بيسأل أسئلة (الفكرة اللي كانت اتكلمنا عنها: شخصية بتديك task).
- **Tasks من «الشغل»:** PM بيطلب (Search bar، multi-tenancy، rate limit)، وأنت بتسأل أسئلة (المتطلبات المخفية) وتصمم. (راجع `docs/idea-work-simulation.md`.)
- **Chaos days:** أسبوعياً حدث (ريجن وقع، traffic ×10) على تصميمك المحفوظ.

---

## 6) اللي موجود في v2 دلوقتي مقابل المطلوب

**موجود (18):** الصورة الكبيرة، رحلة الطلب، MVP، تصميم الـ API، Cache، CDN، Containers + Load Balancer (+SPOF)، أمان الـ API، Replication، Queue & Worker، Sharding، CQRS، CAP، Monolith vs Microservices، + مهام Build (MVP، Cache، CDN، LB، Scale، Upload) + Playground.

**ناقص (أولوية عالية للمبتدئ):**
1. التخزين: ملف ولا Database؟ + SQL ولا NoSQL؟ + اللغة أداة (سلايدات + Decision duel).
2. Docker من الصفر + Kubernetes: امتى؟ (سلايدات).
3. ليه أكتر من Database؟ (سلايدات + مهمة).
4. مرحلة الموثوقية المبسطة (4 دروس).
5. المشروع الختامي: يحيى تك.

**ناقص (للباك إند):** معظم مسارات §4.1 إلى §4.8، وبطاقات القرار، و«مراجعة سريعة»، ومحرك Decision duel وIncident replay وTenant lab.

**إضافات محتاجة في المحرك (`engine.js` / `data.js`):**
- components جديدة: `gateway` (API gateway + rate limit)، `search` (index)، `k8s/pod` (اختياري)، `idp` (auth) كمكوّن خارجي.
- مفهوم **tenant** في الـ traffic (لـ Tenant lab وnoisy neighbor).
- **Incident**: سيناريوهات مبرمجة (metrics مسجلة + سبب جذري) مش simulation حقيقي.
- **Decision duel**: بيانات (تصميمين + قيود + حكم + شرح) وأداة عرض.
- مقياس **latency percentile (p95)** (موجود كرقم تقريبي).

---

## 7) ترتيب التنفيذ (بعد قرارات المالك)

> تحديث: صفحة «مراجعة سريعة» اتلغت. بطاقات القرار بقت تظهر في **آخر كل درس** (`js/decision-cards.js`)، والمرحلة 2 (Decision duel) اتنفذت: خطوة قبل الاختبار في الدروس + صفحة «تدريب» (`#/practice`).

> قرارات المالك: **(1)** المبتدئ أولاً والباك إند بعده. **(2)** «مراجعة سريعة» **من أول المشروع**. **(3)** Decision duel **الاتنين**: خطوة جوه الدرس + صفحة تدريب مستقلة. **(4)** مثال اللغة: عن Kubernetes (مش SDK).

| المرحلة | المحتوى | الجهد |
|---|---|---|
| **1** | **«مراجعة سريعة»**: صفحة بحث/قايمة مواضيع + بطاقات قرار للدروس الموجودة (Cache، CDN، LB، Replication، Queue، Sharding، API، أمان الـ API، Monolith/Microservices، CQRS، CAP). وتتوسع مع كل درس جديد. | صغير-متوسط |
| **2** | **محرك Decision duel**: بيانات (تصميمين + قيود + حكم + شرح) + عارض، يظهر **كخطوة في الدرس** و**في صفحة «تدريب»** (فيها كل الـ duels اللي اتفتحت). | متوسط |
| **3** | **مسار المبتدئ، المرحلة 1 و2**: التخزين (ملف ولا Database؟)، SQL ولا NoSQL؟، اللغة أداة (مثال Kubernetes)، REST/GraphQL/gRPC. كلها `SD.slides` + duel. | صغير (محتوى) |
| **4** | **المبتدئ، المرحلة 3 و4**: ليه أكتر من Database؟، Docker من الصفر، Kubernetes: امتى؟. | صغير-متوسط |
| **5** | **المبتدئ، المرحلة 5 و6**: الشغل الـ async، الموثوقية (4 دروس) + Incident replay مبسط. | متوسط |
| **6** | **المشروع الختامي**: صمّم منصة زي يحيى تك. | متوسط |
| **7+** | **الباك إند المتعمّق** (بعد ما المبتدئ يخلص): API ← الداتابيز ← Multi-tenancy، وبعدها السيرفر والـ async والموثوقية والحالات الدراسية. | كبير |

---

## 8) القرارات والأسئلة

**محسومة (2026-11-15):**
1. اللغة أداة: القصد Kubernetes (بيتقام ويتتحكم فيه بـ Go لأنه مبني بيها). مفيش كلام عن AWS SDK.
2. المبتدئ أولاً، والباك إند بعده.
3. «مراجعة سريعة» من أول المشروع.
4. Decision duel: خطوة جوه الدرس + صفحة تدريب مستقلة.

**لسه مفتوحة (بحجم أصغر):**
5. المبتدئ طالب جامعة: نضيف مرحلة «قبل ما نبدأ» (إزاي الكمبيوتر والشبكة وOS بيشتغلوا) ولا نكتفي بـ «رحلة الطلب»؟
6. ألقاب (Junior ← Staff): موافق ولا XP ونجوم بس؟
7. كل المحتوى بالعربي المصري ومصطلحات تقنية بالإنجليزي: موافق؟

---

## 9) المصادر

**موثوقة (رسمية أو شبه رسمية)**
- [Cloud Design Patterns, Azure Architecture Center (Microsoft Learn)](https://learn.microsoft.com/en-us/azure/architecture/patterns/): كتالوج الـ patterns وتحذير «اختار حسب المشكلة» وfallacies.
- [Guidance for Multi-Tenant Architectures on AWS](https://docs.aws.amazon.com/solutions/multi-tenant-architectures-on-aws/) وAWS Prescriptive Guidance (multi-tenant PostgreSQL): silo/bridge/pool.
- [Implementing SLOs, SRE Workbook (Google)](https://sre.google/workbook/implementing-slos/): SLI/SLO/error budget.
- [Computer Science Curricula 2023 (ACM/IEEE-CS/AAAI)](https://csed.acm.org/wp-content/uploads/2025/11/CS2023-Report.htm): knowledge areas.
- [Go for DevOps, go.dev](https://go.googlesource.com/website/+/HEAD/_content/solutions/devops.md): أدوات cloud مكتوبة بـ Go (Kubernetes وغيره).
- [client-go](https://pkg.go.dev/k8s.io/client-go) و[controller-runtime](https://pkg.go.dev/sigs.k8s.io/controller-runtime) على pkg.go.dev: المكتبة الرسمية للتعامل مع Kubernetes بـ Go، وطبقة بناء الـ operators.
- [roadmap.sh/system-design](https://roadmap.sh/system-design): قايمة المكونات.
- [Google API Design Guide](https://cloud.google.com/apis/design) · [Microsoft REST API Guidelines](https://github.com/microsoft/api-guidelines) · RFC 9457 · موقع OWASP API Security (نراجع منهم الصياغة النهائية، اتذكروا من مصادر ثانوية).

**ثانوية (مدونات وملخصات: اتجاه مش حقيقة)**
- System design learning paths: [12-week curriculum](https://rishabhrathod01.github.io/blog/system-design-learning-path-12-week-curriculum) · [Educative roadmap](https://www.educative.io/courses/highest-paid-software-engineer/beginner-roadmap) · [Scaler roadmap](https://www.scaler.com/blog/system-design-roadmap/) · [Tech Interview Handbook](https://techinterviewhandbook.org/system-design/).
- DDIA: [فهرس O'Reilly](https://www.oreilly.com/library/view/designing-data-intensive-applications/9781491903063) · [ملاحظات](https://notes.stonecharioteer.com/books/designing-data-intensive-applications/index.html).
- SQL/NoSQL: [Databases in System Design](https://codstak.substack.com/p/databases-in-system-design-sql-vs) · [DesignGurus: NoSQL](https://www.designgurus.io/blog/nosql-databases-system-design).
- Multi-tenancy: [Educative: SaaS multi-tenancy](https://www.educative.io/newsletter/system-design/architecting-saas-multi-tenancy-for-isolation-and-scale) · [DEV: multi-tenancy layer by layer](https://dev.to/bilelsalemdev/multi-tenancy-layer-by-layer-from-row-level-security-to-whole-cluster-isolation-4650).
- Docker/K8s: [Bret Fisher: Kubernetes vs Docker](https://bretfisher.com/kubernetes-vs-docker) · [DEV: do you need an orchestrator yet](https://dev.to/jjoyneriv/docker-vs-kubernetes-do-you-actually-need-an-orchestrator-yet-57k0).
- REST/GraphQL/gRPC: [Kong guide](https://www.konghq.com/resources/e-book/graphql-vs-grpc-vs-rest-guide) · [DEV decision framework](https://dev.to/therizwansaleem/grpc-vs-rest-vs-graphql-a-decision-framework-for-modern-apis-oac).
- Caching: [Akash Rajpurohit](https://akashrajpurohit.com/blog/caching-strategies-understand-writethrough-writebehind-readthrough-and-readmiss/) · [The New Stack: 6 caching strategies](https://thenewstack.io/6-caching-strategies-latency-vs-complexity-tradeoffs/).
- Monolith/microservices: [Milan Jovanović](https://milanjovanovic.tech/blog/modular-monolith-vs-microservices.md) · [easy.bi](https://www.easy.bi/blog/microservices-vs-monolith-decision/).
- OWASP API Top 10 2023 summaries: [Indusface](https://www.indusface.com/learning/owasp-api-top-10/) · [Wiz](https://www.wiz.io/api/md/academy/api-security/owasp-api-security) · [Rapid7](https://www.rapid7.com/blog/post/2023/06/08/owasp-top-10-api-security-risks-2023/).
- Self-study CS: [boot.dev guide](https://blog.boot.dev/computer-science/comprehensive-guide-to-learn-computer-science-online) · [Teach Yourself CS](https://users.aalto.fi/~ltuuri/apu/hahmota/teachyourself-cs).
- ألعاب System Design: [SystemQuest](https://lablab.ai/ai-hackathons/complete-ai-agent-hackathon/securebots/systemquest) · [Cloud Code](https://awpbash.github.io/projects/cloud-code) · [Server Survival](https://dev.co/devops/open-source/server-survival).
- مشروع **يحيى تك** (للقصة في الدرس 1): من `package.json` و`README` و`docker-compose.yml` بتاعته (Next.js، PostgreSQL، Clerk، Stripe/Paymob، Mux، Pub/Sub + worker، PostHog).

**اللي ما اتلاقاش (محتاج بحث لاحق):** Fowler `MonolithFirst` وNewman *Building Microservices* (من الذاكرة بس)، مرجع رسمي لـ LRU/stampede، isolation levels من توثيق Postgres، PACELC من ورقة Abadi، ومقارنة Go بغيره. (ومفيش AWS SDK في المحتوى.)
