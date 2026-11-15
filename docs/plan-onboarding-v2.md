# خطة Onboarding v2 — درس 1 موجّه + Workspace تدريجي + دروس أساسيات كثيفة

> حالة الوثيقة: **تخطيط فقط**. لا يوجد تنفيذ. مبنية على قراءة `js/app.js`, `js/lessons.js`, `js/lessons-data.js`, `js/build.js`, `js/playground.js`, `js/board.js`, `js/data.js`, `js/engine.js`, `css/styles.css` (الـ working tree الحالي، فيه تعديلات غير مـcommitted).
> اللغة: الواجهة عربي مصري RTL. الوثيقة نفسها بالعربي مع مصطلحات تقنية إنجليزي.

---

## 0. الوضع الحالي (اللي بنبني عليه)

| الجزء | الواقع في الكود |
|---|---|
| Profiles | `SD.PROFILES = {student, dev, free}` + `SD.profile = {level, chosen}` في `localStorage['sd:profile']` (`app.js:18-26`). الـ wizard (`SD.wizard`) بيظهر أول مرة. |
| Test Mode | `SD.dev` (`?dev` أو `sd:mode=test`): كل حاجة مفتوحة، `completeLesson/saveLevel` مش بتسجل. |
| Lock logic | `SD.lessonOpen(i)`, `SD.levelOpen(i)`, `SD.compUnlocked(t)`, `SD.nextLesson()` في `app.js:36-51`. المكوّن بيتفتح بـ `COMP[t].unlock === lessonId` (`data.js`). |
| المنهج | `SD.GROUPS` = basics / journey / arch. الـ basics = `basics, dns, osi, container` (كلها `quick:true`، 3 خطوات: problem/solution/quiz). journey = `mvp, lb(+extra SPOF), cache, cdn, replication, queue, sharding`. arch = `cqrs, cap, micro`. |
| الدرس | `SD.views.lesson` في `lessons.js:428`. الخطوات `KEYS = problem, solution, [practice], [extra], [tradeoff], quiz`. الـ widgets في `CUSTOM = {cap, micro, flow, dns, osi, container}`. `mountPractice` فيه board حقيقي + tray + `steps` تتفحص live عبر `SD.practiceCtx`. |
| Build | `SD.views.workspace` في `build.js:47`. الـ HTML كله ثابت (`col-metrics` / `col-board` / `col-pal`)، الـ palette بيعرض **كل** `SD.PALETTE` والمقفول `.locked`. المستويات: `mvp, lb, cache, cdn, scale, upload` (`data.js SD.LEVELS`) — لاحظ: **مفيش level لـ Replication/Sharding/CQRS**. |
| الـ Tour | `startTour()` في `build.js:230`: 6 steps (`#storyBox, #goalsPanel, #metsPanel, #palPanel, #boardWrap, #run`)، **بتتخطى `#budgetCard`** (bug مطلوب إصلاحه). الـ spotlight = `.tour-block/.tour-spot/.tour-card` (`styles.css:537+`) وفيه `box-shadow: 0 0 0 9999px` + easing بـ rAF. مفتاح الحالة `sd:tour:v1`. |
| Admin | `#adm` dropdown في `app.js:108`: wizard / tour / مسح التقدم / مسح الكل. |
| Playground | `playground.js`: كل الـ components مفتوحة، سلايدر حمل، تكلفة شهرية حقيقية تقريبية (`REAL`). **ما فيهاش** goals ولا budget ولا مقياس وقت. |
| Focus / Pan | `SD.makeFocus(ws, btn)` + hand tool في `Board` (`btools`) — مستخدمين في Build و Playground. |
| Engine | `SD.evaluate` بيرجّع `complexity = real.length*4 + edges*1.5` (حد أقصى 100) و`cost = Σ COMP.cost` و`goals` / `warnings` / `spof`. **مفيش مفهوم "وقت بناء".** |

---

## 1. التصميم

### 1.1 المبادئ (مرجعها في §6)
1. **ميكانيكا واحدة في كل مرة**، تتعلّم معزولة وبعدين تتركّب مع اللي قبلها.
2. **Just-in-time hints**: التلميح يظهر عند لحظة الاستخدام، مش في شرح طويل قبله.
3. **Summary first, details on demand**: الشاشة تبدأ بشريط حالة مختصر، والتفاصيل ورا زرار واضح — **وأي حاجة مخفية لازم تفضل قابلة للاكتشاف** (badge "NEW"، زرار "؟" ، سطر "مقفول").
4. المتطلبات قبل التصميم، والكلام الغامض يتحول لأرقام (p95 latency، 99.9% availability).
5. الترتيب الكلي يتبع Alex Xu "Scale from Zero to Millions".

### 1.2 Lesson 1 — «الصورة الكبيرة» (`id: 'bigpicture'`) — موجّه على صفحة فاضية

**هوية الدرس**: بديل `basics` الحالي (ملخص الأساسيات). `group: 'basics'`, `guided: true`, `profile: student فقط`. ترتيبه الأول (`SD.LESSONS[0]`). الـ id القديم `basics` بيتعمله **migration** (§2: `SD.progress.done.basics → bigpicture`).

**ملاحظة معمارية**: الدرس ده **مش** بيستخدم `mountPractice` الحالي (board صغير جوه كارت)، لأن الطلب "صفحة فاضية بتمتلئ". هنبني **`SD.guide`** (محرك guided-steps) ويشتغل على **صفحة Build-shell كاملة** (نفس layout الـ workspace لكن في وضع `lesson1`: كل البانلز مخفية والـ board فاضي). يعني الدرس 1 = route جديد `#/lesson/bigpicture` بيرندر `SD.views.guidedLesson` (يعيد استخدام `SD.Board`, `SD.paletteDrag`, `SD.evaluate`) — مش جزء من `SD.views.lesson` العادي.

**الأجزاء (acts) — كل act = مجموعة steps**، والـ robot بيتكلم في `.tour-card`-like bubble، والـ spotlight بيستخدم نفس محرك الـ tour (بعد إعادة استخراجه، §2):

