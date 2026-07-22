# ALP Import Pipeline

## 1. Source preparation

PDF, spreadsheet, or manually prepared content is converted to ALP JSON. Source wording, edition, page, figure number, and copyright review status must remain traceable.

## 2. Import Preview

Open `import.html` and load the candidate JSON. Nothing is published immediately.

Each question is classified as:

- `new`: ready for staging
- `review`: structurally usable but translation or explanation needs review
- `duplicate`: ID or normalized question fingerprint conflict
- `error`: invalid ID, subject, chapter, difficulty, status, answer, or language structure

## 3. Staging review

- Correct temporary IDs.
- Confirm subject and chapter mappings.
- Verify Korean and English meaning, not literal word order alone.
- Check answer index after any choice reordering.
- Keep imported items as `draft` until review is complete.

## 4. Merge and snapshot

Selected rows are merged into the browser editing bank. A pre-merge snapshot is retained for rollback and comparison. Export the reviewed bank as `questions.json` and commit it through GitHub.

## 5. Content review

Use `review.html` for reviewer, notes, requested changes, and approval. Only complete content can be approved. Approval activates the question; requested changes return it to draft.

## 6. Validation

Use:

- `validation.html`: missing fields and quality coverage
- `qa-dashboard.html`: integrated browser QA
- `npm run check`: development validation
- `npm run check:release`: strict release validation

## 7. Figure and Concept linking

Media assets and concepts may be prepared before all questions are imported. These missing references are warnings during development and release-blocking errors in strict mode.

## 8. Publication rule

A release candidate is publishable only when:

- development CI passes;
- strict Release Gate passes;
- pending media usage and copyright status are resolved;
- bilingual wording and explanations are reviewed;
- duplicate IDs and broken references are zero;
- a release report artifact is retained.
