# خطة نقل اللعبة لـ React (البداية: الـ Playground والـ Use cases)

التاريخ: 2026-12-08 · branch: `claude/react-migration-e2e`

## الهدف
- اللعبة تبقى React components.
- نقدر بعدين نحط نفس الـ components في منصة Yehia Tech (Next.js) من غير ما نعيد كتابتها.

## الطريقة: نقل شاشة شاشة، والـ tests هي الحَكَم
- **مفيش rewrite مرة واحدة.** النسخة الحالية (vanilla JS) فاضلة شغالة زي ما هي، في `legacy/`، ومشروع React في `web/` بيكبر جنبها.
- **suite واحدة من الـ e2e tests بتشتغل على النسختين:**

```bash
npm run test:e2e:legacy   # النسخة الحالية: لازم تفضل خضرا دايماً
npm run test:e2e:react    # نسخة React: كل شاشة بتتنقل بتخضّر الـ tests بتاعتها
```

- **الشاشة بتتحسب «اتنقلت»** لما الـ specs بتاعتها تعدي على الـ target التاني (`react`) **من غير ما نغيّر سطر في الـ specs**.
- **الوضع النهارده:**
  - `legacy`: الـ 28 test كلهم بيعدوا.
  - `react`: الـ 29 كلهم بيعدوا (28 مشتركين، وواحد React بس للـ legend). الـ Playground اتنقل كله، والبورد نفسها بقت React (الخطوة 6).

> **الـ legacy اتجمّد (2026-12-09).** الـ migration اللي محتاجينه خلص. `legacy/` بيفضل زي ما هو كمرجع، ومفيش شغل جديد فيه.
> كل الحاجات الجديدة React بس، وليها unit tests و specs خاصة بيها. العقد اللي تحت بيفضل للحاجات اللي اتنقلت:
> الـ 28 test المشتركين لازم يفضلوا خضرا، والـ parity tests تفضل على الـ 9 components الأساسية. أي حاجة جديدة مش مطلوب يكون ليها مقابل في الـ legacy.

## العقد (Contract) اللي نسخة React لازم تحافظ عليه

| العقد | فين | ليه |
|---|---|---|
| **`data-testid`** على عناصر الـ Playground: `pg-shell`، و`pg-board`، و`board-node` (مع `data-type`)، و`board-edge`، و`pg-palette-item` (مع `data-t`)، و`pg-usecase` (مع `data-id`)، و`pg-live`، و`pg-chaos`، و`pg-metrics`... | `e2e/pages/playground.ts` | الـ specs مش بتعتمد على CSS classes ولا شكل الـ DOM |
| **مفاتيح الـ localStorage:** `sd2:playground`، و`sd2:playground:ui`، و`sd2:profile`، و`sd:custom`، و`sd2:tour:pg:v2` | `e2e/support/fixtures.ts` → `STORAGE` | بورد الطالب وبروفايله ما يضيعوش لما نبدّل النسخة |
| **الـ hash routes:** `#/playground`، و`#/build/...`، و`#/learn` | `e2e/support/targets.ts` | اللينكات القديمة تفضل شغالة |
| **بيانات الـ use cases والـ components:** ٥ use cases بنفس عدد الـ nodes والـ edges، و٩ components | `e2e/support/usecases.ts` | نفس المحتوى بالظبط |

> لو حد غيّر الـ use cases أو ضاف component في `legacy/js/`، يحدّث `e2e/support/usecases.ts` معاه.

## خطوات نقل الـ Playground

