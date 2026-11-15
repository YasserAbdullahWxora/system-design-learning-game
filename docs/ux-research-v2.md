# بحث UX لـ Version 2

مكمّل لـ `plan-onboarding-v2.md` و`idea-work-simulation.md`. المصادر في الآخر، ومعظمها مدونات ممارسين وشركات (مش أبحاث محكّمة)، فاعتبر الأرقام قواعد تقريبية.

## 1. الجولات الموجّهة (spotlight / coachmark)
- **الخطوة = فكرة واحدة + تحكم واحد.** النص الكتير مش بيتقرأ. ← كل خطوة في الدرس 1 جملتين على الأكتر وزرار أو فعل واحد.
- **Interactive أحسن من عرض بس.** الـ walkthrough اللي بيطلب من المستخدم يعمل الفعل أنجح من tour بيضغط "التالي" بس. ← الدرس 1 كله gate على فعل (اسحب، وصّل)، مش زرار "التالي".
- **الخروج سهل ومرئي.** ممنوع زرار تخطي مستخفي أو tour مايتقفلش في النص. ← "تخطي" و"إغلاق" واضحين في كل خطوة. في الدرس 1 الخروج مسموح لكن بتنبيه إنه هيبدأ من الأول (قرارنا).
- **متتكررش بعد ما اتشافت أو اتقفلت.** ← مفاتيح `seen` لكل tour/NEW، مع زرار "أعد التوجيه" يدوي.
- **الإرشاد يتحرك مع الواجهة.** لو عنصر اتنقل أو اتسمّى تاني، الـ coachmark يتبعه. ← الخطوات بتختار العنصر بـ `data-piece` مش بمكان ثابت، والـ tour بيتبني ديناميكي من القطع المفتوحة بس (ده كمان بيحل bug `#budgetCard`).
- **لو الميزة محتاجة spotlight عشان تتفهم، ده عرض لمشكلة affordance.** ← نصلح الشكل (تسمية، أيقونة، حالة فاضية بتوضّح) وبعدين نضيف الإرشاد. الإرشاد ما يغطيش على تصميم ضعيف.
- **متستخدمش coachmarks للحاجة البديهية** (بتبان استعباط). ← مفيش خطوة للـ zoom أو pan في الـ tour الأساسي.

## 2. تعليم بالفعل (tutorial في الألعاب)
- **ميكانيكا واحدة، تتقن، وبعدين اللي بعدها.** والتدريب في مكان آمن ومتكرر. ← الدرس 1 بيعلّم الـ baseline لوحده قبل أي قيد (cost/time).
- **اخلّي اللاعب يعمل مش يقرا.** ← "اسحب API Server" بدل شرح كيف تسحب.
- **الفشل المبكر لازم يكون هيّن.** مفيش عقاب بيخلي اللاعب يشوف إن اللعبة مش تستاهل. ← في الدرس 1 مفيش نجوم ولا خصم، والـ Run الفاشل بيشرح السبب. وحد "تخطي بعد محاولتين" في الباقي.
- **البيئة تعلّم، مش النص بس.** ← الصفحة الفاضية اللي بتمتلئ واحدة واحدة هي نفسها الشرح، والسهم والـ pop animation بيوجّهوا العين.
- (البحث ما غطّاش الـ empty state نفسها. تصميمنا هنا اجتهاد، لازم يتجرّب مع مستخدمين حقيقيين.)

## 3. سيميوليشن الشغل (الشخصية + المراجعة)
- **ابدأ من القرار اللي عايز اللاعب يقدر ياخده، مش من القصة.** السيناريو هو قرار بقصة كفاية تخليه حقيقي. ← مهمة Search Bar = قرارات: نخزّن فين، index ولا query مباشر، cache ولا لأ.
- **نطاق أول نسخة صغير**: مشكلة واقعية واحدة، 2-3 نقاط قرار، 2-3 اختيارات لكل واحدة، 3-4 نهايات. ← الـ pilot كده بالظبط، ومفيش أكتر من ~10 نقاط قرار في أي مهمة.
- **Cutscenes**: الأجزاء مش الأساسية في الحوار تتعرض كمشهد من غير اختيار، والاختيارات بس عند اللي يخدم الهدف التعليمي. ← كلام الشخصية في البداية والنهاية مشهد، والأسئلة هي نقط القرار.
- **متقولش صح/غلط بس.** القرارات الأولى تأثر على النتيجة بعدها. ← "ماسألتش عن الكتابة" مش بتخصم بس، دي بتظهر لاحقاً كمشكلة في الحمل (المتطلب المخفي بيطلع في الـ Run).