| Act | المحتوى | تفاعل على الصفحة |
|---|---|---|
| **1. ليه System Design؟** (شاشة نص + robot، بدون board) | "تبني موقع حجز لـ 100 مستخدم... وبعدين 100,000. نفس الكود هيستحمل؟ System Design = قرارات إزاي أجزاء النظام تتكلم مع بعض عشان يفضل شغال، سريع، ورخيص." سؤال مصغّر (poll: "إيه اللي يقع أول لما المستخدمين يزيدوا؟" — تمهيد، من غير تقييم). | زرار "يلا نبدأ" |
| **2. الصفحة فاضية → الـ baseline** | الـ board يظهر **فاضي تماماً** (لا palette، لا panels). ملحوظة "ده المسار اللي كل طلب بيمشيه: Client → API Server → Database". | (a) المستخدم (Client) يظهر لوحده على الـ board (pop animation). (b) أول palette item **API Server** بس يظهر في الـ tray؛ spotlight + سهم عليه + "اسحبه هنا" (spotlight تاني على منطقة الـ drop = حواف الـ board). الخطوة تكتمل لما `X.n('app') >= 1`. (c) spotlight على نقطة التوصيل (الدايرة الزرقا) على الـ Client: "دوس هنا واسحب لحد السيرفر". تكتمل بـ `X.link('client','app')`. (d) نفس الشيء للـ Database ثم `link('app','db')`. (e) زرار Run يظهر: "ابعت أول طلب" → المحاكاة الحالية (`board.run`) تشتغل بنجاح. |
| **3. المتطلبات** | بانل **Goals** يظهر (slide-in + NEW) وبيعرض 3 goals: "المستخدم يقدر يحجز (Functional)"، "الموقع يرد في أقل من 300ms p95 (Non-functional)"، "متاح 99.9% (Non-functional)". شرح: Functional = *إيه* بيعمل، Non-functional = *إزاي* (سرعة، توفر، أمان). "الأرقام بتحوّل الكلام الغامض ('سريع') لحاجة تتقاس". **المكان**: "الـ Playground/Build هم المكان اللي بتشوف فيه المتطلبات دي". | spotlight على بانل Goals. الـ goals تتحدّث live من `SD.evaluate`. |
| **4. كل حاجة ليها تمن (Cost)** | بانل الميزانية يظهر (`#budgetCard` الموجود). "كل component بيكلف، والعميل معاه $X". ضيف component زيادة (مثلاً `cache` واحد "للتجربة" يظهر مؤقتاً في الـ tray) وشوف العداد يزيد. | spotlight على `#budgetCard` + `.pitem small` ($). |
| **5. مفيش إجابة صح دايماً: Trade-offs** | شاشة تفاعلية صغيرة (slider "ضيف سيرفر"): كل ما تزوّد سيرفر → سعة↑، تكلفة↑، تعقيد↑، وقت بناء↑. المقاييس (Speed / Performance / Complexity / Cost) تتحرك قدامه. Constraint = الميزانية (حد). "أحسن تصميم = اللي يحقق الـ constraints بأقل تضحية". | demo مبني على `mountDemo`-style لكن بـ metric bars. |
| **6. الوقت كمان قيد ومقياس** | يظهر مقياس **"وقت البناء"** جنب الميزانية (§1.4). "التعقيد الأعلى = وقت تنفيذ أطول. لو الـ deadline أسبوعين، مش هتبني Kafka." | spotlight على chip الوقت. |
| **7. Quiz** (3-4 أسئلة) + **ختام** | الختام: robot يلخّص الـ baseline، CTA أساسي **"جرّب في Build: مهمة MVP"** (§1.6). | — |

**قواعد التنفيذ الخاصة بـ guided-lesson**
- **State machine** صريحة: `steps[] = {id, sel|selFn, mood, title, text, arrow?: 'top|bottom|start|end', gate: (ctx)=>bool | 'next', onEnter(ctx), onExit(ctx)}`. `gate` function = بتتفحص بعد كل `board.onChange` (نفس فكرة `P.steps[].test(X)` في `practiceCtx`)، فالتقدم تلقائي لما يعمل الفعل المطلوب. `'next'` = زرار "التالي".
- **السهم**: عنصر `.guide-arrow` (SVG) بيتحط جنب `.tour-spot` ويشاور على `sel`. للـ drag: سهم متحرك من الـ tray item لوسط الـ board (animation `dashoffset`).
- **الـ tour block**: `.tour-block` الحالي (`inset:0; z-index:140`) بيمنع كل الكليكات. في الدرس الموجّه لازم **spotlight لا يمنع التفاعل مع العنصر المضيء نفسه** (drag/click). الحل: `pointer-events:none` على `.tour-spot` موجود فعلاً؛ نغيّر `.tour-block` ليبقى 4 مستطيلات حوالين الـ spot (أو `clip-path`) بدل overlay كامل. **ده تغيير في محرك الـ tour مشترك** (task T2).
- **لو ما فهمش**: nudge بعد 8 ثواني بدون تقدم (يعيد استخدام `addNudge`، لكن نسخة عامة في `SD.guide`).
- **الخروج في النص = إعادة من الأول**: مفيش persistence لحالة الخطوات. الـ route `#/lesson/bigpicture` بيبدأ دايماً من act 1. فقط `SD.progress.done.bigpicture` بيتسجل عند الختام. لو الـ view destroyed (`destroy()`) قبل الختام → مفيش حاجة تتحفظ (ما نكتبش `localStorage` لـ step index). نضيف تحذير خفيف عند الضغط على "المسار" في النص ("لو خرجت هتبدأ الدرس من الأول") بـ confirm.
- **الـ board state**: board الدرس 1 **مش** بيشارك `sd:graph:*`. graph مؤقت في الذاكرة فقط.
- **Test Mode / dev / free**: الدرس 1 يفضل متاح من المسار (للمراجعة) لكن مش بيتفرض. لـ `dev`: ما بيظهرش في `nextLesson()` (زي basics الحالية).

