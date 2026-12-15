# TDR-0001: الانتقال لـ React (Vite + TypeScript) شاشة بشاشة، والـ legacy متجمّد

Status: accepted        Date: 2026-12-08
Task: T-001..T-009        Decided by: Yasser

> اتكتب بأثر رجعي في 2026-12-15 من تاريخ الـ git والـ docs الموجودة؛ الـ "البدايل" هنا هي اللي ظاهرة من الـ docs، مش محضر اجتماع.

## السياق
اللعبة كانت vanilla JS من غير build ([legacy/](../../../legacy/)). الـ Playground بقى منتج لوحده ومحتاج state معقد (board، simulation، undo، استيراد/تصدير) وtypes وtests.

## القرار
React + Vite + TypeScript في [web/](../../../web/)، بنهاجر **شاشة شاشة** والاتنين عايشين في نفس الريبو. بعد ما الـ Playground اتنقل (المرحلة 1)، الـ legacy **متجمّد**: مفيش features جديدة فيه. الـ e2e suite واحدة بتشتغل على الاتنين (`E2E_TARGET`). الخطة: [plan-react-migration.md](../../plan-react-migration.md).

## البدايل اللي اتشافت
| البديل | ليه لأ |
|---|---|
| إعادة كتابة كاملة مرة واحدة | بيوقف المنتج أسابيع ومفيش طريقة نقارن الشكل |
| نكمّل vanilla | الـ state والـ types والـ tests بقت أغلى من اللي نكسبه |

## النتايج
- **بنكسب:** types، unit tests (`web/test`)، components بتتعاد استخدامها.
- **بندفع:** الـ tokens والـ CSS لسه في `legacy/css/styles.css` والـ React بيستورده (تقسيمه لاحقًا).
- **نراجعه لما:** الـ Learn والـ Build كمان يتنقلوا، فنشيل `legacy/`.

## المراجع
commits: fc3191c، 5b8dd5a، b89a413.
