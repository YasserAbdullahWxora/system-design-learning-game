# خطة: من نتيجة الـ UAT لـ action points

التاريخ: 2026-12-15. المصدر: [uat-interview-comparison.md](uat-interview-comparison.md). الهدف: الـ Playground يبقى واضح وسلس لمستخدم جديد بيشرح تصميم كبير في interview، **قبل** ما ندخل في IaC والـ AI ([deploy-readiness.md](deploy-readiness.md)).

**طريقة الشغل:** كل تاسك PR لوحده، ومعاه e2e (ملف `e2e/specs/uat-*.spec.ts`)، والـ UAT بيتعاد على نفس السيناريو (chat، 16 node) في الآخر عشان نقارن الأرقام.

**قبل أي تاسك:** التقرير من run واحد وtester واحد. ابدأ كل تاسك بـ **تأكيد المشكلة** (خطوة 0) بـ test بيفشل، وبعدين الإصلاح. ده مهم خصوصا في P0.3 و P1.2 (تحت): الكود فيه حاجات من اللي التقرير طلبها.

## P0: بتحرج اليوزر قدام الـ interviewer

| # | التاسك | المشكلة (UAT) | الملف | Done لما |
|---|---|---|---|---|
| P0.1 | **الـ connect ما يضيّعش edge بصمت** | picker جديد بيمسح القديم، والرقم من غير picker بيرجّع select بدون edge. اتفقد 3 edges | [ConnectPicker.tsx](../web/src/features/board/ConnectPicker.tsx)، [BoardController.ts](../web/src/features/board/BoardController.ts) (`connect`) | (أ) الاختيار الأول لو ما اتحسمش بيتحفظ بـ default (الأول المقترح) قبل فتح التاني، مش بيتمسح. (ب) toast قصير «اتوصّل: A ← B». (ج) الأرقام تشتغل والـ picker مفتوح بس. (د) الـ tool يفضل في connect لحد Escape. e2e: 5 توصيلات ورا بعض بسرعة = 5 edges |
| P0.2 | **Auto-layout بـ grid حسب الـ category** | «رتّب البورد» بيرصّ عمود واحد عند 52%. الإضافة نفسها بتحط كروت خارج الشاشة | [layout.ts](../web/src/core/layout.ts) (`tidyLayout`)، `addNode` في BoardController | الكروت غير المتوصلة تتوزع في أعمدة حسب category (edge → compute → data → async) جوه الشاشة الظاهرة. الإضافة بالضغط تحط الكارت جوه الـ viewport. e2e: 16 كارت كلهم داخل حدود البورد والـ zoom ≥ 70% |
| P0.3 | **Presentation: fit على كل frame وعناوين متسقة** | slide مقطوعة، «سلايد 1/2/3» ثم اسم الـ frame، ترتيب غير واضح | [slides.ts](../web/src/features/board/slides.ts) (`viewFor`)، [Presenter.tsx](../web/src/features/playground/Presenter.tsx) | **خطوة 0 أولا:** `viewFor` موجودة، فاتأكد هل المشكلة في الـ padding أو في الـ side panels (estimator/validation) اللي بتصغّر المساحة. العنوان = اسم الـ frame دايما. slide أولى = overview. أثناء العرض الـ panels مخفية. e2e: كل frame داخل الـ viewport بالكامل في كل slide |

## P1: بتبطّأ أو بتلخبط المستخدم الجديد