### 1.3 دروس الأساسيات الكثيفة

بدل 4 دروس `quick` (basics/dns/osi/container) → **3 دروس**، كلها `quick:false` (يعني فيها tradeoff step) ومعاها `practice` أو widget غني:

| # | id | العنوان | المحتوى |
|---|---|---|---|
| 1 | `bigpicture` | الصورة الكبيرة | الدرس الموجّه (§1.2). **يحل محل** `basics`. |
| 2 | `journey` | **رحلة الطلب** | دمج `dns` + `osi`: من لحظة ما تكتب `example.com` لحد ما ترد الصفحة. |
| 3 | `container` | Containers | يفضل لكن يتكثّف (§1.3.2). |

**1.3.1 «رحلة الطلب» (`id: 'journey'`)** — يحذف `dns` و `osi` كدروس مستقلة.
- widget جديد `custom: 'journey'` = **stepper أفقي بمراحل** (يبني على `mountStepper` الحالي): ① المتصفح يسأل DNS (Resolver → Root → TLD → Authoritative، مع cache/TTL) ② TCP handshake + TLS (مصطلحات: port 443) ③ الطلب يمر على الـ Network (IP, routers) ④ يوصل لـ API Server (HTTP) ⑤ الرد يرجع. كل مرحلة بتعرض "إيه اللي بيحصل + أي طبقة (Layer) في **OSI Model**".
- **OSI يظهر كمصطلح فقط**: panel جانبي قابل للفتح بعنوان "مصطلح: OSI Model" جوه المرحلة 3 (يعيد استخدام `mountOsi` المضغوط بدل ما يكون الدرس كله). مفيش اسم "OSI" في العنوان أو الـ `sub` أو الـ unlock card.
- بيحافظ على اللي مفيد: سيناريو "زيارة تانية" (DNS cache)، مقارنة TCP/UDP، Layer 4 vs 7 (تمهيد للـ Load Balancer).
- `practice` جديد خفيف: "رتّب الرحلة" (drag لترتيب 5 خطوات) أو "اكتب اللي بيحصل لو الـ TTL اتغير" — خيار الـ ordering أبسط ومستقل عن الـ board.
- quiz موحّد (≥5 أسئلة من أسئلة dns+osi الحاليين + أسئلة جديدة عن الرحلة).
- ينقل `lessons-data.js` entries: `dns` (سطر 40-49) و `osi` (50-60) → تتحذف، محتواهم (النص + الـ quiz) يتدمج.

**1.3.2 Containers (مكثّف)** — يحافظ على `mountContainer`، ويضيف: `tradeoff` موجود لكن `quick:false` فيفعّل الـ step. `practice`: "شغّل 3 containers من نفس الـ image واقتل واحد" (تحقق: عدد containers حية ≥ 2 والنجاح ≥ 97%). نقطة "الـ Container بلا state" تتشرح بمثال (يفقد ملف مرفوع). عدد أسئلة quiz 4.

> **`unlocks` & `group` في الـ UI**: `GROUPS.basics.sub` = "ابدأ من هنا: الأساسيات اللي بتبني عليها كل حاجة" (مش "اختياري" للـ student). تفضل `optional` للـ dev/free.

### 1.4 مقياس الوقت (Time to Build)

**قرار**: مقياس *مفهومي* مش دقيق، بوحدة **أيام-مهندس** (person-days)، يتحسب في `engine.js`:

```
buildDays = Σ COMP[type].days  +  edges × 0.25  +  complexityPenalty
COMP.days (اقتراح): client 0, app 3, db 3, lb 2, cache 2, cdn 1, replica 3, queue 3, worker 3, storage 1
complexityPenalty = max(0, complexity − 30) × 0.1
```
- `evaluate` يرجّع `buildDays` + `level.deadlineDays` (اختياري) → goal جديد اختياري `{id:'time', label:'يخلص في X يوم'}`.
- العرض: chip جنب `#bbud` في board-bar و كارت جنب ميزانية العميل: `⏱ 9 يوم / 14`. نفس لون/منطق الميزانية (`ok/warn/bad`).
- مستوى MVP: `deadlineDays: 10`. باقي المستويات تتحدد لاحقاً (قيم بدئية في §2/data.js).
- Playground: يظهر `buildDays` كـ row واحد في "التحليل" (بدون deadline).
- **دقة الأرقام تفاصيل tuning لا قرار تصميم** (open question Q7).

### 1.5 Progressive Workspace

**كيان جديد**: `SD.UI_PIECES` في `data.js` (أو ملف جديد `js/progress-ui.js`) — جدول بيربط الدرس → قطع الـ UI والـ components:

```js
SD.UNLOCKS = [
  // lessonId       uiPieces (data-piece)                        components
  { lesson:'bigpicture', pieces:['goals','budget','time','run','hint'],  comps:[] },            // أساس
  { lesson:'mvp',        pieces:[],                                       comps:['app','db'] },
  { lesson:'lb',         pieces:['spof','warnings','peak'],               comps:['lb'] },        // SPOF مدموج
  { lesson:'cache',      pieces:['latency','bottleneck'],                 comps:['cache'] },
  { lesson:'cdn',        pieces:['geo'],                                  comps:['cdn'] },
  { lesson:'replication',pieces:['chaos'],                                comps:['replica'] },
  { lesson:'queue',      pieces:[],                                       comps:['queue','worker','storage'] }, // + sharding: shards
];
```
- ملاحظة: `app` و `db` حالياً `unlock:null` (متاحين دايماً). في الخطة الجديدة بيتفتحوا بدرس MVP (للـ student فقط؛ dev/free/Test مفتوح كله). **تغيير في `data.js`**: `COMP.app.unlock='mvp'`, `COMP.db.unlock='mvp'`. لكن درس `bigpicture` نفسه بيستخدمهم في الـ guided board (استثناء صريح: الـ guided board بيمرر `allow:['app','db']`).
- **Sharding + shards**: مفيش component `shard` الآن. اختيار: نضيف `SD.COMP.shard` (open question Q8) أو نترك Sharding درس مفاهيمي من غير component جديد (الوضع الحالي، `unlocks:[]`). **الافتراض في الخطة: نترك كما هو** (مفيش component جديد) ونوثّق في Q8.

