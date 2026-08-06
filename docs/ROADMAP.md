# ALP Roadmap

## v1.0 Local Edition freeze

Completed in the code baseline:

- Core study, mock exam, adaptive learning, spaced repetition, dashboard, search, terminology, media, and Content Studio workflows
- Unified learning state, resume, complete backup and restore
- Learner-first Local Edition navigation and Windows one-click launcher
- Frozen question-bank contract and 1k / 5k / 10k scale validation
- Development CI, strict Release Gate, browser rehearsal, accessibility, recovery, validation, and diagnostics
- `main` and `develop/alp-complete` release baseline alignment

Owner acceptance still required:

- Complete the three Windows manual acceptance confirmations
- Export and retain the PC acceptance report
- Import the first real frozen-v1 question bank
- Complete one real-bank study → exam → backup → restore rehearsal

## v1.1 Learning experience

Delivered or in active development:

- Adaptive recommendations
- Spaced repetition due queue
- Activity heatmap and mastery readiness
- Flashcards with self-rating, resume, bilingual display, and prior-rating priority
- Weekly study-plan builder using due reviews, wrong answers, unseen questions, difficult cards, and a final mock exam
- Flashcard analytics with period trends, active-dataset isolation, difficult-card ranking, improvement signals, and chapter breakdowns
- Weekly plan completion and outcome analytics using study, flashcard, and mock-exam evidence
- Adaptive next-plan regeneration with bounded workload changes and weak-chapter priority
- Weekly plan history with automatic snapshots, week-over-week deltas, repeated weak-chapter trends, dataset isolation, and backup retention
- Monthly learning reports with 3, 6, and 12-month volume, accuracy, active-day, exam, flashcard, plan-execution, and persistent chapter trends
- A4 monthly-report printing and browser PDF retention with dataset, range, generated-time, page-break, and automatic screen-restoration controls
- [Dataset-specific monthly learning goals](MONTHLY_LEARNING_GOALS.md) with recent-history recommendations, month-end forecasts, remaining daily pace, print support, and backup retention
- [Monthly goal-linked weekly plans](MONTHLY_GOAL_LINKED_STUDY_PLAN.md) with bounded regular and adaptive workload adjustments, month-boundary protection, residual carryover, and backup retention

Next candidates:

- Full browser automation for the flashcard, analytics, study-plan, adaptive-regeneration, history, monthly-report, print-state, monthly-goal, and goal-linked-plan journeys
- Improved keyboard and screen-reader acceptance rehearsal
- Optional learner-controlled adaptation sensitivity presets
- Month rollover summaries that close the previous goal and recommend the next month's target

## v1.1 Content operations

- FAA Golden Dataset expansion
- ATPL multi-subject banks
- Improved bulk translation review
- Content revision audit and source edition tracking
- Real question-bank import rehearsal and content-complete evidence

## v1.2 Local Edition hardening

- Versioned desktop release packaging
- Optional production bundling and minification
- Expanded iPad and iPhone browser automation
- Storage-capacity guidance for media-heavy banks
- Import performance profiling with real large datasets

## v2.0 Multi-bank platform

- ICAO and EPTA content types
- Airline-specific CBT profiles
- Role-based content administration when server-side deployment is introduced
- Secure authenticated deployment and centralized database
- Optional cloud synchronization architecture
