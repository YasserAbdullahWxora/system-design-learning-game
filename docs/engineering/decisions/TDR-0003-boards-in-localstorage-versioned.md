# TDR-0003: البوردات في localStorage بـ schema بيتعمله version وmigration، من غير backend

Status: accepted        Date: 2026-12-09
Task: T-013, T-021, T-032        Decided by: Yasser

> اتكتب بأثر رجعي في 2026-12-15 من تاريخ الـ git والـ docs الموجودة؛ الـ "البدايل" هنا هي اللي ظاهرة من الـ docs، مش محضر اجتماع.

## السياق
المنتج بيتنشر static؛ مفيش حسابات ولا server. المستخدم لازم شغله ما يضيعش، والبوردات القديمة لازم تفتح بعد كل تحديث.

## القرار
- البوردات (ونسخها) في `localStorage` تحت مفاتيح `sd2:*`/`sd3:*` ([boards.ts](../../../web/src/core/boards.ts)).
- الـ design له `schema version`؛ **أي field جديد لازم يفتح البوردات القديمة من غير تعديل**، عن طريق `migrateDesign` ([nodeConfig.ts](../../../web/src/core/nodeConfig.ts)). ده شرط في كل spec (`plan-new-feature` بيسأل عنه).
- فشل الحفظ بيظهر banner، وتابين مفتوحين ما بيكتبوش فوق بعض (D6).

## البدايل اللي اتشافت
| البديل | ليه لأ |
|---|---|
| backend وحسابات | بره الـ scope دلوقتي؛ collaboration لايف في «بعدين» ([plan-playground-product](../../plan-playground-product.md)) |
| IndexedDB | الحجم الحالي مش محتاجه؛ نراجع لو البوردات كبرت |

## النتايج
- **بندفع:** حد الـ localStorage (~5MB)، وشغل المستخدم مربوط بالمتصفح؛ الحل المؤقت الـ share link (TDR-0004) والـ export.
- **نراجعه لما:** نضيف حسابات أو collaboration.

## المراجع
commits: 6ad9353 (R1)، 37e212f (D6).