| # | الخطوة | الناتج | الـ specs اللي تخضّر |
|---|---|---|---|
| 1 | **`core/` بـ TypeScript من غير UI:** نقل `data.js` (COMP وCATS والـ custom)، و`engine.js` (`evaluate`، و`analyze`، و`chaosVictim`)، و`usecases.js` كـ modules نظيفة. نضيف عليهم unit tests (Vitest) بنفس أرقام النسخة الحالية | `web/src/core/*` | ولا حاجة لسه (أساس) |
| 2 ✅ | **Board كـ adapter:** component اسمه `<Board>` بيلف `SD.Board` القديم جوه `useRef` و`useEffect`، علشان نحصل على البورد كاملة بسرعة (سحب، وتوصيل، وundo، وzoom، وsimulation). ومعاه الـ rail وتاب الـ Components (بالـ search) | `features/board/*` و`features/playground/Library.tsx` | فتح البورد، وlist الـ components، والإضافة والسحب، والتوصيل، والمسح وundo، وقفل الدرج وفتحه |
| 3 ✅ | **Library panel:** تاب الـ Use cases و«بورد فاضية»، وتاب المساعدة، وزرار Full screen | `features/playground/UseCases.tsx` | `usecases.spec` ما عدا الاتنين اللي محتاجين الـ simulation panel (بيخضّروا في 4 و5) |
| 4 ✅ | **Simulation panel:** الـ traffic sliders والـ mix، والمقاييس، والـ verdict، والتكلفة، والملاحظات، والـ live وChaos | `features/playground/SimPanel.tsx` | كل «Playground: simulation» |
| 5 ✅ | **Custom components modal + الحفظ والاسترجاع** (ومعاه زرار «اعمله؟» لما الـ search ما يلاقيش حاجة، وتعديل وحذف الـ custom) | `CustomComponentModal.tsx` و`usePlaygroundStore.ts` | custom + reload + search |
| 6 ✅ | **Board بـ React حقيقي**: نستبدل الـ adapter بـ React (nodes كـ components، والـ edges بـ SVG، والـ pan والـ zoom). الـ specs بتضمن إن مفيش حاجة باظت | `features/board/*` | نفس الـ specs |

بعد الـ Playground: Build levels، وبعدها Learn والدروس، وبعدها الـ v3 home والكوميك. كل شاشة تاخد page object وspecs الأول على `legacy`، وبعدين تتنقل.

## قواعد علشان الـ components تتنقل لـ Next.js بسهولة
- **`core/`** مفيهوش React ولا `window`: TypeScript خالص، ويشتغل على السيرفر أو في المتصفح.
- **أي component بيلمس `window` أو `localStorage` أو الـ canvas** يبقى client component. أول سطر فيه `'use client'` لما نوصل للمنصة. والتخزين يتعمل من خلال hook واحد (`usePersistedState`) نقدر نبدّله بعدين بـ API المنصة.
- **التنقل** من خلال `useHashRoute` بس. في Next.js بنبدّله بالـ router، والشاشات بتاخد `view` و`arg` كـ props.
- **الـ CSS:** نبدأ بنقل `legacy/css/styles.css` زي ما هو (نفس الـ tokens). بعدين نقسمه CSS Modules لكل component، علشان ما يتعارضش مع CSS المنصة.
- **الـ assets** نسخة واحدة في `web/public/assets/`، وبتتخدم على نفس الـ URL `/assets/...` في النسختين (`legacy/assets` عبارة عن symlink ليها).

## إزاي تشغّل

```bash
npm install && npx playwright install chromium   # مرة واحدة (في الـ root)
npm --prefix web install                          # مرة واحدة
npm run test:e2e                                  # الـ suite على النسخة الحالية
npm run test:e2e:react                            # الـ suite على نسخة React (بيشغّل Vite لوحده)
npm --prefix web run dev                          # نسخة React على http://localhost:5173/#/playground
npm run serve:legacy                              # النسخة الحالية على http://localhost:4173
```

## اتعمل في الـ branch ده
- `data-testid` اتضافت في `js/playground.js` و`js/board.js` (ومعاها `data-type` على الـ node). مفيش أي تغيير في السلوك.
- Playwright: `playwright.config.ts`، و`e2e/support/*` (targets وfixtures وstatic server)، و`e2e/pages/playground.ts`، و3 spec files فيهم 28 test.
- scaffold لـ React في `web/` (Vite وReact 19 وTypeScript)، فيه hash router وshell للـ Playground.

