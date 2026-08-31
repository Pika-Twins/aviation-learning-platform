# ALP Bank Studio v0.3.0

ALP Bank Studio is a standalone authoring tool for converting **text-layer / OCR-completed PDFs** into reviewable ALP question banks and `.alpbank` packages.

## v0.3.0 focus

This release keeps the v0.2.0 parser and `.alpbank` format stable, while making long manual-review sessions practical.

### Added

- Search across question text, choices, Stable ID, original number, chapter, and tags.
- Status filter: All / Review / Scored.
- `Next Review` navigation for rapid verification of unresolved questions.
- `Ctrl+Enter` to save the current edit and move to the next Review item.
- Bulk tag addition to the currently filtered question set.
- Editable `.alpproj` project files with reopen support.
- `Ctrl+S` project save.
- Original-PDF path retention in `.alpproj`; automatic relink is allowed only when the saved PDF path exists and its SHA-256 matches the recorded source.
- Crash/restart recovery snapshot while there are unsaved edits.
- Recovery snapshot is written atomically and refreshed approximately every 20 seconds while dirty.

## Compatibility and safety boundaries

- **No OCR engine is included.** Image-only PDFs can still be opened as a visual reference, but automatic question extraction requires an existing text layer.
- `.alpbank` remains **formatVersion 1.1**.
- Existing `.alpbank` round-trip behavior is retained and regression-tested.
- The frozen Bank Studio v0.2.0 source parts remain unchanged. v0.3.0 is applied as an additive build-time patch.
- **Aviation Learning Platform 1.2.6 is not modified by Bank Studio v0.3.0.** Bank Studio remains a separate authoring application.
- ALP 1.2.6 still does not directly import `.alpbank`; integration into the learner application remains a separate future step.

## Windows build

The workflow `.github/workflows/bank-studio-windows-exe-v0.3.0.yml`:

1. reconstructs the frozen v0.2.0 source from seven source parts;
2. verifies the frozen-source SHA-256;
3. applies `patch_v030.py`;
4. compiles and runs parser/filter/`.alpbank` compatibility smoke tests;
5. builds a PyInstaller one-file/windowed Windows x64 executable;
6. validates the PE/MZ output and launches it for a GUI smoke test;
7. uploads the EXE and SHA-256 file as a workflow artifact.

Expected executable name:

`ALP-Bank-Studio-Windows-x64-0.3.0.exe`
