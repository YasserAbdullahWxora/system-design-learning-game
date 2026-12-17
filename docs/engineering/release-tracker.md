# Release tracker

سجل **كل task** اتعمل في المنتج، بالترتيب. كل task ليها رقم `T-NNN` ثابت ومش بيتعاد استخدامه.
ده مصدر الحقيقة لـ «إيه اللي اتعدّل، وإمتى، وبواسطة مين، وفي أنهي PR».

> الـ agents: لازم تقرأ الملف ده قبل ما تبدأ task (آخر رقم = آخر سطر)، وتضيف سطرك **في نفس الـ PR** (انظر [AGENTS.md](../../AGENTS.md)).

## القواعد

1. **الرقم:** آخر رقم في الجدول + 1. مفيش أرقام بتتخطى ومفيش تكرار. لو في PR بيتعمل على التوازي واتعارضوا في الرقم، اللي بيتعمله rebase ثاني بياخد الرقم اللي بعده.
2. **Status:** `planned` (متخطّطة ومعاها spec، لسه ما بدأتش) ← `in progress` ← `shipped` (في الـ PR/commit نفسه قبل الـ merge). `dropped` لو اتلغت (وبنسيب السطر). الـ task المخططة لها فولدر في [version-N/](v1/README.md) وفيه `spec.md`، والعمود الأخير بيلينك عليه.
3. **كل سطر بيقول:** العنوان، التاريخ، الـ ID القديم لو في (A1/C12/D10 و P0.1/P1.2 من [plan-playground-product](../plan-playground-product.md)، وهي الخطة اللي كانت بتستخدم أرقامها)، الـ PR أو الـ commit، والـ docs اللي اتلمست.
4. **الـ docs اللي اتلمست:** `TDR-NNNN` لو في قرار تقني، `PRD-NNNN` لو الـ scope اتغيّر، `DS` لو الـ design system اتعدّل (وده معناه سطر في [CHANGELOG](../design-system/CHANGELOG.md))، أو `-` لو مفيش.
5. الأسطر القديمة (T-001 لـ T-077) اتبنت **من تاريخ الـ git يوم 2026-12-15**: مفيش PR numbers لأغلبها (الـ commit هو المرجع)، والـ docs اللي اتلمست فاضية لأنها ماكانتش بتتسجّل وقتها.

6. **Notion:** كل صف هنا ليه صف بنفس الـ Task ID في Notion (System Design Tasks). T-074..T-093 متزامنين؛ T-001..T-073 ما اتنقلوش (تاريخ بس، من الـ git).

## السيكونس الإجباري لأي task

```
اقرأ AGENTS.md + engineering/ + design-system/   ->   plan (spec)   ->   سجّل T-NNN (in progress)
  ->   قرار جديد؟ TDR   ->   scope اتغيّر؟ PRD   ->   UI اتغيّر؟ design-system + CHANGELOG
  ->   build + tests   ->   T-NNN = shipped + npm run check:docs   ->   finalize-task
```

## الجدول