## الخطوة 1 خلصت: `web/src/core/`
- **الـ modules:** `types.ts` (الـ data model كله: `ComponentDef`، و`Graph`، و`Traffic`، و`Analysis`، و`Evaluation`، و`Level`، و`UseCase`...)، و`data.ts` (`BUILTIN_COMP`، و`PALETTE`، و`CATS`، و`catOf`)، و`custom.ts`، و`levels.ts`، و`usecases.ts`، و`engine.ts` (`analyze`، و`evaluate`، و`fullRun`، و`chaosVictim`، و`findSpofs`، و`practiceCtx`، و`TYPES`). وكله بيتصدّر من `@/core`.
- **مفيش globals:** الـ engine بياخد الـ component catalog كـ parameter اختياري (الـ default هو الـ built-in). الـ custom components بقت `createCustomRegistry(storage)`، والـ storage أي حاجة فيها `getItem` و`setItem` (`window.localStorage` بتنفع زي ما هي). والمفتاح لسه `sd:custom`.
- **الـ parity tests** (`npm --prefix web run test`): بتحمّل `legacy/js/data.js` و`legacy/js/engine.js` و`legacy/js/usecases.js` في Node VM، وبتقارن النتايج بالـ TS بالظبط (نفس الأرقام لآخر decimal، ونفس الـ warnings بالعربي حرف بحرف). بتغطي الـ 5 use cases (على الـ traffic والـ spike بتوعهم، ووقوع كل node، والـ chaos victim)، و18 graph متعملين باليد (فاضي، وclient بس، وسيرفر واحد متخنق، وcycles...)، والـ 7 Build levels بـ `fullRun`، والـ custom components. وكمان بتتأكد إن الـ use cases والـ components مطابقين لـ `e2e/support/usecases.ts`.
- ملفات `legacy/js/` متغيرتش، والـ UI لسه مش بيستخدم الـ TS (ده في الخطوة 2).

## الخطوة 2 خلصت: البورد القديمة جوه React
- **`features/board/`:**
  - `legacySD.ts` بيجهز `globalThis.SD` للبورد القديمة: الـ components (`SD.COMP`) والـ engine (`SD.analyze`) جايين من `@/core`، يعني نسخة واحدة من الداتا. والـ custom components بتتقري من `sd:custom` عن طريق `createCustomRegistry`.
  - `legacyBoard.ts` بيحمّل `legacy/js/icons.js` و`sound.js` و`board.js` زي ما هما، ومعاهم interface بالـ TypeScript (`LegacyBoard`) فيه كل الـ methods اللي React بيستخدمها. الخطوة 6 لازم تبني نفس الـ interface ده.
  - `Board.tsx`: الـ adapter. بيعمل البورد في `useEffect` وبيعمل لها `destroy` لما الـ component يتشال (وده شغال كويس مع `StrictMode`). والـ callbacks دايماً بتنادي آخر props. والـ parent بياخد البورد عن طريق `onReady`.
  - `Icon.tsx`: الأيقونات من الـ icon set القديم.
- **`features/playground/`:** الـ rail (Components، والمسح، وفتح الدرج وقفله)، والدرج وفيه تاب الـ Components: search، والـ components متقسمة على الـ categories، وسطر الـ tip. ونفس الـ `data-testid` بتاعة النسخة القديمة. والأسعار (`REAL` و`usdOf`) اتنقلت في `pricing.ts`.
- **الـ CSS:** `legacy/css/styles.css` بيتعمله import زي ما هو.
- **Vite بيقرا من `legacy/` بس الفولدرين دول:** `legacy/js` و`legacy/css`، عن طريق الـ alias `@legacy`. ده مؤقت لحد الخطوة 6، وميزته إن البورد ليها نسخة واحدة بس، فأي تعديل في `board.js` بيوصل للنسختين.
- **لسه مش موجود:** الحفظ في `sd2:playground` (يعني الـ refresh بيرجّع بورد فاضية)، والـ toasts، والـ simulation panel، والـ use cases. كل واحدة فيهم ليها خطوتها في الجدول اللي فوق.
- **الـ tests:** e2e `react` بقى 10/28 (كان 3)، و`legacy` لسه 28/28، والـ parity tests لسه خضرا.

