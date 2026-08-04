# PDF Import MVP

1. Open `pdf-import.html`.
2. Select a local PDF. The file remains in the browser.
3. Confirm bank ID, page range, title, publisher, and edition.
4. Generate the intake manifest and an optional empty draft batch.
5. For a text PDF, copy the PDF text layer from the browser viewer or load a `.txt` export.
6. For an image PDF, open `pdf-ocr.html`, select the page range, and run the browser-local OCR queue.
7. Review or exclude every OCR page, then generate Parsed Draft questions with the existing parser.
8. Open `pdf-review.html` and correct question text, choices, answer, source number, and PDF page evidence.
9. Enter the batch subject, chapter, authority, learning-objective prefix, difficulty, tags, and reference prefix.
10. Download an ALP Import Contract JSON or send it directly to `import.html`.
11. Review classifications and merge only approved staged questions into the browser-local bank.
12. For questions requiring a Figure, open `pdf-page-render.html`, select the source PDF again, and render the relevant page.
13. Run Layout Assist to review a proposed small-angle correction and up to six Figure candidates.
14. Optionally apply the correction and select one candidate. Leave candidates unselected to transfer the full page.
15. Send the page through the IndexedDB handoff to `figure-crop.html`.
16. Compare the suggested region with the original source, adjust the crop manually, download the PNG and evidence JSON, and register the draft asset in Figure Editor.

## Supported text conventions

- Question markers: `Q1.`, `Question 1)`, or `1.`
- Choice markers: `A.`, `A)`, `(A)`, or numbered choices
- Answer markers: `Answer: C`, `Correct Answer: B`, or `Correct: A`
- Explanation markers: `Explanation:`, `Rationale:`, or `Discussion:`
- Page evidence markers: `[Page 12]` or `--- Page 12 ---`
- Multiline questions, choices, and explanations

## OCR rules

- Embedded text is used when a page contains at least 80 visible characters unless force OCR is selected.
- A single Tesseract worker processes pages sequentially and is terminated at the end of a run.
- One workspace is limited to 50 pages.
- Rendered OCR canvases are released after each page and are not persisted.
- English is the default OCR language; English + Korean is optional.
- Every usable page must be marked reviewed, or explicitly excluded, before parser handoff.
- OCR text retains `--- Page N ---` markers for source evidence.

## Layout Assist rules

- Analysis runs on a reduced page image with a maximum 1,000-pixel longest side.
- Deskew proposals are limited to -3 through +3 degrees in 0.25-degree increments.
- Candidate regions are ranked heuristically and limited to six.
- A confidence score is comparative and is not a probability.
- Applying deskew rotates the full rendered page and triggers another analysis pass.
- A selected candidate becomes the initial Figure Crop selection only; the operator can and must adjust it.
- Layout Assist does not determine a Figure number, associate captions, or approve an asset.

## Review and handoff rules

- Question ID, English question, at least two complete choices, resolved answer, and PDF page are required before import handoff.
- Subject ID, chapter ID, and learning-objective prefix are required for the batch.
- OCR workspaces, parser drafts, and review drafts are stored separately in browser storage.
- The Import Preview handoff uses the same `1.0.0` import contract as uploaded JSON files.
- Import Preview remains a staging step; handoff does not automatically merge or publish questions.
- PDF Page Renderer limits a canvas to 16 million pixels and stores one rendered page for up to 24 hours.
- The rendered page record is deleted only after Figure Crop confirms successful image loading.
- Figure Crop stores reproducible pixel and normalized crop coordinates.
- Assisted crops retain deskew and candidate evidence under `source.extractionAssist` and require explicit automatic-assist verification.

The question parser remains deterministic and does not infer answers, translate text, or approve content. OCR and Layout Assist only supply reviewed text and suggested geometry. Source verification and permitted-use review remain mandatory.