**آلية الإخفاء** (`build.js`): كل بانل/عنصر قابل للإخفاء بياخد `data-piece="goals|budget|time|spof|warnings|peak|latency|bottleneck|geo|chaos|metrics|hints"`. دالة `SD.pieceOpen(name)` = `SD.dev || lvl==='free' || lvl==='dev' || done(lesson that unlocks it)`. الـ `update()` بيرندر الجزء بس لو `pieceOpen`. القطع المقفولة:
- **Components**: مجموعة المقفول تنهار في سطر واحد تحت الـ palette: `🔒 +5 components بتتفتح بدروس: LB, Cache…` (click → يفتح قايمة قصيرة بكل مقفول + زرار الدرس المفتوح له، يعيد استخدام `showTip` / `#gl`). بدل ما كل المقفول يتعرض `.pitem.locked`.
- **Panels**: ما بتتحطش في الـ DOM (مش `display:none`) عشان تقلل الازدحام وتحسّن الـ a11y.
- **NEW badge**: `SD.progress.seenUnlock = {pieceId:true}` (جديد في `sd:progress`). أول مرة قطعة تتفتح وما اتشافتش → badge "NEW" + `startMiniTour(piece)` (spotlight واحد، 1-2 steps) عند أول دخول Build بعدها. بعد انتهاء المهمة/التور تتعلّم `seen`.

**Declutter dashboard** (ترتيب `col-metrics` الجديد):
1. **Summary bar** (دايماً ظاهر، فوق الـ board أو أول `col-metrics`): `الأهداف x/y` · `$cost/$budget` · `⏱ days/deadline` · زرار **Run**. (نفس عناصر `#gprog`, `#bbud`, + time chip، وبتتجمع في `.status-bar`.)
2. **Details toggle**: زرار واضح "التفاصيل ▾" (`aria-expanded`) يفتح: المقاييس (`#metsPanel`)، الـ warnings، التلميحات. الحالة الافتراضية: مقفول للـ student في الـ 2 levels الأولى، مفتوح للباقي (preference في `localStorage['sd:ui:details']`).
3. **أعلى تحذير فقط**: في الـ summary: `⚠ <أعلى sev warning>` + "(+3)" يفتح الباقي في التفاصيل. الترتيب `bad > warn > info`.
4. **Components المقفولة** في سطر واحد (فوق).
5. "السيناريو" `.story-mini` يتحول لـ `details` تحت summary بدل بانل.

### 1.6 صرامة الـ student (Strictness)

- بعد ختام درس له mission (MVP، LB، Cache، CDN، Replication/scale، Queue/upload): الـ CTA الأساسي في شاشة الختام = **"جرّب في Build: <title المستوى>"** (الحالي بالفعل بيحسب `lv` لكن CTA ثانوي، والدرس التالي هو الأساسي؛ نعكس الأولوية للـ student فقط).
- **Gating**: `SD.lessonOpen(i)` للـ student: الدرس `i` يفتح لو `done[i-1]` **و** (الدرس `i-1` ما عندوش mission أو mission `i-1` اتحقق ≥ نجمة، أو `skipAfterFails`). تعريف mapping `LESSON_MISSION = { mvp:'mvp', lb:'lb', cache:'cache', cdn:'cdn', replication:'scale', queue:'upload' }` (جدول واحد في `data.js`).
- **Skip escape**: `SD.progress.fails[levelId]` (عداد Runs اللي فشلت — بيتزود في `build.js result()` عند `!m.goalsMet`، حالياً `failedRuns` متغير محلي). عند `fails >= 2` يظهر في مودال النتيجة: "تخطي المهمة ومتابعة الدرس التالي" → `SD.progress.skipped[levelId]=true`. **عدد المحاولات = Q1**.
- مش بيتحجب عن صفحة المسار: الدرس التالي يتعرض `locked` مع سطر سبب: "اخلّص مهمة MVP في Build الأول" + زرار "روح للمهمة" (بدل toast "خلص الدرس اللي قبله" الحالي).
- `dev` / `free` / Test Mode: لا gating ولا CTA إجباري، كل القطع مفتوحة (`pieceOpen` → true).

### 1.7 "أنا عايز أستكشف" + إعادة التوجيه

- **زرار "أنا عايز أستكشف"** (student فقط): في صفحة المسار (`profile-bar`) وفي الـ Home. يفتح كل شيء → عملياً **يحوّل الـ profile لـ `free`** مع flag `explore:true` (يتيح Switch back). `SD.profile = {level:'free', chosen:true, explore:true, from:'student'}`. زرار "ارجع للمسار الموجّه" يرجع للـ student دون مسح التقدم.
- **"أعد التوجيه"**: زرار دايم في الـ header (جنب XP) أو في كل صفحة (`?` أيقونة + نص "أعد التوجيه"). السلوك حسب الصفحة: في Build → يعيد الـ tour الكامل (بالـ budget) + mini-tours للقطع المفتوحة؛ في Learn → يفتح الدرس 1 من الأول؛ في Playground → tour للـ playground (جديد، 4 steps). خارج كده → الـ wizard.
- **"اشرح تاني" لكل قطعة**: زرار `?` صغير (`.help-dot`) في header كل `data-piece` panel وعلى كل `.pitem` (جنب info). click → `SD.guide.explain(pieceId)` يعرض spotlight + step واحد من `SD.PIECE_HELP[pieceId] = {title,text,mood}` (محتوى الشرح نفسه المستخدم في الـ mini-tour، مصدر واحد).
- **Admin `#adm`** يتوسع: `wizard`، `tour` (Build كامل)، **`reset-l1`** (يمسح `done.bigpicture` ويفتح الدرس 1)، **`reset-unlocks`** (يمسح `seenUnlock` ويعيد NEW badges)، `show-all-pieces` toggle للـ debug (غير الـ Test Mode)، `progress`، `all`.

