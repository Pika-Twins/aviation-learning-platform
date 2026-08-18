# ALP 1.0.0-rc.4-r18 — T'way 2024 source-faithfulness update

This checkpoint records the release built from the verified `1.0.0-rc.4-r17` iPad payload. The repository `main` branch is still not treated as the release base.

## Scope

Target bank: `TWAY-PILOT-RECALL-2024` (98 questions).

Two reconstruction defects were corrected without changing question IDs, answer indices, or scoring counts:

- `Q046`: the reconstructed stem incorrectly called `RAB10E20` a TAF expression. It is now described as METAR/SPECI `RMK` beginning/ending precipitation notation. The answer wording was tightened to minute-of-hour semantics.
- `Q097`: the 2026 Study Edition had changed the original July recall choice `PR : Spray` to `PR : partial`, making every option true. r18 restores `PR: spray`; FAA weather contractions confirm `PR=Partial` and `PY=Spray`, so choice 2 is again the unique incorrect option.

Recovered July source evidence also directly records Q052 `1,332 ft` and Q090 `ALSF-2`; these remain scored historical-recall questions rather than being demoted to Review.

## Library invariants

- 49 banks
- 9,234 stable question IDs
- 7,235 Scored / 1,999 Review
- no lost/new/duplicate IDs
- only `data/tway/questions-2024.json` changed among seed bank files
- IndexedDB remains `alp-bookshelf-v1`, schema version 1
- seed catalog 35 → 36
- r17 users update only `TWAY-PILOT-RECALL-2024`; progress records are not cleared or remapped

The T'way source manifest was also synchronized to the already-delivered r17 2026-H1 state: 27 Scored / 22 Review, plus one source-only missing Q50 slot.

## Validation

- JSON and answer-bound checks: PASS
- stable ID set: PASS (9,234 / 9,234)
- offline inventory: PASS (858 assets)
- iPad ZIP parity/integrity: PASS (859 files)
- Windows/iPad web payload parity: PASS (859 files)
- Go launcher unit tests: PASS
- launcher lifecycle/handoff integration: PASS
- Windows build: PE32+ x86-64 GUI
- native Windows GUI smoke test: pending user device

## Release hashes

- Windows x64 EXE: `ca40e65cfe1136d1d2970e4b769b32cf2b0fefc79d070dc8c1c4a7b456897089`
- iPad Local ZIP: `510b2e10722f5e74c8c82dda5de6d87c5dea35241407721f22050df6df3d4994`
- Quality report: `04e1dd940da50c90ec735ade6c351268e7da251f3026b5a039bf0cf13afa8398`
- T'way 2024 audit: `f572c1e48744866718e67ea10db8ef6f097e817a3e2e103a565c796e49a2e42a`

Status: `RELEASE_BUILT_NATIVE_WINDOWS_ACCEPTANCE_PENDING`
