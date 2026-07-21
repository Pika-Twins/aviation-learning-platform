# Mock Exam Engine Specification

## Purpose

The mock exam engine creates timed, scored exam attempts from the active question bank while keeping in-progress work separate from completed attempt history.

## Session model

- `activeSession` stores the single resumable exam attempt.
- `completedHistory` stores immutable submitted exam records.
- Submitting an exam clears `activeSession` and appends one completed record.

## Scoring

Each submitted answer is compared with `answer.correctChoice`. The final record includes total questions, correct answers, score percentage, pass/fail status, and per-question results.

## Storage expectations

Consumers should persist the active session and completed history under separate keys or separate top-level fields to avoid showing completed exams as resumable sessions.
