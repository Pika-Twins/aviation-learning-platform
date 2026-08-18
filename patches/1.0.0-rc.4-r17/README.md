# ALP 1.0.0-rc.4-r17 — T'way 2026 H1 quality release

`r17` was built from the **exact verified `1.0.0-rc.4-r16` Windows/iPad artifacts**, not from the older GitHub `main` branch.

## Verified base

- r16 Windows SHA-256: `961d8a78eb3bc63febddda47e912882da2ebcbc68be614261dfb529b3838178c`
- r16 iPad SHA-256: `bce50690bb676f7818da763d86f088ee39b2eff9fd9574304bcc567ec457407a`
- Library: 49 banks / 9,234 stable question IDs
- IndexedDB: `alp-bookshelf-v1`, schema 1
- r16 seed catalog version: 34

## Exact-r16 inspection result

The preliminary nine promotion candidates recorded on this branch were already scored in r16. No redundant scoring mutation was applied to them.

The actual r16 `TWAY-PILOT-RECALL-2026-H1` state was:

- 49 real questions, Q001–Q049
- 25 Scored
- 24 Review
- source Q050 is only `마지막 1문제 복기 중` and is not an embedded question

## r17 changes

Two Review items had enough external authority evidence to become scored study questions:

1. **Q011 — Cold Temperature Correction**
   - answer: ② `4,040 ft`
   - basis: FAA AIM ICAO Cold Temperature Error Table
   - 3,500 ft airport height at -10°C interpolates to about +340 ft; 3,700 + 340 = 4,040 ft.

2. **Q020 — EDTO Threshold Time**
   - answer: ① `60분`
   - basis: current Korean `회항시간 연장운항 승인요령`
   - the twin-turbine 60-minute diversion-distance baseline is explicitly defined using approved OEI cruise speed under ISA/no-wind conditions.

Also corrected stale metadata for **Q049**: it was already scored in r16 but still appeared as unresolved in the review manifest/source fields.

No incomplete question was forced into scored mode merely to reduce the Review count.

## r17 result

- T'way 2026 H1: **27 Scored / 22 Review**
- Full library: **49 banks / 9,234 question IDs**
- Full library scoring: **7,235 Scored / 1,999 Review**
- Lost IDs: 0
- New IDs: 0
- Duplicate IDs: 0
- Changed seed banks: only `TWAY-PILOT-RECALL-2026-H1`
- r17 bank SHA-256: `4f6079f7e83c6fd80ad26fbfe6c4e7571e20ba669d73125c162be2f9dd37eb3f`
- r17 seed catalog version: **35**
- IndexedDB schema remains **1**
- Progress store is not cleared
- Portable backup remains compatible
- r12 bookshelf/navigation handoff behavior is preserved

## Validation

- Full catalog / stable ID QA: PASS
- Answer bounds: PASS
- JavaScript syntax: PASS
- Offline inventory: PASS — 856 assets / 77,917,061 bytes
- Same final Windows/iPad web payload: PASS — 857 files
- Web payload digest: `03f9b26a638907e41c22d665ace7fdf17c0c1a7dd3ccceea07c167eacc1e8b63`
- Windows launcher unit tests: PASS
- Windows lifecycle/handoff integration: PASS
- Windows PE: PASS — x86-64 GUI, Go 1.23.2, CGO disabled
- Native Windows GUI acceptance: **PENDING_USER_TEST**

## Final artifacts

- Windows: `Aviation-Learning-Platform-Windows-x64-1.0.0-rc.4-r17.exe`
  - SHA-256: `31329f893bd88b37ea701a2e762daf40da10c889ebb92436507abecd916f6474`
- iPad Local: `Aviation-Learning-Platform-iPad-Local-1.0.0-rc.4-r17.zip`
  - SHA-256: `7b41dff0460aebffbf28e310578ce3bdb3fb362011c6fa03ab986e940d2811f6`

The branch remains separate because GitHub `main` is older than the verified r16 release base. It should not be merged into `main` until the repository is first rebased/reconstructed from an exact r16-or-newer source snapshot.

Status: **BUILT_AND_VALIDATED**
