# خطة: الـ Playground كمنتج لوحده

التاريخ: 2026-12-10. بتاخد مكان الجزء اللي يخص الـ Playground في [plan-react-migration.md](plan-react-migration.md) (R6–R9) و[plan-metrics-decisions.md](plan-metrics-decisions.md). المنافسين متشرحين في [research-competitors.md](research-competitors.md).

**الهدف:** أداة الواحد **يعتمد عليها** وهو بيصمم سيستم حقيقي: شغله مش بيضيع، أرقامها صح وتتشرح، وتقدر ترسم بيها السيستم اللي في دماغك، ومبتبطّأش. عدد الـ features مش هو المقياس.

**طريقة الشغل:** 4 tracks. بنشتغل في track واحد لحد ما يخلص، وبعدين ننقل للي بعده. كل تاسك PR لوحده: الـ core ومعاه unit tests، بعدين الـ UI، بعدين e2e للـ flow.

**مش في المنتج (دي بتاعة الكورس):** يحيى جوه الـ Playground (R7)، والمقابلة والتقييم بالنجوم (R8/R9)، والـ XP والرتب، و«الرتبة بتفتح الـ Playground» (اتشالت)، وهوية «ساعة الذروة».
**بعدين (محتاج backend أو AI):** collaboration لايف، والـ comments المشتركة، والـ AI اللي بيرسم من كلام، والـ embed اللايف في Notion/Confluence.

## الـ References

كل تاسك جنبه هو جاي منين. الرموز:

