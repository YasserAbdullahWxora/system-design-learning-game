# PRD-0002: من الـ design لـ infrastructure قابل للتنفيذ

Status: draft        Date: 2026-12-15        Owner: Yasser
Persona: AI-builder user، مهندس بيصمم قبل ما ينفّذ
Tasks: (لسه ما اتفتحتش)        Specs: لسه ما اتكتبتش (استخدم `plan-new-feature`)

> مبنية على [deploy-readiness.md](../../deploy-readiness.md) (مش بحث جديد؛ نتيجة جولة حقيقية بنيت فيها Facebook-like).

## 1. المشكلة
المستخدم بيرسم الديزاين ويشغّل الـ simulation، بس اللي بيطلع **مش بيتنفّذ**: الـ board بيخزّن `id, type, x, y` للـ node و`from, to` للـ edge فقط، ونوع الـ connection المختار (HTTPS/gRPC) مش متخزن بشكل كافي، والتقدير على presets بـ 100K DAU من غير multi-region. تقييم الفجوة الحالي: **5 من 31** في الـ deploy readiness ([deploy-readiness.md §3](../../deploy-readiness.md)).

## 2. الهدف ومقياس النجاح
الـ design يطلع منه config وconnections وdata صالحة للتنفيذ على AWS/GCP/Azure، مقاسة بنفس الـ checklist (31 بند) في الـ deploy-readiness. الهدف الأول: نطلع من 5 لرقم يتحدد في الـ spec الأول.

## 3. الـ scope
**جوه (مبدئيًا، يتأكد في الـ spec):** تخزين الـ connection protocol وconfig كل component في الـ schema (مع migration حسب [TDR-0003](../decisions/TDR-0003-boards-in-localstorage-versioned.md))، Auto-layout يتحمّل البورد من غير وصلات، تقدير multi-region وscale كبير.
**برا:** تنفيذ الـ infrastructure نفسه، الـ AI builder (مرحلة بعدين).

## 4. معايير القبول
- [ ] يتحدد في الـ spec الأول (كل بند قابل للقياس).

## 5. القرارات المرتبطة
محتاج TDR جديد لشكل الـ schema الموسّع والـ IaC export (لسه).

## 6. تاريخ التغيير
| التاريخ | Task | إيه اتغيّر في الـ scope |
|---|---|---|
| 2026-12-15 | T-078 | اتسجّل كـ draft من deploy-readiness |