---

## 2. تغيير الملفات (file-by-file)

> **المهم**: الخطة بتفصل التغييرات لـ **ملفات جديدة** قدر الإمكان عشان نقلل conflicts بين sessions متوازية.

### ملفات جديدة
| الملف | الغرض |
|---|---|
| `js/guide.js` | **`SD.guide`**: محرك steps/spotlight/arrow/nudge العام (استخراج من `startTour` في `build.js:230-309`). API: `SD.guide.run(steps, opts)` ⇒ `{end(silent), next(), goto(i)}`; `SD.guide.explain(pieceId)`; `SD.guide.arrowTo(sel)`. بيدعم `gate` functions و `interactive: true` (spotlight لا يمنع الـ pointer). |
| `js/guided-lesson.js` | `SD.views.guidedLesson` لدرس `bigpicture` (route `#/lesson/bigpicture` يتوجّه هنا في `parse()`). يحتوي الـ acts وـ steps. |
| `js/progressive.js` | `SD.UNLOCKS`, `SD.pieceOpen`, `SD.PIECE_HELP`, `SD.markSeen`, `SD.LESSON_MISSION`، + `SD.applyPieces(root)` لتطبيق الإخفاء/NEW badge. (ممكن يتدمج في `data.js` لو الحجم صغير؛ الأفضل ملف مستقل.) |
| `docs/plan-onboarding-v2.md` | الوثيقة دي. |

### `index.html`
- إضافة `<script>`: `js/guide.js` (بعد `board.js`)، `js/progressive.js` (بعد `data.js`)، `js/guided-lesson.js` (بعد `lessons.js`). **الترتيب مهم** (`app.js` آخر واحد).

### `js/app.js`
- `parse()`: route `lesson/bigpicture` → `view:'guidedLesson'`.
- `SD.lessonOpen` / `SD.nextLesson` / `SD.compUnlocked`: تعديل gating (§1.6) + `SD.pieceOpen`.
- `SD.progress` يتوسع: `{done, stars, xp, seenUnlock:{}, fails:{}, skipped:{}}` + migration `basics→bigpicture` عند التحميل (لو `done.basics` ممكن نعتبر `bigpicture` مخلص؛ ونمسح `dns/osi` من `done` لأن الدروس اتشالت، مع نقل الـ xp كما هو).
- الـ header: زرار "أعد التوجيه" + (اختياري) زرار "أنا عايز أستكشف".
- `#adm` menu: items جديدة (`reset-l1`, `reset-unlocks`).
- `SD.PROFILES`: نص `student.note`. + `SD.setExplore(on)`.
- `SD.wizard`: بعد اختيار `student` → `SD.go('lesson/bigpicture')` بدل `learn`.
- Home: نص `track.learn` يتغير ("الأساسيات (الصورة الكبيرة، رحلة الطلب، Containers)").

### `js/lessons-data.js`
- **حذف** `dns` و `osi` (سطر 40-60). **استبدال** `basics` بـ `bigpicture` (`custom:'guided'`، `guided:true`، quiz جديد). **إضافة** `journey` (محتوى مدموج). **تكثيف** `container` (`quick:false`, practice, tradeoff موجود).
- `SD.GROUPS.basics.sub` + `optional` يبقى بس لغير student.
- إضافة `mission` field أو استخدام `SD.LESSON_MISSION`.
- مراجعة Replication/Queue/Sharding لو استخدموا ids محذوفة (لا يوجد — فقط `unlocks`).

### `js/lessons.js`
- `CUSTOM`: شيل `dns, osi`، أضف `journey`، واستخدم `mountOsi` كـ sub-widget جوه الرحلة.
- `KEYS`: معاملة `L.guided` → ما يرندرش (الـ route بيروح للـ guided view).
- `done()` (الختام): reorder CTAs للـ student (Build أولاً)، رسالة "الدرس التالي بيتفتح بعد المهمة"، تمرير `NEW` info.
- `SD.views.learn`: عرض سبب القفل + زرار "روح للمهمة"، زرار "أنا عايز أستكشف"، عرض بادج Mission ✓.
- `mountPractice`: بدون تغيير جوهري (فقط قبول `P.allow` اختياري).

### `js/build.js`
- استخراج `startTour` → `SD.guide` + steps جديدة تشمل **`#budgetCard`** (بعد `#goalsPanel`) و `#timeChip` و `.status-bar`. الـ steps ديناميكية: بتتبنى من `SD.pieceOpen` (مش بتشرح حاجة مقفولة).
- إعادة هيكلة الـ HTML (سطر 65-82): `.status-bar` (summary)، `data-piece` على كل بانل، `details` toggle، قسم components مقفولة في سطر واحد.
- `update()`: تشغيل `buildDays` + top warning + إخفاء الأجزاء المقفولة.
- `budget()` + time card + chip.
- `result()`: عدّاد `SD.progress.fails`, زرار "تخطي المهمة" عند ≥N، CTA "الدرس التالي" (يرجع لـ learn).
- mini-tours + NEW badges عند أول دخول بعد unlock.
- `#tour` button يتحول لـ "أعد التوجيه" (نفس الـ id `tour` للتوافق مع Admin).
- Admin `data-a="tour"` يمسح `sd:tour:v2` (مفتاح جديد؛ القديم `v1` يتجاهل).

### `js/playground.js`
- إضافة chip `buildDays` row في التحليل، `data-piece` + زرار "اشرح تاني" على البانلز، tour مصغّر (4 steps: الحمل، الـ board، الـ components، التكلفة) + "أعد التوجيه". **بدون** قفل (Playground مفتوح دائماً)، لكن الـ student يشوف NEW tour أول مرة.
- (اختياري) يعرض قسم المتطلبات: "Functional/Non-functional" كـ legend بسيط — يخدم act 3 في الدرس 1 ("المكان اللي بتلاقي فيه المتطلبات").

