# Components

كل component: الـ class (ده الـ API لحد ما نقسّم الـ CSS)، متى تستخدمه، الـ variants، والكود. لو محتاج حاجة مش هنا: **ضيفها هنا الأول** ([README](README.md)).

## Primitives (الـ game shell)

| Component | Class | Variants | ملاحظات | الكود |
|---|---|---|---|---|
| Card | `.yt-card`, `.yt-card-strong` | strong = حد 3px + `--shadow` | خلفية `--card`، حد 2px أسود، `--shadow-sm` | `legacy/css/styles.css` |
| Button | `.yt-btn` | `.primary` `.accent` `.success` `.danger` `.ghost` · `.lg` `.sm` `.icon` | hover يرفع، active ينزل. disabled = opacity .5 | نفسه |
| Badge | `.badge` | `.blue` `.yellow` `.green` `.red` | علامة صغيرة (حد أسود) | نفسه |
| Chip | `.chip` | `.good` `.bad` `.mid` | قيمة قصيرة ملونة بالحالة | نفسه |
| Modal | `.overlay` > `.modal` + `.modal-actions` | | overlay أسود 60%، z 200، حد 3px، `--shadow-lg`. `role="alertdialog"` + `aria-modal` للتأكيدات | نفسه، مثال: `ConfirmDialog.tsx` |
| Toast | `.toast-wrap` > `.toast` | `.good` `.bad` | تحت في النص، `role="status"`، z 500 | `Toasts.tsx` |
| Verdict | `.pg-verdict` | `.good` `.warn` `.bad` `.none` | صندوق حكم بخلفية الحالة بـ 20–45% | `legacy/css/styles.css` |
| Select | `.pg-sel` | | حد 2px، خلفية `--card` | نفسه |

## الـ Playground (تحت `.pg-shell`)

الـ radius هنا 8–12px (انظر [TDR-0006](../engineering/decisions/TDR-0006-design-system-two-faces.md)).

| Component | Class | الدور | ملاحظات | الكود |
|---|---|---|---|---|
| Floating panel | `.fl` | أي panel عايم فوق الـ board | radius 12px، حد 2.5px، ظل `0 4px 0 #000`، z 20 | `legacy/css/styles.css` |
| Button | `.pbtn` | زرار الـ dock والـ panels | `.accent` (أصفر) `.danger` `.icon` `.on` (مفعّل = أصفر). 2px أسود، radius 9px. touch: ≥ 44px | `legacy/css/styles.css` · `web/src/index.css` |
| Rail | `.pg-rail` > `.rb` | شريط الأدوات اليمين | `.rb.on` أصفر + outline، `.rb.new` نقطة. touch: 52px | `legacy/css/styles.css` |
| Library | `.pg-lib` | Components / Use cases. الكروت في categories ثابتة؛ «WebSocket Gateway» (Network، أيقونة gateway) و«Push Notification» (Compute، أيقونة plug) بيتصرفوا زي gateway / 3rd-party API؛ ومدخل الـ custom اسمه «Service (component بتاعك)» | يسار الـ rail، 300px | `Library.tsx` |
| Simulation panel | `.pg-sim` + `.pg-mets .pm` | الأرقام وقت التشغيل | شبكة 4 أعمدة، الرقم `--font-en` LTR. بتظهر وقت الـ traffic بس | `SimPanel.tsx` |
| File bar | `.pg-filebar` | اسم البورد، «اتحفظ»، Export | `.fb-btn` أصفر، `.fb-saved` أخضر، z 30 | `FileBar.tsx` |
| View bar | `.pg-view` (`.pv-seg`, `.pv-btn`, `.pv-cloud`) | layers، design/simulation، minimap، cloud | تحت الـ file bar، z 29 (e2e بيتأكد إنهم ميتداخلوش عند 800 و1440) | `ViewControls.tsx` |
| Dock | `.pg-dock` | الأزرار السفلية، legend الـ traffic | الـ Advanced بتتحول لأيقونة تحت 1280px | `Playground.tsx` |
| Empty state | `.pg-empty` | بورد فاضي | حد dashed، عنوان bold، شرح muted | `legacy/css/styles.css` |
| Banner | `StorageBanner` | فشل الحفظ | يظهر فوق، مش toast (لازم يفضل) | `StorageBanner.tsx` |
| Command palette | `CommandPalette` (Ctrl+K) | كل الأوامر بالكيبورد | | `CommandPalette.tsx` |
| Confirm | `ConfirmDialog` | بدل `window.confirm` | `.pbtn.danger` للتأكيد، «إلغاء» | `ConfirmDialog.tsx` |

