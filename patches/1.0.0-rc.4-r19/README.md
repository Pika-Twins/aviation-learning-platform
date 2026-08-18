# ALP 1.0.0-rc.4-r19 — T'way 2018 quality checkpoint

Base release: `1.0.0-rc.4-r18`

## Scope

T'way 2018 has 142 scored questions. r19 keeps all 142 scored and preserves every stable question ID, while correcting source-reconstruction wording and one answer-key conflict against authoritative current material.

## Corrections

- Q042 — AVEF lost-communications question explicitly scoped to FAA; answer remains Filed route.
- Q055 — AVEF route priority explicitly scoped to FAA; answer remains Assigned → Vectored → Expected → Filed.
- Q058 — Feeder route distinguished from the four formal instrument-approach segments.
- Q063 — `Item 10a S1` corrected to `Item 18 PBN/S1 = RNP APCH` using Republic of Korea AIP flight-planning guidance.
- Q091 — 800 ft / 2 SM ILS critical-area threshold reverified as current FAA guidance.
- Q093 — source answer corrected: FAA `CLIMB AND MAINTAIN` cancels published SID altitude restrictions; lateral path and published speed restrictions remain unless separately canceled.
- Q094 — Korean typo `항공기준사고` corrected to `항공기 준사고`.

The original Q093 recall answer is retained in question metadata for traceability.

## Migration

- IndexedDB: `alp-bookshelf-v1`, schema version 1 unchanged.
- Seed catalog: 36 → 37.
- r19 automatic seed update target: `TWAY-PILOT-RECALL-2018` only for an r18 installation.
- Saved Q093 study selection is preserved, but its cached correctness/correctChoice and wrong-list membership are re-evaluated against the corrected answer.
- Historical submitted exam records are retained as historical records.
- Portable Backup remains compatible.

## Final integrity

- Banks: 49
- Stable question IDs: 9,234
- Scored: 7,235
- Review: 1,999
- Lost IDs: 0
- New IDs: 0
- Duplicate IDs: 0
- Changed seed bank files from r18: `data/tway/questions-2018.json` only
- Windows/iPad web payload parity: 861/861 files

Final artifact SHA-256:

- Windows x64: `7f0bf67f08cc13d55712a9275379af88b7273444d6a35f405fa3840fecaf7812`
- iPad Local ZIP: `c4ae7106fb8dd53668e3834e4b2a9c299a672f75f9f1932afb59156865d700e4`

Manual Windows UI acceptance remains a user-device check; the Go launcher unit tests, HTTP lifecycle/handoff checks, PE32+ x86-64 build, ZIP integrity, and payload parity passed in the build environment.
