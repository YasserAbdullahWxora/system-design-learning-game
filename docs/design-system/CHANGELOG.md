# Design System changelog

أحدث سطر فوق. كل تعديل في UI بيغيّر token أو component أو pattern لازم يتسجّل هنا **في نفس الـ PR**.

الشكل: `التاريخ | Task | إيه اللي اتغيّر (وإيه كان قبله) | اللي عدّله`

| التاريخ | Task | التغيير | بواسطة |
|---|---|---|---|
| 2026-12-16 | T-099 | الكارت الجديد والـ fit و«رتّب البورد» بيسيبوا مكان للـ bars العايمة فوق الـ dock («قبل ما تشغّل»/«ملاحظة»، الـ legend) بدل ارتفاع الـ dock بس (كان الكارت الـ 15 بيقع تحتهم عند 1440×900)؛ والرقم وأداة التوصيل شغالة من غير picker مابقاش يرجّع لـ select. من غير token أو component جديد (pattern: الـ Board) | Claude + Yasser |
| 2026-12-16 | T-098 | «رتّب البورد» للتصميم المتوصل بقى layered: سلاسل على خط واحد، bands بشكل snake لما التصميم أطول من الشاشة، والأسهم مابتعدّيش فوق الكروت (كان صف أفقي واحد والأسهم فوق بعض)؛ والترتيب بيمسح الـ bend والجانب المتختار للأسهم. من غير token أو component جديد (pattern: الـ Board) | Claude + Yasser |
| 2026-12-16 | T-087 | الدبل/triple-click جوه الـ `.nbar` (مثلًا تحديد رقم النسخ) مابقاش يوصل للبورد فيحط ملاحظة ويقفل الـ bar؛ من غير تغيير في الشكل ولا token | Claude + Yasser |
| 2026-12-16 | T-086 | راس الـ connect picker والـ arrow inspector بقى «Worker يبعت لـ Object Storage» (`.ei-dir` + `.ei-verb` بدل `.ei-arrow` «←»)، والـ toast «اتوصّل: A يبعت لـ B (Protocol)»؛ الأسماء معزولة bidi. نفس الـ tokens، من غير component جديد | Claude + Yasser |
| 2026-12-15 | T-085 | الـ frame الجديد يفتح مباشرة في تعديل الاسم (Escape/فاضي = «Frame N»)، وhint صغير `.srect .rename-hint` «دبل كليك للتسمية» مرة واحدة؛ بنفس الـ tokens (foreground/background/radius) | Claude + Yasser |
| 2026-12-15 | T-084 | الـ toast بعد تصدير PNG/SVG/PDF بقى «اتنزّل <اسم الملف>» (كان «اتحفظت الصورة (PNG)») وتوست الخطأ بيسمّي الملف؛ نفس `.toast.good/.bad`، من غير component أو token جديد | Claude + Yasser |
| 2026-12-15 | T-083 | كلمة السهم `.elab` بقت `.9rem` وخط السهم `2.5` في وضع العرض (`.pg-shell.presenting`)؛ والأسهم الخارجة من كارت واحد بقت لكل واحد نقطة خروج وممر انحناء خاص (من غير component أو token جديد) | Claude + Yasser |
| 2026-12-15 | T-081 | الـ `.pg-run` بقى قابل للطي (`.folded` + زرار `.run-fold`، متذكَّر)، وتشغيل الـ simulation مابقاش يعمل refit للبورد (الـ zoom/pan ثابتين)؛ من غير token جديد | Claude + Yasser |
| 2026-12-15 | T-082 | كارتين جداد في الـ Library: «WebSocket Gateway» (Network) و«Push Notification» (Compute) بأيقونات gateway / plug الموجودة وبنفس `.litem`؛ وزرار الـ custom بقى «Service (component بتاعك)». من غير token أو component جديد | Claude + Yasser |
| 2026-12-15 | T-080 | حقل الـ region في Settings بقى `select` (من `regions.ts` + «غير ذلك» بحقل نص) في `.nb-group` ظاهر بدل ما كان input جوه «متقدم»؛ من غير component أو token جديد | Claude + Yasser |
| 2026-12-15 | T-079 | قايمة الـ validation بقت مستويين: «مشاكل» زي ما كانت، و«ملاحظات» (`.pg-notes`, `.vi.info`) قسم مطوي منفصل داخل `.pg-valid-stack` | Claude + Yasser |
| 2026-12-15 | T-078 | إنشاء الـ design system كمرجع: tokens وcomponents وpatterns من الكود الحالي (من غير أي تغيير في الشكل) | Claude + Yasser |
| 2026-12-15 | T-076 | الـ «رتّب البورد» بقى شبكة حسب الـ category والكروت الجديدة مش بتتكوّم (pattern: الـ Board) | (من تاريخ الـ git) |
| 2026-12-15 | T-073 | الـ card bar: قايمة Settings بشكل iOS (`.nb-group`, `.nb-row`, `.nb-switch`, `.nb-fold`) بدل الحقول المتراصة | (من تاريخ الـ git) |
| 2026-12-15 | T-071 | `ConfirmDialog` in-app بدل `window.confirm`؛ panel المشاكل ينطوي | (من تاريخ الـ git) |
| 2026-12-14 | T-068 | touch targets ≥ 44px (`pointer: coarse`) والـ panels بتاخد دور على التابلت | (من تاريخ الـ git) |

> الأسطر دي قبل T-078 اتعملت من تاريخ الـ git، مش من سجل لحظي.
