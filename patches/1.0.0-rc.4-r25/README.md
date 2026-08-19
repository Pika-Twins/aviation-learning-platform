# ALP 1.0.0-rc.4-r25 checkpoint

Base: `1.0.0-rc.4-r24` packaged release. This branch is a release/checkpoint record because repository `main` is older than the packaged ALP source state; do not treat this branch as a full-source merge onto stale main.

## Scope

- Bank: `GEUMDAENG-AVIATION-WEATHER-2024`
- Reviewed: 94 Review questions
- Promoted Review → Scored: 76
- Conservatively held Review: 18
- Bank result: 569 total / 551 Scored / 18 Review
- Library result: 49 banks / 9,234 stable question IDs / 7,421 Scored / 1,813 Review
- Lost/new/duplicate IDs: 0 / 0 / 0
- Seed catalog: 42 → 43; r25 refresh set contains only the aviation-weather bank.
- Existing selected answers and learning history are preserved; saved correctness/wrongIds are reconciled only for the 76 newly Scored IDs.

## Conservative holds

Figure loss, OCR-damaged choices, multiple-valid-answer risk, legacy/current-standard ambiguity, and source conflicts remain Review. Notably the supplied sources conflict for 121 psi dynamic hydroplaning between 96 kt (8.73√P) and 99 kt (9√P), so the item is not forced into a current single-answer key.

## Windows packaging

The r23.1 PCA fix remains part of the normal build: embedded `.rsrc` application manifest with `asInvoker`, Windows 10/11 supportedOS, PerMonitorV2 DPI awareness, and longPathAware. Fixed origin and lifecycle/handoff contract remain unchanged.

## Final artifacts

- Windows SHA-256: `403b80836e953ccbc05970098bc850bde11a9aa591049169ab3820d27c09c6e3`
- iPad ZIP SHA-256: `abc13337f7ed999dd2e579874d9d695fc6671b0b073f416a40b199f8a92a0e66`
- Quality report SHA-256: `939aac0fd1b08739d54ca53ac9a87c1db9f7f84ec89a7aed728f02d2fd7c30c1`

Final Windows/iPad web payload: 876 files, byte-identical in the build source; tree digest `14ff13fb11a5d41bb5e6a04c23ad615499142f3241a085aa992aa19d6150c031`.
