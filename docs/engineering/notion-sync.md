# Notion sync (المرجع الوحيد)

كل الـ skills بتشاور على الملف ده بدل ما تكرر التفاصيل. الـ spec في الريبو هو الأصل للنص، وNotion هو الأصل لـ Assignee.

- الـ database: **System Design Tasks** · https://app.notion.com/p/43753313d7b18055a52ccea0fe1a15c8 · data source `collection://43753313-d7b1-81b2-b695-000b000307f9`
- الـ properties: Task, Task ID, Status, Reporter, Assignee, Priority, Type, PR, Summary (Created at وLast updated تلقائيين).
- لينك الصف محفوظ في الـ spec (حقل `Notion`). **ما تعملش fetch للـ database علشان تعرف الـ schema**؛ ده الـ schema.

## أيقونة الصفحة والتمبلت (لكل صف)

الأيقونة والـ callout اللي تحت العنوان بيتحددوا من `Type`. الـ callout هو أول block في الـ body، قبل Acceptance:

| Type | أيقونة الصفحة والـ callout | لون الـ callout | نص الـ callout |
|---|---|---|---|
| Feature | ✨ | `green_bg` | **Feature**: حاجة جديدة بتتضاف للّعبة أو للـ Playground. إيه اللي اتضاف وليه، وإزاي المستخدم هيستفيد منه. |
| Fix (bug) | 🐞 | `red_bg` | **Bug**: حاجة شغالة غلط أو بتتبوّظ. اللي بيحصل غلط، واللي المفروض يحصل، وإزاي نكرره موجودين تحت. |
| Measure | 📏 | - | من غير callout |
| Docs | 📝 | - | من غير callout |

- في الـ database تمبلتين: **Feature** (https://app.notion.com/p/43753313d7b181e98549c48c8c84b95f) و**Bug** (https://app.notion.com/p/43753313d7b181ec8ba8f2fd641a0713، وبيحط `Type` = `Fix`). في الـ bug قسم «Steps to reproduce» زيادة.
- **`Type` في Notion والـ spec لازم يتطابقوا:** Bug = `Fix` في الاتنين، وFeature = `Feature`.
- الصف الجديد بيتعمل بـ `notion-create-pages` وبـ `template_id` للتمبلت المناسب (الـ Feature أو الـ Bug)، وما تبعتش `content` معاه لأن التمبلت هو اللي بيجيب الـ body. التمبلت بيتطبّق بعد لحظات: استنى (`notion-fetch`) لحد ما الـ body يظهر، وبعدين املا الأقسام من الـ spec. ما تحطش أيقونة بإيدك غير لو `Measure` أو `Docs` (من غير تمبلت): `icon` في نفس الـ create.
- لو `Type` اتغيّر بعدين: غيّر الأيقونة والـ callout معاه في نفس الـ update.

## ثلاث لحظات بس (مش أكتر)

| اللحظة | اللي بيتعمل في Notion | اللي بيتعمل محليًا (بأمر واحد) |
|---|---|---|
| **plan** (task جديدة) | صف جديد من تمبلت Feature أو Bug (الأيقونة والـ callout جاهزين، شوف فوق): Task, Task ID, Status `To Do`, Reporter, Assignee, Priority, Type, Summary + body (Acceptance, Scope, Edge cases, Open questions, لينك الـ spec) | `npm run task -- new <slug> "<title>"` |
| **start** (implement) | `Status` = `In Progress` | `npm run task -- start T-NNN` |
| **finish** (finalize، بعد فتح الـ PR) | `Status` = `Shipped` و`PR` = الرابط | `npm run task -- done T-NNN --pr <url>` |

ملاحظات:
- **Reporter وAssignee:** من `git config user.name` / `user.email`. `notion-get-users` بالإيميل، وبعدين بالاسم، **مرة واحدة في الـ session** (احتفظ بالـ user id). ما تخمّنش. ملقيتوش؟ سيبه فاضي وقول كده.
- ما تمسحش أي property تانية. الـ Commit والـ Docs touched في الـ tracker بس.
- لو أدوات Notion مش متاحة: اعمل الجزء المحلي، وقول صراحة «Notion محتاج sync»، وما تكتبش إنه اتزامن.
- تغيير Acceptance/Scope/Edge cases/Open questions في الـ spec (مثلًا بعد `groom-task`) = حدّث الـ body بس.
