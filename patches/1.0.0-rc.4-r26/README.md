# ALP 1.0.0-rc.4-r26 checkpoint

This branch is a release checkpoint/documentation branch for the **exact r25 packaged baseline → r26** quality pass. The repository `main` remains older than the packaged ALP source state, so **do not merge this branch into stale main as if it were the complete r26 source tree**.

## Scope
- Bank: `GEUMDAENG-FLIGHT-THEORY-2024`
- 585 questions
- Review before: 97
- Review → Scored: 80
- Review retained: 17
- Final bank: 568 Scored / 17 Review
- Whole library: 49 banks / 9,234 stable IDs / 7,501 Scored / 1,733 Review
- Seed catalog: 43 → 44

## Quality policy
Only high-confidence source recoveries were promoted. NACA 5-digit ambiguity, missing formulas/choices, multiple-valid-answer risk, type-specific yaw-damper procedure, and legacy V1/VEF conflicts remain Review. V1 is treated as takeoff decision speed; maximum rate of climb is corrected to maximum excess power.

## Persistence / packaging
- IndexedDB remains `alp-bookshelf-v1`, schema 1.
- Existing selections, favorites, resume data, and exam history are preserved. The 80 newly scored IDs only have saved correctness/wrongIds reconciled.
- Windows fixed origin remains `http://127.0.0.1:41731`.
- PCA-compatible application manifest remains integrated (`asInvoker`, Windows supportedOS, PerMonitorV2, longPathAware).
- Windows/iPad web payload parity: 879/879 files byte-identical.
- Native Windows physical process-close smoke test remains user acceptance.

## Final artifact hashes
- Windows EXE: `f6ef08dfeb3737954d87a6610e770e29687e5387c32ad439c8f026e0b5eb77a1`
- iPad ZIP: `b30d8f209427cc7c427bc3ee108fe3fbfce196ea13a8839417bcac4fda2816a4`
- Quality report: `3aa0749e1264e87224668cf452988f4c8a08f6ffc0435b8a14ed036732b1a25e`
- Flight-theory audit JSON: `51b398c5d1692598b081298df4be2f547ba7b59706bd5d6f029bc4abf9bcabc3`
- Flight-theory audit CSV: `98481753d43b4960a0817e70af6ed96dba1a18e1dfcbce985b5a92e43e73d772`
