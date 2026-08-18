# ALP 1.0.0-rc.4-r23 checkpoint

This branch is a **checkpoint/patch record**, not a safe merge target for the current stale `main` payload.

## Scope
- Exact base: `1.0.0-rc.4-r22` only.
- Bank: `GEUMDAENG-AIR-TRAFFIC-COMM-INFO-2024`.
- 50 Review items were re-audited.
- 44 were promoted to Scored.
- 6 remain Review because a current single answer cannot be safely established from the available stem/choices/source context.
- Stable library IDs remain 9,234; no IDs were added, removed, or remapped.
- IndexedDB remains `alp-bookshelf-v1`, schema version 1. Seed catalog advances 40 -> 41.
- Existing selected answers are preserved. The 44 promoted IDs reconcile correctness/wrong-list state against the r23 answer key instead of clearing user progress.

## Integration gate
Do not apply this patch to GitHub `main` as-is. Verify the exact r22 package hash first, apply only to the exact r22 web payload, run full catalog/progress/backup QA, then build Windows and iPad from the same frozen web root.

## r23 result
- Target bank: 561 questions / 555 Scored / 6 Review.
- Global: 49 banks / 9,234 questions / 7,279 Scored / 1,955 Review.
- Final Windows/iPad artifacts and hashes are recorded in the patch manifest and external `SHA256SUMS`.
