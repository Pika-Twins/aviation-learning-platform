# Mock Exam Specification (v0.4.0)

## Purpose

Mock Exam mode simulates a timed ATPL exam session while keeping active work-in-progress data separate from completed exam history.

## Persistence

- Active sessions are stored under `alp-v0.4-active-mock-exam`.
- Completed sessions are stored under `alp-v0.4-mock-exam-history`.
- The history collection is newest-first and capped at 50 sessions.
- Submitted sessions must never be restored as active sessions.
- `beforeunload` may save only an existing, unsubmitted active session.
- Submission clears the active session key after the result is written to history.

## Session Fields

Active sessions preserve question IDs, current index, answers, flags, settings, start time, elapsed time, and status.
Completed history records preserve start time, submission time, elapsed time, settings, score, percentage, answers, flags, and wrong question IDs.

## Scoring

The default pass threshold is centralized as `MOCK_EXAM_PASS_PERCENT` and copied into each session's settings as `passPercent`. Result calculation and user-facing result UI must read that same settings value instead of duplicating a hard-coded percentage.

Unanswered questions count as wrong. Flagging a question is only a review marker and does not affect scoring.

## Timer Expiry

When the timer expires, the active session is submitted using the same submission path as a manual submit. The submitted result is written to history and the active session key is cleared.
