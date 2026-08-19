# ALP 1.0.0-rc.4-r28 checkpoint

Base checkpoint: `r27-geumdaeng-content-patch`

## Scope
Airline remaining Review audit: 47 questions total.
- Tway: 22
- Air Premia: 15
- Jeju Air: 10

## Result
- Review -> Scored: 4
- Review retained: 43
- Library: 49 banks / 9,234 stable question IDs
- Scored: 7,615
- Review: 1,619

Only changed seed bank: `JEJUAIR-FO-RECALL-2013-H1`.

## Jeju 2013 holding reconstruction
Original Jeju Q10-Q13 all referenced the same lost Picture 2. Exact sequential Gleim ATP 2020 Figure 123 questions were recovered and matched the clearances and choice sets, allowing the missing aircraft approach geometry to be restored into each visible stem.

Final answers:
- `JEJUAIR-FO-RECALL-2013-H1-Q010` -> index 1, Parallel
- `JEJUAIR-FO-RECALL-2013-H1-Q011` -> index 2, Direct
- `JEJUAIR-FO-RECALL-2013-H1-Q012` -> index 1, Teardrop
- `JEJUAIR-FO-RECALL-2013-H1-Q013` -> index 0, Direct

Q010 and Q012 correctChoice values changed from the prior reconstructed keys. Q011/Q013 retained their prior answer keys. The four questions are now independently solvable without the missing source image because the recovered approach geometry was added to their stems.

## Conservative holds
No Tway or Air Premia Review question was forced to Scored in this release.
- Tway 2026 H1: 22 remain Review due missing chart/choice/context or ambiguous/current-standard conflicts.
- Air Premia: 15 remain Review because the source CBT-ready material itself marks these company/FOM-specific, internally contradictory, or otherwise unresolved items as unscored.
- Jeju Air: 6 remain Review where source conditions/figures are still insufficient.

## Migration/preservation
- seed catalog: 45 -> 46
- IndexedDB: `alp-bookshelf-v1`
- DB schema: 1
- stable IDs: 9,234 -> 9,234
- lost IDs: 0
- new IDs: 0
- duplicate IDs: 0
- progress store is not cleared
- existing selected answers are preserved
- saved correctness/wrongIds are reconciled only for the four Jeju holding IDs
- favorites/resume/exam history remain intact
- portable backup compatibility preserved

## Windows launcher
The integrated Program Compatibility Assistant mitigation remains in the normal Windows build:
- application manifest in `.rsrc`
- `asInvoker`
- Windows supportedOS declaration
- `PerMonitorV2`
- `longPathAware`
- fixed origin `http://127.0.0.1:41731`
- lifecycle/handoff/close contract preserved

Final web payload parity: 885/885 files, byte-identical between Windows embedded web and iPad web source.

Final web tree digest: `e177803bd3d5bb5328e528af746e5f9d693141c029fbc41276cf9c95abc2d0d6`

## Final artifact SHA-256
- Windows EXE: `ca2381d08c78296ca8acbd082d5944349bca4b379257bbe8094cd1971a76860b`
- iPad ZIP: `044f248799f090d14566d58e98856810c9cd5cda7c2639e01ecdcc0b0c9ec7b1`
- Quality report: `0b911a7e57cd143f8d98bff300b1a6faa4bd60d76efa6669d153754a1595bb56`
- Audit JSON: `d433078415bef0e71df5d2e91193fddac73dbe8fb4c26bf53c660785ee6f8e9f`
- Audit CSV: `8d4e8489e69b3e844c4c9632a9b5dbb7f8e93d3bbc6065fedc4d852df16d7ba4`

## Repository warning
This branch is a release checkpoint/documentation branch. The repository `main` is stale relative to the packaged r27/r28 application source state. Do not merge this branch into stale `main` as if it were the complete r28 application source tree.