## 4. الـ dashboard (summary first)
- من الخطة الأصلية: ملخص الحالة فوق، التفاصيل ورا toggle، وأي حاجة مخفية لازم تبقى قابلة للاكتشاف (badge NEW، سطر "مقفول"، زرار "؟").
- ← Summary bar (الأهداف / الميزانية / الوقت / Run) + تحذير واحد + "التفاصيل ▾".

## 5. RTL والعربي
- **اللي بيتعمله mirror**: الأسهم والأيقونات اللي بتدل على اتجاه، وتسلسل الخطوات، وشرايط التقدم (بتتملي من اليمين لليسار)، والحركة المرتبطة بالزمن (الأمام = شمال).
- **اللي مايتعملوش mirror**: أيقونات مش اتجاهية (كاميرا)، علامة الصح، أيقونات play/pause، الأرقام والرسومات والـ charts، والأرقام والتعبيرات الرياضية.
- **← قرارنا للـ board**: رسمة System Design (Client → Server → DB) **تفضل LTR** زي ما هي (`.ws {direction: ltr}`)، لأنها graph مش نص، والمصطلحات الإنجليزي (API Server, Cache) بتتقرا شمال لليمين. النص حواليها RTL.
- **← السهم والـ spotlight** بيتحسبوا من `getBoundingClientRect` مش logical properties، وسهم "اسحب هنا" لازم يشاور صح في الاتجاهين. نتأكد في الـ QA.
- **← progress bars وسهم "التالي"** في الواجهة RTL: بيتقلبوا (الموجود حالياً بيعمل كده، نراجع الجديد).
- tooltips: البحث ما اداناش قاعدة صريحة. بنحط الـ tooltip/كارت الشرح بعيد عن الحافة ويتمحور على العنصر، ونراجع RTL يدوياً.

## 6. قرارات UX تتضاف لخطة v2
1. كل خطوة guided: فكرة واحدة، ≤ جملتين، تحكم واحد، وزرار تخطي واضح.
2. الخطوات بـ gate على فعل، وبدون عقاب في الدرس 1.
3. الـ tours ديناميكية بـ `data-piece`، و`seen` لكل واحدة.
4. نصلح affordance (تسمية، أيقونة، حالة فاضية) **قبل** ما نعتمد على spotlight.
5. مهمة الشغل: 3-4 أسئلة قرار، المتطلب المخفي بيظهر كنتيجة في الـ Run مش خصم فقط.
6. الـ board LTR والباقي RTL، ومراجعة اتجاه السهم والـ progress في الـ QA.
7. اختبار مع 2-3 مستخدمين حقيقيين على الدرس 1 قبل ما نعتبره خلص (البحث ما قدّمش إجابة على الصفحة الفاضية).

## المصادر
- [Appcues: product tours & walkthroughs](https://www.appcues.com/blog/product-tours-walkthroughs-ultimate-guide)
- [Amplitude: compelling product tours](https://www.amplitude.com/blog/create-compelling-product-tours)
- [Userpilot: walkthrough vs product tour](https://userpilot.com/blog/interactive-walkthrough-vs-product-tour)
- [Chameleon: tours pattern](https://chameleon.io/patterns/tours)
- [Wayline: tutorials as onboarding level design](https://www.wayline.io/blog/tutorials-as-onboarding-level-design)
- [Wayline: tutorials as UX](https://www.wayline.io/blog/tutorials-as-ux-onboarding-roadmap)
- [GDevelop: text-based game tutorials don't work](https://gdevelop.io/blog/improve-game-tutorials)
- [eLearning Industry: branching scenarios, start with the decision](https://elearningindustry.com/how-to-design-better-branching-scenarios-start-with-the-decision)
- [Christy Tucker: cutscenes in branching scenarios](https://www.christytuckerlearning.com/cutscenes-in-branching-scenarios/)
- [iSpring: scenario-based training](https://www.ispringsolutions.com/blog/branching-scenarios/amp)
- [Material Design: bidirectionality](https://m2.material.io/go/design-bidirectionality)
- [Mozilla: RTL guidelines](https://firefox-source-docs.mozilla.org/_sources/code-quality/coding-style/rtl_guidelines.rst.txt)
- [Wikimedia Codex: bidirectionality](https://doc.wikimedia.org/codex/v2.3.2/style-guide/bidirectionality.html)