### `js/board.js`
- `Board` opts جديد: `allowTypes` (لتقييد الـ tray في الـ guided)، `onNodeAdded`.
- `Board.highlightConnector(nodeId)` (لـ spotlight على نقطة التوصيل — حالياً مفيش API ليه؛ نحتاج selector ثابت زي `.node[data-id] .handle`، **يتحقق من الـ DOM الحقيقي** في T2).
- لا تغيير في pan/`makeFocus`.

### `js/data.js`
- `COMP.*.days`، `COMP.app/db.unlock='mvp'`، `LEVEL.deadlineDays`، goal time، mapping `LESSON_MISSION` (أو في progressive.js).

### `js/engine.js`
- `evaluate()` يضيف `buildDays` (+`timeOk` لو level.deadlineDays). `practiceCtx` يعرّض `X.ev.buildDays`.

### `css/styles.css`
- `.status-bar`, `.details-toggle`, `.piece-new` (badge)، `.help-dot`, `.guide-arrow`, `.guide-spot.interactive` (spot لا يمنع)، `.locked-line` (سطر المقفول)، `.time-chip`، responsive للـ summary على <1000px، وضع `.ws.lesson1` (كل الأعمدة مخفية ما عدا board + tray). **التحقق من RTL + `.ws` direction ltr trick** (`styles.css:277-278`: الـ grid بيتعمل `direction: ltr` والأولاد rtl).

---

## 3. تقسيم المهام (Tasks) + الاعتماديات + التوازي

```
T1 ─────────────┐
(data/engine/    ├─► T3 (Progressive Workspace in Build) ─┐
 progress model) │                                        ├─► T7 (Strictness+CTAs+Explore) ─► T8 (QA/Polish)
T2 ─────────────┤                                         │
(SD.guide engine)├─► T4 (Lesson 1 guided) ───────────────┤
                 │                                        │
T5 (Basics content: journey+container)  ── مستقل ─────────┤
T6 (Playground + Admin/header + re-guide) ── بعد T2 ──────┘
```

| Task | الوصف | يعتمد على | ملفات رئيسية | موازي مع |
|---|---|---|---|---|
| **T1 — Data model** | `COMP.days`, `buildDays` في engine, `SD.UNLOCKS/pieceOpen/PIECE_HELP`, `progress` migration (`fails/skipped/seenUnlock`، `basics→bigpicture`)، mapping `LESSON_MISSION`، `lessonOpen` الجديد (مع gate المهمة). **بدون UI.** | — | `data.js`, `engine.js`, `app.js` (progress/gating فقط), `progressive.js` | T2, T5 |
| **T2 — Guide engine** | استخراج الـ tour من `build.js` إلى `js/guide.js`: `run/explain/arrowTo`، دعم `gate`/interactive spot (4-rect بدل overlay كامل)، arrow، nudge عام، reduced-motion. تعديل CSS. **يتحقق من الـ build tour القديم لسه شغال** (regression) بعد الاستخراج. | — | `guide.js`, `build.js` (استدعاء فقط)، `styles.css`, `board.js` (connector selector) | T1, T5 |
| **T3 — Progressive Build UI** | HTML الجديد لـ workspace، `data-piece`، summary bar، details toggle، top-warning، locked-line، NEW badges + mini-tours، time chip/card، إصلاح tour budget. | T1 + T2 | `build.js`, `styles.css`, `progressive.js` | T4, T5, T6 |
| **T4 — Lesson 1 guided** | `guided-lesson.js`: acts 1–7، الـ board الفاضي، الـ gates، restart-on-exit، quiz، ختام. محتوى عربي كامل. | T2 (+T1 للـ buildDays و progress) | `guided-lesson.js`, `lessons-data.js` (إدخال `bigpicture`), `app.js` (route), `index.html` | T3, T5, T6 |
| **T5 — Basics content** | دمج DNS+OSI → `journey` widget + practice + quiz، تكثيف `container`، حذف `dns/osi`، تحديث نصوص Home/GROUPS. **محتوى نقي، مستقل.** | — (migration من T1 للـ ids فقط) | `lessons-data.js`, `lessons.js` (`CUSTOM`, widgets), `app.js` (نصوص) | الكل |
| **T6 — Re-guide + Admin + Playground** | زرار "أعد التوجيه"، `explain` buttons، Admin items، tour للـ Playground، `buildDays` row. | T2 (+T1 للـ admin reset) | `app.js` (header/admin), `playground.js`, `styles.css` | T3, T4, T5 |
| **T7 — Strictness + CTAs + Explore** | CTA reorder في ختام الدرس، عرض سبب القفل في Learn، mission badge، skip-after-N في `result()`، زرار "استكشف" + back. | T1 + T3 + T4 (+T5 للـ ids) | `lessons.js`, `build.js`, `app.js` | — |
| **T8 — QA & polish** | اختبار كل profile (student/dev/free/Test Mode)، RTL، mobile <1000px، مسح localStorage ونسخ قديمة (migration)، a11y (focus، `aria-expanded`، reduced-motion)، تحقق المحتوى العربي. | الكل | — | — |

**تقسيم مقترح لـ sessions متوازية** (كل واحدة تلمس ملفات مختلفة قدر الإمكان):
- **Session A (Foundation)**: T1 ثم T2 بالتتابع في نفس الـ session (أو T1 و T2 في session منفصلتين؛ تتعارضوا فقط في `app.js` / `build.js` الصغيرة). *يخلص أولاً.*
- **Session B (Content)**: T5 — يشتغل **من اليوم الأول** بالتوازي مع A (ملفات `lessons-data.js` + `lessons.js` widgets فقط؛ يتجنب `app.js` ماعدا نصوص صغيرة تتأجل لـ T7).
- بعد A: **Session C (Guided lesson)**: T4. **Session D (Build UI)**: T3. **Session E**: T6. التلاتة بالتوازي (ملفات مختلفة: `guided-lesson.js` / `build.js` / `playground.js`+header). نقطة اصطدام: `styles.css` و `app.js` → قاعدة: كل session تضيف CSS في **block مفصول بتعليق** (`/* ===== T3 ===== */`) ومحدش يعدّل سطور موجودة غير سطوره.
- **Session F**: T7 ثم T8 بعد دمج الباقي.
- *ملحوظة*: لو التنفيذ في نفس الـ checkout بدون worktrees → سلسلة. الأفضل `use_worktree:true` لـ C/D/E.

