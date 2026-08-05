# ALP Local Edition Browser Rehearsal

## Purpose

This rehearsal is the blocking browser-level proof that a single user can move a question from a local file into the ALP study workflow and recover the complete workspace after browser storage is cleared.

It runs in a real headless Google Chrome process through the Chrome DevTools Protocol. No DOM simulator, Playwright, Puppeteer, server database, login, cloud service, or external deployment API is used.

## Blocking workflow

The browser performs the following sequence through the visible ALP pages and controls:

1. open `import.html`
2. fill the Import Manifest
3. choose a synthetic JSON file through the real file input
4. validate and stage one bilingual question
5. select and merge it as `active`
6. confirm that the local question bank is written to `alp-v0.3-editor-bank`
7. open `index.html`
8. confirm that the imported local bank replaces the bundled sample as the active CBT source
9. search for the imported question
10. answer it incorrectly and save it as a favorite
11. confirm synchronization to `alp.platform.state.v2`
12. open `exam.html`
13. create and submit an exam containing the imported question
14. open `platform.html#settings`
15. download a complete Local Edition backup through the visible export button
16. confirm that the backup contains the question bank and learning state
17. clear browser LocalStorage
18. restore the downloaded file through the visible restore input and confirmation dialog
19. confirm that the imported question, wrong-answer state, and favorite state return
20. reload the CBT and confirm that the restored question is available
21. emulate a 1024 × 1366 touch viewport and check the platform and CBT layouts

The JSON used by this test is synthetic and contains no examination or copyrighted source content.

## Imported bank runtime

A valid question bank stored under `alp-v0.3-editor-bank` is now the default base bank for both study and mock-exam pages.

Fallback rules:

- valid local bank: load the local bank
- no local bank: load `data/questions.json`
- malformed or schema-invalid local bank: ignore it and load `data/questions.json`
- Golden Airspace mode: merge Golden content onto the selected local or bundled base bank

The problem-bank selector identifies the local bank and displays its active question count.

## Complete backup schema

`alp-local-edition-backup` schema version 2 contains:

- canonical Local Edition question bank or explicit `null`
- platform learning state
- wrong answers
- favorites and flags
- resume and exam-derived state
- platform settings
- recent activity
- export summary and dataset identity

Restore behavior:

- schema version 2 replaces the question-bank state exactly
- an explicit `questionBank: null` removes the local bank and returns to the bundled sample
- Local Edition schema version 1 preserves the current question bank
- the previous platform learning backup preserves the current question bank
- an invalid question bank blocks the entire restore before LocalStorage is changed
- the total backup remains subject to the 25MB Local Edition limit

## CI execution

GitHub Actions job:

```text
Rehearse Local Edition in Chrome
```

Command:

```bash
node scripts/rehearse-local-edition-browser.mjs
```

Release readiness depends on both standard validation and this browser rehearsal.

Generated evidence:

- `reports/local-edition-browser-rehearsal.json`
- `reports/local-edition-browser-desktop.png`
- `reports/local-edition-browser-ipad.png`
- `reports/local-edition-browser-failure.png` when a failure occurs
- `reports/ci-browser-rehearsal.log`

## Browser coverage boundary

The automated touch test uses Chromium with an iPad-sized viewport, device scale factor, touch input, and an iPad Safari user-agent string. It verifies responsive layout and navigation behavior, but it is not the WebKit engine.

A short manual smoke test on the owner's actual iPad Safari remains advisable before the first long study session. It is not a reason to delay local question-bank preparation once the automated rehearsal passes.
