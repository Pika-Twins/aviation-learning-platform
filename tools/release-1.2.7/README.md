# ALP 1.2.7 Release Workbench

ALP 1.2.7 is a maintenance release that adds first-class Bank Studio `.alpbank` 1.1 installation/update/delete support to the canonical ALP 1.2.6 distribution without changing the built-in question library.

## Canonical base

The only accepted base is:

- `Aviation-Learning-Platform-iPad-Local-1.2.6.zip`
- SHA-256: `0aae1a0a01ff2f9cccfda078f585b1a07166117dea52aa51037a7012ecf51c30`

That package is the canonical 1.2.6 web tree shared by the Windows embedded payload and macOS/iPad packages. Do **not** use the current GitHub development tree as a substitute: it does not contain the frozen 54-bank / 9,610-question production catalog.

Run:

```bash
python tools/release-1.2.7/prepare_base.py Aviation-Learning-Platform-iPad-Local-1.2.6.zip
```

The extractor refuses any input whose SHA-256 does not match the canonical 1.2.6 package.

## Frozen library contract

1.2.7 must preserve:

- Seed Catalog: 63
- Banks: 54
- Questions: 9,610
- Scored: 8,388
- Review: 1,222
- Stable question IDs and learning history
- IndexedDB bookshelf: `alp-bookshelf-v1`

No built-in question content, answers, scoring state, source metadata, or IDs may change as part of the `.alpbank` installer release.

## Feature source

The new capability comes from merged PR #87 / commit `81aa7e4ae70766dc4ec6ece642a65261ad0084fb`:

- `.alpbank` formatVersion 1.1 parser
- install/update/delete manager
- packaged Figure asset store (`alp-alpbank-packages-v1`)
- same-Bank-ID update behavior
- Review/unconfirmed-answer exclusion from study/exam
- bookshelf UI and offline wiring

These changes must be integrated against the extracted 1.2.6 tree and regression-tested there; blindly overwriting 1.2.6 files with the current development branch is prohibited.

## Target artifacts

After the canonical base has been integrated and verified, the release must produce:

- `Aviation-Learning-Platform-Windows-x64-1.2.7.exe`
- `Aviation-Learning-Platform-macOS-Universal-1.2.7.app.zip`
- `Aviation-Learning-Platform-iPad-Local-1.2.7.zip`
- `ALP-1.2.7-SHA256SUMS.txt`
- `ALP-1.2.7-RELEASE-MANIFEST.json`
- `ALP-1.2.7-FINAL-VERIFICATION.json`

All three platforms must originate from the same verified 1.2.7 web payload.
