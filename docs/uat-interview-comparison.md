# UAT: الـ Playground في interview حقيقي مقابل PaperDraw

> نسخة واحدة، tester واحد، يوم 2026-12-15. الأرقام تقريبية وبتتحسب من الـ timestamps على نفس الجهاز.

## 1. السيناريو والـ method

**Persona:** candidate في system design interview، أول مرة يشوف الأداة، ولازم يشرح تصميم كبير (WhatsApp-like chat) بهدوء قدام interviewer.

**المطلوب:** 15 component أو أكتر (clients، CDN، LB، API gateway، WebSocket gateway، app services، cache، DB + replica، queue + worker، topic، object storage، search، 3rd-party push). بعدها frames/notes (edge / core / async / data)، instances/region على كام كارت، simulation، قراية الـ estimator، presentation، export.

**الـ method:**
- **تطبيقنا:** `localhost:5190/#/playground`، الـ built-in browser بـ viewport 1440x900، بورد جديدة فاضية (البورد القديمة لسه موجودة). كله بالـ mouse/keyboard، والـ JS للقراية بس (مواقع الكروت وعدد الـ edges).
- **المنافس:** PaperDraw (`paperdraw.dev`) في Chrome الحقيقي. مفيش sign-in مطلوب (الزرار "Open simulator" مجرد لينك)، فاستخدمته. ماعملتش account ولا دخلت credentials.

**Caveats (مهم تقراها):**
1. الـ timings بتاعت agent بيشغّل الـ tools، **مش** سرعة إنسان. المقارنة بين الاتنين عادلة، لكن الرقم المطلق أسرع من اللي مستخدم حقيقي هيعمله، وبيستبعد وقت التفكير.
2. الـ Browser pane كان **hidden** وقت الـ simulation، فقياس الـ FPS (طلع 2 fps) **مش موثوق** ومش هستخدمه. ما أقدرش أحكم على الـ lag.
3. على PaperDraw **ما وصلتش لتصميم 15-node متوصّل فعلاً**، يعني الأرقام بتاعتها للـ placement بس، وfeedback الـ simulation شفته على pre-flight check بس (التفاصيل تحت). جزء من الفشل غلطتي: قفلت الـ tool lock بالغلط وأنا في النص، وده بوّظ الكانفاس مرة.
4. الـ PNG export داس ومفيش toast أو ملف ظاهر، فما قدرتش أتأكد إنه اتنزّل. SVG وPDF وShare link ماجرّبتهمش.
5. PaperDraw شغّال بـ AWS catalog (مش generic)، فالـ mapping بتاع الـ components تقريبي: ALB = LB، ECS = app، Lambda = worker/push.

## 2. الأرقام جنب بعض

| المقياس | تطبيقنا (Playground) | PaperDraw |
|---|---|---|
| وقت أول component | ~13 ثانية (شامل فتح بورد جديدة) | ~1 دقيقة (شمل مسح sample board موجودة أول ما تفتح) |
| وقت 15 node متحطين | ~55 ثانية (16 كارت، منهم 14 drag لترتيبهم يدوي) | ~2 دقيقة (13 node، بعد ما اضطريت أعيد البناء مرة) |
| وقت تصميم **متوصّل** 15+ node | ~2 دقيقة و15 ثانية (16 node + 16 edge) | **ماتحققش.** أقصى حاجة: ~4 edges مربوطين من أصل ~14 |
| Clicks لكل node | 1 (click على الـ palette) + 1 drag لو عايز ترتيب | 3 (click في البحث + كتابة + drag) |
| Clicks لكل connection | 2 clicks + 1 pick للـ protocol (3). وساعات من غير pick (2) | 1 drag، **بشرط** تبدأ وتنتهي جوه الـ container وبره الـ icon |
| Errors / dead ends / مفاجآت | 6 (تحت) | 6 (تحت) |
| احتجت help text؟ | لأ للـ placement. أيوه عشان أعرف إن الـ frame اسمه بدبل كليك | أيوه، ماعرفتش سبب "not connected" غير من الـ pre-flight |
| الـ layout عند 15+ | الـ auto-layout بيرصّ كل الكروت في عمود واحد عند 52%، فبقوا صغيرين. بعد ترتيب يدوي: نضيف، من غير overlap بين الكروت | الـ edges بتتداخل وتعدّي من فوق الكروت (spaghetti). الـ drop كان بيحط الكرت في مكان غير اللي سبته فيه |
| التجميع (frames/notes) | frame = drag واحد. الاسم: دبل كليك على عنوان صغير. note = click + دبل كليك | rectangle/text الـ Excalidraw العادية، من غير تجميع حقيقي للكروت |
| الشرح (presentation/export/share) | Presentation مدمج (كل frame = slide)، Export: PNG/SVG/PDF/Mermaid/Share link | مفيش presentation. في القايمة: Export image، Live collaboration، Share، Save to |
| Feedback / validation | مشاكل قبل التشغيل + estimator: success 86%، latency 65ms، p95 140ms، downtime 4 يوم/شهر، 2 SPOF، goals 1/3 | pre-flight بدرجة (F 40/100)، وبيوقف التشغيل لو في error. أخطاء مكتوبة بالتفصيل (تحت) |
| Lag عند 15+ | **غير مقاس** (الـ pane كان hidden) | ما لاحظتش lag في السحب والرسم، لكن مش مقاس |

