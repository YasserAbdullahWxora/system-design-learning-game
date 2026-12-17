# Patterns

## Layout الـ Playground («Canvas first»)

- الـ `.pg-shell` ثابت تحت الـ header الجديد (`top: var(--hdr)` = 44px؛ الـ legacy كان 60px و`web/src/app/header.css` بيعمل override)؛ full screen بيخليه `top: 0` وz 150.
- **الـ board هو الصفحة.** كل حاجة تانية panel عايم (`.fl`) فوقه: rail على اليمين، library جنب الـ rail، simulation panel على الشمال، file bar فوق في النص، dock تحت.
- panel واحد بس يتفتح من الـ drawers مع بعض على التابلت («الـ panels بتاخد دور»).
- الـ simulation panel بيظهر **وقت التشغيل بس**؛ البورد فاضي من غير ضوضاء ([plan-metrics-decisions](../plan-metrics-decisions.md)).
- الـ simulation panel قابل للطي لـ header بس (`.pg-run.folded`, زرار `.run-fold`)، والحالة بتتحفظ (`sdg.simPanelFolded`). ظهوره أو اختفاؤه أو طيّه **مايحرّكش الـ zoom/pan** بتاع المستخدم ([T-081](../engineering/version-1/T-081-simulation-keeps-the-zoom/spec.md)).
- الـ design mode بيخبّي الـ scoreboard والـ dock؛ simulation mode بيرجّعهم.

## الـ RTL

- الصفحة RTL؛ الـ panels `direction: rtl`.
- أي حاجة LTR بطبيعتها (بروتوكول، رقم، اسم إنجليزي، kbd) ليها `direction: ltr` أو `unicode-bidi: isolate/plaintext` (`.latin`, `.num`).
- استخدم `inset-inline-*` و`margin-inline-*` و`text-align: start`، مش `left/right`، إلا لو الـ layout على الـ board نفسه (إحداثيات مطلقة).
- الأسماء الطويلة: `unicode-bidi: plaintext` عشان القطع يبقى من آخر الاسم.
- **الاتجاه بالكلام مش بسهم** (T-086): «Worker يبعت لـ Object Storage» (`EDGE_SENDS` / `edgeSentence` في `core/edges.ts`) بدل `←`/`→` اللي بيتقري عكسي حسب القارئ. الأسماء جوه `<bdi>` في الـ JSX، وفي النص العادي (toast) جوه FSI…PDI.

## Responsive و touch

| العرض | السلوك |
|---|---|
| ≥ 1280 | كل الأزرار بنصها |
| ≤ 1280 | أزرار الـ Advanced أيقونة بس (الـ `title` بيشرح) |
| ≤ 1000 | العمودين يبقوا عمود؛ الـ off-column يختفي |
| ≤ 900 | file bar أصغر (`max-width: 140px`) |
| ≤ 760 / 600 | الـ game shell بيتحوّل للموبايل؛ `.pg-run` بيضيق |
| `pointer: coarse` | كل هدف ≥ **44px** (rail 52px، toolbox 46px) |

الحد الأدنى المدعوم للـ Playground: tablet كبير (1024×768) وصغير. **تحقق منها بـ [ux-verification](../../.claude/skills/ux-verification/SKILL.md)** قبل ما تقول خلصت.

## الـ Board

- Zoom: Ctrl+wheel / pinch. Pan: wheel عادي في الـ Playground، hand tool، Space.
- مفيش handles مرسومة للـ resize؛ المؤشر بيتغيّر عند الحافة.
- لما الـ hover على كارت أو سهم: باقي الكلمات والأسهم `opacity .2` (`.focus`).
- «رتّب البورد»: الكروت بتنزلق `.35s` والأسهم بتبهت لحد ما تستقر (`.tidying`). التصميم المتوصل بيترتب layers من الـ user (كل سلسلة على خط واحد، والسهم اللي بيعدّي layers بياخد صف فاضي ومايعدّيش فوق كارت)، ولو أطول من الشاشة بيلف على bands بشكل snake (التاني من اليمين للشمال) والسهم بين band وband بيلف حوالين آخرها (T-098). الأسهم بترجع نضيفة (من غير bend ولا جانب متختار). الكروت اللي مالهاش أسهم شبكة حسب الـ category، والكروت الجديدة مش بتتكوّم ولا بتخرج من الشاشة.
- الكارت الجديد (بالـ click من الـ library) والـ fit و«رتّب البورد» مابيحطوش كارت تحت أي panel عايم: تحت = الـ dock **ومعاه** اللي عايم فوقه (`.pg-valid-stack` «قبل ما تشغّل»/«ملاحظة»، والـ traffic legend)، فوق = الـ bars، والجنب = الـ tools والـ rail (T-099).
- الـ shortcuts: الحروف (V/H/C/R/T/E) والأرقام 1–6 بتغيّر الأداة؛ **وأداة التوصيل شغالة الأرقام بتاعة الـ connect picker بس**: من غير picker مفتوح الرقم مايعملش حاجة والأداة تفضل connect (T-074، T-099).
- الأسهم: مستقيمة بزوايا قايمة مدوّرة؛ النوع بالـ stroke (متصل/dashed/dotted) مش بالكلمة.
- الـ minimap والـ layers (الصورة الكبيرة، التفاصيل، الملاحظات، «رسم بس») في الـ view bar.

## الـ feedback

| الموقف | الأداة |
|---|---|
| تأكيد سريع («اتحفظ») | نص أخضر في الـ file bar، flash `.9s` |
| معلومة عابرة | toast |
| مشكلة لازم تفضل (فشل حفظ) | banner |
| حذف أو فقد شغل | `ConfirmDialog` (in-app) |
| خطأ في الـ simulation | سبب على الكارت بالأحمر + الحل |
| validation قبل التشغيل | مستويين: «مشاكل» (error/warn، مفتوحة وبتتعدّ) و«ملاحظات» (info، قسم منفصل مطوي ومش بيتعدّ ومش بيمنع التشغيل). الاتنين قايمة فوق زرار التشغيل (`.pg-valid-stack`)، الضغط يروح للكارت |
| UI crash | `ErrorBoundary` بشاشة استرجاع، والبورد متلمسش |

## الـ a11y

- `:focus-visible` outline 3px. الكروت والـ library قابلة للوصول بالكيبورد، وCtrl+K يفتح الـ palette.
- `role="status"` للـ toasts، `role="alertdialog"` للتأكيدات.
- اللون وحده مش كفاية: الحالة معاها نص أو شكل (SPOF badge، dashed، `.meter`).
- `prefers-reduced-motion`: الحركة المتكررة (الـ companion، الـ guide arrow) تقف.
- التباين: نص على `--accent` دايمًا `#0d0d0d`؛ على `--primary`/`--success`/`--destructive` أبيض.

## الصور والشخصية

الـ companion (يحيى) في `web/public/assets/companion/*.webp`، في الـ Learn والـ Build بس. **مش** في الـ Playground ([plan-playground-product](../plan-playground-product.md): «مش في المنتج»).
