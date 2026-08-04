# PDF OCR Intake

`pdf-ocr.html` converts image-based PDF pages into a reviewed page-text stream for the existing PDF question parser.

## Processing order

1. Select a local PDF.
2. Calculate and retain its SHA-256 checksum.
3. Load the PDF with the pinned PDF.js build.
4. Create a page queue for the selected range.
5. Read each page's PDF text layer first unless **force OCR** is selected.
6. When the text layer contains fewer than 80 visible characters, render the page to an in-memory canvas.
7. Recognize the canvas with one reusable Tesseract.js worker.
8. Release the canvas and PDF page resources before moving to the next page.
9. Correct the extracted text and mark every usable page reviewed, or explicitly exclude it.
10. Generate Parsed Draft questions with the existing deterministic parser and open `pdf-review.html`.

## Limits and device protection

- Maximum 50 pages per OCR workspace.
- Pages run sequentially; no parallel worker pool is used by default.
- PDF rendering retains the existing 16-million-pixel cap.
- Rendered page images are not persisted.
- Only page text, status, confidence, dimensions, duration, and source metadata are stored.
- The Tesseract worker is terminated after a queue or individual retry finishes.
- Pause takes effect after the active page completes because Tesseract recognition is not interrupted mid-job.

## Page states

- `pending`: not processed
- `running`: active page
- `text-layer`: sufficient embedded text was extracted
- `ocr-complete`: Tesseract recognition completed
- `complete`: operator-edited text
- `reviewed`: page accepted by the operator
- `skipped`: explicitly excluded from parser text
- `error`: rendering or recognition failed

## Parser gate

Parser handoff is blocked while:

- any page is pending or running;
- any page has an error;
- any non-skipped page is not reviewed; or
- no usable page text remains.

The resulting text uses stable page evidence markers:

```text
--- Page 12 ---
Q1. ...

--- Page 13 ---
Q2. ...
```

The existing parser converts this text into a Parsed Draft. The OCR workflow does not approve answers, explanations, classifications, translations, or publication.

## Storage

- Workspace key: `alp-pdf-ocr-workspace-v1`
- Parser handoff key: `alp-pdf-ocr-handoff-v1`
- PDF Intake key: `alp-pdf-intake-v1`
- Handoff validity: 24 hours

A saved workspace can be restored only after the operator reselects a PDF with the same SHA-256 checksum. Browser security prevents automatic reopening of the original local file.

## OCR engines

- Tesseract.js: `7.0.0`
- Tesseract.js Core: `7.0.0`
- Default language: English (`eng`)
- Optional language set: English + Korean (`eng`, `kor`)
- OCR model: LSTM only

Local assets are preferred when `vendor/tesseract/manifest.json` matches the pinned versions and contains the requested languages. Otherwise the application uses pinned network assets.

## Known boundaries

- No automatic deskew or perspective correction
- No automatic table, column, or Figure-region segmentation
- No handwriting recognition guarantee
- No answer-key inference
- No automatic translation
- No background or server-side processing
- OCR accuracy must be reviewed against the original source
