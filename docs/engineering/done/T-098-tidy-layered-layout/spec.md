# T-098: رتّب البورد: layered layout أوضح للكروت المتوصلة (wrap، أقل تقاطع، أسهم مش فوق بعض)

| Field | Value |
|---|---|
| Task | T-098 |
| Status | Shipped |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | P1 |
| Type | Fix |
| PR | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/66 |
| Summary | «رتّب البورد» لسه بيحط التصميم المتوصل في صف أفقي واحد والأسهم بتركب على بعض. نخليه layered layout بيلف على أكتر من صف، بأقل تقاطع، وبمسافة بين الأسهم. |
| Created | 2026-12-16 |
| Last updated | 2026-12-16 |

PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md) · Follow-up لـ [T-076](../../done/T-076-auto-layout-grid-by-category/spec.md) و[T-083](../../done/T-083-edges-exit-points-and-labels/spec.md) · Notion: https://app.notion.com/p/43853313d7b181c58c66f0f6e3098b50

## What / Why / How
**What:** T-076 صلّحت الكروت **غير المتوصلة** بس (grid حسب الـ category). الكروت المتوصلة لسه بتترتب بـ `tidyLayout` القديم: column لكل depth من الـ client. النتيجة (ملاحظة Yasser، 2026-12-16):
- أي chain (Client → CDN → LB → Service → Cache → DB …) بتطلع **صف أفقي واحد** طويل، والـ fit بيصغّر الـ zoom جدًا.
- الأسهم اللي بتعدّي أكتر من column (A → C فوق B)، والأسهم اللي بترجع لورا، والـ fan-in/fan-out بيعدّوا **فوق الكروت وفوق بعض**. T-083 خلّت لكل edge نقطة خروج وlane فبقت أوضح شوية، بس مكان الكروت نفسه لسه بيجبر الأسهم تتراكب.

