# PDF Table and Multi-Panel Structure Assist

## Purpose

PDF Structure Assist extends PDF Page Renderer with reviewable candidates for:

- ruled tables
- multi-panel Figures separated by visible whitespace gutters
- individual panels inside a detected panel group
- panel labels such as `(a)`, `Panel B`, `패널 C`, and `(가)`

The feature proposes geometry and structure metadata. It does not approve, publish, or semantically interpret a table or Figure.

## Workflow

1. Open `pdf-page-render.html` and render the required PDF page.
2. Run **현재 페이지 분석** in Layout Assist.
3. Run **표·패널 구조 분석**.
4. Review the purple table boxes and cyan panel groups.
5. Select one of the following targets:
   - a complete table
   - a complete panel group
   - one panel inside a group
6. When panel labels are missing from the PDF text layer, optionally run **패널 라벨 OCR**.
7. For Figure assets, send the selected target to Figure Crop and manually verify the boundary.
8. For a selected ruled table, use **표 데이터 추출** to open `pdf-table-data.html` and review the cell grid before JSON or CSV export.
9. Retain the generated Evidence JSON for either workflow.

Selecting a structure target clears the existing Figure-candidate and caption-link selections. Selecting a Figure candidate or caption later clears the structure target. This prevents mismatched geometry from being transferred.

## Table detection

The table detector operates on the same reduced page image used by other layout assistance.

1. Dark horizontal and vertical rule segments are scanned.
2. Adjacent one-pixel segments are merged into thicker rules.
3. Intersecting horizontal and vertical rules are grouped.
4. A candidate requires at least two horizontal and two vertical rules.
5. Candidates are ranked using:
   - rule crossing ratio
   - horizontal rule count
   - vertical rule count
   - dark-pixel density
6. The detected row and column counts are derived from the rule counts.

The method is identified as `rule-intersection-grid-v1`.

### Table limitations

The detector may miss or misclassify:

- borderless tables
- tables rendered only with background shading
- merged cells with incomplete rules
- decorative boxes or technical drawings that resemble grids
- tables split across pages
- photographs containing repeated straight lines

The row and column values are review hints, not authoritative table structure. The Table Data workspace reanalyzes only the selected table region and can fall back to an operator-selected uniform grid.

## Multi-panel Figure detection

Panel groups are evaluated inside Layout Assist Figure candidates.

1. Dark-pixel density is calculated for each candidate column and row.
2. Strong low-density bands are treated as possible whitespace gutters.
3. Candidate geometry is split at selected gutter centers.
4. Very small or nearly empty cells are discarded.
5. A panel group must contain between two and nine panels.
6. Panel balance and gutter strength contribute to the group score.

The method is identified as `whitespace-gutter-split-v1`.

### Panel limitations

The detector may miss or incorrectly split:

- panels that touch without whitespace
- panels separated only by thin lines
- irregular or overlapping panel layouts
- large blank areas inside one diagram
- inset maps and callouts
- panel groups with more than nine subfigures

## Panel labels

Text-layer labels are detected from positioned PDF.js text items. Supported examples include:

- `(a)` through `(h)`
- `A.` or `B:`
- `Panel A`
- `패널 A`
- `(가)` through Korean sequence labels

For image PDFs, optional OCR processes only the upper portion of up to eight detected panels. One Tesseract worker processes panels sequentially and temporary canvases are released after each recognition call.

OCR labels are suggestions. Their confidence and source are retained when available.

## Overlay colors

- blue: Layout Assist Figure candidate
- green: caption candidate
- orange: selected caption relationship
- purple: table candidate
- cyan: panel group
- teal: individual panel
- rose: selected table, group, or panel target

## Evidence

The rendered-page handoff stores selected structure evidence under:

```text
structureAssist
```

A Figure asset stores it under:

```text
source.extractionAssist.structureAssist
```

The Table Data workflow stores the selected table candidate, full-resolution table crop, grid boundaries, cell source and confidence, and review completion in its JSON Evidence output.

Structure evidence includes:

- structure source mode
- table, panel-group, and panel counts
- selected target ID and type
- selected pixel and normalized crop
- target score and method
- table row and column estimates
- panel row and column position
- panel label, source, and OCR confidence
- parent panel-group summary
- original Figure candidate relationship when available

The Figure review reasons include:

```text
Automatic table or panel structure verification required
```

## Privacy and device behavior

- Analysis runs entirely in the browser.
- PDF text and pixels are not uploaded.
- Structure analysis uses a page image whose longest side is at most 1,000 pixels.
- Table Data boundary analysis uses a selected-table image whose longest side is at most 1,600 pixels.
- Panel OCR is optional and limited to eight panels.
- Cell OCR is optional, limited to 200 cells per run, and uses one worker sequentially.
- The final full-resolution Figure crop remains under manual control in Figure Crop.

## Non-goals

The current structure and table workflows do not provide:

- borderless-table recognition
- merged-cell or row-span reconstruction
- semantic column typing
- formula reconstruction
- chart data extraction
- panel caption translation
- automatic alt-text generation
- automatic approval or publication
