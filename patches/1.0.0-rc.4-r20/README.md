# ALP 1.0.0-rc.4-r20 — T'way 2014–2016 quality checkpoint

This checkpoint records the completed r20 content/build pass based on the verified `1.0.0-rc.4-r19` packages. It is intentionally kept on a release checkpoint branch because repository `main` is older than the packaged r8–r20 state.

## Scope

Target bank: `TWAY-PILOT-RECALL-2014-2016` — 89 questions, all scored.

The source study edition explicitly identifies six historical/current-standard correction topics. r20 re-audits those six items while preserving stable question IDs and historical recall context.

- Q001 — historical SNOWTAM 24 h recall is retained in metadata; current-study answer is 8 h.
- Q027 — historical `V1` recall is retained in metadata; current certification-term study answer is `VEF`.
- Q063 — 0.1 inHg ≈ 100 ft altimeter-setting correction reverified.
- Q069 — SIGMET significant en-route safety-weather definition reverified.
- Q075 — runway centerline red/white sequence vs runway-edge yellow caution-zone distinction reverified.
- Q083 — magnetic-compass `Decelerate South` (ANDS) correction reverified.

Only Q001 and Q027 change answer keys. Their stored study selections are not deleted: seed migration recalculates `correct`, `correctChoice`, and `wrongIds` against the r20 answer while preserving historical exam records.

## Preservation contract

- 49 banks / 9,234 stable question IDs
- 7,235 Scored / 1,999 Review
- no added, removed, or remapped IDs
- IndexedDB: `alp-bookshelf-v1`, schema version 1
- seed catalog: 37 → 38
- automatic seed update: `TWAY-PILOT-RECALL-2014-2016` only
- portable backup remains compatible
- r12 launcher navigation/handoff lifecycle retained

## QA/build

- JavaScript syntax: 69/69 PASS
- JSON parse: PASS
- changed seed-bank check: only `data/tway/questions-2014-2016.json`
- Windows Go launcher unit tests: PASS
- launcher lifecycle/handoff HTTP test: PASS
- Windows binary: PE32+ x86-64 GUI
- iPad ZIP integrity: PASS
- Windows/iPad web-payload parity: 863/863 files byte-identical
- browser IndexedDB migration rehearsal: environment-blocked (`ERR_BLOCKED_BY_ADMINISTRATOR` for localhost); migration contract and reconciliation code were statically validated
- manual Windows UI acceptance: user-device test pending

## Final SHA-256

- Windows x64: `754793dc1c6f4ffab56f2cac375ae9763a41b59852341bd777230e65a69b13cc`
- iPad Local ZIP: `1769d28c0c79266c697b0de0695b628a62ee33a8aaff29769eea143e5bd932b4`
- Quality report: `672b64dc9b2bfbaaef953bb960952c165ca5f688ac8f83e8011df92f69db85c5`
- T'way 2014–2016 audit: `1128e428eed0ca2c646e8dd36b9a889cb72053b3103392ff4e444b37e1607dcf`

Status: `CONTENT_PASS_BUILD_PASS`
