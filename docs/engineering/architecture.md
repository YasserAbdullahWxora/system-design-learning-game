# Architecture: تقسيم الكود لتلات طبقات

المرجع الإجباري لأي task فيها كود (`web/`). القرار نفسه في [TDR-0008](decisions/TDR-0008-three-layers-ui-components-core.md)، وبيكمّل [TDR-0002](decisions/TDR-0002-framework-free-core.md).

## الفكرة في سطر
**الـ UI بتعرض، الـ components بترسم حاجة صغيرة، والـ business logic كله في `core/` لوحده من غير React ولا DOM**، عشان نفصل الـ concerns ونختبر المنطق بـ unit tests من غير ما الـ UI تدخل المعادلة.

## الطبقات

| الطبقة | فين | بتعمل إيه | ممنوع فيها |
|---|---|---|---|
| **1. UI (screens)** | `web/src/features/*/<Screen>.tsx`، `web/src/app/` | تركّب الـ components وتربطها بالـ state والـ `core`، وتتعامل مع الـ routing والـ layout | قاعدة لعبة أو حساب (لا `if` على نوع component، لا أرقام capacity، لا validation) |
| **2. Components** | `web/src/features/*/*.tsx` الصغيرة (Icon، ConfirmDialog، Toasts، ComponentTip…) والـ CSS بتاعها | تعرض حاجة من الـ props وتطلّع events (`onX`) | الوصول لـ `localStorage` أو الشبكة، وأي قرار business، وأي import من `features/` تانية |
| **3. Business logic** | `web/src/core/` | الـ engine، الـ estimate، الـ validation، الـ layout، الـ boards (versioning وmigration)، الـ templates، الـ share… كله TypeScript نقي | `react`، `document`، `window`، `localStorage` مباشرة (الـ storage بيتحقن عن طريق `KeyValueStorage` من [types.ts](../../web/src/core/types.ts))، أي import من `features/` أو `app/` |

الـ glue بين الطبقات (مش business): الـ stores (`use*Store.ts`) والـ hooks (`app/use*.ts`) والـ controllers (`BoardController.ts`). دول بيحوّلوا بين الـ UI والـ `core`، ومحدّش بيحط فيهم قاعدة جديدة.

## اتجاه الـ dependencies (سهم واحد بس)

```
UI (screens)  →  components
     │
     ▼
stores / hooks / controllers  →  core/
core/  →  (مفيش حاجة، بس core/ نفسها)
```

- `core/` مبيعرفش حاجة عن اللي فوقه. لو محتاج حاجة من برا (storage، وقت، random) تتبعت له كـ argument أو interface.
- الـ components مبتعرفش `core/` غير الـ **types** (والـ display helpers البسيطة زي `fmtBytes`).
- مفيش import دايري، ومفيش `features/A` بتستورد من `features/B`. اللي مشترك ينزل لـ `core/` (لو منطق) أو لـ component مشترك.

## إزاي تقرر الكود الجديد يروح فين

1. فيه قاعدة، حساب، قرار، validation، شكل data، أو rule من قواعد اللعبة؟ → **`core/`** ومعاه test في `web/test/`. حتى لو الـ UI هي الوحيدة اللي هتناديه النهاردة.
2. بيرسم حاجة من props وبيطلّع events؟ → **component**.
3. بيجمّع components ويقرا state ويناديه `core`؟ → **UI (screen)** أو **store/hook**.
4. مش متأكد؟ اسأل: «أقدر أكتب له unit test من غير ما أفتح React؟» لو آه، مكانه `core/`.

## الاختبار (ده هدف التقسيم)

| بتختبر إيه | إزاي | فين |
|---|---|---|
| منطق `core/` | `vitest` مباشرة (من غير browser ولا DOM). property tests وgolden snapshots للأرقام | `web/test/*.test.ts` |
| منطق نقي موجود جنب الـ UI (geometry، slides…) | نفس الطريقة، من غير React | `web/test/` |
| الـ UI والتفاعل | Playwright e2e | `e2e/specs/` |

قاعدة: **أي منطق جديد بيتكتب test ليه في `web/test/` من غير ما يتفتح component**. لو اضطريت تعمل render للـ UI عشان تختبر قاعدة، القاعدة في المكان الغلط.
الأوامر: `cd web && npx tsc -p . --noEmit && npx vitest run`.

## الوضع الحالي بصراحة (اتراجع في 2026-12-15)

- `core/` نضيفة: مفيش `react` ولا `document`/`window` في كودها، والـ storage متحقن. (`boards.ts` و`custom.ts` بيشيروا لـ `localStorage` في تعليق بس.)
- في ملفات `.ts` نقية جنب الـ UI (`features/board/geometry.ts`، `slides.ts`، `features/playground/pricing.ts`…): مقبولة طالما من غير React/DOM ومختبرة. لو بقت قواعد لعبة، تتنقل لـ `core/`.
- [BoardController.ts](../../web/src/features/board/BoardController.ts) كبير (~1300 سطر) وبيتعامل مع الـ DOM والأحداث. **ما بنضيفش فيه قاعدة جديدة**؛ أي منطق جديد بيتطلّع لـ `core/` ويتختبر، والـ controller بينادي عليه بس.
- `legacy/` (JS قديم) برا القواعد دي، ومش بنضيف فيه حاجة جديدة.

## قبل ما تقفّل (checklist)

- [ ] أي قاعدة جديدة في `core/` ومعاها test في `web/test/`.
- [ ] `core/` من غير `react` و`document` و`window` و`localStorage` مباشر (`grep` عليهم).
- [ ] الـ components بتاخد props وبتطلّع events، من غير business.
- [ ] مفيش import من `features/` لـ `features/` تانية.
- [ ] الـ spec بتقول لكل خطوة في الـ How هي في أنهي طبقة (UI / component / core).