| الرمز | المرجع | بناخد منه إيه |
|---|---|---|
| **BS** | [Breakscale](https://github.com/workersio/breakscale) | الـ simulation الدقيقة، والـ invariants، و«اكسرها»، والـ pinned run، وp99 |
| **SS** | [Server Survival](https://github.com/pshenok/server-survival) | سبب الفشل على الـ node، والـ overload الناعم، والـ autoscaling بـ warmup، والـ share بالـ URL |
| **PD** | [PaperDraw](https://paperdraw.dev) | رسم وsimulation في مكان واحد، وvalidation قبل الـ run، وcommunity templates، والمقارنة بالـ baseline |
| **SIP** | SystemInPain | التقييم بنتيجة الـ simulation، وسيناريوهات spike وoutage وbot flood |
| **SysSim** | [SysSimulator](https://dev.to/ronitdahiya/i-compiled-rust-to-webassembly-to-build-a-system-design-simulator-that-runs-entirely-in-your-3j1n) | chaos بيتركّب، وتكلفة AWS على درجات، وExport PNG |
| **CS** | [code_sherpa](https://dev.to/code_sherpa/how-i-simulated-a-distributed-system-in-the-browser-40m4) | نوع الـ traffic على الوصلة، والـ cache modes، ورسالة الـ bottleneck ومعاها الحل، والتكلفة لكل component |
| **SDS** | [SystemDesignSim](https://github.com/javanhut/SystemDesignSim) | levels بعدد users وشروط p99 وbudget |
| **Miro** | [Miro](https://miro.com/technical-diagramming/) | الـ whiteboard: layers، وMermaid، وtemplates، وpresentation، وExport PDF، وshape packs للـ cloud، وimport من draw.io |
| **BBG** | ByteByteGo / Grokking | طريقة الـ back-of-the-envelope |
| **AWS** | AWS Pricing Calculator وTarget Tracking | التكلفة، والـ autoscaling |
| **إحنا** | لقيناها في الكود أو على بورد Yehia Tech | |

---

## Track A: Estimation (حساب تقريبي)

**موجود دلوقتي:** تاب «تقدير»: من عدد المستخدمين لـ req/s، والـ storage، والـ bandwidth، وعدد كل component. فيه presets، وزرار «طبّق» بيحط الـ traffic بس.

| # | التاسك | Ref | إمتى يخلص |
|---|---|---|---|
| A1 ✅ | **كل خطوة باين حسابها:** `DAU × 20 ÷ 86,400 = 230 req/s` جنب كل رقم | BBG | الأرقام والمعادلة طالعين من نفس الـ function |
| A2 ✅ | **الإدخالات بتتحفظ مع البورد** (كانت متحفظة مرة واحدة لكل البوردات في `sd3:estimate`؛ البورد القديمة بتفتح بيها، وبعد كده كل بورد بأرقامها)، وبتروح معاها في الـ share link (D3) | إحنا | تبديل البوردات والـ reload بيرجّعوا أرقام كل بورد |
| A3 ✅ | **Storage على السنين:** «12 GB في اليوم، يعني 4.3 TB في السنة بـ 3 نسخ». الـ uploads في Object Storage لوحدها، وتحذير لما DB واحدة تعدّي ~2 TB | BBG، إحنا | unit |
| A4 ✅ | **التكلفة الشهرية:** عدد كل component × سعره، وبتزيد على درجات (ضعف الـ traffic ممكن يبقى أكتر من ضعف التكلفة) | SysSim، AWS، Miro (AWS Cost Calculator app) | unit |
| A5 ✅ | **«طبّق» بيبني كمان:** يقترح الكروت (أو الـ instances بعد C3) اللي ناقصة، وإنت توافق | إحنا | البورد بعد التطبيق بتعدّي الـ simulation عند الـ peak |
| A6 ✅ | **التقدير جنب الـ simulation:** «حسبت 4 App Servers، والـ simulation بتقول 5 علشان الـ Cache miss»، والفرق متشرح | PD (requirement ← assumption ← observed) | |

## Track B: Use cases (templates)

**موجود دلوقتي:** 5 use cases (Blog، Shortener، Feed، Video، Flash sale)، وكل واحد ليه requirements بتتشيك وفيها fix لكل miss.

| # | التاسك | Ref | إمتى يخلص |
|---|---|---|---|
| B1 ✅ | **Use case = template كامل:** الرسمة، والـ requirements، وأرقام التقدير بتاعته (A2) | Miro، PD | فتح الـ template بيملا التلات حاجات |
| B2 ✅ | **Brief لكل واحد:** functional وnon-functional، والـ scale، ونسبة القراءة للكتابة | BBG | |
| B3 ✅ | **Use cases جديدة:** Chat، Payments، Search، Notifications، Ride-hailing | BS (24 مثال)، SysSim (57 blueprint) | كل واحد له golden test (C6) |
| B4 ✅ | **أكتر من حل لنفس الـ use case:** «حل رخيص» و«حل بيستحمل»، وتقارن بينهم (C10) | إحنا | |
| B5 ✅ | **Use case من عندك:** تحفظ بوردك كـ template بالـ requirements بتاعتك | Miro (save as template) | |
| B6 ✅ | **Incidents متصغّرة كـ templates:** cache stampede، retry storm، region down. البورد بتفتح وهي بايظة، وإنت تصلّحها | BS (6 incidents بمصادرها) | الـ requirements فاشلة في الأول |
| B7 ✅ | **Gallery للـ templates:** بحث وفلتر بالحجم والمستوى ونوع الـ pattern | Miro، PD (community examples) | |

## Track C: Simulation (الأرقام)

**موجود دلوقتي:** flow model تحليلي: success، ومتوسط الـ latency، والـ utilization، والـ bottleneck، والـ SPOF، والـ Chaos، وأسباب الفشل (`fails`)، والـ live numbers على الكروت.

**الأساس (الأول، كل اللي بعده بيبني عليه):**

| # | التاسك | Ref | إمتى يخلص |
|---|---|---|---|
| C1 ✅ | **Invariants:** ok + fail = total، ومفيش NaN، والـ utilization ≥ 0، والـ «رسم بس» مالوش تأثير. على 1000 graph عشوائي | BS | property tests |
| C2 ✅ | **الوصلة بتحدد نوع الـ traffic** (all / read / write / upload / async). وبتصلّح bug الـ Stripe | CS، إحنا | |
| C3 ✅ | **Per-node config:** عدد الـ instances، والـ capacity، والـ hit rate. الـ fields الجديدة في الـ board اللي بتتحفظ، ومعاها migration للبوردات القديمة | BS، CS، PD | **أهم تاسك في الـ track** |
| C4 ✅ | **p95 بمعادلة queueing** (`service ÷ (1 − ρ)`)، وoverload ناعم من 90% | BS (p99)، SS (overload ناعم) | golden tests عند 50% و80% و95% |
| C5 ✅ | الـ external يتحسب SPOF مرة واحدة (bug) | إحنا | |
| C6 ✅ | **Golden designs:** أرقام الـ use cases متثبتة في tests | SS (bots بتلعب في الـ tests) | snapshot |
| C7 ✅ | **صفحة «الـ simulation بتحسب إيه ومبتحسبش إيه»** | PD («model مش benchmark») | |
| C8 ✅ | **Validation قبل الـ run:** وصلة غلط، أو component مالوش مخرج، أو Queue من غير Worker. بيتقال قبل ما تشغّل | PD | |

**أرقام تاخد بيها قرار:**

| # | التاسك | Ref |
|---|---|---|
| C9 ✅ | **سبب الفشل على الكارت** بكلام بسيط («مفيش Worker»)، ومعاه الحل | SS، CS |
| C10 ✅ | **قبل وبعد:** تثبّت run وتقارن («+ Cache: latency −60ms، DB −70%، التكلفة +$50») | BS (pinned run)، PD (baseline) |
| C11 ✅ | **Breaking point:** «بيستحمل لحد ×3.4، وأول واحد بيقع الـ App Server» | BS (Can you break it?) |
| C12 ✅ | **تجارب الفشل بنتيجة:** Chaos، و3rd party واقع، وcron burst، وregion واقع، وكذا fault مع بعض وتتلغي. النتيجة: «نجاح وقت الفشل 62%، ورجع؟ آه» | SysSim (composable)، SIP، BS |
| C13 ✅ | ننضّف الـ panel: نشيل «التعقيد» والتكرار، والـ availability تتكتب downtime | إحنا |
| C14 | Hit rates، والـ latency متقسمة على الطريق (gateway ← app ← DB) | إحنا (AWS research) |

**سيستم حقيقي:**

| # | التاسك | Ref |
|---|---|---|
| C15 ✅ | Traffic بيتغير مع الوقت (spike، ramp، يوم كامل، thundering herd) | BS، SS |
| C16 ✅ | Autoscaling (min، max، target، warmup، تكلفة)، بيبني على C3 | SS، AWS |
| C17 ✅ | Retries وtimeouts وretry storm، ومعاهم Rate Limiter وCircuit Breaker | BS، CS، SysSim |
| C18 ✅ | Cache mode (cache-aside / write-through / write-behind) | CS |
| C19 ✅ | Workers على قد الـ backlog | SS (scale على queue depth)، AWS |
| C20 ✅ | Latency بين الـ regions (جدول: us-east ← Europe 80ms ← Asia 180ms) | SDS |

## Track D: Tools (الأداة نفسها)

**موجود دلوقتي:** أكتر من بورد، ونسخ بتتحفظ لوحدها (في Miro دي مدفوعة)، وExport SVG وPNG وPDF (PR #26)، وframes، وnotes، و«رسم بس»، و«رتّب البورد». الـ Export/Import JSON و`core/schema.ts` اتشالوا (commit dbd92e6): المشاركة هتبقى بالـ link أو بالصورة.


**Export وShare:**

| # | التاسك | Ref | إمتى يخلص |
|---|---|---|---|
| D1 ✅ | **Export PNG** (1x و2x، فاتح أو شفاف)، للبورد كلها أو لـ frame واحد | SysSim، SS، Miro (export frame) | شكله نفس الـ SVG |
| D2 ✅ | **Export PDF:** الرسمة نفسها اتعملت (PR #26). فاضل: الـ requirements والأرقام والتقدير معاها، فيبقى design doc جاهز تبعته | Miro | |
| D3 ✅ | **Share link:** البورد في الـ URL fragment، بتفتح read-only ومعاها «اعمل نسخة عندي» | SS (`?arch=`)، BS، PD (fork) | |
| D4 ✅ | **Mermaid:** Import (تلزق flowchart ويتحول components ووصلات) وExport | Miro | round-trip بيرجّع نفس الـ graph |
| D5 ✅ | **Import من draw.io وExcalidraw:** الأشكال تيجي «رسم بس»، وإنت تحوّل اللي عايزه لـ component | Miro | |

**الشغل مش بيضيع:**

| # | التاسك | Ref |
|---|---|---|
| D6 ✅ | الحفظ مايفشلش وإحنا مش واخدين بالنا: لو الـ storage اتملى نقول، والـ tabين ميمسحوش بعض | إحنا |
| D7 | Backup لكل البوردات في ملف واحد، وimport واضح لو الملف بايظ. ملحوظة: الـ JSON اتشال، فده محتاج قرار: نرجّع ملف backup بس، ولا نكتفي بالـ share link | إحنا |
| D8 ✅ | Error boundary: الـ UI يقع، والبورد تفضل موجودة | إحنا |

**الرسم والعرض:**

| # | التاسك | Ref |
|---|---|---|
| D9 ✅ | **Layers:** تخبّي وتظهر (الصورة الكبيرة / التفاصيل / الـ notes / الـ «رسم بس») | Miro |
| D10 ✅ | **Presentation mode:** الـ frames تبقى slides بترتيب، وتعرض بيها تصميمك (مقابلة أو review) | Miro |
| D11 ✅ | **Cloud names:** كل component يتكتب باسمه على AWS أو GCP أو Azure (Load Balancer ← ALB، Queue ← SQS)، والسعر في A4 ييجي منه. اختيار للبورد كلها | Miro (shape packs) |
| D12 ✅ | **Annotations على الـ component:** note مربوطة بكارت وبتتحرك معاه، وتطلع في الـ PDF | Miro (comments)، إحنا |
| D13 ✅ | مود تصميم ومود simulation، والـ minimap (R6) | إحنا |
| D14 ✅ | **Performance:** 150 node و300 وصلة بسلاسة، وbenchmark test | إحنا |
| D15 ✅ | Keyboard وaccessibility، وCtrl+K لكل الأوامر | BS (Ctrl+K)، إحنا |

---

## إحنا بنعمل إيه ومحدش عنده

- **Miro** بيرسم بس، ومفيهوش ولا رقم. إحنا بنرسم ونشغّل في نفس البورد.
- **Breakscale** أدق مننا في الـ simulation، بس مفيهوش estimation، ولا requirements بـ fix، ولا whiteboard حقيقي (frames، notes، versions).
- **إحنا الوحيدين** اللي الحساب على الورق (A) بيطلع بنفس أرقام الـ simulation (C)، لأن الاتنين بيستخدموا نفس الـ capacities.

## نبدأ بأنهي track؟

**اقتراحي: A ← D ← B ← C**

- **A الأول:** نصه متعمل، ومنفصل عن الباقي (`estimate.ts` و`Estimator.tsx`)، فبنقفله بسرعة. A5 بس اللي هيستنى C3، ولحد ما C3 يخلص يشتغل بعدد الكروت.
- **D بعده:** منفصل تماماً، والـ PDF (D2) بيبقى أحسن بعد A.
- **B قبل C:** الـ use cases هي اللي هنختبر بيها الـ simulation (C6).
- **C في الآخر:** أكبر track. وجواه C1–C8 الأول.

## Definition of done (لكل المنتج)

- [ ] مفيش طريقة معروفة تضيّع شغل (D6–D8).
- [ ] كل رقم معاه هدف وسبب والحاجة اللي تغيّرها، وتقدر تشوف جاي منين (A1، C9، C13).
- [ ] الـ invariants والـ golden designs خضرا (C1، C6).
- [ ] تقدر ترسم instances وأنواع traffic من غير ما تتحايل على الأداة (C2، C3).
- [ ] تقدر تطلّع تصميمك وتبعته: PNG، PDF، link (D1–D3).
- [ ] 150 node بسلاسة (D14).
- [ ] الـ e2e بتغطي: رسم، وتشغيل، وحفظ، وexport/import، وshare.