**Why:** «رتّب البورد» هو الزرار اللي الـ candidate بيدوس عليه قبل ما يشرح. لو طلّع شريط طويل بـ zoom صغير وأسهم متشابكة، الشرح بيقف (نفس friction #1 في الـ UAT، PRD-0003).

**How:** (كل الـ rules في `core/`، ومن غير مكتبة: TDR-0002)
1. **Layering** (`core/layout.ts`): نفس `depthFromClient` (longest path من الـ client، الـ back edges متجاهلة). لو مفيش client: الـ sources (كروت مفيش سهم داخل عليها) هي depth 0 بدل ما كله يروح الـ grid. *unit:* `layeredLayout.test.ts`.
2. **Dummy points للأسهم الطويلة** (`core/layout.ts`): سهم بيعدّي أكتر من layer بياخد مكان (virtual slot) في كل layer بيعدّيها، علشان الـ ordering يحجز له lane وما يعدّيش فوق كارت. الـ slots دي بترجع في الـ output كـ `waypoints` للـ edge. *unit:* سهم A→C في chain A→B→C ما يقطعش الـ box بتاع B.
3. **Crossing reduction** (`core/layout.ts`): barycenter sweeps (down ثم up، 4 مرات على الأقل) بدل الـ sweep الواحد الحالي، ونحتفظ بأحسن ترتيب (أقل عدد تقاطعات). دالة `countCrossings` pure ومتغطية بـ unit test.
4. **Wrap** (`core/layout.ts`): لو عدد الـ layers أكتر من `maxCols` (بيتحسب من نسبة الـ viewport: `maxCols = clamp(round(sqrt(layers × aspect)), 3, 6)` تقريبًا)، الـ layers بتتقسم على **bands**: band 1 من الشمال لليمين، band 2 تحته من الشمال لليمين تاني (reading order، مش snake)، والسهم اللي بين band وband بينزل في الـ gap بين الصفين. الـ aspect بييجي من `BoardController` كـ option.
5. **Spacing للأسهم** (`core/layout.ts`): المسافة بين layer وlayer = `gapX + laneGap × (عدد الأسهم اللي بتعدّي الـ gap ده − 1)`، والمسافة بين الـ bands بنفس الفكرة، علشان كل سهم ياخد lane لوحده (T-083 lanes) ومايركبش على التاني.
6. **الكروت غير المتوصلة:** زي T-076 بالظبط (grid حسب الـ category)، بس جنب آخر band مش في آخر الصف الطويل.
7. **BoardController.tidy()** (`features/board/BoardController.ts`): يبعت الـ aspect، ويطبّق الـ waypoints كـ `bend` للأسهم الطويلة (بدل ما يمسح كل الـ bends)، وبعدين `fit()` زي دلوقتي. مفيش UI جديد.

Files:
- `web/src/core/layout.ts` (`tidyLayout`, `depthFromClient`, جديد: `countCrossings`, ordering, wrap, waypoints)
- `web/src/features/board/BoardController.ts` (`tidy()`)
- `web/src/features/board/geometry.ts` لو الـ waypoints محتاجة تتحوّل لـ lane/bend (T-083)
- `web/test/layoutGrid.test.ts` (لازم يفضل يعدّي) + `web/test/layeredLayout.test.ts` (جديد)
- `e2e/specs/uat-tidy-layered.spec.ts` (جديد)

## Acceptance criteria
- [x] [unit] **B** chain فيها 8 layers وaspect 16:9 = على الأقل 2 bands، ومفيش band أعرض من `maxCols` layers.
- [x] [unit] **B** مفيش كارتين متداخلين (overlap) في أي حالة من الـ fixtures (chain، fan-out، fan-in، diamond، back edge، 30 كارت).
- [x] [unit] **B** مفيش سهم بيعدّي من جوه box كارت مش طرف فيه (segment-vs-box على الـ waypoints).
- [x] [unit] **B** `countCrossings` بعد الترتيب ≤ قبله، وعلى fixture «WhatsApp-like» (الـ golden design بتاع الـ UAT) أقل من الـ layout الحالي.
- [x] [unit] بورد من غير client: الـ sources بتبقى depth 0 والمتوصل بيترتب layered مش grid.
- [x] [unit] الكروت غير المتوصلة لسه grid حسب الـ category (اختبارات T-076 بتعدّي من غير تعديل).
- [x] [e2e] **B** تصميم الـ UAT (16 كارت متوصلين): بعد «رتّب البورد» كل الكروت جوه الـ viewport والـ zoom ≥ 70% على 1440×900.
- [x] [e2e] أسهم متوازية بين نفس الـ layers المسافة بينها ≥ `laneGap` (مفيش سهمين على نفس الخط).
- [x] [e2e] «رتّب البورد» تاني مرة على بورد مترتّبة = toast «البورد مترتّبة أصلاً.» (deterministic).
- [ ] [UAT] في T-092: البورد بعد الترتيب «قابلة للشرح من غير drag يدوي» (≤ 2 drag).
- [ ] [manual] 60 كارت: الترتيب أقل من 100ms على الـ T3 profile بتاع T-088. (اتقاس unit بس من غير throttling: أقل من 100ms)

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## Scope
**In scope:** ترتيب الكروت المتوصلة (layers، ordering، wrap، spacing)، waypoints للأسهم الطويلة، sources كـ depth 0 لو مفيش client.
**Out of scope:** auto-layout وقت إضافة كارت (الترتيب بالزرار بس، علشان مايحرّكش حاجة المستخدم حطّها)؛ ترتيب جوه الـ frames (الـ frame بيتحرك ككتلة، task لوحدها لو احتجناها)؛ تغيير شكل الـ edge rendering نفسه (T-083)؛ اتجاه top→bottom كـ option (ممكن بعدين).

## Edge cases
- Back edges وcycles (retry، replication): تتجاهل في الـ layering وتتعمل route حوالين الـ band من برا.
- كارت عنده 6+ أسهم خارجة (fan-out): الـ layer اللي بعده بيطول، لازم الـ wrap يحسب الطول مش العدد بس.
- أكتر من client، أو أكتر من component منفصل (connected components): كل واحد يترتب لوحده وبعدين يتحطوا جنب بعض/تحت بعض.
- كروت متغيّر حجمها (`sized`): الأبعاد الحقيقية مش الـ default.
- Frames: الكروت اللي جوه frame مش بتتحرك (زي دلوقتي)، والـ layout بيتعامل معاها كعوائق ثابتة.
- البورد بتتحفظ بالـ `bend` الجديدة: البوردات القديمة تفتح زي ما هي (مفيش migration).

## Open questions
- Changed while building (2026-12-16): الـ wrap بقى **snake** (band 1 شمال → يمين، band 2 يمين → شمال…) مش reading order. السبب: في الـ reading order السهم من آخر band لأول اللي بعده لازم يرجع بالعرض فوق كل الكروت؛ في الـ snake بيلف حوالين آخر الـ bands برا كل الكروت. (يحسمها Yasser لو عايز يرجع للـ reading order)
- Assumed: من غير مكتبة (dagre/ELK) علشان الـ core يفضل من غير dependencies (TDR-0002) والـ bundle صغير؛ Sugiyama-lite بتاعنا كفاية لحد ~60 كارت. لو الـ unit tests ما وصلتش للأرقام، نكتب TDR ونقترح ELK.
- Assumed: في RTL الاتجاه زي ما هو (شمال → يمين)، لأن الـ board نفسه مش mirrored.
- Assumed: الـ waypoints بتتحفظ كـ `bend` عادية، فالمستخدم يقدر يسحبها بعد كده.

## Competitors
| Tool | Has it? | How | Source + date |
|---|---|---|---|
| PaperDraw | ❌ | الـ edges بتتداخل وبتعدّي فوق الكروت (spaghetti)، ومفيش auto-layout للتصميم المتوصل (verified). | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale | unknown | الـ README مابيذكرش layout؛ الـ app ما اتفتحش. | [breakscale/features.md](../../../competitors/breakscale/features.md) 2026-12-15 |
| systemInPain / System Design Sandbox | unknown | landing page بس. | [competitors/](../../../competitors/README.md) 2026-12-15 |

ما بحثناش online: الـ KB عمره أقل من 90 يوم، والسؤال هنا عن الـ algorithm بتاعنا مش عن ميزة عند حد تاني.

## Compatibility
- البوردات المحفوظة تفتح من غير تغيير، لأن الترتيب بيحصل بس لما المستخدم يدوس الزرار ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)). الـ `bend` field موجود أصلًا، فمفيش data shape جديد.
- مفيش تغيير في الأرقام (الـ simulation ما بتشوفش الأماكن) ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- UI: مفيش component جديد. سطر في [CHANGELOG](../../../design-system/CHANGELOG.md) وتحديث وصف «رتّب البورد» في [patterns.md](../../../design-system/patterns.md) وقت البناء.