## 3. اللي حصل في تطبيقنا بالتفصيل

**الـ flow اللي نجح:** بورد جديدة، فيها كارت "المستخدم" و"+" في النص. فتح Components، دوس على الكارت يضيفه. 16 كارت اتضافوا في batch واحد (**Object Storage اتضاف عادي، ماقدرتش أكرر المشكلة القديمة**). بعدين ربط بالـ connect tool، وبعدين 4 frames وnote، instances=4 و region=eu-west على App Server، تشغيل، Presentation، Export.

**الحاجات اللي ناقصة من الـ catalog:** مفيش **WebSocket gateway** ولا **push notification service** (FCM/APNs) ولا generic "service". استخدمت Web Frontend كـ WS gateway (وـ WebSocket كـ protocol على الـ edge، وده كويس)، و3rd-party API كـ push.

### قائمة الـ friction (مترتبة بالأهمية)

| # | الخطورة | فين | المشكلة | الحل المقترح |
|---|---|---|---|---|
| 1 | **عالية** | الإضافة والترتيب | كل الكروت بتتحط في عمودين طويلين. بعضها بيخرج برّه الشاشة (Database، Topic). زرار "رتّب البورد" بيرصّهم في **عمود واحد** عند 52% بدل grid. بتعمل 14 drag يدوي عشان تبقى قابلة للقراية | الـ auto-place يبقى grid بيملى المساحة الظاهرة. الـ auto-layout يقسم بالـ category (edge/core/data/async) مش عمود واحد |
| 2 | **عالية** | الربط (connect) | الـ picker بيظهر بس لو الهدف له أكتر من protocol. لو دوست رقم (1/2) من غير picker مفتوح، الـ tool **بيرجع لـ select من غير رسالة** والـ edge مابيتعملش. وكمان: لو فتحت picker جديد قبل ما تختار في القديم، **القديم بيتمسح بصمت** (Worker→Object Storage ضاع كده). فقدت 3 edges بالطريقة دي | كل edge يعمل toast صغير "اتوصّل ✓". الـ picker القديم يفضل ظاهر أو يطلب تأكيد قبل الإلغاء. الاختصارات الرقمية تشتغل بس والـ picker مفتوح. الـ tool يفضل في وضع connect (زي lock) |
| 3 | **عالية** | الـ Presentation | الـ slide مش بتعمل fit على الـ frame: slide 2 كانت بتعرض Edge وCore وجزء من Data عند 75% بحجم مقطوع. slide 1 بتعرض البورد كلها بـ 57%. التسمية مش متسقة: "سلايد 1/2/3" وبعدين "Async" (اسم الـ frame). مش واضح الترتيب | كل slide تعمل fit على الـ frame بتاعها بالظبط. العنوان = اسم الـ frame دايماً. ترتيب الـ slides يظهر ويتغيّر بالسحب. أول slide = overview |
| 4 | **متوسطة** | الـ validation | "Cache مالوش مخرج" و"CDN مالوش مخرج" بتظهر كـ **مشاكل**، مع إن cache وCDN ممكن يكونوا leaf عادي. اتحل بعد ما وصلت CDN بـ Object Storage، لكن الـ Cache فضل بتحذير طول الوقت وهو غلط تصميمياً مش مشكلة | الـ cache/CDN مايتحسبوش dead-end. أو يبقى التحذير "ملاحظة" مش "مشكلة" |
| 5 | **متوسطة** | الـ settings والـ region | الـ region حقل **نص حر** (placeholder "—") من غير قايمة (us-east/eu-west). موجود جوه "متقدم"، وبره حدود الـ panel المرئي. الـ panel كمان اتقفل لما كبّرت الـ triple-click على حقل الـ instances (ساعات) | region = dropdown. اعرضه بره "متقدم". الـ panel يتجاهل الـ triple-click جواه |
| 6 | **متوسطة** | الـ frames | العنوان صغير جداً عند 52% وكليك واحد مابيفتحه، لازم **دبل كليك** (من غير أي hint). بعد ما بتكتب لازم Enter | hint "دبل كليك للتسمية" أول مرة. الـ frame الجديد يفتح مباشرة في وضع تعديل الاسم |
| 7 | **متوسطة** | وقت الـ simulation | لما تشغّل، الـ estimator panel بياخد ~40% من عرض الشاشة (على اليسار) والـ zoom بينزل لـ 41% تلقائياً، فالكروت بتبقى صغيرة جداً. الـ pre-flight panel (مشاكل) بيغطي أسفل البورد | الـ estimator يبقى قابل للطي أو overlay. ماينزّلش الـ zoom تلقائياً، أو يحتفظ بـ fit للجزء الظاهر |
| 8 | **متوسطة** | الـ edges | عدة edges بتطلع من نفس النقطة على App Server (5 خطوط متراكبة) والـ edge labels صغيرة جداً (HTTPS / Replication). الـ replica edge متقطّع ومش واضح | نقطة خروج لكل edge، أو bundling واضح. labels أكبر في الـ presentation |
| 9 | **منخفضة** | الـ Export | الـ PNG: مفيش أي feedback ظاهر بعد الضغط (ولا toast ولا اسم ملف). ماقدرتش أتأكد إنه نزل | toast "اتنزّل بورد-2.png" |
| 10 | **منخفضة** | الـ Arabic/RTL | الـ picker بيكتب الاتجاه "Object Storage ← Worker" (السهم بيشاور يمين لشمال)، فممكن يتفهم عكسي لمتحدث إنجليزي. الـ labels الصغيرة على الـ edges (HTTP API) بتتعرض LTR وسط واجهة RTL، وده مقبول | سهم/نص أوضح ("Worker يبعت لـ Object Storage") |
| 11 | **منخفضة** | الـ catalog | مفيش WebSocket gateway ولا push notification ولا generic service | أضف "WebSocket Gateway" و"Push Notification" و"Service (custom)" |