## الخطوة 3 خلصت: تابات الدرج وFull screen
- **`features/playground/`:**
  - `UseCases.tsx`: «بورد فاضية» والـ ٥ use cases بالـ level بتاعها. الـ use case المفتوحة بتتفرد وفيها الوصف والملاحظات. وفتح use case بيحط البورد القديمة على الـ undo stack (Ctrl+Z يرجّعها).
  - `Help.tsx`: الأربع خطوات وزرار الاختصارات. زرار «جولة سريعة» لسه مش موجود، لأنه محتاج `SD.guide` اللي لسه ما اتنقلش. والنقطة الحمرا على زرار المساعدة بتظهر لحد ما الطالب يفتحه (لو `sd2:tour:pg:v2` مش موجود).
  - `cards.ts`: `spread` اللي بيوسّع الـ use cases علشان الـ cards العريضة.
  - `toast.ts` و`Toasts.tsx`: نفس الـ toasts القديمة (`.toast-wrap .toast`). والـ `<Toasts>` متركّب في `App`.
  - `Playground.tsx`: الـ rail بقى فيه التابات التلاتة (لو دوست على التاب المفتوح الدرج بيتقفل)، وزرار Full screen (والاختصار F، وEsc بيخرّجك). وزرار المسح بقى بيطلّع toast.
- **`data-testid` جديد:** `pg-tab-help` و`pg-help-keys`. دول إضافة بس، والـ specs مش بتستخدمهم.
- **الـ traffic بتاع الـ use case** بيتحط على البورد مباشرةً (`board.traffic` و`farMs`) لحد ما الـ simulation panel يتعمل في الخطوة 4.
- **الـ tests:** e2e `react` بقى 18/28 (كان 10)، و`legacy` لسه 28/28. الـ build والـ lint نضاف.

## الخطوة 4 خلصت: الـ simulation panel
- **`features/playground/`:**
  - `traffic.ts`: الـ mixes (`MIXES`)، والـ slider اللي بالـ log (`rpsOf` و`vOf`)، والذروة (`SPIKES`)، وبُعد المستخدمين (`FAR`)، و`SimSettings` (الـ traffic، والـ mix، والـ slider، والذروة، و`farMs`). ومعاهم `withLoad` و`withMix`: functions خالصة من غير React.
  - `SimPanel.tsx`: الـ scoreboard (نجاح الطلبات، والـ Latency، والـ SPOF، والتكلفة، والـ Bottleneck والتعقيد لما تتفتح)، والـ verdict، والملاحظات (hover بيعلّم الـ components، والضغط بيوديك عليها، والـ pin اللي على الـ component بيفتح الملاحظة بتاعته)، والتكلفة الشهرية. وتحت الـ dock: «شغّل الـ traffic»، والحمل، ونوع الاستخدام، و«ذروة» (الإعدادات المتقدمة وكل نوع طلب لوحده في «مخصص»)، وChaos.
  - `pricing.ts`: اتضاف عليه `money` و`monthly` (فاتورة التصميم).
  - `Playground.tsx`: الـ `sim` state، والـ `design` (الـ graph بعد آخر تعديل على البورد، وهو اللي بيشغّل الـ analysis تاني). والـ layout بقى بيحسب الـ scoreboard والـ dock (`--simH`، و`dock-compact`، والـ fit padding) عن طريق `ResizeObserver`. والـ use case بتحط الـ load بتاعها في الـ panel (والـ mix بيبقى «مخصص»).
- **`LegacyBoard`** اتضاف عليه: `nodeById`، و`center`، و`setView`، و`burst`، و`world`، و`z` (علشان القفز للملاحظة والـ Chaos).
- **لسه مش موجود:** حفظ الـ load مع البورد في `sd2:playground`، وفتح الـ scoreboard في `sd2:playground:ui` (الاتنين في الخطوة 5). وزرار المساعدة الصغير جنب «التكلفة الشهرية» مستني `SD.guide`.
- **الـ tests:** e2e `react` بقى 24/28 (كان 18)، و`legacy` لسه 28/28، والـ unit tests لسه 155/155. الـ build والـ lint نضاف.