## الـ Board

| Component | Class | ملاحظات |
|---|---|---|
| Node card | `.board.cards .node` + `.cat-*` | شريط لون الـ category، الاسم `.nl`، سطر live `.sub.live` (`.st-over/.st-dead/.st-idle`)، `.meter` للـ utilization، `.sub.fail-why` سبب الفشل بالأحمر. `.sized` = اتغيّر حجمه (الاسم يلف لحد 5 سطور) |
| Visual-only | `.node.visual` | opacity .55، حد dashed، grayscale. معناها «رسم بس» |
| SPOF badge | `.node.spof::after` | نص `SPOF` أحمر فوق الكارت |
| Card bar | `.nbar` | فوق الكارت المختار: اسم، Settings. `.nbar.open` = قايمة iOS-style (`.nb-group` / `.nb-row` / `.nb-switch` / `.nb-fold`). الـ Advanced مطوية. أي ضغط جواه (click / دبل / triple / سحب لتحديد رقم) مش «ضغط برا»: مايقفلهوش ومايحطّش ملاحظة (`BOARD_CHROME` في `BoardController`) |
| Resize | `.nrz` (n/s/e/w/ne…) | أشرطة من غير رسم؛ المؤشر هو الدليل. بتختفي وقت التشغيل/الربط |
| Frame | `.srect` + `.rz` + `.owns` | الـ 4 أركان للـ resize، `.owns` يقول مين جواه |
| Arrow | `.edge` `.edge-line` `.edge-head` | `.k-async` dashed، `.k-replication` dotted، `.sel` أزرق 3px |
| Arrow word | `.elab` | بروتوكول بس، mono `.6rem`، هالة بلون الخلفية، فوق الخط (جنبه لو رأسي). `.chosen/.decision` أغمق. في وضع العرض (`.presenting`) الكلمة `.9rem` والخط أسمك |
| Arrow ends/bend | `.eend` `.eside` `.edge-bend` | بتكبر بـ `--k` عشان تفضل ~14px على الشاشة |
| Arrow inspector | `.einsp` (`.ei-dir`, `.ei-verb`, `.ei-opt`, `.ei-kind`, `.ei-foot`) | 272px، الراس «A يبعت لـ B» (`.ei-dir`، الفعل `.ei-verb` باهت)، اختيارات صف لكل نوع، حذف صغير تحت |
| Connect picker | `.cpick` (`.ei-dir`, `.cp-opt`, `.cp-top kbd`) | الراس «A يبعت لـ B» زي الـ inspector. يسأل عن النوع قبل الوصلة. الاختيار الواحد بيتاخد تلقائي؛ الضغط برا = الموصى بيه |
| Hover card | `.ctip` | رمز + اسم + وصف + أرقام live. `pointer-events: none` |
| Legend | `.t-legend` | بيشرح النقط والحلقات وقت الـ traffic |

## بقية شاشات الـ Playground

