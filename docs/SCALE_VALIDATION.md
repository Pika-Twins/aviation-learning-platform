# Question-Bank Scale Validation

## Purpose

ALP validates platform behavior before real question-bank content is imported. The scale suite uses deterministic synthetic questions so performance, storage, filtering, and backup behavior can be tested without treating missing real content as an incomplete platform feature.

The release envelope is:

- 1,000 questions
- 5,000 questions
- 10,000 questions

Each generated bank uses the frozen `1.0.0` question-bank contract and includes bilingual content, subject and chapter taxonomy, difficulty distribution, tags, active/draft/retired lifecycle states, and media-linked records.

## Covered operations

For each size, the validator performs the following operations with the production engines:

1. Frozen contract validation
2. `QuestionEngine` construction
3. Active-question selection
4. Subject filtering
5. Chapter filtering
6. Difficulty filtering
7. Tag filtering
8. Exact question-ID search
9. Question lookup creation
10. 1,000-question chunking
11. Wrong-answer mode filtering
12. Favorite mode filtering
13. Study and exam resume-card construction
14. Complete Local Edition backup creation
15. Backup validation
16. Backup restore into an isolated LocalStorage-compatible store
17. Restored question-bank, wrong-answer, and favorite count verification

The generated learning state includes an answer record for every active question. This makes the backup test represent a heavily used installation rather than a blank bank.

## Deterministic data

The generator is implemented in `scripts/lib/synthetic-question-bank.mjs`.

It does not use random numbers. The same options produce byte-equivalent JavaScript objects, making failures reproducible. Every twentieth question contains a synthetic figure reference. Draft and retired records are distributed at deterministic intervals.

The older `createSyntheticQuestionBank` and `createSyntheticLearningState` exports remain unchanged for compatibility with existing tests. The expanded release suite uses `generateSyntheticQuestionBank`.

## Commands

Run all release sizes:

```bash
node scripts/validate-scale.mjs
```

Run selected sizes:

```bash
ALP_SCALE_COUNTS=1000,10000 node scripts/validate-scale.mjs
```

Generate a bank for manual inspection:

```bash
node scripts/generate-synthetic-bank.mjs \
  --questions 5000 \
  --subjects 10 \
  --chapters-per-subject 10 \
  --out reports/synthetic-question-bank-5000.json \
  --pretty
```

## Evidence

The validator writes:

```text
reports/scale-validation.json
```

The report includes:

- contract ID and schema version
- Node.js version
- pass/fail state
- question and active counts
- media-linked count
- serialized bank bytes
- complete-backup bytes
- chunk count
- learning-state counts
- filter results
- operation timings
- threshold values
- all blocking errors

GitHub Actions uploads the report and console log from both normal validation and release-readiness runs.

## Release thresholds

The thresholds are intentionally broad enough to avoid ordinary shared-runner noise while still detecting severe regressions.

| Questions | Maximum total scenario time | Maximum bank JSON size |
|---:|---:|---:|
| 1,000 | 8 seconds | 4 MiB |
| 5,000 | 18 seconds | 14 MiB |
| 10,000 | 35 seconds | 24 MiB |

The complete Local Edition backup must also remain within the product's existing 25 MiB restore limit.

A local development dry run on August 5, 2026 completed the scenarios in approximately 0.47 seconds, 1.27 seconds, and 2.12 seconds. These measurements are informative only; CI uses the thresholds above as the actual gate.

## Failure interpretation

A failed contract check means generated or production validation rules disagree.

A failed filter check means the learner-facing question engine returned an incorrect set.

A failed state check means wrong answers, favorites, or resume data did not preserve expected cardinality.

A failed backup check means a large active installation cannot be safely migrated between browsers or PCs.

A performance failure should be investigated before raising a threshold. Threshold changes require an explanation in the release note and a new evidence run.

## Scope boundary

The scale suite proves the supported Local Edition data and storage envelope. It does not claim that every low-memory mobile device will render 10,000 questions with identical speed, and it does not replace a final smoke test on the owner's actual iPad Safari.

No generated question is a real ATPL, FAA, ICAO, EPTA, or airline examination question. Synthetic output must not be published as learning content.