## 4. اللي حصل في PaperDraw

- **كويس:** مفيش sign-in. بحث في catalog ضخم (AWS). **توصيل بـ drag واحد**. pre-flight check ذكي: كتب لي خطأ مفصّل مثلاً "Invalid connect on Application Load Balancer → API Gateway REST API: aws apigateway.restapi cannot receive a network_route connection" وعلّم التصميم بـ **F 40/100** وما سمحش بالتشغيل. كمان سرعة (speed) وtraffic وchaos مضمّنين في شريط التشغيل، وفي "Challenges" و"Community designs".
- **المشاكل:**
  1. كل node عبارة عن **عنصرين منفصلين** (المربع + الأيقونة). لو سحبت الأيقونة أو المربع، التاني **بيتفضل ورا**. فقدت node كده وشفت أيقونة لوحدها.
  2. الـ arrows **ما بتتوصلش** لو بدأت أو خلصت على الأيقونة (وده المكان الطبيعي للضغط). الـ pre-flight قال "15 components are not connected" وأنا شايف الأسهم متوصلة. لازم تصوّب على المربع بره الأيقونة.
  3. الـ drop مابيحطش الكرت تحت الماوس بالظبط (فرق ملحوظ)، والبحث بيحتاج ثانية قبل ما الـ drag ياخد النتيجة الصح. لو سحبت بسرعة بيحط الكرت اللي قبله.
  4. اللوحة اليسرى (style panel) بتغطي أي node على الشمال أول ما تختاره.
  5. مفيش presentation mode، فالشرح بيتم بالـ zoom/pan.
  6. الـ simulation كله خلف الـ pre-flight، فما قدرتش أوصل لأرقام الـ simulation الفعلية.

