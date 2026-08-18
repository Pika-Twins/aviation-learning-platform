# ALP 1.0.0-rc.4-r21 — T'way 2017 quality checkpoint

r21 continues from the verified `1.0.0-rc.4-r20` package and audits `TWAY-PILOT-RECALL-2017` (50 questions).

## Result

- 49 banks / 9,234 stable question IDs preserved.
- T'way 2017 remains 50 Scored / 0 Review.
- No answer key or scored-state changes were required.
- Seed catalog advances 38 → 39 and updates only `TWAY-PILOT-RECALL-2017` for an r20 workspace.
- IndexedDB remains `alp-bookshelf-v1`, schema version 1.
- No answer-progress reconciliation IDs are added because r21 changes no answer keys.

## Seven audited items

1. Q014 — the original 2017 recall PDF actually contains the TEYUS chart; the prior “source chart missing” note was corrected. The historical 3,600 ft recall answer remains source evidence only, not current operational chart authority.
2. Q016 — AVEF is explicitly scoped to U.S. FAA / 14 CFR 91.185 and current-verified.
3. Q022 — Gate Hold is explicitly scoped to FAA AIM and current-verified.
4. Q040 — FDC NOTAM is explicitly scoped to the U.S. FAA regulatory NOTAM system and current-verified.
5. Q041 — LDA is explicitly scoped to FAA terminology and current-verified.
6. Q042 — the historical ASDE-X-specific question is modernized to current FAA guidance: altitude-reporting transponder and ADS-B Out on airport movement areas, subject to local instructions. The correct-choice index remains unchanged.
7. Q043 — IFR route filing is explicitly scoped to FAA flight-plan guidance and current-verified.

## Build QA

- Catalog: PASS — 49 banks / 9,234 unique IDs.
- Changed seed banks: PASS — only `data/tway/questions-2017.json`.
- Answer/scored delta: PASS — 0.
- JavaScript syntax: PASS — 70 files.
- JSON parse: PASS — 96 files.
- Windows launcher unit/lifecycle/handoff tests: PASS.
- iPad ZIP integrity: PASS.
- Windows/iPad web parity: PASS — 865/865 files byte-identical.
- Manual Windows GUI acceptance: pending user-device test.

## Final artifact hashes

- Windows x64 EXE: `0542d56665477c259b3884709ccff60bf8acb7271bb8d947ff23568709985d78`
- iPad Local ZIP: `06e95047f44df040c76a35653ffe5a07bf4fc998f995d3d984c3f8fa2cccb79e`
- Quality report: `579f10d3d13b3dbf0f04d825675a02cfbf9ca134e8a12ea97e6970bcfca7f724`
- T'way 2017 source audit: `80e8c410467b75a968441283d3c43e051c6867739b75763fbedeefa8291a38cb`

This branch is a release checkpoint and should not be merged into an older application payload in a way that rolls back the verified r16–r21 packaged state.
