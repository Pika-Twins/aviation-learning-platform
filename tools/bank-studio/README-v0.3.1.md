# ALP Bank Studio v0.3.1

Bank Studio v0.3.1 builds on v0.3.0 without changing the `.alpbank` 1.1 package contract or the ALP 1.2.6 learner application.

## Added for large manual-review sessions

- Extended multi-selection in the question list.
- Bulk actions prefer selected questions; when nothing is selected they apply to the currently filtered set.
- Bulk Chapter change.
- Bulk `Review` state change.
- Bulk `Scored` state change with a safety guard: questions without a valid answer are skipped rather than silently scored.
- Dedicated issue filters for missing answers, abnormal choice structure, empty stems, and combined QA issues.
- `Next missing answer` navigation and `Ctrl+Shift+Enter` shortcut.
- Summary counters for missing answers and choice-structure issues.
- `!` marker in the question list for structural anomalies.
- Recovery snapshot path versioned separately as `recovery-v0.3.1.json`.
- Defensive handling for malformed legacy/imported answer values; non-integer answer indices are treated as invalid Review/QA items rather than causing a comparison error.

## Existing v0.3.0 behavior retained

- text/stem/choice/Stable ID/chapter/tag search;
- All / Review / Scored filtering;
- Next Review navigation and `Ctrl+Enter` save-and-next Review;
- bulk tag addition;
- `.alpproj` save/reopen and `Ctrl+S`;
- SHA-256 guarded source-PDF relink;
- atomic unsaved-work recovery;
- PDF figure crop/attachment;
- QA report and `.alpbank` comparison.

## Safety and compatibility

- No OCR engine is included. Automatic parsing still requires a PDF text layer.
- `.alpbank` remains `formatVersion 1.1`.
- Frozen v0.2.0 source parts remain unchanged.
- Deterministic build order: v0.2.0 source -> `patch_v030.py` -> `patch_v031.py` -> `patch_v031_hardening.py`.
- ALP 1.2.6 application payload and release artifacts are not modified.
- Batch `Scored` never invents an answer; invalid or malformed items remain unchanged and are counted as skipped.
- The Local Edition Chrome rehearsal was hardened only at the test layer so storage-condition verification and the returned snapshot are atomic; the ALP learner runtime is unchanged.

## Windows artifact

The dedicated workflow builds and launch-tests:

`ALP-Bank-Studio-Windows-x64-0.3.1.exe`