## 5. مين أحسن في إيه

**PaperDraw أحسن في:**
- توصيل بـ drag واحد (لما ينجح).
- catalog كبير وواقعي (AWS) وبحث.
- validation على نوع الـ connection بتشرح ليه الربط غلط (تقنياً أدق من تطبيقنا).
- chaos/speed/traffic جاهزة تحت.
- Live collaboration وCommunity designs وChallenges.

**تطبيقنا أحسن في:**
- **Presentation mode مدمج** (frame = slide) والـ simulation بتفضل شغالة جواه. المنافس معندوش.
- سرعة الإضافة: click واحد لكل node، من غير بحث ولا drag.
- اللغة: واجهة عربي واضحة، ووصف لكل component قبل ما تضيفه (ومعاه cap وسعر).
- الـ protocol picker (HTTPS/WebSocket/gRPC/Webhook) بيعلّم الـ interviewer إنت اخترت إيه وليه.
- estimator مفيد في الـ interview: success%، latency/p95، downtime/شهر، SPOF بالاسم، goals، queue vs workers، قبل/بعد.
- الـ node كيان واحد (مش مربع وأيقونة)، فمفيش حاجة بتتفصل لما تسحب.
- الـ frames بتتجمّع حقيقي (المحتويات "owns").
- Export متنوع (PNG/SVG/PDF design doc/Mermaid/Share link).
- حفظ تلقائي وبوردات متعددة.

## 6. الـ Verdict

**هل الـ Playground كفاية النهارده لشرح تصميم كبير في interview؟ تقريباً، بشروط.** المسار الأساسي اشتغل: 16 node و17 edge في حوالي 3 دقايق، وعندنا presentation وestimator ما عندوش المنافس. لكن في 3 حاجات هتحرج الـ candidate قدام الـ interviewer: الترتيب التلقائي بيطلّع عمود واحد، توصيل ممكن يضيع بصمت، والـ presentation مابتعملش fit على الـ frame. مع المنافس لا ينفع أصلاً: معندوش presentation، والتوصيل بيفشل بدون ما تحس.

**أول 5 حاجات تتصلح (بالترتيب):**
1. **Presentation:** fit على كل frame، عناوين متسقة، ترتيب واضح (friction 3).
2. **Connect tool:** toast لكل edge، الـ picker ماينمسحش بصمت، الاختصارات الرقمية بس وهو مفتوح، الـ tool يفضل في connect (friction 2).
3. **Auto-place وauto-layout:** grid حسب الـ category بدل أعمدة وعمود واحد (friction 1).
4. **Validation:** cache وCDN مايتحسبوش dead-end، والتحذيرات تتفرق بين "مشكلة" و"ملاحظة" (friction 4).
5. **الـ simulation layout:** estimator قابل للطي، ماينزّلش الـ zoom تلقائياً، وـ region dropdown + كروت WebSocket Gateway وPush (friction 5 و7 و11).

## 7. اللي ما قدرتش أعمله أو أتأكد منه

- الـ FPS/lag عند 15+ node (الـ pane كان hidden).
- هل ملف الـ PNG اتنزّل فعلاً، وSVG/PDF/Share link/Mermaid ماجرّبتهمش.
- أرقام simulation فعلية من PaperDraw (الـ pre-flight منعني).
- أسباب مشكلة Object Storage القديمة: في الـ run ده اتضاف عادي. فرضية بس: في الـ run القديم الكليك وقع على الـ hint panel اللي بيظهر أسفل الـ drawer فوق آخر الـ items قبل ما تعمل scroll.
- لم أختبر على tablet ولا dark mode.
- تبويب PaperDraw لسه مفتوح في Chrome (طلب تأكيد "leave site" بسبب تغييرات مش محفوظة). اقفله بإيدك لو عايز.
- بورد الاختبار في تطبيقنا اسمها "بورد 2 2" (والبورد القديمة "بورد 2" ماتلمستش).