**ترتيب الدمج المقترح**: T1 → T2 → (T5 | T3 | T4 | T6) → T7 → T8. نقطة checkpoint بعد T3: Build شغّال بالـ UI التدريجي حتى بدون الدرس الموجّه.

---

## 4.0 القرارات المعتمدة (الخيار الموصى به لكل سؤال، بتاريخ 2026-11-15)

> المالك طلب اعتماد الخيار الموصى به في كل الأسئلة مؤقتاً. أي سؤال تحت يتعامل معاه كمحسوم بالقرار ده لحد ما يتغير.

| # | القرار |
|---|---|
| 1 | التخطي بعد **2** Run فاشل، يفتح الدرس التالي فقط من غير XP أو نجوم. |
| 2 | `bigpicture` يتعلّم مخلص لو `basics` كان مخلص. `journey` يظهر "جديد" ولا يحجب حاجة. |
| 3 | `app` و`db` يتقفلوا قبل MVP للـ student، والدرس 1 بيمرر استثناء. |
| 4 | "استكشف" = تحويل مؤقت لـ `free` (flag `explore`) مع زرار رجوع، من غير مسح تقدم. |
| 5 | redirect صامت من `#/lesson/dns` و`#/lesson/osi` لـ `journey`. |
| 6 | الأسماء: «الصورة الكبيرة» (`bigpicture`) و«رحلة الطلب» (`journey`). |
| 7 | وقت البناء بأيام-مهندس، goal في MVP فقط، مش داخل النجوم. |
| 8 | Sharding يفضل مفاهيمي، مفيش `COMP.shard` دلوقتي (خارج الـ scope). |
| 9 | مهمة Replication = مستوى `scale` الموجود. |
| 10 | Playground مفتوح للـ student من أول يوم. |
| 11 | الخروج من الدرس 1 في النص: confirm خفيف "هتبدأ من الأول". |
| 12 | بانل الأهداف يتسمى "المتطلبات" مع tag (F / NF) لكل هدف. |
| 13 | النصوص بنفس voice guide، والمالك يراجعها في T8. |

## 4. أسئلة مفتوحة (محتاجة قرار من المالك) — محسومة بالجدول فوق

1. **Skip escape**: بعد كام Run فاشل يظهر "تخطي المهمة"؟ المقترح: **2 فاشل** (زي ما اتقال). وهل التخطي يمنح نجمة/XP ولا بس يفتح الدرس التالي؟ (المقترح: يفتح فقط، من غير XP).
2. **الـ migration لتقدم قديم**: مستخدم عنده `done.basics/dns/osi` — نعتبر `bigpicture` و`journey` مخلصين تلقائياً (المقترح لـ `bigpicture`: أيوه لو `basics` مخلص؛ لـ `journey`: لا، لأن المحتوى جديد → يظهر "جديد" ولا يحجب شيء)؟
3. **هل `app` و `db` يتقفلوا فعلاً قبل MVP لـ student؟** ولا نسيبهم مفتوحين للأبد (الوضع الحالي) ونقفل بس لوحة المقاييس/الـ UI؟ المقترح: نقفلهم (بيدعم "مفيش حاجة تظهر من غير شرح")، والـ guided lesson بيمرر استثناء.
4. **"أنا عايز أستكشف"** = تحويل الـ profile لـ `free` دايماً؟ ولا مجرد "فتح كل شيء" مع الإبقاء على الـ student progress/XP وإمكانية الرجوع؟ المقترح: تحويل مؤقت (flag `explore`) يتشال بزرار.
5. **حذف DNS/OSI كدروس منفصلة**: هل نحافظ على روابط/`done` القديمة (redirect `#/lesson/dns` → `#/lesson/journey`)؟ المقترح: نعم، redirect صامت في `parse()`.
6. **اسم الدرس 1 و 2**: «الصورة الكبيرة» و«رحلة الطلب» — موافق؟ (عشان نثبت الـ ids `bigpicture`/`journey`).
7. **مقياس الوقت**: وحدة (أيام-مهندس) والأرقام الابتدائية في §1.4 كافية، ولا عايز sprint/أسابيع؟ وهل **كل** مستوى لازم له deadline ولا MVP بس يبدأ بيه؟ وهل الـ time يدخل في حساب النجوم؟ (المقترح: يظهر وبيدخل goal في MVP فقط، ومش في النجوم).
8. **Sharding "shards"**: الخطة الأصلية قالت "queue/sharding: queue, worker, storage, shards". حالياً مفيش `COMP.shard` ومفيش level لـ sharding. نضيف component + level جديد (شغل كبير في engine/analyze) ولا نسيب Sharding مفاهيمي في Learn بس؟ المقترح: **لاحقاً، خارج الـ scope دلوقتي**.
9. **Replication** مفيش level خاص بيها (replica بيستخدم في `scale`). نضيف mission خاصة بـ Replication ولا `scale` هي الـ mission؟ (الجدول المقترح بيستخدم `scale`.)
10. **Playground للـ student**: يفضل مفتوح من أول يوم (المقترح) ولا نقفله لحد درس 1؟
11. **الخروج في نص الدرس 1**: confirm "هتبدأ من الأول" ولا reset صامت؟ (المقترح: confirm خفيف.)
12. **جزء "المتطلبات" (act 3)**: نعرض قايمة functional/non-functional كـ UI حقيقي ثابت في Build/Playground (بانل "المتطلبات") ولا بس تُشرح في الدرس وتفضل الأهداف الحالية كما هي؟ المقترح: بانل الأهداف الحالية يتسمّى "المتطلبات" مع tag (F/NF) لكل goal.
13. **Arabic copy review**: النصوص الجديدة بتتكتب بنفس الـ voice guide (Yehia Tech)؟ مين يراجعها؟