## الخطوة 5 خلصت: الحفظ والـ custom components
- **`app/usePersistedState.ts`:** المكان الوحيد اللي بيلمس `localStorage` (`readJSON`، و`writeJSON`، والـ hook `usePersistedState`). على المنصة بنبدّله بالـ API بتاعها.
- **`features/playground/usePlaygroundStore.ts`:** نفس `render()` و`save()` القديمة. بيقرا `sd2:playground` (البورد والـ stickies والـ load والـ use case المفتوحة) وبيحفظه مع كل تغيير في البورد أو الـ load أو الـ use case، بنفس الشكل بالظبط. والـ boards القديمة اللي مش `layout: 'cards'` بتتوسّع مرة واحدة، والـ nodes اللي الـ component بتاعها اتمسح بتتشال (`known`). ولو مفيش حفظ جديد، بيفتح بورد الـ v2 القديمة (`sd2:graph:playground` و`sd2:pg:settings`). و`sd2:playground:ui` بيحفظ الـ scoreboard مفتوح ولا لأ.
- **الدرج** بيفتح لوحده على بورد فاضية بس، ولو راجع لتصميم الشاشة بتبقى للتصميم (زي النسخة القديمة).
- **`CustomComponentModal.tsx`:** الاسم، والـ category (ثابتة)، و«بيتصرف زي»، والسعة والتكلفة (بيرجعوا لأرقام الـ base لما تغيّره)، والوصف. نفس الـ ids (`pg-custom-form`، و`#cc-name`...). والـ overlay على `<body>` زي القديم.
- **`Library.tsx`:** زرار «اعمل component بتاعك» (`pg-new-component`)، و«اعمله؟» لما الـ search ما يلاقيش حاجة (بيحط الاسم في الـ form)، وتعديل وحذف على كل custom component. الحذف بيسأل وبيشيله من البورد كمان.
- **`LegacyBoard`** اتضاف عليه `setSelection` و`deleteSelected`.
- **لسه مش موجود:** زرار «جولة سريعة» والمساعدة الصغيرة جنب التكلفة (مستنيين `SD.guide`).
- **الـ tests:** e2e `react` بقى 28/28 (كان 24)، و`legacy` لسه 28/28، والـ unit tests 155/155. الـ build والـ lint نضاف.

## الخطوة 6 خلصت: البورد بقت React
- **`features/board/`** مبقاش فيه adapter. `board.js` القديم ما بقاش بيتحمّل في نسخة React خالص:
  - `geometry.ts`: المقاسات، والـ snap، ومسارات الأسهم (`cardRoutes` و`orthoPath` و`edgePaths`). functions خالصة من غير DOM.
  - `BoardController.ts`: الـ state كله (الـ nodes والـ edges والملاحظات والإطارات، والتحديد، والـ undo، والـ pan والـ zoom، والأداة) ومعاه الماوس والكيبورد. مش بيبني DOM: كل تغيير بيعمل `emit()`.
  - `Board.tsx`: بيرسم من الـ controller عن طريق `useSyncExternalStore`. نفس الـ markup ونفس الـ classes القديمة، علشان `styles.css` يفضل شغال من غير تعديل، ونفس الـ `data-testid` (`board-node` و`board-edge`).
  - `liveTraffic.ts`: الـ dots والـ particles على الـ `<canvas>`، برة React.
  - `paletteDrag.ts`: السحب من الدرج للبورد.
  - `types.ts`: `BoardApi`، وده نفس الـ interface اللي كان اسمه `LegacyBoard`. علشان كده الـ Playground ما اتغيرش غير في الـ imports.
