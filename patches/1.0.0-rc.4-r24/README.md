# ALP 1.0.0-rc.4-r24 — Geumdaeng Air Navigation checkpoint

This is a non-destructive checkpoint for the packaged release built from the verified `1.0.0-rc.4-r23` payload. The repository `main` branch remains older than the packaged release and must not be used as an in-place base for this content.

## Scope

Target bank: `GEUMDAENG-AIR-NAVIGATION-2024` (`검댕 · 공중항법`)

- Questions: 519
- Before: 448 Scored / 71 Review
- After: 514 Scored / 5 Review
- Review → Scored: 66
- Stable question IDs: unchanged
- Whole library: 49 banks / 9,234 unique question IDs
- Whole library after r24: 7,345 Scored / 1,889 Review
- IndexedDB: `alp-bookshelf-v1`, schema version 1
- Seed catalog: 41 → 42
- Only changed seed bank: `data/geumdaeng/geumdaeng-air-navigation-2024.json`

The 66 promoted IDs are included in the seed answer-correction reconciliation set so an existing selected answer is preserved while `correct`, `correctChoice`, and `wrongIds` are recalculated against the r24 key. Favorites, resume state, exam history, and portable backup compatibility are preserved.

## Five items intentionally kept Review

- `GEUMDAENG-AIR-NAVIGATION-2024-Q0062` — source choices are incomplete; a complete single-answer set cannot be safely reconstructed.
- `GEUMDAENG-AIR-NAVIGATION-2024-Q0135` — dead-reckoning plotting-symbol choices were lost in extraction.
- `GEUMDAENG-AIR-NAVIGATION-2024-Q0208` — the current FAA H VOR SSV has an overlapping boundary around 45,000 ft, making the recalled wording ambiguous.
- `GEUMDAENG-AIR-NAVIGATION-2024-Q0281` — the legacy 3/5 NM explanation does not match the extracted choice set and current separation minima are operationally contextual.
- `GEUMDAENG-AIR-NAVIGATION-2024-Q0351` — legacy Heavy/Medium/Light wake categories are not safely forced into the current FAA wake-category framework.

## Windows packaging change

The separate r23.1 PCA hotfix is integrated into the normal r24 Windows build. The final PE contains an application manifest in `.rsrc` declaring:

- `requestedExecutionLevel=asInvoker`
- Windows 10/11 supportedOS GUID
- `PerMonitorV2,PerMonitor` DPI awareness
- `longPathAware=true`

The fixed local origin remains `http://127.0.0.1:41731`, and the `__alp_lifecycle`, `__alp_handoff`, and `__alp_close` navigation/exit contract is retained.

## Final artifacts

- Windows SHA-256: `bba0ae4f5eb3ced575c96af1850e85133bea4642a8f07e80e700904262d21afe`
- iPad ZIP SHA-256: `1b1a917526d75e6e41370e8d41a7bd6b8abcde481c9a79900d3bed21699fbe23`
- Quality report SHA-256: `17df6417799307698dd817a162866a80f6d8064c451cc1434cce929e60fad3aa`
- Air-navigation audit JSON SHA-256: `bce828dfbeb81a2d896e5ba9d85025db3a5e7045dd8ef95521f718e8d79622d1`
- Air-navigation audit CSV SHA-256: `efea680ebe832d05adb80d1fa94a28e808a929e2a3a2e5177fb60edbb4d68d89`

## QA

Passed: 49-bank catalog and 9,234-ID preservation, answer-index bounds, 70 JavaScript syntax checks, 102 JSON parses, single-seed-bank delta, seed 41→42 migration contract, 66-ID progress reconciliation contract, Go launcher unit tests, HTTP lifecycle/handoff/close integration, PE32+ x86-64 GUI cross-build, PE manifest/resource validation, 873-file Windows/iPad frozen web-source parity, and iPad ZIP integrity.

Manual Windows GUI/PCA observation remains a user-machine acceptance check.
