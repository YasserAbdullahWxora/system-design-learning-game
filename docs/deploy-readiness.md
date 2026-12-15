# Deploy readiness: الفجوة بين البورد بتاعنا والـ infrastructure الحقيقي

التاريخ: 2026-12-15. الهدف: يرسم المستخدم الديزاين، ويطلع منه **config وconnections وdata صالحة للتنفيذ** على AWS أو GCP أو Azure. المستند ده بيقيس إحنا فين، وبيقارن بالمنافسين، وبيحدد الناقص قبل ما ندخل AI (prompt + RAG + embeddings).

> مصادر المقارنة: معرفتي بالمنتجات دي، **مش بحث لايف النهارده**. راجع الصفحات الرسمية قبل ما تاخد قرار بيعتمد على feature معينة.

## 1. اللي اتعمل

- **E2E آلي:** [design-to-deploy.spec.ts](../e2e/specs/design-to-deploy.spec.ts). 4 tests بتعدّي. الأول رحلة كاملة (use case → أسماء AWS → instances/capacity/region → simulation → تقدير → Mermaid → reload). التاني والتالت بيقيسوا «جاهزية الـ deploy» بـ 31 سؤال، والرابع بيثبت إن الـ region نص حر.
  ```bash
  E2E_TARGET=react E2E_PORT=5190 npx playwright test design-to-deploy --reporter=list
  ```
  (لو في Vite شغال على بورت تاني، استخدم بورته؛ Vite بيرفض تشغيل نسخة تانية لنفس المشروع.)
- **جولة يدوية في براوزر حقيقي:** بنيت Facebook-like (Client، CDN، LB، API Gateway، App، Search، Cache، DB، Replica، Queue، Worker، Topic) بالماوس والـ connect tool زي يوزر.

## 2. نتيجة الجولة الحقيقية (بنيت Facebook)

**الحلو (حقيقي ومفيد):**
- الـ validator قبل التشغيل مسك 3 أخطاء مني فعلا: CDN وCache وTopic من غير مخرج. صلحتهم والرسالة اختفت.
- الـ simulation طلّعت: نجاح 86%، latency 112ms، **p95 411ms**، Worker bottleneck على 260%، 4 SPOFs، وإن الـ Search Index فاضي لأني ماوصلتوش، والـ Replica مش موصول. دي ملاحظات تصميم صح.
- الـ connect picker بيسألك على النوع (HTTP/gRPC، HTTPS/WebSocket).
- التقدير بيوريك المعادلة (`100K × 20 ÷ 86,400 = 23/s`) وجدول التكلفة.

**المشاكل اللي طلعت في الاستخدام:**
1. **Auto-layout لكروت من غير وصلات بيرصّهم عمود واحد**، فالوصلات بتتداخل ويصعب تدوس على الكارت الصح وانت بتوصّل. (UX)
2. زرار «Object Storage» ما اتضافش في الـ batch الأول (الـ drawer اتقفل أو التغيير ما اتسجّلش). محتاج يتحقق منه.
3. **اللي اتحفظ للـ board:** كل node فيه `id, type, x, y` بس، وكل edge فيه `from, to` بس. **نوع الـ connection اللي اخترته (HTTPS/gRPC) مش متخزن**، بيتحسب من نوعي الـ node. يعني مفيش port ولا protocol حقيقي.
4. التقدير بيشتغل على presets بـ 100K DAU؛ مفيش طريقة سهلة لـ «Facebook scale» (مليار+ مستخدم) ولا multi-region.

## 3. Deploy readiness: 5 من 31

اللي بنقوله النهارده: topology، كام نسخة، أسماء الـ cloud، autoscale، تكلفة تقريبية. **الباقي (26) ناقص:**

| المجموعة | الناقص |
|---|---|
| Placement | region ثابت متحقق منه (النهارده نص حر، `mars-north-9` بيتحفظ)، AZs / multi-AZ، provider + region على مستوى البورد |
| Sizing | instance type / SKU (`t3.large`, `db.r6g.large`)، disk وIOPS |
| Data | DB engine + version، backups وencryption، Redis cluster/node type، Queue FIFO/DLQ/visibility timeout |
| Network | VPC وsubnets (public/private)، ports وprotocols على كل edge، security groups (تتشتق من الـ edges)، TLS/DNS، health checks |
| Security | IAM roles لكل service، secrets بالـ reference |
| Runtime | image / runtime، env vars وربطها (`DB_URL` من الـ db node) |
| Ops | logging، alarms، tags |
| Export | Terraform/OpenTofu، CloudFormation/CDK/Bicep/Pulumi، docker-compose/K8s، **JSON download** (النهارده مجرد localStorage)، Mermaid بيشيل `n=` بس من الـ config، pre-deploy validation، ربط بحساب cloud |

## 4. المقارنة مع المنافسين

### الـ simulation والتعليم (دي ميزتنا)

زي ما في [research-competitors.md](research-competitors.md): Breakscale، PaperDraw، SystemInPain، Server Survival. إحنا الوحيدين بالعربي وبمنهج وأرقام متفسّرة. **ده مش محل المقارنة هنا.**

### الـ diagram → infrastructure (محل المقارنة)