- **`legacySD.ts` اتشال.** الـ registry بقى `registry.ts`، وما بقاش فيه `globalThis.SD.COMP` ولا `SD.analyze`.
- **`@legacy` لسه بيوصل لحاجتين بس:** الأيقونات والأصوات (`legacyHelpers.ts` بيحمّل `icons.js` و`sound.js`)، و`styles.css`. دول بيتنقلوا مع الشاشات الجاية.
- **مش موجود في React لسه:** `run()` بتاعة الـ Build levels (الـ ramp والـ spike والـ chaos مع الـ HUD)، و`makeFocus`. الاتنين محتاجينهم لما الـ Build levels تتنقل. الـ `mode: 'mini'` و`tools: 'basic'` والـ tiles الصغيرة موجودين ومحدش بيستخدمهم لسه.
- **فرقين صغيرين عن القديم:** زرار الـ 100% في الـ zoom بقى شغال (في القديم كان مش مربوط بحاجة)، والضغط على الـ zoom box ما بقاش بيبدأ تحديد بمربع.
- **الـ tests:** e2e `react` لسه 28/28، و`legacy` لسه 28/28. اتضاف `test/parity.board.test.ts` (42 test): بيحمّل `board.js` القديم في Node VM وبيتأكد إن مسارات الأسهم هي هي حرف بحرف، في الـ cards وفي الـ tiles، على الـ 5 use cases و8 graphs عشوائية. الـ unit tests بقت 197/197، والـ build والـ lint نضاف.
- **جربتها باليد كمان** (الـ e2e مش بيغطوها): التحديد بمربع، والسحب، وDuplicate، والحذف، وundo/redo، والملاحظات والكتابة فيها، والإطارات، والممحاة، والتوصيل بالسحب من الـ port، والـ zoom، وقايمة الاختصارات، والـ pins، والـ traffic وهو شغال.

## بعد الـ Playground: يبقى أداة حقيقية (Real tool)

الـ UI متصمم في POC: `legacy/design-poc/real-tool/index.html`. افتحه بـ `npm run serve:legacy` وروح على `/design-poc/real-tool/`، وتقدر تفتح أي شاشة بـ `?s=`.
الهدف: الـ Playground يبقى أداة نرسم عليها system design حقيقي كل يوم، مش ساحة تجارب بس.

### المرحلتين
- **مرحلة 1 (دلوقتي): الـ UI والـ logic الأساسي في React بس.** بنكمّل الـ design والـ concept لحد ما نوصل لرضا كافي، وفي المرحلة دي مفيش AI ولا backend. أي حاجة هتحتاج AI بعدين بيتعملها دلوقتي نسخة scripted: أسئلة مكتوبة، ومراجعة بالـ rules والـ simulation.
- **مرحلة 2 (بعدين): نربطها بمنصة Yehia Tech.** هنا بندخّل الـ harness والـ AI: المقابلة بالأسئلة الحرة، وجزء الـ AI في التقييم، والتخزين والـ auth بتوع المنصة. مش هنبدأها غير لما مرحلة 1 تبقى شبه كاملة.

### القاعدة الأساسية: الـ logic منفصل عن الـ UI
ليه؟ علشان نغيّر في الـ UI كتير ونفك ونركّب براحتنا من غير bugs، والـ logic نبقى متأكدين منه بالـ unit tests لوحده، من غير UI.

| الطبقة | فين | فيها إيه | ممنوع فيها |
|---|---|---|---|
| **core** | `web/src/core/` | كل قرار: الـ schema والـ migration، وقواعد الوصلات، وسلوك كل component في الـ simulation، والبوردات والنسخ، والـ hints، والـ requirements والتقييم. functions بتاخد data وترجّع data | React، و DOM، و `window`، و `localStorage` |
| **features** | `web/src/features/` | الـ UI: بيرسم الـ state، وبيبعت أفعال اليوزر للـ core | أي business logic. لو فيه `if` بتقرر حاجة في الـ design، مكانها في الـ core |
| **adapters** | `web/src/app/` | الحاجات اللي بتتبدّل: التخزين (`usePersistedState`، وإنترفيس `getItem` / `setItem`)، وبعدين الـ AI ومنصة Yehia Tech | منطق اللعبة |

- الحاجات اللي هتتغير في مرحلة 2 بتدخل من **interface**، وليها دلوقتي نسخة محلية: `Storage` (localStorage دلوقتي، والمنصة بعدين)، و `Interviewer` و `Reviewer` (scripted دلوقتي، و AI بعدين). الـ UI ما يعرفش أنهي نسخة شغالة.
- **ترتيب كل تاسك:**
  1. الـ core ومعاه unit tests (Vitest) الأول.
  2. بعدين الـ UI.
  3. وفي الآخر spec أو اتنين e2e على `react` للـ flow بس، لأن التفاصيل متغطية في الـ unit tests.
