# ALP Operations Guide

## 1. Authoring

1. Open `golden-dashboard.html`.
2. Select a blocked or incomplete question.
3. Complete bilingual content in `content-studio.html`.
4. Add source evidence, Concept, terminology, and required media.
5. Confirm validation and Evidence Ready states.
6. Save the browser draft and export the updated dataset JSON.

## 2. Media extraction

1. Follow the pending-media link to `figure-editor.html`.
2. Enter delivery path, bilingual title, and bilingual alternative text.
3. Set the asset to `ready` using the extraction-complete action.
4. Export `media-assets.json` and commit it with the related dataset update.

## 3. Review

1. Request review from Content Studio.
2. Open the question in `review.html`.
3. Verify answer accuracy, bilingual equivalence, explanation quality, evidence, Concept, terminology, and media.
4. Resolve all discussion comments.
5. Approve or return the question for correction.

## 4. Publish

1. Open `publish.html`.
2. Confirm that the batch Release Gate is ready.
3. Review the publication diff.
4. Create a snapshot and publish.
5. Verify the entry in `publication-history.html`.

## 5. Quality checks

Run:

```bash
npm run check
npm run check:release
```

Review generated reports under `reports/`, especially release readiness and dataset integrity.

## 6. Recovery

- Browser drafts can be restored from Content Studio.
- Resilient storage keeps a backup of replaced operational state.
- Published snapshots support rollback.
- Repository JSON remains the final source of truth.
