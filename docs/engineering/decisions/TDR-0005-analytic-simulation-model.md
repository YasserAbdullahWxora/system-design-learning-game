# TDR-0005: الـ simulation نموذج تحليلي (queueing) مش benchmark

Status: accepted        Date: 2026-12-14
Task: T-029, T-031, T-050, T-057        Decided by: Yasser

> اتكتب بأثر رجعي في 2026-12-15 من تاريخ الـ git والـ docs الموجودة؛ الـ "البدايل" هنا هي اللي ظاهرة من الـ docs، مش محضر اجتماع.

## السياق
عايزين أرقام (success، latency، p95، bottleneck، SPOF) تتحسب لحظيًا في المتصفح وتتشرح، من غير ما نبني discrete-event simulator تقيل ولا نوهم المستخدم إنها قياس حقيقي.

## القرار
- **flow model تحليلي** في [engine.ts](../../../web/src/core/engine.ts): الحمل بيتوزّع على الـ graph، والـ latency بمعادلة queueing (`service ÷ (1 − ρ)`، overload ناعم من 90%) (C4).
- كل رقم **بيتشرح**: معادلته وسببه والـ lever اللي يغيّره ([plan-metrics-decisions](../../plan-metrics-decisions.md)).
- صفحة Help صريحة: «بتحسب إيه ومبتحسبش إيه» (C7)؛ ده نموذج مش benchmark.
- بنثبّت الأرقام بـ **invariants** (ok+fail=total، مفيش NaN) على 1000 graph (C1)، وبـ **golden designs** للـ use cases (C6). أي تغيير في المعادلة لازم يحدّث الـ snapshots عن قصد.

## البدايل اللي اتشافت
| البديل | ليه لأ |
|---|---|
| discrete-event simulation | أبطأ، ويدّي إحساس دقة كاذب لمدخلات تقريبية |
| أرقام ثابتة لكل component | مفيش علاقة بين التصميم والنتيجة، وده غرض المنتج |

## النتايج
- **بنكسب:** سريع، قابل للتفسير، قابل للاختبار.
- **بندفع:** مش بيمثّل tail latency الحقيقي ولا الـ burstiness، وده معلن للمستخدم.

## المراجع
commits: 2d0f031 (C1)، b5b7ffc (C4)، 25a68c1 (C7)، 2cd452c (C6).
