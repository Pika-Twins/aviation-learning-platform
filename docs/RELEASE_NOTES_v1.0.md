# Aviation Learning Platform v1.0 Release Candidate

## Release scope

ALP v1.0 delivers an offline-capable aviation question-bank platform covering the complete content lifecycle:

- CBT exam and study modes
- import, validation, review, approval, publication, snapshot, and rollback
- Golden Dataset authoring and evidence controls
- bilingual Content Studio with autosave, diff, media, terminology, and concept tools
- collaboration through assignments, locks, comments, and review handoff
- operations, quality, evidence, and release-readiness dashboards

## Operator workflow

1. Review production status in `golden-dashboard.html`.
2. Edit and validate a question in `content-studio.html`.
3. Resolve Source Evidence and pending media in `figure-editor.html`.
4. Request and complete educational review in `review.html`.
5. Publish approved content in `publish.html`.
6. Verify snapshots and publication history.

## Quality gates

The release candidate is checked by:

```bash
npm run check
npm run check:release
```

Release validation includes JavaScript syntax, smoke tests, schema validation, Golden Dataset quality, Source Evidence, workflow integration, documentation, authoring status, checklist consistency, unit tests, and Golden rehearsal tests.

## Known scope boundary

Platform functionality is feature-complete for v1.0. FAA Airspace content remains an independently expanding dataset and is not represented as fully authored merely by the platform release.
