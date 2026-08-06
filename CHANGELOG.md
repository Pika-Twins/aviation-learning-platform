# Changelog

## [Unreleased]

### Changed
- Refocused the Local Edition v1.0 experience on a simple PDF-to-CBT workflow: title, PDF, automatic extraction, review, and immediate study.
- Removed flashcard and weekly-plan links and flashcard analytics mounting from the normal learner shell while retaining legacy source files for compatibility.
- Simplified the platform home around PDF import, personal question banks, study, mock exams, wrong answers, favorites, learning records, and backup.

### Added
- Added direct PDF.js text extraction inside the primary PDF import screen.
- Added English and Korean question parsing, including Korean question, answer, explanation, page, and circled-choice markers.
- Added source-language detection, Korean-only dataset mode, bilingual English/Korean review, and optional browser-native translation attempts.
- Added one-screen editable review, resumable conversion drafts, canonical frozen-v1 bank generation, direct Local Edition replacement, JSON export, and automated tests.
- Added the `SIMPLE_PDF_TO_CBT.md` product and data-flow specification.

### Added
- Added monthly goal-linked regular and adaptive weekly-plan generation using the active dataset's remaining question and activity-day targets.
- Added bounded workload increases of up to 15 questions and 3 days for regular plans, and 5 questions and 2 days after adaptive recommendations.
- Added month-boundary protection, objective-only generated-workload accounting, residual target carryover, user opt-out controls, and linked-plan summaries.
- Added complete-backup retention, corrected previous-plan archival ordering, explicit offline study-plan assets, documentation, and automated engine and integration contracts without introducing a new LocalStorage key or backup schema.
- Added dataset-specific monthly question, active-day, and accuracy goals inside the existing platform settings store.
- Added recommendations from up to three completed activity months, month-end question and active-day projections, and current cumulative accuracy evaluation.
- Added remaining-days and required-daily-attempt guidance with achieved, on-track, attention, behind, and evidence-wait forecast states.
- Added 24-goal bounded retention, complete-backup preservation, responsive and printable goal analytics, offline assets, documentation, and automated contracts without introducing a new LocalStorage key or backup schema version.
- Added A4 monthly learning report printing and browser PDF retention from the existing 3, 6, and 12-month analytics view.
- Added print-only dataset, analysis-range, generated-time, and summary metadata plus predictable PDF document titles.
- Added isolated report printing that hides navigation, unrelated analytics, controls, and remediation actions while preventing monthly and weak-chapter rows from splitting across pages.
- Added automatic document-title and screen-state restoration, offline print metadata assets, documentation, and print contracts without changing LocalStorage or backup schemas.
- Added 3, 6, and 12-month Local Edition learning reports that combine objective attempts, active days, flashcard ratings, mock exams, and weekly-plan outcomes.
- Added elapsed-day-adjusted current-month study pace, month-over-month improvement classification, weighted long-term averages, and persistent weak-chapter remediation links.
- Added duplicate protection across detailed attempts, latest-answer fallback, platform exam sessions, and detailed exam history, with active-question-bank dataset isolation.
- Added responsive monthly analytics, PWA app-shell assets, documentation, engine tests, and integration contracts without introducing a new storage key or backup schema.
- Added automatic weekly-plan outcome snapshots before regular generation, adaptive regeneration, and current-plan reset.
- Added week-over-week execution, accuracy, completion, remaining-work, and repeated weak-chapter comparisons with current-plan live calculation.
- Added compact retention of up to 24 plan snapshots inside the existing platform settings and Local Edition backup contract, including same-start-date regeneration support and active-dataset isolation.
- Added responsive history analytics, offline assets, documentation, engine tests, backup tests, and integration contracts without introducing a new storage key or schema version.
- Added adaptive next-plan generation that converts weekly execution, accuracy, active-day, overdue-task, and chapter-gap evidence into a new study plan.
- Added recovery, stabilization, remediation, balanced, evidence-wait, and gradual-growth strategies with bounded 5-question workload changes and 3 to 14-day duration limits.
- Added preferred-chapter ordering across due, weak, unseen, difficult-card, and general question pools, plus persisted adaptation metadata inside the existing weekly-plan backup contract.
- Added responsive recommendation controls, offline caching, backup preservation tests, engine coverage, and workflow documentation without introducing a new storage key.
- Added Local Edition weekly plan outcome analytics that compare saved task targets with actual study, flashcard, and mock-exam evidence.
- Added separate manual-completion and verified-execution rates, daily goal attainment, remaining and overdue work, combined outcome success, and chapter-level gaps with direct remediation links.
- Added active-dataset isolation, read-only reuse of existing backup data, responsive analytics styling, PWA caching, documentation, engine tests, and integration contracts without introducing a new storage key.
- Added Local Edition flashcard analytics with 14, 28, 60, and 90-day `known`, `hard`, and `again` trend views.
- Added active-dataset isolation, difficult-card ranking, improvement signals, chapter breakdowns, and direct priority-study links without introducing a new storage key.
- Added responsive analytics styling, PWA caching, documentation, engine tests, and Local Edition integration contracts.
- Added a Local Edition weekly study-plan workspace that distributes due reviews, wrong answers, flagged questions, unseen questions, difficult flashcards, and optional mock exams across 5 to 14 days.
- Added daily question targets, task launch links, completion checkboxes, progress summaries, and dataset-safe persisted plans inside the existing platform settings contract.
- Added Local Edition navigation, browser cache warm-up, documentation, and automated engine/page-contract coverage for weekly planning.
- Added a Local Edition flashcard workspace with subject, chapter, mode, count, and bilingual display controls.
- Added active-recall reveal flow and `again`, `hard`, and `known` self-ratings.
- Added flashcard resume and completed-session history inside the existing platform learning-state contract.
- Added priority selection that combines wrong answers, unseen questions, favorites, flags, answer age, difficulty, and prior flashcard ratings.
- Added Local Edition navigation, browser cache warm-up, documentation, and automated engine/page-contract tests.

## [0.3.1] - 2026-07-21

### Fixed
- Bumped the service-worker cache and switched editor/question data requests to network-first loading so stale cached editor assets do not mask v0.3.1 fixes.
- Tightened question-bank schema and runtime validation to require four non-empty KO/EN choices, answer indexes 0-3, valid ID characters, revision metadata, and chapter membership in the selected subject.
- Escaped question-bank text rendered by the learner choice and filter UI to keep editor-authored content safe outside the admin preview.
- Made duplicated question IDs unique by default and kept chapter selection aligned when subjects change.

## [0.3.0] - 2026-07-21
### Added
- Administrator question editor
- Create, edit, duplicate and delete questions
- Live preview and validation
- JSON import and export
- Local editor draft persistence

## [0.2.0] - 2026-07-21
### Added
- Extensible question data engine
- Search and compound filters
- PWA base structure
