# Laws of UX — verification checks

Source: https://lawsofux.com/ (copied from the platform repo's `verify-task` skill; lawsofux.com itself could not be reached from this machine when this was written, so re-check it against the site when you can).
Each law has the concrete thing to look for on a screen of this game. Cite the law by name in a finding.

**Game translation:** «learner» = the player; «course, lesson, checkout» = use case, lesson, a simulation run. Drop the rows that have no meaning here (Cognitive Bias on prices) and read the rest against the board, the cards, the library and the simulation panel.

## Decisions and attention

| Law | Check |
| --- | --- |
| Hick's Law | Each screen has one obvious primary action; secondary actions are visibly quieter. |
| Choice Overload | Long option lists (plans, filters, courses) are grouped, filtered, or have a recommended default. |
| Von Restorff Effect | Only the primary CTA stands out (yellow/blue fill); nothing else competes with it. |
| Selective Attention | Key information is where the learner's goal leads them, not in banners they learn to ignore. |
| Serial Position Effect | The most important items are first and last in lists, menus, and nav. |
| Cognitive Bias | Prices, discounts, and deadlines are honest; no fake urgency or misleading anchors. |

## Memory and load

| Law | Check |
| --- | --- |
| Cognitive Load | No more than the learner needs at this step; advanced options are hidden until needed. |
| Miller's Law / Working Memory | The learner never has to remember something from a previous screen (codes, prices, choices are repeated where used). |
| Chunking | Long forms and content are split into labelled groups or steps. |
| Tesler's Law | Unavoidable complexity (billing, quiz rules) is handled by the system, not pushed onto the user. |
| Zeigarnik Effect | Unfinished work (lesson progress, course completion, a draft) is visible with a way to resume. |
| Goal-Gradient Effect | Progress toward a goal (course %, checkout steps, onboarding) is shown and grows visibly. |

## Familiarity and expectations

| Law | Check |
| --- | --- |
| Jakob's Law | Patterns work like other sites learners use: logo goes home, cart top corner, standard video controls. |
| Mental Model | Labels match what learners call things (glossary terms), and actions do what their label says. |
| Paradox of the Active User | The flow works without reading instructions; empty states tell the user what to do next. |
| Postel's Law | Inputs accept reasonable variations (spaces, Arabic digits, pasted text) and show clear, specific errors. |

## Layout and grouping (Gestalt)

| Law | Check |
| --- | --- |
| Law of Proximity | Labels sit next to their fields; related controls are close, unrelated ones separated. |
| Law of Common Region | Related content shares a card or bordered region (the brutalist card is the group). |
| Law of Similarity | Things that behave the same look the same (all primary buttons, all status badges). |
| Law of Uniform Connectedness | Steps or items that belong together are visually connected (lines, shared borders). |
| Law of Prägnanz | The layout reads simply at a glance; no ambiguous shapes or cluttered sections. |
| Aesthetic-Usability Effect | The screen feels finished and on-brand; polish does not hide a broken flow. |

## Interaction and speed

| Law | Check |
| --- | --- |
| Fitts's Law | Primary buttons are large and near where the thumb or cursor already is; tap targets at least 44×44px on mobile. |
| Doherty Threshold | Feedback within 400 ms: pressed state, spinner, or optimistic update on every action. |
| Flow | No unnecessary interruptions (popups, forced reloads) during learning or checkout. |
| Peak-End Rule | The moments that matter (purchase success, course completion, error recovery) feel good and end clearly. |
| Occam's Razor | Remove anything on the screen that does not help the task outcome. |
| Pareto Principle | Test and polish the 20% of flows most learners use (happy path) first. |
| Parkinson's Law | Forms and flows are as short as possible; autofill and sensible defaults are used. |
