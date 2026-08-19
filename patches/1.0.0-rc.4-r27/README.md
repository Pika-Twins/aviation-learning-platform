# ALP 1.0.0-rc.4-r27 checkpoint

Base: exact `1.0.0-rc.4-r26` package state. This branch is a release checkpoint/documentation patch because repository `main` is older than the packaged runtime; do not merge it into stale `main` as though it contained the complete r27 source tree.

## Scope

- Bank: `GEUMDAENG-FLIGHT-INFO-ATC-2024`
- Questions: 1,029
- Before: 899 Scored / 130 Review
- After: 1,009 Scored / 20 Review
- Review -> Scored: 110
- Conservatively held: 20
- Library after r27: 49 banks / 9,234 stable question IDs / 7,611 Scored / 1,623 Review
- Added IDs: 0 / removed IDs: 0 / duplicate IDs: 0
- Seed catalog: 44 -> 45
- IndexedDB: `alp-bookshelf-v1`, schema 1 unchanged

Saved selections are preserved. The 110 newly scored IDs participate in correctness/wrong-list reconciliation; favorites, resume state and exam history are not cleared.

## Quality policy

Legacy/discontinued EFAS, legacy wake-separation questions conflicting with current RECAT, damaged or missing chart symbols, damaged taxi phraseology, and questions without a defensible single current answer remain Review.

Current-standard wording was modernized where appropriate, including holding speeds/turning, clearance-void meaning, Korea Class C wording, SIGMET validity distinctions, and no-gyro procedures.

## Windows packaging

The standard Windows build retains the PCA mitigation application manifest (`asInvoker`, Windows supportedOS, PerMonitorV2, longPathAware) plus the existing lifecycle/handoff/idle-shutdown contract and fixed origin `http://127.0.0.1:41731`.

Final Windows/iPad web payload parity: 882/882 files byte-identical.

## Final artifact SHA-256

- Windows EXE: `1a48500a22df4bd9da5b74affff320f5f09e7e6943e92b7b9dc4dfb38f578d96`
- iPad ZIP: `f66df8346f75e9f72d5402aac79d05fdd751efa1ccaceb2bfc8a061d457b4377`
- Quality report: `79bf14f3f488a9a6afc7a09f3d7976411080fa0375cd8bb7d3b125444cc1f6ca`
- Audit JSON: `8d2cc6c36fffd935a86f81a131bda7e6c99d9d498efdcd66cf7c443e1c1dcee3`
- Audit CSV: `57a403fcccb70db3a93c53b19ebf8522771bbe6fc2c4a87ffa3ae77bc742c2a7`

Native Windows GUI/process-close smoke test remains a user-machine acceptance item.