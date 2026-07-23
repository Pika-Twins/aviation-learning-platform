# ALP v1.0 Feature Freeze

## Status

The v1.0 platform feature set is frozen after RC.17. New product features are deferred until the FAA Airspace Golden Dataset has completed at least one full import, review, approval, publication, and rollback rehearsal.

## Allowed changes

- Blocking bug fixes
- Data integrity and validation fixes
- Accessibility defects
- Performance regressions
- Broken links or missing PWA assets
- Import, review, approval, publication, snapshot, and rollback defects found during Golden Dataset rehearsal
- Documentation corrections

## Deferred changes

- New study modes
- New analytics views
- New content-management screens
- New workflow states
- Visual redesigns that are not required to fix a usability defect
- Additional aviation domains before the FAA Airspace Golden Dataset is accepted

## Release gates

1. `npm run check` passes.
2. `npm run check:release` passes when all intended content references exist.
3. Critical-page static smoke checks pass.
4. Final QA Dashboard has no blocking failures.
5. Import → Review → Approve → Publish → Snapshot → Rollback rehearsal succeeds.
6. Desktop and mobile manual checks are recorded in `docs/RELEASE_CHECKLIST.md`.

## Golden Dataset exit criteria

- Source pages and batch manifest are recorded.
- Every question has a stable ID, subject, chapter, learning objective, answer, choices, explanation, and reference.
- Required Korean and English content is reviewed.
- Figures, concepts, terminology, and question references are valid.
- The batch is approved and published with release notes.
- A rollback preview and restoration rehearsal succeeds without blocking integrity errors.

## Branch policy

`develop/alp-complete` remains the integration branch during Golden Dataset production. The v1.0 tag is created only after all release gates pass and the release checklist is signed off.
