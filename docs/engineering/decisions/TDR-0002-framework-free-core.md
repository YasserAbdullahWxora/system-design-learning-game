# TDR-0002: منطق اللعبة في `core/` TypeScript من غير framework، ومعاه parity tests

Status: accepted        Date: 2026-12-08
Task: T-001        Decided by: Yasser

> اتكتب بأثر رجعي في 2026-12-15 من تاريخ الـ git والـ docs الموجودة؛ الـ "البدايل" هنا هي اللي ظاهرة من الـ docs، مش محضر اجتماع.

## السياق
الـ engine والـ data والـ validation كانوا في `legacy/js/engine.js` و`data.js`. لازم الأرقام تفضل زي ما هي أثناء النقل.

## القرار
[web/src/core/](../../../web/src/core/) فيه كل المنطق (engine، estimate، layout، boards، templates…) **من غير React ولا DOM**. الـ UI في `features/`. اتنقل بـ **parity tests** تقارن بالـ legacy (`web/test/parity.*`)، وبعدها اتضاف property tests (C1) وgolden snapshots (C6).

## النتايج
- **بنكسب:** أي رقم يتختبر بـ vitest من غير browser؛ نقدر نعيد استخدام الـ core (export، share، لاحقًا CLI/AI-builder).
- **قاعدة:** أي منطق جديد بيتحط في `core/` ومعاه test؛ الـ UI بيناديه بس.

## المراجع
commit: fc3191c. [plan-playground-product.md](../../plan-playground-product.md) (C1، C6).
