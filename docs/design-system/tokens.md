# Tokens

المصدر: `legacy/css/styles.css` سطور 1–47 (`:root` و`.dark`). القيم HSL من غير `hsl()`؛ بتتستخدم كده: `hsl(var(--primary))` أو `hsl(var(--primary) / .4)`.

## الألوان

| Token | Light | Dark | يتستخدم في |
|---|---|---|---|
| `--background` | `44 65% 94%` (ورقة كريمي) | `0 0% 14%` | خلفية الصفحة والـ board |
| `--foreground` | `0 0% 5%` | `0 0% 96%` | النص والخطوط |
| `--card` | `36 33% 97%` | `0 0% 17%` | الكروت والـ panels والـ inputs |
| `--card-foreground` | `0 0% 5%` | `0 0% 96%` | نص جوه الكارت |
| `--muted` | `0 0% 91%` | `0 0% 18%` | hover وخلفيات هادية |
| `--muted-foreground` | `0 0% 38%` | `0 0% 65%` | نص ثانوي، labels صغيرة |
| `--secondary` | `0 0% 93%` | `0 0% 18%` | أسطح ثانوية |
| `--primary` | `231 88% 57%` (أزرق) | `231 88% 64%` | الإجراء الأساسي، تحديد، focus ring |
| `--primary-hover` | `231 88% 48%` | `231 88% 55%` | |
| `--primary-foreground` | `0 0% 100%` | (نفسه) | نص فوق primary |
| `--accent` | `48 96% 53%` (أصفر) | `48 96% 55%` | العنصر النشط/المختار، زرار الـ highlight |
| `--accent-foreground` | `0 0% 5%` | (نفسه) | نص فوق accent (دايمًا غامق، `#0d0d0d`) |
| `--success` | `142 71% 36%` | (نفسه) | نجاح، «اتحفظ»، async |
| `--destructive` | `0 72% 51%` | (نفسه) | خطأ، حذف، SPOF، فشل |
| `--border` | `0 0% 0%` | (نفسه) | الحد الأسود (بنكتبه `#000`) |
| `--ring` | `231 88% 57%` | `231 88% 64%` | focus |
| `--surface-inverse` | `0 0% 5%` | `0 0% 12%` | toast وأسطح معكوسة |
| `--selection-bg` | `49 97% 53%` | | تحديد النص |

**شفافية:** `hsl(var(--x) / .N)`. المستخدم فعلًا: `/ .12 .15 .25` للخطوط الهادية (`--foreground`)، `/ .2 .3 .35 .45` لخلفيات الحالة (`--success` `--destructive` `--accent`).

### ألوان الـ category (كروت الـ components)

| Category | اللون |
|---|---|
| `cat-edge` (Client, DNS, CDN, LB, Gateway) | `--accent` (أصفر) |
| `cat-compute` (App, Worker, Frontend) | `--primary` (أزرق)، وفي الـ tip tile `252 100% 84%` |
| `cat-data` (DB, Cache, Replica, Search, Object Storage) | `--foreground` (غامق)، وفي الـ tip tile `171 62% 73%` |
| `cat-async` (Queue, Topic, Cron) | `--success`، وفي الـ tip tile `78 78% 66%` |

### حالات الـ simulation (لازم تتبع المعنى ده)

| الحالة | اللون |
|---|---|
| تمام / good | `--success` |
| تحذير / mid | `--accent` |
| فشل / over / dead / SPOF | `--destructive` |
| idle / مش شغال | `--muted-foreground` |
| نوع الوصلة: sync | خط متصل؛ async: `stroke-dasharray: 7 5` (لون `78 78% 66%` في الـ chip)؛ replication: نقط `.5 5` (لون `252 85% 80%` في الـ chip) |

## الخطوط

| Token | القيمة | متى |
|---|---|---|
| `--font-ar` | `Cairo, Segoe UI, Tahoma, sans-serif` | الـ body وكل النص العربي |
| `--font-en` | `Space Grotesk, Segoe UI, sans-serif` | الأرقام والـ metrics (`.latin`, `.num`) |
| `--font-mono` | `ui-monospace, SFMono-Regular, Menlo, Consolas` | الـ protocols، الـ kbd، labels صغيرة |

Body: `1.0625rem` / line-height `1.65`. Headings: weight 800، line-height 1.25. العناوين الصغيرة جوه الـ panels بتنزل لـ `.76–.9rem` بـ weight 800–900. أصغر حجم مسموح: `.62rem` (labels فقط).

## الظلال والحدود والـ radius

| Token / نمط | القيمة | متى |
|---|---|---|
| `--radius` | `0rem` (والـ `* { border-radius: 0 }`) | الـ game shell |
| `--shadow-sm` | `3px 2px 0 0 #000` | الكارت العادي، `.yt-btn`، `.fl` |
| `--shadow` | `6px 4px 0 0 #000` | hover، `.yt-card-strong` |
| `--shadow-lg` | `8px 6px 0 0 #000` | مودال/عنصر بارز |
| Playground panel | `border: 2.5px solid #000; radius 12px; box-shadow: 0 4px 0 #000` | `.pg-shell .fl` |
| Playground button / card bar | `border: 2px solid #000; radius 8–9px; box-shadow: 0 2–3px 0 #000` | `.pbtn`, `.nbar`, `.pg-filebar` |
| حد داخلي هادي | `1.5px solid hsl(var(--foreground) / .18–.3)` | مجموعات جوه panel |
| dashed | `2px dashed hsl(var(--foreground) / .35)` | empty state، فاصل |

الحد الخارجي دايمًا **أسود `#000`** حتى في dark.

## الـ spacing

مفيش scale رقمية اسمها؛ المستخدم هو `rem` بخطوات `.15 .25 .3 .35 .45 .55 .7 1 1.4`. الـ gap الافتراضي بين عناصر panel: `.35–.55rem`. الـ padding في panel عايم: `.55–.75rem`. في touch: الحد الأدنى للهدف **44px** (52px للـ rail).

## الـ z-index (من الأسفل للأعلى، استخدم الأقرب)

| الطبقة | القيمة |
|---|---|
| frames / nodes / edges جوه الـ board | 0–6 |
| labels الأسهم `.elab` | 4 |
| مقابض الأسهم `.eend` | 7 |
| `.fl` (panels عايمة) | 20 |
| `.pg-filebar` | 30 |
| `.pg-shell` | 40 |
| inspector، card bar `.nbar`، `.einsp` | 60 |
| `.pg-shell.is-full` | 150 |
| tooltip `.ctip` | 400 |
| `.overlay` (modal، confirm) | 200 |
| `.toast-wrap` | 500 |
| `.guide-arrow` / `.guide-hand` (الجولة) | 160 / 170 |
| drag ghost `.ghost` | 1000 |

## الحركة

`transition` من `.1s` لـ `.35s`؛ الحركات الكبيرة (`glide`, `tidying`) `.35s cubic-bezier(.2,.8,.2,1)`. الزراير: hover يرفع `translateY(-2px)` ويكبّر الظل، active ينزل `translate(3px,2px)` من غير ظل. **`prefers-reduced-motion: reduce` لازم يوقف أي حركة متكررة.**
