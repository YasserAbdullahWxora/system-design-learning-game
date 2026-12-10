# Research: مين عمل زينا، وإيه اللي نتعلمه منهم

التاريخ: 2026-12-10. المصادر في الآخر. معظمها صفحات المشاريع نفسها وبوستات أصحابها، فالأرقام والـ features من كلامهم هما.

## 1. إحنا فين دلوقتي (ملخص)

- **الـ engine** ([engine.ts](../web/src/core/engine.ts)): **flow model تحليلي**، مش simulation طلب بطلب. كل نوع traffic (static / read / write / upload) بيتقسم كنسب على الـ graph (`visit` بيمشي الكسور: Cache بيخلّص 80% من القراءات، CDN 90% من الـ static…).
  - بيلف مرتين: الأولى يحسب الـ utilization، والتانية يزوّد الـ latency بـ penalty حسب الزحمة (`pen(util)`).
  - الناتج: success، **متوسط** latency، utilization لكل component، bottleneck، `headroom`، وأسباب الفشل (`fails['no-db']`، `'cache-miss-dead-end'`، `'external-down'`…).
  - فوقه: SPOF (يقتل كل node ويشوف)، Chaos، anti-patterns، تقييم بنجوم للـ Build levels.
  - Deterministic تماما، وفوري (مفيش وقت بيعدّي).
- **فوق الـ engine:** الـ estimator ([estimate.ts](../web/src/core/estimate.ts)) بنفس الـ capacities، requirements لكل use case وفيها fix لكل miss، live numbers على الكروت، traffic متحرك على البورد (visual بس، الأرقام من الـ flow model).
- **المنتج:** Learn (دروس بالعربي) → Build (مهام من «يحيى» كأنه شغل) → Playground (whiteboard حقيقي: frames، notes، «رسم بس»، boards وversions، Export SVG/JSON، custom components).

## 2. المنافسين

