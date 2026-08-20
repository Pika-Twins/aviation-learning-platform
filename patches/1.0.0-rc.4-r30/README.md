# ALP 1.0.0-rc.4-r30 checkpoint

This is a **release checkpoint**, based on the exact r29 release artifacts, not a claim that the repository `main` branch contains the complete current application source.

## Scope
- Sehwa Aviation Law Batch 2: Q0130-Q0180 (51 source-image IDs)
- 28 Review → Scored
- 23 remain Review because of incomplete crops, reference-only pages, conditional/delegated context, or current-law multiple-answer risk
- Sehwa after r30: 118 Scored / 453 Review
- Entire library: 49 banks / 9,234 stable IDs / 7,683 Scored / 1,551 Review

## Migration
- Seed catalog 47 → 48
- Only `SEHWA-AVIATION-LAW-2025-18` is refreshed for r29→r30
- IndexedDB remains `alp-bookshelf-v1`, schema 1
- Existing answers, favorites, resume state and submitted exam history are preserved; the 28 newly-scored IDs reconcile saved correctness/wrongIds against the r30 key.

## Windows
- Fixed origin `http://127.0.0.1:41731`
- PCA-compatible embedded application manifest retained (`asInvoker`, Windows supportedOS, PerMonitorV2, longPathAware)
- r12 lifecycle/handoff/close contract retained

## Final hashes
- Windows EXE: `5b70ad4a93fd3fbb864c296e5b1ca9f1e6c816ee5bcb20fb6666cc3c674a12a4`
- iPad ZIP: `c8fb5ef178ce9cf45525ed7c4dc68b722a298ac3e70445a8169e4304cbc9285d`
- Quality report: `05afce538acd1647b25bc28e57491d2da76daccde0a27e4a76cde102e317a709`
- Batch 2 audit JSON: `7bfb5240dbc0ea7d2b3d4e461e3699f2121fc560d8d697300919cc7ddf0c0a95`

Do not merge this checkpoint into stale `main` as if it were a complete source release.
