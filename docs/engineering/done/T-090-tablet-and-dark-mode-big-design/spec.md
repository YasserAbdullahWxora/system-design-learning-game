# T-090: tablet وdark mode على التصميم الكبير

| Field | Value |
|---|---|
| Task | T-090 |
| Status | Shipped |
| Reporter | Yasser Abdullah |
| Assignee | Yasser Abdullah |
| Priority | Measure |
| Type | Measure |
| PR | https://github.com/YasserAbdullahWxora/system-design-learning-game/pull/68 |
| Summary | ما اتجرّبش tablet ولا dark mode على بورد 16 node. |
| Created | 2026-12-15 |
| Last updated | 2026-12-16 |

PRD: [PRD-0003](../../prd/PRD-0003-version-1-uat-fixes.md) · Notion: https://app.notion.com/p/43753313d7b1813ba1b1c116952828ca

## What / Why / How
**What:** ما اتجرّبش tablet ولا dark mode على بورد 16 node.

**Why:** الـ interviewer ممكن يكون على iPad.

**How:**
- شغّل `ux-verification` skill على بورد الـ chat بـ 16 node في light/dark وtablet كبير وصغير.

Files:
- `.claude/skills/ux-verification/SKILL.md`
- `docs/ux-audits/2026-12-16-big-design-tablet-dark.md` + screenshots في `docs/ux-audits/2026-12-16-big-design-tablet-dark/`
- `e2e/specs/uat-big-design-tablet-dark.spec.ts` (الـ gates + الأرقام؛ `UX_AUDIT_SHOTS=1` بيحفظ الـ screenshots)
- `e2e/support/designs.ts` (بورد الـ 16 node، اتنقل من `perf.spec.ts` علشان الاتنين يستخدموه)

## Acceptance criteria
- [x] [manual] **B** تقرير في `docs/ux-audits/` بنتيجة لكل حجم ([2026-12-16-big-design-tablet-dark.md](../../../ux-audits/2026-12-16-big-design-tablet-dark.md): Pass with findings، 10 findings)

(**B** = blocker. Done = كل الـ B تعدّي و≥ 80% من الباقي.)

## Scope
**In scope:** تقرير + screenshots
**Out of scope:** —

## Edge cases
- iPad portrait وlandscape
- dark + RTL مع بعض
- الكيبورد الافتراضي بيغطي الـ card bar
- touch targets

## Open questions
- الأحجام بالظبط؟ Assumed (2026-12-16): مقاسات الـ ux-verification skill كلها، وهي أوسع من المقترح: 1440×900 و1180×820 و1024×768 و768×1024 و600×960، كل واحد light وdark.

## Competitors
| Tool | Has it? | How | Source + date |
|---|---|---|---|
| PaperDraw | unknown | n/a | [UAT](../../../uat-interview-comparison.md) 2026-12-15 |
| Breakscale / systemInPain / System Design Sandbox | unknown | ما اتبحثش؛ راجع [docs/competitors/](../../../competitors/README.md) قبل البناء | - |

## Compatibility
- البوردات المحفوظة تفتح من غير تغيير ([TDR-0003](../../decisions/TDR-0003-boards-in-localstorage-versioned.md)).
- أي تغيير في الأرقام يتراجع مقابل golden designs ([TDR-0005](../../decisions/TDR-0005-analytic-simulation-model.md)).
- لو التاسك بتغيّر UI: [design-system](../../../design-system/README.md) + سطر في CHANGELOG ([AGENTS.md](../../../../AGENTS.md)).

## Risks
n/a

## Test plan
e2e في `e2e/specs/uat-*.spec.ts`، وunit في `web/test/`، وإعادة الـ UAT في [T-092](../T-092-re-run-uat-and-compare/spec.md). **ابدأ بـ test بيفشل يثبت المشكلة.**

## Review after a month
(بيتملى بعد 30 يوم من الـ Shipped: الـ outcome الفعلي، هل المقياس اتحرك، وهل نحتاج task تانية.)
- Review date: 2027-01-15
- Outcome: -

`mockups/` (POC وmock-ups) و`notes/` جنب الملف ده لو احتجتهم.
