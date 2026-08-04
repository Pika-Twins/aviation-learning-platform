# PDF Import MVP

1. Open `pdf-import.html`.
2. Select a local PDF. The file remains in the browser.
3. Confirm bank ID, page range, title, publisher, and edition.
4. Generate the intake manifest and an optional empty draft batch.
5. Copy the PDF text layer from the browser viewer, or load a `.txt` export.
6. Analyze question candidates and review unresolved answers, page evidence, or incomplete choices.
7. Download the parsed draft batch JSON and continue authoring in Content Studio.

## Supported text conventions

- Question markers: `Q1.`, `Question 1)`, or `1.`
- Choice markers: `A.`, `A)`, `(A)`, or numbered choices
- Answer markers: `Answer: C`, `Correct Answer: B`, or `Correct: A`
- Explanation markers: `Explanation:`, `Rationale:`, or `Discussion:`
- Page evidence markers: `[Page 12]` or `--- Page 12 ---`
- Multiline questions, choices, and explanations

The parser is text-layer assisted and deterministic. It does not perform OCR, automatic figure cropping, translation, or content approval. Image-only PDFs still require a separate OCR step before their text can be analyzed.