---

## 5. مخاطر + ملاحظات تنفيذ

- **أكبر مخاطرة تقنية**: spotlight تفاعلي (يسمح بـ drag تحت الـ overlay). `.tour-block` الحالي بياخد الكليكات؛ لازم إعادة تصميم قبل أي حاجة في T4.
- **الـ Board connector**: الـ link بيبدأ بـ `beginLink` من عنصر (مش موثّق selector ثابت). لازم نقرأ render الـ node في `board.js:215` ونحدد selector قبل ما نكتب خطوة "دوس هنا للتوصيل".
- **`SD.save()` بيعيد رسم الـ header كل مرة** → `fails/seen` updates لازم ما تكسرش الـ tour الشغال (الـ header مش جزء من الـ spotlight لكن بيتعمله re-render).
- **اختلاف الـ 3 مسارات للتعامل مع `app/db` unlock** يتأكد من `levelOpen`/`LEVELS[0].requires=[]` (MVP level محتاج app/db مفتوحين، والـ student بيوصله بعد درس MVP فقط → ممتاز، متسق).
- **RTL**: كل أسهم الـ guide لازم تتقلب (`dir=rtl`)، والـ `.ws` عنده `direction:ltr` → السهم بيتحسب بالـ `getBoundingClientRect` مش بـ logical properties.
- **Test Mode**: كل `SD.pieceOpen` تـ true، الـ guided lesson يشتغل لكن ما يسجلش (`completeLesson` بالفعل بيعمل كده).
- **Performance**: `SD.evaluate` بيعمل `analyze` لكل node (SPOF) — إضافة `buildDays` رخيصة، لا مشكلة.
- **اختبار**: مفيش test suite في المشروع (vanilla). كل task تحتاج checklist يدوي في الـ PR. المقترح T8 يضيف `docs/qa-onboarding-v2.md` بقايمة سيناريوهات (profile × device × ‏RTL).

---

## 6. المراجع (Research)

- **تصميم Tutorials في الألعاب** — ميكانيكا واحدة في كل مرة، تتعلّم معزولة ثم تُركّب، و hints لحظة الحاجة: wayline.io (مقالات Game UX/Tutorial design).
- **Dashboards / Progressive disclosure** — الملخص أولاً والتفاصيل عند الطلب، وما يتخبّى لازم يفضل قابل للاكتشاف: UXmatters (Progressive disclosure)، UX Collective (progressive disclosure).
- **تعليم الـ Requirements** — Functional vs Non-functional، تحويل الكلمات الغامضة لأرقام (p95 latency، 99.9% availability)، المتطلبات قبل التصميم: systemdesignhandbook.com.
- **ترتيب المنهج** — Alex Xu، *System Design Interview* (Vol. 1) فصل "Scale from Zero to Millions": single server → DB → LB → replication → cache → CDN → stateless → data centers → message queue → sharding.
- (لم يتم بحث إضافي؛ المصادر أعلاه من brief المالك. لو احتجنا نسخة محقّقة من الاقتباسات نعملها في T8.)

---

## 7. ما الذي تمسّه الخطة / تستبدله من الموجود

| الموجود | مصيره |
|---|---|
| Admin dropdown (`#adm`) | **يتوسع** (reset-l1, reset-unlocks). |
| Test Mode (`SD.dev`) | **يفضل كما هو**؛ يُضاف لـ `pieceOpen`/gating. |
| First-run wizard (`SD.wizard`) | **يتعدل**: بعد student → الدرس 1. وبيتعاد استخدامه كـ fallback لـ "أعد التوجيه". |
| `SD.PROFILES` | يفضل؛ `free` يُستخدم كآلية "استكشف". |
| المنهج 3 groups + `L.extra` للـ SPOF | **يفضل**؛ `basics` group محتواه يتغير (3 دروس). |
| Playground | **يتوسع** (time row + tour + explain)، لكن يفضل مفتوح بالكامل. |
| Focus mode (`SD.makeFocus`) | **يفضل**؛ نتأكد إن الـ summary bar و `details` شغالين في وضع `.max`. |
| Pan / hand tool | **يفضل**؛ الـ guided lesson يحتاجه محدود (board فاضي) — ممكن نخفي `btools` في act 2. |
| `startTour()` في build.js | **يُستبدل** بـ `SD.guide` + steps ديناميكية (مع إصلاح `#budgetCard`). |
| `mountPractice` + tray | **يفضل** لباقي الدروس؛ الدرس 1 لا يستخدمه. |
| `quick:true` lessons (dns/osi/basics) | **يُحذفوا/يُدمجوا**. |


---

## تحديث (2026-11-15): ترتيب المنهج الجديد

قرارات المالك بعد تجربة v2:
- **Containers** مبقتش في الأساسيات: بقت أول جزء في درس Load Balancer (خطوة `containers` بتمرين: شغّل containers واقتل واحد).
- **Cache قبل Load Balancer، وCDN بعد Cache.** مستويات Cache وCDN في Build اتظبطت لسيرفر واحد من غير LB (الأرقام اتجربت بـ node على الـ engine).
- **الدروس مرتبة حسب المتطلب والحل (pattern)**، وبتتقسم حسب مستوى الـ wizard:
  - student: مسار واحد مرتب: MVP ← Cache ← CDN ← Containers + LB ← Replication ← Queue ← Sharding.
  - dev / free: مسارات حسب مكان الحل (الداتابيز، السيرفر، الحافة والشبكة، الـ Async) وكلها مفتوحة.
- كل درس عنده `need` (المتطلب) و`track`، و`SD.pathGroups(level)` بيبني صفحة المسار.
