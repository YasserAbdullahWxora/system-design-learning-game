# T-099: UAT-2 fixes: الرقم مايسيبش أداة التوصيل، والكروت ماتقعش تحت الـ bars اللي تحت

| Field | Value |
|---|---|
| Task | T-099 |
| Status | Shipped |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | P1 |
| Type | Fix |
| PR | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/71 |
| Summary | الـ findings العالية من إعادة الـ UAT (T-092): «1» بيرجّع أداة التوصيل لـ select من غير رسالة، والكارت الـ 15 بيقع تحت «قبل ما تشغّل» و«ملاحظة». الاتنين بيوقّفوا الـ UAT عند 79.5% بدل 80%. |
| Created | 2026-12-16 |
| Last updated | 2026-12-17 |

PRD: - (fix، الـ scope ماتغيّرش) · TDR: none (fix لـ regression، مفيش قرار تقني جديد) · Notion: https://app.notion.com/p/43853313d7b181479326d4dc364046a3

## What / Why / How
**What:** إعادة الـ UAT ([uat-chat-2026-12-16.md](../../../uat-chat-2026-12-16.md)، قسم 5، finding #1 و#2):
1. أداة التوصيل شغالة ومفيش connect picker مفتوح، الرقم «1» بيختار أداة **select** (`TOOLS` في `BoardController.ts`: select = `KeyV`/`Digit1`). الـ clicks اللي بعدها بتحدد كروت بدل ما توصّل، فضاعت 4 وصلات. ده regression لمعيار [T-074](../../done/T-074-connect-keeps-every-edge/spec.md): «الرقم من غير picker مفتوح مايعملش حاجة ومايرجّعش الـ tool لـ select».
2. عند 1440×900، إضافة 15 كارت بالـ click بتحط الـ Worker تحت الـ bars المطوية «قبل ما تشغّل» و«ملاحظة» (`.pg-valid-stack`، `position: absolute` فوق الـ dock). الـ click بيقع على البار: مفيش وصلة ولا رسالة. ونفس الحكاية بعد «رتّب البورد» + fit (الـ Cache اتغطّى). السبب: `fitPad.bottom` بيتحسب من `dock.offsetHeight` بس، والـ stack بره الـ box بتاع الـ dock؛ و`freeSpot()` بيستخدم `H - 70` ثابت ومش بيبص لـ `fitPad.bottom` أصلاً. نفس الجذر بتاع finding #4 في [2026-12-16-big-design-tablet-dark](../../../ux-audits/2026-12-16-big-design-tablet-dark.md).

**Why:** الوصلة اللي بتضيع أو الكارت اللي مش قادر تدوس عليه بيحرج الـ candidate قدام الـ interviewer، وده اللي ماسك الـ UAT تحت الـ gate.

**How:**
- **core** (`web/src/core/boardKeys.ts`، جديد): قاعدة `toolKeyBlocked(code, tool)`: وأداة connect شغالة، أي `Digit0..9` محجوز للـ picker، فمن غير picker مايغيّرش الأداة. الحروف (V/H/R/T/E) وEsc زي ما هي. Unit test: `web/test/boardKeys.test.ts`.
- **controller** (`BoardController.onKey`): يسأل القاعدة قبل ما يدوّر على الأداة في `TOOLS`. الـ picker لما يكون مفتوح بياخد الرقم قبل الـ board (capture + `stopPropagation`)، فمش بيتغيّر.
- **controller** (`freeSpot`): الحد اللي تحت = `fitPad.bottom` (لو موجود) بدل `70` الثابتة، في الـ scan الأولاني وفي الـ packing.
- **UI screen** (`Playground` layout): `fitPad.bottom` = المسافة من تحت الشاشة لأعلى حاجة في الـ dock، يعني الـ dock **ومعاه** `.pg-valid-stack` و`.t-legend` لو ظاهرين، + 30. ويتحسب تاني لما الـ stack يظهر/يختفي/يتفتح (MutationObserver على الـ dock + ResizeObserver على الـ stack).
- **e2e**: `e2e/specs/uat-rerun-chat-16.spec.ts` (من T-092): نشيل `test.fail`، والـ run يطبع `coveredCards: 0`.

Files: `web/src/core/boardKeys.ts`, `web/src/core/index.ts`, `web/test/boardKeys.test.ts`, `web/src/features/board/BoardController.ts`, `web/src/features/playground/Playground.tsx`, `e2e/specs/uat-rerun-chat-16.spec.ts`

## Acceptance criteria
- [x] [unit] **B** `toolKeyBlocked('Digit1', 'connect')` = true؛ `KeyV` مع connect = false؛ `Digit1` مع select/hand = false
- [x] [e2e] **B** connect + «1» من غير picker: الأداة لسه connect (الـ test اللي كان `test.fail` بيعدّي من غيره)
- [x] [e2e] **B** 16 كارت و18 وصلة عند 1440×900: `coveredCards: 0`، ومفيش وصلة ضاعت
- [x] [e2e] الـ picker مفتوح + رقم: لسه بيختار النوع (الـ test الأولاني في نفس الـ spec)
- [x] [manual] بعد «رتّب البورد» عند 1440×900 مفيش كارت تحت الـ bars المطوية
- [x] [unit] `tsc --noEmit` و`vitest run` خضر

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## Scope
**In scope:** قاعدة الأرقام مع connect، حساب الـ bars في الـ auto-place والـ fit.
**Out of scope:** دمج الـ bars في chip واحد على الشاشات الصغيرة (design change أكبر؛ لو الـ pad ماكفاش على tablet نعملها task لوحدها)، وfindings #3–#8 من نفس الـ UAT.

## Edge cases
- الـ stack مفتوح (قايمة طويلة لحد 28vh): الـ pad بيكبر، فالـ fit الجاي بيصغّر أكتر. مقبول: المستخدم هو اللي فتحها.
- الـ traffic شغال: الـ stack مش ظاهر، والـ legend هو اللي فوق الـ dock، فبيتحسب هو.
- البورد مش Playground (Build/Learn): مفيش `fitPad`، فـ `freeSpot` يفضل على `70` زي الأول.
- Shift+1 (fit) لسه شغال مع connect: القاعدة بتمنع الأرقام من غير Shift بس.

## Open questions
- Assumed: الرقم مع connect ومن غير picker مايعملش حاجة خالص (من غير toast)، زي نص T-074.
- Assumed: الحل بالـ pad مش بالـ chip (الأصغر والأقل مخاطرة).

## Competitors
n/a (fix لـ regression عندنا؛ مقارنة PaperDraw في [uat-chat-2026-12-16.md](../../../uat-chat-2026-12-16.md)).

## Compatibility
- مفيش تغيير في شكل البيانات المحفوظة ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- الـ shortcuts 1–6 لسه شغالة لما الأداة مش connect؛ الـ keys panel نفسه ماتغيّرش.
- UI: مفيش component ولا token جديد؛ سطر في [design-system CHANGELOG](../../../design-system/CHANGELOG.md) عن سلوك الـ fit/auto-place.

## Risks
- الـ pad الأكبر بيقلل المساحة اللي الـ auto-place بيملاها، فالـ «الشاشة اتملت» ممكن تحصل بدري شوية (وبعدها بيعمل refit زي ما هو).

## Test plan
`cd web && npx tsc -p . --noEmit && npx vitest run` ؛ `E2E_TARGET=react E2E_PORT=<port> npx playwright test e2e/specs/uat-rerun-chat-16.spec.ts` + الـ specs اللي بتلمس الـ connect والـ fit (`uat-tidy-layered`, `uat-big-design-tablet-dark`).

## Review after a month
- Review date: 2027-01-16
- Outcome: -
