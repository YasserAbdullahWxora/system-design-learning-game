# T-088: قياس الأداء عند 16+ node مع الـ simulation

| Field | Value |
|---|---|
| Task | T-088 |
| Status | Shipped |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | Measure |
| Type | Measure |
| PR | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/65 |
| Summary | القياس القديم (2 fps) مش موثوق لأن الـ pane كان hidden. نقيس صح على throttling. |
| Created | 2026-12-15 |
| Last updated | 2026-12-16 |

PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md) · Notion: https://app.notion.com/p/43753313d7b181b0972eebfe7128fd3b

## What / Why / How
**What:** القياس القديم طلّع 2 fps لأن الـ pane كان hidden؛ مش موثوق. ما نعرفش الـ lag الحقيقي عند 15+ node.

**Why:** لو بيعلّق على لابتوب ضعيف، باقي الميزات ملهاش لازمة.

**How:**
- وسّع `e2e/specs/perf.spec.ts` لـ 16 node + simulation شغّال.
- شغّل `performance-audit` skill على profile لابتوب ضعيف (CPU throttling).

Files:
- `e2e/specs/perf.spec.ts`
- `.claude/skills/performance-audit/SKILL.md`
- `docs/perf-16-nodes-simulation-2026-12-16.md` و`docs/perf-scorecard.md` (التقرير)

## Acceptance criteria
- [x] [e2e] **B** perf spec عند 16 node والـ simulation شغّالة يعدّي (T0–T3 كلهم، production build، 3 runs لكل tier)
- [x] [manual] تقرير pass/fail لكل device tier في `docs/`: [perf-16-nodes-simulation-2026-12-16.md](../../../perf-16-nodes-simulation-2026-12-16.md) + [perf-scorecard.md](../../../perf-scorecard.md)

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## Scope
**In scope:** قياس + تقرير
**Out of scope:** تحسينات (لو لقينا مشكلة تتفتح task لها)

## Edge cases
- pane hidden يبوّظ القياس
- CPU throttling 4x و6x
- software rendering
- بورد 150 node (D14)

## Open questions
- الحد المقبول؟ Assumed: ≥ 30 fps متوسط وقت الـ live traffic عند 16 node على T2 (4x)، وT3 (6x + software rendering) ≥ 20 fps (2026-12-16). يحسمها Yasser لو عايز رقم تاني.
- مفتوح (out of scope هنا): الـ drag على بورد 150 node بطيء حتى على 1x (p95 83–117 ms)، ومتوقع degraded على T2. محتاج task لو عايزين نصلحه. ولسه ما اتقاسش 40/100 node.

## Competitors
| Tool | Has it? | How | Source + date |
|---|---|---|---|
| PaperDraw | جزئي/مختلف | ما لاحظتش lag في السحب والرسم، لكن مش مقاس (reported). | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | - |

## Compatibility
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG ([AGENTS.md](../../../../AGENTS.md)).

## Risks
الـ pane لازم يكون visible وقت القياس.

## Test plan
e2e في `e2e/specs/uat-*.spec.ts`، وunit في `web/test/`، وإعادة الـ UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة.**

## Review after a month
(بيتملى بعد 30 يوم من الـ Shipped: الـ outcome الفعلي، هل المقياس اتحرك، وهل نحتاج task تانية.)
- Review date: 2027-01-15
- Outcome: -

`mockups/` (POC وmock-ups) و`notes/` جنب الملف ده لو احتجتهم.
