# PDF Table Data Export

## Purpose

PDF Table Data converts one reviewed ruled-table candidate from PDF Page Renderer into an editable cell grid and exports the reviewed result as JSON, CSV, and Evidence JSON.

This feature is an operator-assist workflow. It does not approve source accuracy, reconstruct merged cells, or publish extracted data automatically.

## Entry flow

1. Open `pdf-page-render.html` and render a local PDF page.
2. Run Layout Assist and Structure Assist.
3. Select a target whose structure kind is `table`.
4. Select **표 데이터 추출**.
5. Review the table in `pdf-table-data.html`.

The rendered page PNG, selected table crop, positioned PDF text items, source checksum, and page evidence are stored in the existing IndexedDB handoff store. The handoff expires after 24 hours.

## Grid detection

The workspace analyzes only the selected table crop.

- The analysis image is limited to a 1,600px longest side.
- Horizontal and vertical dark-pixel density are used to find ruled boundaries.
- Consecutive line pixels are merged into one boundary coordinate.
- Detected coordinates are mapped back to the full rendered-page resolution.
- When the detected row or column count is inconsistent with the Structure Assist estimate, the workspace uses a uniform grid based on the estimated count.
- The operator can enter a different row and column count and apply a new uniform grid.

Limits:

- Maximum rows: 40
- Maximum columns: 30
- Maximum cells: 400

## Cell text

### PDF text layer

Positioned PDF.js text items are assigned to a cell when the center of the text box is inside that cell. Items are ordered by vertical and horizontal position and composed into cell text.

### Image table OCR

The operator can run OCR on blank cells or all cells.

- English and English + Korean modes are supported.
- A maximum of 200 cells can be processed in one OCR run.
- One Tesseract worker processes cells sequentially.
- Only one temporary cell Canvas exists at a time.
- Temporary Canvas dimensions are reset after recognition.
- OCR text and confidence remain unreviewed until the operator confirms the cell.

## Review gate

Each cell stores:

- row and column
- full-page pixel crop
- text
- source: `empty`, `text-layer`, `ocr`, or `manual`
- OCR confidence when available
- reviewed state

JSON, CSV, and Evidence downloads remain disabled until:

- Table ID is valid
- A title is present
- The grid is within limits
- Every cell is marked reviewed

Blank cells are allowed after review but produce a warning.

## Output

### JSON

The JSON document contains source evidence, table metadata, grid boundaries, each cell value, source mode, confidence, crop, and review state.

### CSV

CSV uses RFC-style quoting for commas, quotes, and line breaks. The browser download adds a UTF-8 BOM so Korean content opens reliably in spreadsheet applications.

### Evidence

Evidence JSON records:

- source PDF filename and checksum
- page number and rendered dimensions
- selected table candidate and score
- table crop
- grid detection method and boundaries
- cell text source and OCR confidence
- review completion
- warnings and required review reasons

## Boundaries

The first version does not provide:

- merged-cell or row-span reconstruction
- borderless-table recognition
- automatic semantic column typing
- formula reconstruction
- chart digitization
- automatic database import
- automatic source approval or publication

A merged visual cell is exported as the independent rectangular cells created by the current grid. Operators must correct downstream data manually when the source uses merged cells.
