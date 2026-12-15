# قواعد الريبو: اقرأ قبل أي task

الملف الكامل: AGENTS.md (الجذر). الملخص الإجباري:

1. قبل أي task: اقرأ آخر أسطر docs/engineering/release-tracker.md، وفهرس docs/engineering/README.md (TDRs وPRDs)، وspec.md بتاع الـ task في docs/engineering/version-N/T-NNN-slug/ لو متخططة. ما تعاكسش TDR accepted.
2. أي تعديل UI (tsx/css): اقرأ docs/design-system/ (README, tokens, components, patterns) قبل ما تكتب، واستخدم الـ tokens بس.
3. قرار تقني جديد = TDR جديد. scope اتغيّر = PRD. UI اتغيّر = حدّث docs/design-system/ + CHANGELOG.md.
4. كل task ليها سطر T-NNN في docs/engineering/release-tracker.md (planned -> in progress -> shipped). الـ spec والـ mockups/POC جوه فولدر الـ task.
5. قبل ما تقفّل: npm run check:docs لازم يعدّي.
6. كل task spec.md بقالب docs/engineering/task-template.md. وكل task ليها صف في Notion (System Design Tasks: https://app.notion.com/p/43753313d7b18055a52ccea0fe1a15c8) بنفس T-NNN، وأي تغيير Status/PR بيتحدّث في الريبو وNotion مع بعض. لو Notion مش متاح قول كده صراحة.
7. skills: plan-new-feature (spec) ← groom-task (بحث وتفكير مع Yasser) ← implement-task (تنفيذ task واحدة، بيسأل لو في [CRITICAL] open question، وبيغيّر Status في الـ spec والـ tracker وNotion) ← finalize-task.
8. أي كود في web/: اقرا docs/engineering/architecture.md الأول. UI وcomponents مفيهمش business logic؛ المنطق كله في web/src/core/ (من غير react/DOM/storage مباشر) ومعاه unit test في web/test/. TDR-0008.
