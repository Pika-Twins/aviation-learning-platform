# PDF Layout Assist

## Purpose

PDF Layout Assist reduces repetitive manual work between PDF Page Renderer and Figure Crop. It proposes a small-angle deskew correction, up to six likely Figure regions, positioned page-text blocks, and numbered caption-to-Figure relationships.

It is an assistive review tool. It does not approve a crop, prove a caption relationship, or publish an asset automatically.

## Workflow

1. Open `pdf-page-render.html` and select the source PDF.
2. Render the required page at an appropriate scale.
3. Select **현재 페이지 분석**.
4. Review the proposed correction angle and confidence.
5. Apply the angle only when the page visibly needs correction.
6. Review the blue Figure candidate boxes.
7. Select **텍스트 레이어 캡션 분석**, or use candidate-band OCR for an image PDF.
8. Review green caption boxes and proposed Figure-number relationships.
9. Select one relationship. Its Figure candidate is selected at the same time.
10. Send the page to Figure Crop.
11. Compare the suggested number and crop with the original source and adjust them manually.
12. Complete Figure metadata and retain the generated crop evidence.

## Deskew method

- The page is reduced so that its longest side is at most 1,000 pixels.
- Pixels are converted to a binary dark/light map using an automatically estimated threshold.
- Horizontal projection concentration is measured from -3 degrees to +3 degrees in 0.25-degree increments.
- The best correction is shown with a relative confidence score.
- Applying a correction rotates the full rendered page canvas. The page is analyzed again after rotation.

The confidence value is a heuristic comparison score. It is not a probability and does not remove the need for visual review.

## Figure candidate method

- The reduced binary page is divided into occupancy cells.
- Nearby dark cells are grouped into connected regions.
- Thin text-line shapes, very small regions, and near-full-page regions are filtered.
- Remaining regions are ranked using area, dark density, shape balance, and cell coverage.
- A maximum of six candidates is shown.

Dense paragraphs, tables, decorative borders, or multi-part diagrams may produce false positives or split candidates. The operator must choose and refine the final crop.

## Page text and caption method

- PDF.js positioned text items are mapped to rendered-page coordinates.
- Items on the same baseline are grouped into text lines.
- Nearby non-caption lines are combined into body blocks.
- Lines containing supported `Figure`, `Fig.`, `그림`, or `도표` references become caption blocks.
- Caption blocks are matched to candidates using distance, horizontal overlap, center alignment, and candidate score.
- The selected relationship automatically selects the corresponding Figure candidate.

For image PDFs, the operator can run sequential OCR on narrow bands above and below the top four Figure candidates. Full-page OCR is not repeated in this workflow.

See `docs/PDF_CAPTION_LINK_ASSIST.md` for supported reference formats, OCR behavior, and scoring details.

## Evidence

When a selected candidate and caption relationship are transferred to Figure Crop, the handoff retains:

- deskew correction angle and confidence
- whether the correction was applied
- candidate count
- selected candidate ID and score
- pixel and normalized candidate coordinates
- normalized Figure reference and number
- complete caption text and source mode
- caption OCR confidence when available
- caption rectangle
- relationship score, distance, and overlap
- page line and block counts
- detection method identifiers

The Figure asset stores this under `source.extractionAssist`. Its review reasons include:

- `Automatic layout assist verification required`
- `Automatic caption linkage verification required`, when a caption relationship was selected

## Device and privacy model

- All analysis runs in the browser.
- No page pixels are uploaded.
- Figure analysis uses a reduced image to limit CPU and memory use.
- Caption-band OCR uses one existing Tesseract worker sequentially.
- Temporary OCR canvases are released after each band.
- The final handoff uses the existing IndexedDB rendered-page record.
- Page and crop evidence continue to expire or persist according to the existing PDF Page Renderer and Figure Crop rules.

## Boundaries

This increment does not provide:

- perspective correction
- automatic page-edge detection
- table structure recognition
- guaranteed caption-to-Figure association
- captions without explicit Figure numbers
- semantic diagram understanding
- multiple candidate export in one action
- automatic acceptance or publication

Pages with severe perspective distortion, photographs, low contrast, unnumbered captions, or complex multi-column layouts should use manual Figure Crop review.
