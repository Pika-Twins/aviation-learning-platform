# ALP 1.0.0-rc.4-r29 checkpoint

This branch is a checkpoint built directly from `r28-airline-content-patch`. Do not merge it into the stale repository `main` as though `main` contained the complete r28 application source state.

## Scope

Sehwa Aviation Law (`SEHWA-AVIATION-LAW-2025-18`) current-law QA, batch 1: source-image IDs Q0079-Q0129.

- 51 source items reviewed
- 40 Review -> Scored
- 11 held as Review
- Sehwa bank: 50/521 -> 90/481 (Scored/Review)
- Whole library: 49 banks, 9,234 stable IDs, 7,655 Scored / 1,579 Review
- Seed catalog: 46 -> 47
- Only `data/sehwa/questions-2025-18.json` is a changed seed bank

Current 2026 Korean law is authoritative over legacy textbook wording. Incomplete/reference crops, current-law multi-answer items, and legacy-only/system-conflict items remain Review. Examples include Q0099, Q0121 and Q0124.

## Preservation / packaging

- IndexedDB remains `alp-bookshelf-v1`, schema 1
- No question IDs added, removed or remapped
- Existing selections/progress/favorites/resume/exam history are not cleared
- Saved correctness is reconciled only for the 40 newly promoted IDs
- Windows fixed origin remains `http://127.0.0.1:41731`
- PCA application manifest and lifecycle/handoff shutdown contract are retained
- Windows/iPad web payload: 888 files, byte-identical
- Web tree SHA-256: `24f33b76350b49fa9144ef1375b98a7b5748c44cdfe35413c859be0fd847e3a8`

## Final artifact hashes

- Windows EXE: `f84c69ffbcb21e351fb25e7f367d1e88f368d9ab1eb4845af4dcc98ce77accc6`
- iPad ZIP: `b146ab7fab6bbc9fb5dc7a672f022aa5e6d34920a943aaa21bf8bc8555b36149`
- Quality report: `204a2c5c173807378204077e5dc8a779e8b33f5ac9717b8e62740a9ab074a199`
- Audit JSON: `a3bdfddc275043ca9c53348e60a53b604f68b26fe94cb1394fe9c3075a7d5f7c`
- Audit CSV: `6615ecd64dc5b7b9deccf6c62e89310b22bfdf39f47b5fdec91de398192daa5b`

Status: release built / automated QA pass. Physical Windows GUI/process-exit acceptance remains a user-machine smoke test.