| المنتج | بيعمل إيه | عندنا؟ |
|---|---|---|
| **Brainboard** | يرسم ويطلع **Terraform** حقيقي لـ AWS/Azure/GCP، وفيه drift وCI | لا |
| **AWS Infrastructure Composer** | يرسم resources ويطلع CloudFormation/SAM، وبيعرض properties لكل resource | لا |
| **Cloudcraft (Datadog)** | رسم AWS/Azure مع **تكلفة لكل instance type حقيقي**، وبيستورد من حساب live، وبيطلع Terraform | تكلفة تقريبية بس |
| **Lucidscale / Hava** | **بيقرا الحساب الحقيقي** ويرسمه (reverse) | لا |
| **Pulumi (+AI) / Terraform + Copilot** | يكتب IaC من prompt | لا (ومنتظر AI) |
| **Infracost** | تكلفة من الـ Terraform plan نفسه | تكلفة من الرسمة، مش من plan |
| **Firefly / Former2 / terraformer** | يحوّل infra موجود لـ IaC | لا |
| **Eraser / Mermaid** | diagram-as-code + AI | Mermaid import/export موجود، بدون config |

**الخلاصة:** المنافسين دول بيبدأوا من الـ resource (instance type، subnet، IAM). إحنا بنبدأ من الـ behavior (الـ simulation)، وده شيء نادر وسط أدواتهم: **ما حدش فيهم بيقولك الديزاين هيقع عند ×3 ولا ليه**. الفرصة إننا نوصل بين الاتنين: ديزاين تم اختباره بالـ simulation، وبعدين يتحوّل لـ IaC.

## 5. الـ roadmap: إزاي نقفل الفجوة

الأساس: **نقسم الـ board لطبقتين.** الطبقة الحالية (behavior: hit rate، capacity، retries…) بتفضل. نضيف جنبها **طبقة deploy** لكل node و edge، من غير ما نكسر الـ boards القديمة (`migrateDesign` موجودة وبتتعامل مع ده).

| # | الخطوة | المخرج | ليه الأول |
|---|---|---|---|
| 1 | **Deploy schema v3** | `provider`, `region` (validated)، `instanceType`، `engine/version`، `storage`، `az/multiAz`، `tier` (public/private)، `edge.port/protocol` (متخزنين فعلا)، `env/secretRefs` | كل اللي بعده بيقرا منه. الـ catalog بيحدد القيم المسموحة لكل cloud/نوع |
| 2 | **Service catalog لكل cloud** | جدول: component type → service → الحقول المطلوبة والاختيارات (`aws.db → aws_db_instance`) | يستبدل `CLOUD_NAMES` (أسماء بس) بتعريف كامل |
| 3 | **Deploy panel (تاب جديد)** | لكل node: حقول ناقصة بالأحمر، وbadge «جاهز / ناقص 4». ده نفس مكان الـ validator | يوضح «إيه الناقص» للمستخدم |
| 4 | **Pre-deploy validation** | region/service support، ports، subnets، secrets، limits | قبل أي export |
| 5 | **Export JSON + Terraform** | زرار Export جديد: board JSON، وTerraform (HCL) لـ AWS أول | ابدأ بـ cloud واحد. أي توسيع بعده إضافة mapping |
| 6 | **Security groups من الـ edges** | edge (app→db، 5432) يطلع SG rules تلقائي | قيمة كبيرة وسهلة بعد 1 و2 |
| 7 | **Cost حقيقي** | سعر من instanceType + region بدل `REAL` الثابت، وinfracost-style | يقفل فجوة Cloudcraft |
| 8 | **GCP وAzure** | mappings إضافية | بعد ما AWS يثبت |
| 9 | **Import (reverse)** | tfstate / Terraform plan JSON → board | بعد الـ export، لأنه نفس الـ schema |
| 10 | **Cloud account connect** | قراءة read-only بـ role | آخر حاجة (أمان وسياسات) |

### بعد كده: AI (prompt + RAG + embeddings)

ماينفعش الـ AI يبدأ قبل الخطوات 1 و2، لأن من غير schema وcatalog الـ AI هيولّد نص مش قابل للتحقق. بعدهم:

- **Prompt → board:** الـ LLM يرجّع JSON بالـ schema v3 (structured output)، وبعدين الـ validator (خطوة 4) والـ simulation يحكموا. الـ AI يقترح، والكود يتحقق.
- **RAG:** نفهرس (embeddings) توثيق الـ services ومعايير Well-Architected وlimits وأسعار. الـ retrieval بيغذّي الـ AI بالقيم الصح (إصدارات الـ engine المدعومة، حدود الـ quota). **الفهرسة بتتعمل على الـ catalog (خطوة 2) كمصدر موثوق.**
- **Embeddings للـ boards والـ templates:** «اعمللي شبه ده»، وبحث في الـ gallery.
- **قرارات محتاجة منك:** أنهي LLM provider، والـ backend (الـ AI والـ RAG محتاجين server، النهارده كله client-side وlocalStorage)، وسياسة الـ API keys.

## 6. اللي لسه ما اتأكدش منه

- ما جربتش الـ Export PDF/SVG في الجولة اليدوية (متغطي في الـ e2e).
- ما قارنتش بالـ legacy target. الـ spec React بس.
- كارت Object Storage ما اتضافش في الجولة اليدوية، مش عارف السبب.
- المقارنة بالمنافسين من معرفتي، مش من بحث النهارده.
