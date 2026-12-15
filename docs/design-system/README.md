# Design System (مرجع الـ UI للـ AI agents والفريق)

الملف ده **المرجع الوحيد** لشكل الـ UI في اللعبة. أي agent بيعدّل UI **لازم يقرأه قبل ما يكتب سطر** (القاعدة في [AGENTS.md](../../AGENTS.md)).

Last verified against code: 2026-12-15

## الأصل والقواعد الكبيرة

- الأصل: Yehia Tech neo-brutalism (`yehiatech-platform/Docs/DesignSystem/`، خصوصًا `02-tokens-and-theme.md` و`04-practicals-game-design-system.md`، برا الريبو ده). اللي هنا هو **اللي الكود بينفّذه فعلًا**؛ لو اختلفوا، الكود هنا هو الحقيقة والفرق يتسجّل في [CHANGELOG](CHANGELOG.md).
- **لغتان:** العربي (RTL) هو الأساس، والـ English tech terms جواه. الأرقام والـ protocols دايمًا LTR.
- **وضعين:** light وdark، من نفس الـ tokens.
- **مفيش لون أو ظل أو حجم مكتوب بإيده في component.** كله من الـ tokens ([tokens.md](tokens.md)). الاستثناء الوحيد: الحد الأسود `#000` والظل الأسود الصلب، وهما جزء من الهوية.
- **وجهان للمنتج:**
  1. **الـ game shell** (Learn / Build / الصفحات القديمة): neo-brutalist صرف، `--radius: 0`، حدود 2–3px سودا، ظل صلب `--shadow-sm/--shadow/--shadow-lg`.
  2. **الـ Playground** («Ink & Paper»، تحت `.pg-shell`): نفس الألوان والحدود، بس الـ floating panels والأزرار بـ **radius 8–12px** وظل `0 3px/4px 0 #000`. ده مقصود ([TDR-0006](../engineering/decisions/TDR-0006-design-system-two-faces.md)).

## الفهرس

| الصفحة | فيها إيه |
|---|---|
| [tokens.md](tokens.md) | الألوان (light/dark)، الخطوط، الظلال، الـ radius، الـ spacing، الـ z-index |
| [components.md](components.md) | كل component: الـ class، متى يتستخدم، الـ variants، مكانه في الكود |
| [patterns.md](patterns.md) | الـ layout، الـ panels العايمة، الـ board، الـ RTL، الـ responsive والـ touch، الـ a11y، الحركة |
| [CHANGELOG.md](CHANGELOG.md) | كل تعديل في الـ design system: إيه اتغيّر، مين غيّره، في أنهي task |

## قبل ما تعدّل UI (إجباري)

1. اقرأ [tokens.md](tokens.md) وصفحة الـ component أو الـ pattern اللي هتلمسه.
2. **استخدم اللي موجود.** component شبهه موجود؟ استعمله أو وسّعه. مفيش حاجة تنفع؟ ضيف variant جديد هنا الأول.
3. مفيش hex ولا `rgb()` ولا `px` لـ shadow/radius برا الجداول دي. لو محتاج token جديد، ضيفه في `legacy/css/styles.css` (`:root` و`.dark`) **وفي [tokens.md](tokens.md)**.
4. جرّب في light وdark، وRTL، وعلى عرض 1024 وtouch (`pointer: coarse` ≥ 44px). الـ [ux-verification](../../.claude/skills/ux-verification/SKILL.md) skill هو اللي بيثبت ده.

## بعد ما تعدّل UI (إجباري)

1. حدّث الصفحة المعنية هنا (token أو component أو pattern) **في نفس الـ PR**.
2. ضيف سطر في [CHANGELOG.md](CHANGELOG.md): التاريخ، رقم الـ task (T-xxx)، إيه اللي اتغيّر، وإيه اللي كان قبله.
3. `npm run check:docs` بيتأكد إن ملفات UI اتغيّرت ومعاها تعديل هنا (شوف [AGENTS.md](../../AGENTS.md)).

## أين الكود

| الطبقة | الملف |
|---|---|
| Tokens + الـ components القديمة والـ Playground الأساسي | `legacy/css/styles.css` (لسه هو المصدر؛ الـ React بيستورده) |
| قواعد الـ React-only (الـ board، الـ arrow inspector، الـ card bar، الـ file bar، touch) | `web/src/index.css` |
| الـ Build | `web/src/features/build/build.css` (palette خاصة بـ `.bx`، شوف «الانحرافات المعروفة» في components.md) |
| الـ header (`--hdr: 44px`) | `web/src/app/header.css` |

التقسيم لـ CSS Modules مخطط له بعدين ([plan-react-migration.md](../plan-react-migration.md)). لحد ما يحصل، الـ class names هنا هي الـ API.
