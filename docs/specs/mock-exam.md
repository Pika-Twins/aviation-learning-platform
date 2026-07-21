# Mock Exam Engine Specification

The mock exam engine provides timed, deterministic exam sessions on top of the ALP question bank.

## Goals

- Build an exam from the existing validated question array.
- Support subject, chapter, difficulty, and tag filters.
- Select a fixed number of questions with optional seeded randomization.
- Track answers separately from study-mode progress.
- Submit the session to produce score, pass/fail, and per-question result details.
- Expose remaining-time calculation for UI countdowns.

## Session lifecycle

1. `createExam()` returns an `in-progress` session with `startedAt`, `endsAt`, selected `questionIds`, empty `answers`, and normalized settings.
2. `answerQuestion()` stores `{ selectedChoice, answeredAt }` for one question and rejects answers after submission.
3. `submitExam()` freezes the session as `submitted` and attaches a `result` object.
4. `getRemainingSeconds()` returns a non-negative countdown value from `endsAt`.

## Scoring

The result contains:

- `total`: selected question count.
- `answered`: questions with a selected answer.
- `correct`: questions matching `answer.correctChoice`.
- `incorrect`: total minus correct.
- `score`: rounded percentage score.
- `passed`: score greater than or equal to `passingScore`.
- `details`: per-question selected choice, correct choice, and correctness.

## Defaults

- `questionCount`: 20
- `durationMinutes`: 30
- `passingScore`: 75
- `randomize`: true
- `seed`: `alp-mock-exam`