| المشروع | النوع | الـ engine | أقوى حاجة فيه |
|---|---|---|---|
| **[Breakscale](https://github.com/workersio/breakscale)** (open source، ~2.6k star) | simulator + تحديات | **Discrete-event**: min-heap event queue، كل request object حقيقي. service time من gamma distribution (mean + CV). `instances × capacity` وبعدها FIFO queue وبعدها shed. p50/p95/p99 مقاسة من ring buffer. Seeded. | «Can you break it?»: بيدوّر على أقل مجموعة faults تكسر الهدف. Retry storms بتطلع لوحدها لأن الشغل المتساب بيفضل ياكل capacity. |
| **[PaperDraw](https://paperdraw.dev)** (مجاني) | whiteboard + simulation | مش منشور. مبني على Excalidraw. | الرسم والـ sim في مكان واحد، validation قبل الـ run، short link + fork، community templates. مفيش score. |
| **SystemInPain** | تقييم بالـ simulation | Deterministic بـ seed. بيقيس p99، availability، cost، throughput. | بيصحح بالنتيجة مش بقايمة boxes. سيناريوهات: spike، node outage، bot flood. |
| **[SysSimulator](https://dev.to/ronitdahiya/i-compiled-rust-to-webassembly-to-build-a-system-design-simulator-that-runs-entirely-in-your-3j1n)** | simulator | Discrete-event بـ Rust → WASM. latency distribution (P50/P95/P99) لكل component. | 28 chaos scenario **composable** (partition + memory pressure مع بعض). تكلفة AWS بتطلع خطوات: `ceil(rps ÷ limit) × سعر الساعة × 730`. |
| **[code_sherpa sim](https://dev.to/code_sherpa/how-i-simulated-a-distributed-system-in-the-browser-40m4)** | simulator (React Flow) | Tick كل 100ms، كل request بيتمشي. Circuit breaker بحالاته، retries، cache modes. | Edge filter (read-only / write-only / async-only). Cache mode dropdown (write-through / write-behind / cache-aside) وكل واحد أثره على الـ latency باين. |
| **[Server Survival](https://github.com/pshenok/server-survival)** (~6k star) | لعبة tower defense (Three.js) | per-step loop، seeded للـ tests. Traffic بيزيد مع الوقت (×4 في 10 دقايق). | **badge على كل node بسبب الطلب اللي وقع**. Overload ناعم (بيبدأ يوقع من 90%). Autoscaling بـ warmup. اقتصاد (فلوس + reputation). Share بـ `?arch=` في الـ URL. Bots بتلعب الـ levels في الـ tests. |
| **[SystemDesignSim](https://github.com/javanhut/SystemDesignSim)** (Go، صغير) | لعبة desktop | event-driven (مش واضح). | Levels بعدد users (10 → 100k) وشروط p99 / uptime / budget. جدول latency بين الـ regions. |
| Codemia، Hello Interview، System Design Sandbox، Exponent | interview prep | **مفيش simulation**، AI بيصحح الرسمة. | feedback بالـ AI على الرسمة، mock interviews. |

### Miro (whiteboard، مش simulator)

أضفناه 2026-12-10 علشان نقارن الـ Playground كأداة رسم. المصدر صفحات Miro التسويقية، فالتفاصيل من كلامهم.

| عند Miro | عندنا | هناخده؟ |
|---|---|---|
| Shape packs: AWS وAzure وGCP وKubernetes وUML وERD (المكتبة الكاملة مدفوعة) | components عامة (Load Balancer، Queue…) | **آه:** اسم الـ cloud على الـ component (D11)، مش أيقونات بالآلاف |
| Layers: تخبّي وتظهر (high-level / تفاصيل)، مجاناً | لأ | **آه** (D9) |
| Mermaid: تلزق code ويترسم shapes تتعدل، وبيطلع Mermaid تاني. وكمان PlantUML | لأ | **آه** (D4) |
| Import من Visio وLucidchart وdraw.io | JSON بتاعنا بس | **draw.io وExcalidraw** (D5) |
| AI بيرسم من كلام، وSidekicks بيدّوا رأي | لأ | **بعدين** (محتاج AI). الـ simulation عندنا هي اللي بتدّي الرأي |
| Templates (+5,000) وتحفظ بوردك كـ template | 5 use cases | **آه** (B5، B7) |
| Presentation mode وTalktrack (فيديو بيشرح البورد) | لأ | **Presentation آه** (D10)، Talktrack لأ |
| Comments وcollaboration لايف | لأ | **Annotations محلية** (D12). اللايف بعدين (محتاج backend) |
| Version history (مدفوعة) | ✅ مجاناً | عندنا |
| Export PDF وJPG بجودة عالية (مدفوعة) | SVG | **PNG وPDF** (D1، D2) |
| Embed لايف في Confluence وNotion، وJira | لأ | **بعدين** (محتاج hosting) |
| Auto layout | ✅ «رتّب البورد» | عندنا |
| **أرقام، simulation، تكلفة، SPOF** | ✅ | **دي اللي بتميّزنا:** Miro بيرسم بس |

## 3. المقارنة

### الـ engine: flow model ولا discrete-event؟

| | إحنا (flow) | Breakscale / SysSimulator (DES) |
|---|---|---|
| السرعة | فوري، نقدر نحسب آلاف السيناريوهات (SPOF، breaking point) في لحظة | لازم وقت يعدّي، كل سيناريو run |
| الشرح | كل رقم له سبب واضح (نسبة × capacity)، سهل نقول «ليه» | الأرقام «حقيقية» بس صعب تشرح سببها |
| p95/p99 | **مفيش**، متوسط بس | مقاسة |
| Queues، timeouts، retries، retry storm | مش موجودة | بتطلع لوحدها |
| السلوك مع الوقت (spike، ramp، warmup) | مفيش وقت | موجود |

**رأيي:** نفضل على الـ flow model، هو الصح للتعليم (فوري ومتفسَّر وdeterministic)، ونكمّل النواقص بمعادلات queueing بسيطة بدل ما نكتب DES:
- **p95 من الـ utilization:** وقت الانتظار في M/M/1 تقريبا `service ÷ (1 − ρ)`، وp95 ≈ `3 ×` المتوسط عند الزحمة. ده بيدّي «الـ p99 بيقع من على الجرف بعد 80%» من غير simulation.
- **Retry storm تحليلي:** لو الفشل `f` وكل طلب بيتعاد `r` مرات، الحمل الحقيقي = `base × (1 + f + f² + … + f^r)`. نلف الـ analyze كذا مرة لحد ما يثبت. الطالب يشوف 100 req/s بقت 300 على DB مليانة.
- **Overload ناعم:** بدل الحد الصلب `OVER_AT = 1.02`، الفشل يبدأ من 90% ويزيد تدريجي (زي Server Survival). أقرب للواقع وبيدّي إنذار بدري.
- **الوقت:** «timeline» صغير فوق الـ flow model: نحسب الـ analyze على كل ثانية بـ traffic مختلف (spike، ramp، daily cycle). ده اللي autoscaling بالـ warmup (بند 9 في الخطة) محتاجه أصلا.

### الـ features

| Feature | إحنا | مين عنده |
|---|---|---|
| منهج كامل بالعربي + دروس + مهام شغل | ✅ (محدش غيرنا) | Breakscale عنده learning path 49 خطوة بالإنجليزي |
| Estimator مربوط بالـ engine | ✅ (محدش غيرنا) | SysSimulator عنده تكلفة بس |
| Requirements لكل use case + fix لكل miss | ✅ | SystemInPain / SystemDesignSim (شروط بس من غير fix) |
| SPOF تلقائي | ✅ | محدش بيحسبه لوحده |
| Whiteboard كامل (frames، notes، versions، SVG) | ✅ | PaperDraw (Excalidraw) |
| p95 / p99 | ❌ | الكل تقريبا |
| Breaking point / «اكسرها» | ❌ (بند 2) | Breakscale |
| Pinned run للمقارنة | ❌ (بند 3) | Breakscale، PaperDraw (baseline) |
| سبب الفشل على الـ node نفسه | نص (الأسباب محسوبة في `fails` بس مش على الكارت) | Server Survival |
| Traffic shapes مع الوقت | ❌ | Breakscale، Server Survival |
| Retries / timeouts / circuit breaker | ❌ | Breakscale، code_sherpa، SysSimulator |
| Chaos composable (أكتر من fault مع بعض، وتتلغي) | نص (node واحد يقع) | Breakscale، SysSimulator |
| Share link | ❌ (JSON export بس) | PaperDraw، Breakscale، Server Survival |
| Incidents حقيقية متصغّرة | ❌ | Breakscale (6 incidents بمصادرها) |
| Correctness (double charge، lost write) | ❌ | Breakscale |

## 4. نتعلم إيه (بالترتيب: القيمة ÷ المجهود)

1. **سبب الفشل على الكارت** (Server Survival). عندنا `fails` بأسبابها جاهزة؛ نربط كل سبب بالـ node اللي حصل عنده ونطلعه badge صغير: «مفيش Worker»، «الـ Cache مالوش DB وراه». مجهود صغير، قيمة تعليمية عالية.
2. **Breaking point بالـ binary search** (بند 2 في الخطة، وزي «Can you break it?»). `analyze(G, { mult })` لحد ما الـ success يقع تحت الهدف: «بيستحمل لحد ×3.4، وبعدها الـ App Server يقع الأول». الـ flow model بيخلي ده فوري، وده ميزة عندنا على الـ DES.
3. **Pinned run** (بند 3). نثبّت run ونقارن بيه: «+ Cache: latency −60ms، DB −70%».
4. **p95 بمعادلة queueing** + **overload ناعم من 90%** (فوق). بيقفل بند 5.
5. **Share link**: الـ schema v1 JSON مضغوط في الـ URL fragment (`#d=...`) زي Server Survival و Breakscale (الـ fragment مش بيتبعت للسيرفر). مفيش backend.
6. **Traffic shapes** (spike، ramp، daily cycle، thundering herd) مع autoscaling بـ warmup (بند 9). تحتاج الـ timeline.
7. **Retry storm تحليلي** + component «Circuit Breaker» / «Rate Limiter». درس قوي: «الـ retries من غير backoff بتموّت السيستم».
8. **Edge filters** (read-only / write-only / async) و **cache modes** كـ dropdown على الـ Cache (code_sherpa). يكمّلوا الـ EdgeInspector الموجود.
9. **Incidents متصغّرة** كـ Build missions: نبني incident حقيقي (cache stampede، retry storm، region down) والطالب يصلّحه. يركب على فكرة Incident اللي في [curriculum-research.md](curriculum-research.md).
10. **Bots في الـ tests** (Server Survival): لأننا deterministic، test يحل كل Build level بالـ reference solution ويتأكد إنه بياخد 3 نجوم، وحل غلط بياخد أقل. يحمي التوازن لما نغيّر أرقام.

**مش هناخده دلوقتي:** DES كامل أو WASM (بيضيّع الشرح والسرعة)، MCP server، correctness invariants (double charge…) لحد ما يبقى عندنا درس عن الـ idempotency، والـ AI grading (الـ simulation عندنا هي الحكم، وده أحسن).

## 5. اللي بيميزنا ولازم نحافظ عليه

- **الوحيدين بالعربي، والوحيدين بمنهج** يمشي من MVP لـ Sharding ومهام شغل من «يحيى». الباقي إما sandbox فاضي أو interview prep.
- **الأرقام متفسَّرة:** كل رقم له سبب وfix. Breakscale بيفتخر إن كل رقم «measured»؛ إحنا ميزتنا إن كل رقم «explained». ده الأهم للتعليم.
- **Estimator + engine بنفس الأرقام:** الحساب على الورق بيطلع نفس اللي الـ simulation بتوريه.

## المصادر

- Breakscale: [README](https://github.com/workersio/breakscale) · [بوست الـ maintainer على Vercel Community](https://community.vercel.com/t/breakscale-a-system-design-simulator-where-every-number-is-measured/49917)
- PaperDraw: [paperdraw.dev](https://paperdraw.dev) · [HN Showcase](https://hnshowcase.com/post/47218878/paperdraw-dev-a-system-design-simulator)
- SystemInPain: [Product Hunt post](https://www.producthunt.com/p/systeminpain/why-i-built-a-real-simulator-instead-of-another-system-design-quiz)
- SysSimulator: [DEV post](https://dev.to/ronitdahiya/i-compiled-rust-to-webassembly-to-build-a-system-design-simulator-that-runs-entirely-in-your-3j1n)
- code_sherpa: [How I simulated a distributed system in the browser](https://dev.to/code_sherpa/how-i-simulated-a-distributed-system-in-the-browser-40m4)
- Server Survival: [README](https://raw.githubusercontent.com/pshenok/server-survival/main/README.md)
- SystemDesignSim: [GitHub](https://github.com/javanhut/SystemDesignSim)
- Miro: [Technical diagramming](https://miro.com/technical-diagramming/) · [Intelligent canvas diagramming](https://miro.com/blog/intelligent-canvas-diagramming/) · [Mermaid](https://miro.com/mermaid-diagram/) · [Diagram AI](https://miro.com/ai/diagram-ai/) · [AWS diagrams](https://miro.com/diagramming/aws-architecture-diagram/)
- Interview prep بالـ AI: [System Design Sandbox](https://www.producthunt.com/posts/system-design-sandbox) · [DesignGurus: interactive practice platforms](https://www.designgurus.io/answers/detail/platforms-offering-interactive-system-design-interview-practice) · [Hello Interview](https://www.hellointerview.com/live)