| Task | العنوان | التاريخ | ID قديم | PR / commit | Status | Docs اللي اتلمست |
|---|---|---|---|---|---|---|
| T-001 | React migration step 1: the game core as framework-free TypeScript with parity tests | 2026-12-08 | - | `fc3191c` | shipped | - |
| T-002 | Split the repo into legacy/ and web/ | 2026-12-08 | - | `5b8dd5a` | shipped | - |
| T-003 | Playground: Ink & Paper cards with right-angle arrows | 2026-12-08 | - | `8e3e27b` | shipped | - |
| T-004 | Playground: Canvas-first layout (rail, drawer, scoreboard, dock) | 2026-12-08 | - | `21ac6eb` | shipped | - |
| T-005 | React migration step 2: board adapter | 2026-12-08 | - | `fe0d456` | shipped | - |
| T-006 | React migration step 3: Use cases + Help tabs and full screen | 2026-12-08 | - | `00ea49b` | shipped | - |
| T-007 | React migration step 4: simulation panel | 2026-12-08 | - | `bdf9e8f` | shipped | - |
| T-008 | React migration step 5: saving and custom components | 2026-12-08 | - | `f2094c5` | shipped | - |
| T-009 | React migration step 6: the board itself in React | 2026-12-08 | - | `8ceb1cd` | shipped | - |
| T-010 | Build as a work simulation in React (sprint board, ask/draw/submit) | 2026-12-08 | - | `5b4b51e` | shipped | - |
| T-011 | Playground as a real tool: UI POC and tasks R1-R9 | 2026-12-09 | R1-R9 | `ebf8a13` | shipped | - |
| T-012 | Traffic legend and plain tasks board in Build | 2026-12-09 | - | `e9d6d3f`, `67a934c` | shipped | - |
| T-013 | Design schema v1, edge rules (JSON export removed later) | 2026-12-09 | R1 | `6ad9353` | shipped | - |
| T-014 | Tasks board reads right to left | 2026-12-09 | - | `6a1e8ac` | shipped | - |
| T-015 | Frames resize from four corners; live numbers inside cards; tidy board | 2026-12-09 | - | `29e114f`, `213ad20` | shipped | - |
| T-016 | Arrow labels and the arrow inspector | 2026-12-09 | R2 | `fd0ad7c` | shipped | - |
| T-017 | Use cases: cache-aside and Database to Replica | 2026-12-09 | - | `1274eaf` | shipped | - |
| T-018 | Build: chat with Yehia beside the board; clearer arrow words | 2026-12-09 | - | `251404b`, `af4f1c0`, `13fd81e` | shipped | - |
| T-019 | Advanced components (Gateway, Frontend, Search, Topic, Cron, 3rd party) | 2026-12-09 | R3 | `d148dd6` | shipped | - |
| T-020 | Visual-only components and frames that say who is inside | 2026-12-09 | R4 | `06e0696` | shipped | - |
| T-021 | Many boards, their versions, Export SVG | 2026-12-09 | R5 | `0ded8ee` | shipped | - |
| T-022 | Clean board and a run-only side panel | 2026-12-09 | - | `9f547e9` | shipped | - |
| T-023 | Requirements per use case, checked with a fix per miss | 2026-12-10 | - | `a3cd8f8` | shipped | - |
| T-024 | Resizable cards, arrow bends, edge rules, connect picker, estimator | 2026-12-10 | - | `10a2093` | shipped | - |
| T-025 | Export the board as SVG, PNG and PDF | 2026-12-10 | - | `0dcb132`, `d51d77b` | shipped | - |
| T-026 | Wires you can shape; wire labels show only the protocol | 2026-12-10 | - | `ad4ba39`, `dbd92e6` | shipped | - |
| T-027 | Estimation: the math behind every number | 2026-12-10 | A1 | `ade95f1` | shipped | - |
| T-028 | Estimation: each board keeps its own numbers | 2026-12-10 | A2 | `a6c5840` | shipped | - |
| T-029 | Simulation invariants and property tests over 1000 random graphs | 2026-12-14 | C1 | `2d0f031` | shipped | - |
| T-030 | A 3rd-party API counts as one SPOF | 2026-12-14 | C5 | `3c697a1` | shipped | - |
| T-031 | Engine: arrow traffic types, per-node instances/capacity/hit rate, p95 | 2026-12-14 | C2, C3, C4 | `b5b7ffc` | shipped | - |
| T-032 | Persistence: refused-save banner, two tabs do not overwrite each other | 2026-12-14 | D6 | `37e212f` | shipped | - |
| T-033 | Use cases: Chat, Payments, Search, Notifications, Ride-hailing | 2026-12-14 | B3 | `f698d9a` | shipped | - |
| T-034 | Share link in the URL fragment, opened read-only | 2026-12-14 | D3 | `a35feb3` | shipped | - |
| T-035 | Error boundary with a recovery screen | 2026-12-14 | D8 | `ec53c1a` | shipped | - |
| T-036 | Arrow inspector picks what a connection carries | 2026-12-14 | C2 UI | `b793f16` | shipped | - |
| T-037 | Export PDF as a design doc | 2026-12-14 | D2 | `01339bf` | shipped | - |
| T-038 | Estimation: storage over the years and tiered monthly cost | 2026-12-14 | A3, A4 | `763440d` | shipped | - |
| T-039 | Import: paste a Mermaid flowchart, export as Mermaid | 2026-12-14 | D4 | `86b623a` | shipped | - |
| T-040 | Import: draw.io and Excalidraw files | 2026-12-14 | D5 | `0066869` | shipped | - |
| T-041 | Templates core: a use case is drawing, requirements, estimate and brief | 2026-12-14 | B1, B2, B5, B7 | `13b7fcd` | shipped | - |
| T-042 | Templates UI: gallery search and filters, save board as template | 2026-12-14 | B1, B2, B5, B7 UI | `ff99ab5` | shipped | - |
| T-043 | Per-node config UI: instances / capacity / hit rate | 2026-12-14 | C3 UI | `48aa915` | shipped | - |
| T-044 | p95 next to latency in the simulation panel | 2026-12-14 | C4 UI | `aaae2a6` | shipped | - |
| T-045 | Validation before the run | 2026-12-14 | C8 | `5d715d1` | shipped | - |
| T-046 | Layers: hide/show frames, details, notes, drawing-only | 2026-12-14 | D9 | `04e99f0` | shipped | - |
| T-047 | Performance: memoized cards and arrows, perf tests | 2026-12-14 | D14 | `5040acf` | shipped | - |
| T-048 | A note attached to a component, included in exports | 2026-12-14 | D12 | `f66bd35` | shipped | - |
| T-049 | Design / simulation mode and a minimap | 2026-12-14 | D13 | `fdd62fd` | shipped | - |
| T-050 | Golden designs: use-case numbers pinned in snapshots | 2026-12-14 | C6 | `2cd452c` | shipped | - |
| T-051 | Presentation mode: frames play as slides | 2026-12-14 | D10 | `7bcb406` | shipped | - |
| T-052 | A card says why requests fail, with the fix | 2026-12-14 | C9 | `0f87f49` | shipped | - |
| T-053 | Pin a run and compare the next one | 2026-12-14 | C10 | `676743b` | shipped | - |
| T-054 | Estimate: build the board from it and set it beside the simulation | 2026-12-14 | A5, A6 | `37754e3` | shipped | - |
| T-055 | Ctrl+K command palette, keyboard access, focus ring | 2026-12-14 | D15 | `db0d854` | shipped | - |
| T-056 | Breaking point and a cleaner simulation panel | 2026-12-14 | C11, C13 | `cef1e07` | shipped | - |
| T-057 | Help page: what the simulation computes and does not | 2026-12-14 | C7 | `25a68c1` | shipped | - |
| T-058 | Cloud names per board (AWS / GCP / Azure) | 2026-12-14 | D11 | `d9f9fb1` | shipped | - |
| T-059 | Other solutions of a use case, and miniature incidents | 2026-12-14 | B4, B6 | `f609c7b` | shipped | - |
| T-060 | Autoscaling with warmup and cost | 2026-12-14 | C16 | `8a19333` | shipped | - |
| T-061 | Retries, timeouts, retry storm, Rate Limiter, Circuit Breaker | 2026-12-14 | C17 | `8464964` | shipped | - |
| T-062 | Node config (autoscale, retries, timeout, limiter, breaker) behind a toggle | 2026-12-14 | - | `f6315ad` | shipped | - |
| T-063 | Traffic that changes over time (spike, ramp, day, herd) | 2026-12-14 | C15 | `904c28d` | shipped | - |
| T-064 | Fault experiments with a result | 2026-12-14 | C12 | `0aef8fd` | shipped | - |
| T-065 | Cache modes (cache-aside, write-through, write-behind) | 2026-12-14 | C18 | `dd4bddf` | shipped | - |
| T-066 | Workers sized to the backlog | 2026-12-14 | C19 | `0fcfae8` | shipped | - |
| T-067 | Latency between regions | 2026-12-14 | C20 | `d0fb03c` | shipped | - |
| T-068 | Playground on tablets: panels take turns, 44px touch targets | 2026-12-14 | - | `61a5e6c` | shipped | - |
| T-069 | Mermaid subgraphs as frames, round-trip positions and copies | 2026-12-15 | - | `bb8b22e` | shipped | - |
| T-070 | Rename any card; names and notes survive Mermaid | 2026-12-15 | - | `6b8a56f` | shipped | - |
| T-071 | Playground UX fixes: in-app delete confirm, auto-connect, foldable problems | 2026-12-15 | - | `a623ae7` | shipped | - |
| T-072 | Card bar: tidy wrapped layout, slides back inside the board | 2026-12-15 | - | `666bb6f` | shipped | - |
| T-073 | Card bar: iOS-style settings list | 2026-12-15 | - | `9d591e0` | shipped | - |
| T-074 | Connect: outside click keeps the recommended type | 2026-12-15 | P0.1 | `7e5a061` | shipped | [spec](done/T-074-connect-keeps-every-edge/spec.md) |
| T-075 | Presentation: slides clear of the bar and follow the board | 2026-12-15 | P0.3 | `11192bc` | shipped | [spec](done/T-075-presentation-fit-and-titles/spec.md) |
| T-076 | Layout: loose cards tidy into a category grid | 2026-12-15 | P0.2 | `128ca12` | shipped | [spec](done/T-076-auto-layout-grid-by-category/spec.md) |
| T-077 | Docs and skills: UAT report, deploy-readiness plan, competitor notes | 2026-12-15 | - | `ea0a0bf` | shipped | - |
| T-078 | Design system كمرجع، فولدر engineering (TDR وPRD)، الـ release tracker، وقواعد AGENTS.md، وتعديل plan-new-feature وfinalize-task | 2026-12-15 | - | commit مباشر على `main` | shipped | TDR-0001..0007, PRD-0001..0002, DS |
| T-079 | P1.1: Validation: الفرق بين «مشكلة» و«ملاحظة» | 2026-12-15 | P1.1 | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/53 | shipped | DS: patterns · [spec](done/T-079-validation-problem-vs-note/spec.md) |
| T-080 | P1.2: الـ region من قايمة | 2026-12-15 | P1.2 | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/55 | shipped | [spec](done/T-080-region-from-a-list/spec.md) · DS |
| T-081 | P1.3: الـ estimator أثناء الـ simulation ماياخدش الشاشة | 2026-12-15 | P1.3 | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/56 | shipped | [spec](done/T-081-simulation-keeps-the-zoom/spec.md) · DS |
| T-082 | P1.4: Catalog: WebSocket Gateway وPush Notification وService | 2026-12-15 | P1.4 | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/57 | shipped | [spec](done/T-082-catalog-websocket-push-service/spec.md) · DS |
| T-083 | P1.5: الـ edges: نقطة خروج لكل edge وlabels أكبر في الـ presentation | 2026-12-15 | P1.5 | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/58 | shipped | [spec](done/T-083-edges-exit-points-and-labels/spec.md) · DS |
| T-084 | P2.1: toast بعد التصدير | 2026-12-15 | P2.1 | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/61 | shipped | [spec](done/T-084-export-toast/spec.md) · DS |
| T-085 | P2.2: الـ frame الجديد يفتح في وضع تعديل الاسم | 2026-12-15 | P2.2 | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/62 | shipped | [spec](done/T-085-new-frame-opens-in-rename/spec.md) · DS |
| T-086 | P2.3: صياغة اتجاه الـ picker في الـ RTL | 2026-12-15 | P2.3 | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/63 | shipped | [spec](done/T-086-picker-arrows-wording/spec.md) · DS |
| T-087 | P2.4: triple-click جوه حقل الـ settings مايقفلش الـ panel | 2026-12-15 | P2.4 | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/64 | shipped | [spec](done/T-087-settings-triple-click/spec.md) · DS |
| T-088 | M1: قياس الأداء عند 16+ node مع الـ simulation | 2026-12-15 | M1 | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/65 | shipped | [spec](done/T-088-measure-perf-16-nodes-with-simulation/spec.md) · perf report, perf-scorecard |
| T-089 | M2: التأكد إن PNG وSVG وPDF بينزلوا فعلًا | 2026-12-15 | M2 | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/67 | shipped | [spec](done/T-089-export-download-e2e/spec.md) |
| T-090 | M3: tablet وdark mode على التصميم الكبير | 2026-12-15 | M3 | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/68 | shipped | [spec](done/T-090-tablet-and-dark-mode-big-design/spec.md) |
| T-091 | M4: اختبار على 3 مستخدمين حقيقيين | 2026-12-15 | M4 | - | planned | [spec](v1/T-091-real-user-test/spec.md) |
| T-092 | UAT-2: إعادة الـ UAT ومقارنة الأرقام | 2026-12-15 | UAT-2 | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/72 | shipped | [spec](done/T-092-re-run-uat-and-compare/spec.md) |
| T-093 | قالب الـ task (task-template.md)، وقاعدة بيانات Notion «System Design Tasks» (Board وجدول)، ومزامنة T-074..T-092 معاها | 2026-12-15 | - | commit مباشر على `main` | shipped | DS: لا · [template](task-template.md) |
| T-094 | قالب الـ task بالترتيب الجديد (من غير Commit/Legacy ID/Docs touched/Version/Spec)، وskills جديدة: implement-task وgroom-task | 2026-12-15 | - | commit مباشر على `main` | shipped | [template](task-template.md) |
| T-095 | Architecture doc (UI / components / core) وTDR-0008، والـ rules والـ skills بتقرأه | 2026-12-15 | - | commit مباشر على `main` | shipped | TDR-0008 |
| T-096 | تبسيط الـ AI workflow لتوفير الـ context: `npm run task` (new/start/done/pr) للسجلات المحلية، `notion-sync.md` مرجع واحد، AGENTS.md بيقول اقرا بقدر الـ task، وplan/implement/finalize أقصر | 2026-12-15 | - | [PR #52](https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/52) | shipped | [notion-sync](notion-sync.md) |
| T-097 | Specs: version-1 بقى v1، وفولدر done/ للـ tasks الـ Shipped (والـ task script بينقلها) | 2026-12-15 | - | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/59 | shipped | [spec](done/T-097-done-folder-and-v1/spec.md) · AGENTS.md, skills |
| T-098 | رتّب البورد: layered layout أوضح للكروت المتوصلة (wrap، أقل تقاطع، أسهم مش فوق بعض) | 2026-12-16 | - | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/66 | shipped | [spec](done/T-098-tidy-layered-layout/spec.md) · DS |
| T-099 | UAT-2 fixes: الرقم مايسيبش أداة التوصيل، والكروت ماتقعش تحت الـ bars اللي تحت | 2026-12-16 | - | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/71 | shipped | [spec](done/T-099-uat2-connect-digit-and-bottom-bars/spec.md) · DS |
| T-100 | الـ AI workflow: CI للـ gates، code review قبل الـ finalize، أرقام T من غير تصادم، record-tdr، وskills لـ Cursor | 2026-12-17 | - | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/69 | shipped | [spec](done/T-100-ai-workflow-gates/spec.md) · TDR-0009, AGENTS.md, skills |
| T-101 | الـ finalize ما يمسحش فولدر worktree ميت لو فيه process شغال | 2026-12-17 | - | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/70 | shipped | [spec](done/T-101-skip-busy-worktree-folders/spec.md) · skills |
