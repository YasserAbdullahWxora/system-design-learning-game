# TDR-0006: الـ design system له وجهين: game shell حاد، والـ Playground بـ radius

Status: accepted        Date: 2026-12-08
Task: T-003, T-004        Decided by: Yasser

> اتكتب بأثر رجعي في 2026-12-15 من تاريخ الـ git والـ docs الموجودة؛ الـ "البدايل" هنا هي اللي ظاهرة من الـ docs، مش محضر اجتماع.

## السياق
الأصل (Yehia Tech) neo-brutalist: `--radius: 0`، حدود سودا، ظل صلب. الـ Playground أداة شغل بتتفتح ساعات، وبقى فيها panels عايمة كتير فوق الـ board.

## القرار
- نفس الـ tokens (ألوان، خطوط، حد أسود، ظل صلب) في الاتنين.
- الـ **game shell** (Learn/Build) يفضل `radius: 0`.
- الـ **Playground** («Ink & Paper»، تحت `.pg-shell`) بيستخدم radius **8–12px** وظل `0 3–4px 0 #000` للـ panels العايمة والأزرار، عشان الـ panels تتفصل بصريًا عن الـ board وتقلّ حدّتها.
- الموثّق في [design-system/](../../design-system/README.md) وهو المرجع الإجباري لأي تعديل UI.

## النتايج
- **بندفع:** قاعدتين radius لازم الـ agents يفهموهم؛ لذلك بنكتبهم صريحين في الـ design system.
- **نراجعه لما:** الـ Learn/Build يتنقلوا لـ React (نقرر نوحّدهم أو لأ).

## المراجع
commits: 8e3e27b، 21ac6eb. [tokens.md](../../design-system/tokens.md).