- كل تاسك PR لوحده. والـ `data-testid` الجديدة إضافة بس، والـ 28 test المشتركين يفضلوا خضرا.

### القرارات
- **الـ components والـ experience الموجودين يفضلوا زي ما هما.** الحاجات الجديدة (Advanced) بتتحط في الدرج مع الباقيين، كل واحد في الـ category بتاعته وبنفس الشكل (اتغيّر في R3: كانت في block لوحده).
- **الوصلات:** لو الوصلة بين حاجتين معروفين (service ← DB، و DB ← replica، و topic ← worker…)، السيستم يختارها لوحده، والكلمة اللي عليها بتبقى باهتة. اليوزر بيختار بس في الوصلات اللي هي قرار design: service ↔ service، و service ↔ 3rd party. والبداية فيهم `HTTP API · sync`.
- **ناحية الداتا (cache-aside):** الـ App Server هو اللي بيكلّم الـ Cache والـ Database والـ Replica بنفسه. الـ Cache مابيكلّمش الـ Database. والـ Database هي اللي بتبعت التغييرات للـ Replica (`Database → Replica`، replication). الـ use cases في React اتعدّلت كده، والـ legacy فاضل زي ما هو. ولو حد رسم `Cache → Database`، الكلمة بتبقى `Read-through` ومعاها ملاحظة.
- **Queue و Topic اتنين مختلفين:** في الـ Queue كل رسالة ياخدها worker واحد. في الـ Topic كل رسالة بتوصل لكل المشتركين.
- **المقابلة والتقييم في الـ use cases بس**، مش في الـ Playground الحر. وبيتبنوا على الـ model اللي موجود في الـ Build (`core/work.ts`)، مش model جديد:
  - `Question` بـ `reveal`: سؤال بيكشف requirement مستخبي.
  - `Requirement` بـ `test(graph)`: بيتشيك على البورد.
  - `StarRule`: نجوم على الـ requirements وعلى الأسئلة اللي اتسألت.
- **الـ use cases في الـ Playground والتاسكات في الـ Build حاجتين منفصلين.** كل واحدة ليها قايمتها ومحتواها. اللي مشترك بينهم الأنواع بس (`Question` و `Requirement` و `StarRule`)، وأي تغيير في واحدة مايأثرش على التانية.
- **الـ Export بيبقى SVG عادي، واحنا اللي بنرسمه.** مفيش library ومفيش PNG. `core/exportSvg.ts` فيها `toSVG(design)`: function خالصة بتاخد الـ design وبترجّع string، وبترسم الـ nodes والوصلات والكلام اللي عليها والإطارات والملاحظات، فينفع نعملها unit tests لوحدها.
- **البوردات الجديدة بتتحفظ في key جديد** (`sd3:boards`)، و `sd2:playground` بنقراه مرة واحدة بس كـ migration. ده ينفع لأن الـ legacy اتجمّد.

### التاسكات (مرحلة 1)

