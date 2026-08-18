# ALP 1.0.0-rc.4-r17 — T'way 2026 H1 content patch

This directory is a **non-destructive checkpoint** for the next ALP release after `1.0.0-rc.4-r16`.

## Why this is a patch instead of an in-place app change

The current GitHub `main` branch is older than the verified `r16` release. Applying content changes directly to `main` could roll back already-completed r8–r16 work. Therefore this branch does **not** modify the application, catalog, IndexedDB schema, or packaged bank files.

The patch may be integrated only after the exact `r16` base is available and verified.

## Required r16 base verification

- Windows r16 SHA-256: `961d8a78eb3bc63febddda47e912882da2ebcbc68be614261dfb529b3838178c`
- iPad r16 SHA-256: `bce50690bb676f7818da763d86f088ee39b2eff9fd9574304bcc567ec457407a`
- Expected library: 49 banks / 9,234 question IDs
- Stable question IDs must remain unchanged.
- IndexedDB schema must remain unchanged.
- Existing progress and portable backups must remain compatible.

If the exact base cannot be verified, integration must stop without mutation.

## Patch scope

Target bank: `TWAY-PILOT-RECALL-2026-H1`

Source integrity rule:

- Q001–Q049 are the 49 real recall questions.
- Source Q050 is only the placeholder `마지막 1문제 복기 중` and must not become a question.

`./tway-2026-h1-review-promotions.json` contains nine conservative **Review → Scored candidates**. Every operation is conditional on `scored:false`. If r16 already scores a candidate, that operation is a no-op.

Candidate IDs:

- Q002 — recent flight experience
- Q017 — altimeter setting error
- Q021 — ICAO Annex 13
- Q024 — alcohol threshold
- Q027 — TODA
- Q030 — RNAV 1 vs RNP 1
- Q039 — light-gun signal
- Q043 — embedded thunderstorm
- Q048 — VC range

The manifest also records items that must remain Review until missing context, choices, chart material, or a unique regulatory answer is recovered.

## Integration procedure once exact r16 is available

1. Verify the r16 package/hash before extracting or rebuilding.
2. Load the r16 `data/tway/questions-2026-h1.json` as the source of truth.
3. For each patch operation, locate the exact stable `questionId`.
4. Apply an operation only when its precondition still matches (`scored:false`).
5. Do not alter stems or choices merely to force a single answer unless a later release explicitly records a study reconstruction.
6. Preserve all existing question IDs and progress keys.
7. Recalculate the bank checksum and bump the seed catalog only if the bank file actually changes.
8. Run full-library QA: bank count, question-ID set, duplicate IDs, answer bounds, review/scored counts, IndexedDB migration check, progress-resume check, and portable backup round-trip.
9. Build both Windows x64 and iPad local/PWA packages from the same verified web payload.
10. Record final hashes and actual Review → Scored count in the r17 quality report.

## Explicit non-goals

This checkpoint does not:

- merge into stale `main`;
- change app/UI behavior;
- change IndexedDB schema;
- clear or remap progress;
- add Q050;
- guess incomplete T'way recall choices;
- force ambiguous questions into scored mode.

Status: `PATCH_READY_BASE_REQUIRED`