| Component | Class | الدور | الكود |
|---|---|---|---|
| Estimator («تقدير») | `.est` (`.est-fields`, `.est-f`, `.est-big`, `.est-chip`, `.est-dl`) | الحاسبة: حقول، رقم كبير، chips، المعادلة ظاهرة جنب كل رقم | `Estimator.tsx` |
| Presenter | `.pg-present.fl` (`.pp-btn`, `.pp-count`, `.pp-title`, `.pp-exit`) | وضع العرض: الـ frames كـ slides، شريط تحكم عايم | `Presenter.tsx` |
| Import dialog | `.overlay > .modal` + `.imp-form` `.imp-file` `.imp-err` | Mermaid / draw.io / Excalidraw. الخطأ `.imp-err` بالأحمر | `ImportDialog.tsx` |
| Custom component | `.overlay > .modal` + `.cc-form` `.cc-cats` `.cc-help` `.cc-base-desc` | عمل component من عندك: اسم + category ثابتة + سلوك | `CustomComponentModal.tsx` |
| Use cases / templates | `.lib-sub`, `.tpl-filters`, `.tpl-form`, `.tpl-count`, `.tpl-actions`, `.tpl-go`, `.tpl-link` | gallery: بحث وفلاتر، فتح، حفظ كـ template | `UseCases.tsx` |
| Simulation lab | `.lab-row`, `.lab-note`, `.cmp-btn`, `.run-cmp`, `.tl-btns`/`.tl-btn` | traffic متغيّر، fault experiments، مقارنة run مثبّت | `SimLab.tsx` |
| Help | `.help-model`, `.help-step`, `.help-acts` | «الـ simulation بتحسب إيه ومبتحسبش إيه» | `Help.tsx` |
| Shared view (read-only) | `.pg-shell.pg-shared`, `.pg-shared-bar.fl`, `.pg-shared-msg` | بورد مفتوحة من share link، وزرار «اعمل نسخة عندي» (`.pbtn.accent.big`) | `SharedView.tsx` |

## الـ App header

`.app-hdr`: ثابت فوق، ارتفاع `--hdr` (44px)، z 100، خلفية داكنة، `.brand` أبيض، روابط `nav a` (رمادي، hover أبيض، `.on` أصفر `#fcd12a`). **القيم دي hex مكتوبة، مش tokens** (انظر «الانحرافات المعروفة»). الكود: `web/src/app/header.css`، `AppHeader.tsx`.

## الـ Build (work simulation)

مسكّر كله تحت `.bx` وبادئات `bx-` / `sb-` / `gr-` عشان ما يتصادمش مع الـ legacy ([build.css](../../web/src/features/build/build.css)). لغته الشكلية: radius 10–12px، حد 2.5px `--ink`، ظل `0 4px 0`.

| Component | Class |
|---|---|
| Panel | `.bx-panel` |
| Button | `.bx-btn` (`.go` أصفر، `.big`، `.flat`) |
| Chip | `.bx-chip` (`.ink`, `.new`, `.sm`) |
| Sprint board | `.sb-cols`, `.sb-empty`، الأعمدة من اليمين: locked, new, in progress, done |
| Task shell | `.bx-shell`, `.bx-chat`, `.bx-askv` |
| Review | `.gr-bar`, `.bx-rv-list`, `.bx-key` |

## الانحرافات المعروفة (مش قدوة، اتصلّح لما نلمسها)

| وين | الانحراف | المفروض |
|---|---|---|
| `header.css` | ألوان hex (`#ccc`, `#fcd12a`, `#ffffff1a`) وradius 7px | tokens (`--accent`, `--surface-inverse`) |
| `build.css` `.bx` | palette خاصة: `--yellow #fcd12a`, `--blue #3554f0`, `--red #e23b3b`, `--green #1f9d55`, `--ink #0d0d0d`, `--line #e4dccb` | `--accent`, `--primary`, `--destructive`, `--success`، والأسود `#000` |
| `.pg-shell .fl` | radius 12px (مقصود، [TDR-0006](../engineering/decisions/TDR-0006-design-system-two-faces.md)) | n/a |

الـ agent اللي يلمس واحدة من دول يصلّحها لـ tokens (أو يكتب هنا ليه لأ) ويسجّل ده في [CHANGELOG](CHANGELOG.md).

## القواعد المشتركة

- **الحالة النشطة** = خلفية `--accent` (أصفر) + نص `#0d0d0d`. **الاختيار على الـ board** = `--primary` (أزرق).
- **الـ destructive** (حذف) أحمر ويطلب تأكيد in-app، مش `window.confirm`.
- **الـ disabled**: `opacity .4–.5` وبدون ظل ولا hover.
- كل عنصر تفاعلي ليه `:focus-visible` (outline 3px `--foreground`) وكلمة `title` أو `aria-label` بالعربي.
- `data-testid` على أي عنصر الـ e2e بيعتمد عليه؛ ما تغيّرهوش من غير ما تحدّث الـ specs.