| # | التاسك | core (logic + unit tests) | UI | e2e |
|---|---|---|---|---|
| R1 ✅ | **Design schema v1 وقواعد الوصلات و JSON** | `core/schema.ts`: الأنواع (`behavior` لكل node، و `kind` و `protocol` لكل وصلة، والإطارات ومين جواها، والملاحظات، و `visualOnly`)، و `toJSON` و `fromJSON` مع validation، و `migrate()` للبوردات القديمة. و `core/edgeRules.ts`: `ruleFor(from, to)` بترجّع `{ kind, protocol, auto }`. الـ migration بتستخدمها علشان تدي كل وصلة قديمة نوعها | زرارين Export و Import (JSON بس) | export ثم import بيرجّع نفس البورد، والبورد القديمة بتفتح |
| R2 ✅ | **الوصلات** | مفيش جديد: بتستخدم `edgeRules` من R1 | الكلمة الباهتة على الوصلات الـ auto، والـ inspector في الوصلات اللي هي قرار design، و«غيّرها برضه» | الوصلة المعروفة بتاخد نوعها لوحدها، والـ service ↔ external بتفتح الاختيار |
| R3 ✅ | **Advanced** | `core/data.ts`: الـ 6 components وكل واحد بالـ behavior بتاعه (API Gateway، و Web Frontend، و Search Index، و Topic، و Scheduler/Cron، و 3rd-party API). والـ engine: الـ trigger بيولّد حمل في ميعاده، والـ topic بيدي نسخة لكل مشترك، والـ derived store بيتملي من وصلة async، والـ external ليه latency وممكن يقع. والـ custom ينفع يتصرف زي behavior من Advanced | الـ 6 في الدرج مع الباقيين، كل واحد في الـ category بتاعته، و«بيتصرف زي إيه؟» في الـ custom modal، وزرارين في الـ Simulation: «شغّل الـ cron دلوقتي» و«وقّع الـ 3rd party» | إضافة كل واحد، وأرقام الـ simulation عليه |
| R4 ✅ | **«رسم بس» والإطارات اللي بتقول مين جواها** | الـ engine بيعدّي الـ `visualOnly` من غير ما يحسبه، و `ownership(frames, nodes)` بترجّع مين جوه أنهي إطار. الإطارات نفسها موجودة أصلاً (`kind: 'rect'`) | اختيار «رسم بس» على الـ node، وكلمة owns على الإطار | node «رسم بس» مش بتتحسب |
| R5 ✅ | **أكتر من بورد، والنسخ، و SVG** | `core/boards.ts`: قايمة البوردات (جديدة، ونسخة، وتغيير اسم، ومسح)، ولقطات النسخ (بتتحفظ لوحدها كل فترة، أو بنسمّيها)، وكلها فوق إنترفيس الـ `Storage`. و `core/exportSvg.ts`: `toSVG(design)` | شريط الملف، وقايمة البوردات، وكلمة «اتحفظ»، وزرار Export SVG بينزّل الملف | بورد جديدة، والتبديل بين البوردات، والـ reload بيرجّع آخر بورد، والـ SVG بينزل |
| R6 | **مود تصميم ومود Simulation، والـ minimap** | المود حالة UI بس. مفيش logic جديد | في مود التصميم الـ scoreboard والـ dock بيستخبوا، والـ minimap سطر لوحده | التبديل بين المودين |
| R7 | **Companion contextual** | `core/hints.ts`: `nextHint(event, seen)` قواعد خالصة، زي البحث عن cron، أو أول derived store، أو أول custom component، أو تاني service من غير إطار | فقاعة يحيى، بنستخدم `Yehia` من الـ Build | الـ hint بيظهر مرة واحدة بس |
| R8 | **Use case: المقابلة (scripted)** | قايمة الـ use cases بتاعة الـ Playground (منفصلة عن تاسكات الـ Build، وبنفس الأنواع). وإنترفيس `Interviewer`، ونسخته scripted بتختار من الـ `Question` بتاعة الـ use case | درج المقابلة: الحاجات اللي عرفتها كـ chips، والشات، واقتراحات أسئلة | السؤال بيكشف الـ requirement |
| R9 | **Use case: التقييم (rules و sim)** | إنترفيس `Reviewer`، ونسخته بتحسب الـ score من الـ `StarRule` والـ `Requirement` والـ simulation، وبترجّع أهم 3 ملاحظات | درج التقييم: الـ score، و3 ملاحظات، و«الـ score جاي منين؟» | نفس البورد بتاخد نفس الـ score |

**الترتيب:** R1 الأول، لأن كل حاجة بعده بتقرا الـ schema بتاعه. بعده R2 و R3 و R4، ودول اللي بيخلّوا الأداة تنفع للرسم الحقيقي. وبعدين R5 و R6 و R7. وفي الآخر R8 و R9، ودول محتاجين قايمة الـ use cases بتاعة الكورس.

### مرحلة 2 (بعدين، مش دلوقتي)
- نسخة AI من `Interviewer`: اليوزر يسأل أي سؤال بكلامه، والـ AI يطابقه على `Question`.
- جزء الـ AI في `Reviewer`: الشرح والـ tradeoffs.
- `Storage` والـ auth بتوع منصة Yehia Tech، وننقل الـ components لـ Next.js (القواعد اللي فوق).