| # | التاسك | المشكلة | الملف | Done لما |
|---|---|---|---|---|
| P1.1 | **Validation: الفرق بين «مشكلة» و«ملاحظة»** | Cache وCDN بيطلعوا «مالوش مخرج» وهما leaf طبيعي | [validate.ts](../web/src/core/validate.ts) السطور 85-95 (`no-exit`) | CDN مالهوش مخرج = ملاحظة (info) مش warn. Cache من غير DB وراه يفضل تحذير (لأن الـ engine فعلا بيعتبره dead-end: `cache-miss-dead-end`). الرسالة تقول ليه. unit tests |
| P1.2 | **الـ region من قايمة** | حقل نص حر | [Board.tsx](../web/src/features/board/Board.tsx):791 | **تصحيح للتقرير:** فيه `datalist` بـ 3 اقتراحات فعلا، المشكلة إنه يقبل أي نص ومخبّي جوه «متقدم». الحل: `select` من [regions.ts](../web/src/core/regions.ts) + خيار «غير ذلك»، وبره «متقدم». ده كمان أول خطوة لـ deploy schema (region متحقق منه) |
| P1.3 | **الـ estimator أثناء الـ simulation** | بياخد ~40% من العرض والـ zoom بينزل لـ 41% | [SimPanel.tsx](../web/src/features/playground/SimPanel.tsx)، [Playground.tsx](../web/src/features/playground/Playground.tsx) | الـ panel قابل للطي، وتشغيل الـ simulation مايغيّرش الـ zoom بتاع اليوزر. e2e: الـ zoom قبل وبعد التشغيل متساوي |
| P1.4 | **Catalog: كروت ناقصة** | مفيش WebSocket Gateway ولا Push ولا Service عام | [data.ts](../web/src/core/data.ts)، `ADVANCED_BASES`، [cloud.ts](../web/src/core/cloud.ts)، [pricing.ts](../web/src/features/playground/pricing.ts) | **WebSocket Gateway** يتصرف زي gateway لكن بـ connections مفتوحة. **Push Notification** يتصرف زي thirdparty (AWS: SNS/Pinpoint، GCP: FCM، Azure: Notification Hubs). في `CLOUD_NAMES` والتسعير. **Service (custom)** موجود بالفعل كـ «component بتاعك»، فاعمل له اسم أوضح في الـ palette بدل كارت جديد |
| P1.5 | **الـ edges: نقطة خروج لكل edge** | 5 خطوط متراكبة من App Server، labels صغيرة | [Board.tsx](../web/src/features/board/Board.tsx)، `geometry.ts` | الـ edges بتتوزع على جوانب الكارت، والـ labels أكبر في الـ presentation |

## P2: تحسينات صغيرة

| # | التاسك | Done لما |
|---|---|---|
| P2.1 | toast بعد التصدير: «اتنزّل بورد-2.png» (PNG/SVG/PDF) | الـ toast ظاهر وبيطلع اسم الملف |
| P2.2 | الـ frame الجديد يفتح مباشرة في تعديل الاسم، و hint «دبل كليك للتسمية» | الرسم + الكتابة من غير دبل كليك |
| P2.3 | أسهم الـ picker بصيغة واضحة «Worker يبعت لـ Object Storage» بدل `←` في واجهة RTL | |
| P2.4 | triple-click جوه حقل الـ settings مايقفلش الـ panel | e2e |

## اللي لازم نقيسه تاني (ما اتقاسش في الـ UAT)

- **الـ FPS/lag عند 15+ node:** القياس طلع 2 fps لأن الـ pane كان hidden، فمش موثوق. اقيسه في Chrome حقيقي (Performance panel) أو بـ Playwright (`e2e/specs/perf.spec.ts` موجود، وسّعه لـ 16 node + simulation).
- **ملف PNG/SVG/PDF بينزل فعلا** (e2e بيتأكد من الـ download event).
- **Tablet ودark mode** على التصميم الكبير (استخدم skill `ux-verification`).
- **اختبار على مستخدمين حقيقيين:** 3 ناس جداد بدون شرح، نقيس: وقت أول node، وقت أول edge، هل لقوا الـ presentation، وأين وقفوا. الـ agent مش بديل عنهم.

## الترتيب والتقدير

1. **P0.1 → P0.3 → P0.2** (التوصيل الأول لأنه بيفقد شغل اليوزر، والـ presentation لأنه اللحظة اللي الـ interviewer بيبص فيها).
2. P1.1 و P1.2 (صغيرين، والـ region بيخدم الـ deploy schema بعدين).
3. P1.3 و P1.4 و P1.5.
4. P2 مع أي PR قريب.
5. **إعادة الـ UAT** على نفس السيناريو، ومقارنة الأرقام (أهداف: 16 node متوصّل في أقل من 2 دقيقة، 0 edges ضايعة، كل slide fit).

بعد ما P0 يخلص نبدأ في **Deploy schema v3** (الخطوات 1 و2 من [deploy-readiness.md](deploy-readiness.md))، والـ AI بعدها.

## Not in scope هنا

- نسخ ميزات PaperDraw (توصيل بـ drag واحد، Live collaboration، Community designs). التوصيل بـ drag ممكن يبقى تاسك بعد P0.1 لو الـ UAT على مستخدمين حقيقيين قال إن الـ click-click بطيء.
- IaC والـ AI والـ MCP (الخطوات التالية).
