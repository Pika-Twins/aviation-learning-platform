# PDF Import MVP

1. Open `pdf-import.html`.
2. Select a local PDF. The file remains in the browser.
3. Confirm bank ID, page range, title, publisher, and edition.
4. Generate the intake manifest and an optional empty draft batch.
5. Copy the PDF text layer from the browser viewer, or load a `.txt` export.
6. Analyze question candidates and open `pdf-review.html`.
7. Correct question text, choices, answer, source number, and PDF page evidence.
8. Enter the batch subject, chapter, authority, learning-objective prefix, difficulty, tags, and reference prefix.
9. Download an ALP Import Contract JSON or send it directly to `import.html`.
10. Review classifications and merge only approved staged questions into the browser-local bank.
11. For questions requiring a Figure, open `pdf-page-render.html`, select the source PDF again, and render the relevant page.
12. Send the rendered page directly to `figure-crop.html` through the IndexedDB handoff.
13. Select the Figure region, download the cropped PNG and evidence JSON, then register the draft asset in Figure Editor.

## Supported text conventions

- Question markers: `Q1.`, `Question 1)`, or `1.`
- Choice markers: `A.`, `A)`, `(A)`, or numbered choices
- Answer markers: `Answer: C`, `Correct Answer: B`, or `Correct: A`
- Explanation markers: `Explanation:`, `Rationale:`, or `Discussion:`
- Page evidence markers: `[Page 12]` or `--- Page 12 ---`
- Multiline questions, choices, and explanations

## Review and handoff rules

- Question ID, English question, at least two complete choices, resolved answer, and PDF page are required before handoff.
- Subject ID, chapter ID, and learning-objective prefix are required for the batch.
- Parser drafts and review drafts are stored separately in browser storage.
- The Import Preview handoff uses the same `1.0.0` import contract as uploaded JSON files.
- Import Preview remains a staging step; handoff does not automatically merge or publish questions.
- PDF Page Renderer limits a canvas to 16 million pixels and stores one rendered page for up to 24 hours.
- The rendered page record is deleted only after Figure Crop confirms successful image loading.
- Figure Crop stores reproducible pixel and normalized crop coordinates but does not publish or approve assets automatically.

The parser is text-layer assisted and deterministic. It does not perform OCR, translation, or content approval. PDF Page Renderer handles page imaging only; image-only PDFs still require a separate OCR step before their text can be analyzed.