## Risks
- **معروف بعد البناء:** سهم بيعدّي أكتر من band (مثلًا من band 1 لـ band 3) أو مالقاش صف فاضي ممكن لسه يعدّي فوق كارت: 2 من 1104 سهم على 200 تصميم عشوائي (كان 66 بالـ layout القديم). والأسهم اللي بترجع لورا (back edges) مش متغطية بالـ test.
- الـ wrap ممكن يخلّي سهم طويل بين الـ bands أصعب في القراية من الصف الواحد. التخفيف: الـ gap بين الـ bands بياخد lane لكل سهم، والـ unit test بيقيس التقاطعات.
- Sugiyama-lite ممكن يطلع ترتيب أسوأ من dagre في حالات كتير الأسهم. التخفيف: fixtures من الـ golden designs، ولو فشلت → TDR لـ ELK.
- الأداء على 60+ كارت: الـ sweeps O(layers × n log n)؛ نقيسها بـ perf spec بتاع T-088.

## Test plan
**ابدأ بـ test بيفشل يثبت المشكلة:** unit على chain بـ 8 layers بيأكد إنها مش صف واحد، وunit بيأكد إن سهم A→C مابيعدّيش من box B. بعدين:
- unit في `web/test/layeredLayout.test.ts` (fixtures: chain، fan-out، fan-in، diamond، back edge، من غير client، WhatsApp-like، 60 كارت).
- `web/test/layoutGrid.test.ts` لازم يعدّي من غير تعديل.
- e2e `e2e/specs/uat-tidy-layered.spec.ts` على 1440×900: viewport، zoom، lanes، deterministic.
- perf: `e2e/specs/perf.spec.ts` بـ 60 كارت.
- UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md).

## Review after a month
- Review date: 2027-01-15
- Outcome: -
