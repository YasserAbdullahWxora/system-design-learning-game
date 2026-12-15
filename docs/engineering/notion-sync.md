# Notion sync (المرجع الوحيد)

كل الـ skills بتشاور على الملف ده بدل ما تكرر التفاصيل. الـ spec في الريبو هو الأصل للنص، وNotion هو الأصل لـ Assignee.

- الـ database: **System Design Tasks** · https://app.notion.com/p/43753313d7b18055a52ccea0fe1a15c8 · data source `collection://43753313-d7b1-81b2-b695-000b000307f9`
- الـ properties: Task, Task ID, Status, Reporter, Assignee, Priority, Type, PR, Summary (Created at وLast updated تلقائيين).
- لينك الصف محفوظ في الـ spec (حقل `Notion`). **ما تعملش fetch للـ database علشان تعرف الـ schema**؛ ده الـ schema.

## ثلاث لحظات بس (مش أكتر)

| اللحظة | اللي بيتعمل في Notion | اللي بيتعمل محليًا (بأمر واحد) |
|---|---|---|
| **plan** (task جديدة) | صف جديد: Task, Task ID, Status `To Do`, Reporter, Assignee, Priority, Type, Summary + body (Acceptance, Scope, Edge cases, Open questions, لينك الـ spec) | `npm run task -- new <slug> "<title>"` |
| **start** (implement) | `Status` = `In Progress` | `npm run task -- start T-NNN` |
| **finish** (finalize، بعد فتح الـ PR) | `Status` = `Shipped` و`PR` = الرابط | `npm run task -- done T-NNN --pr <url>` |

ملاحظات:
- **Reporter وAssignee:** من `git config user.name` / `user.email`. `notion-get-users` بالإيميل، وبعدين بالاسم، **مرة واحدة في الـ session** (احتفظ بالـ user id). ما تخمّنش. ملقيتوش؟ سيبه فاضي وقول كده.
- ما تمسحش أي property تانية. الـ Commit والـ Docs touched في الـ tracker بس.
- لو أدوات Notion مش متاحة: اعمل الجزء المحلي، وقول صراحة «Notion محتاج sync»، وما تكتبش إنه اتزامن.
- تغيير Acceptance/Scope/Edge cases/Open questions في الـ spec (مثلًا بعد `groom-task`) = حدّث الـ body بس.
