# Figure Crop MVP

## Workflow

1. Complete a PDF Intake in `pdf-import.html` so the original file name, publisher, edition, page range, and PDF checksum are available.
2. Open `pdf-page-render.html` and select the source PDF.
3. Choose the PDF page, scale, and right-angle rotation.
4. Optionally run Layout Assist, review the proposed small-angle correction, and generate Figure candidates.
5. Analyze the positioned text layer or run candidate-band OCR to find numbered Figure captions.
6. Optionally run Structure Assist for tables and multi-panel Figures, or Chart Assist for chart type, plot, axes, legend, and unit suggestions.
7. Select one caption-to-Figure relationship and one Figure, structure, or chart candidate.
8. Send the rendered page to Figure Crop.
9. Figure Crop automatically receives the rendered PNG, PDF page, checksum context, related question ID, selected crop, caption number, and structure or chart Evidence when present.
10. A selected chart preselects the asset type `chart`. Compare the proposed chart type and geometry with the original page.
11. Adjust the crop with mouse, stylus, or touch and correct the Figure number or asset type when needed.
12. Confirm the full-resolution crop preview and enter the metadata.
13. Download the cropped PNG and the crop evidence JSON.
14. Register the draft asset in the browser-local Figure Editor registry.
15. Open the asset in Figure Editor, complete alt text and usage metadata, then perform source, automatic-assist, caption-link, structure, chart-classification, and permitted-use review before marking it ready.

A manually saved or captured PNG, JPEG, or WebP page image can still be selected directly in `figure-crop.html`.

## Evidence retained

- PDF Intake ID and PDF checksum
- PDF page number
- Right-angle render rotation, effective scale, and page-image dimensions
- Applied small-angle correction and heuristic confidence when Layout Assist was used
- Candidate count, selected candidate ID, candidate score, and detection method
- Suggested pixel and normalized crop rectangles
- Final operator-adjusted pixel and normalized crop rectangles
- Normalized Figure reference and number from a selected caption
- Complete caption text and text-layer or OCR-band source
- Caption OCR confidence when available
- Caption-to-candidate relationship score, distance, overlap, and geometry
- Table row·column or panel group evidence when Structure Assist was used
- Proposed and operator-reviewed chart types when Chart Assist was used
- Chart type scores, plot area, axes, legend candidate, units, and structural features
- Page text line and block counts
- Page-image file name and SHA-256 checksum
- Figure number, titles, delivery path, linked questions, and linked concepts
- Required source-verification, automatic-assist, caption-link, structure, chart-classification, and permitted-use review reasons

## Assisted crop, structure, and chart behavior

- The selected candidate is only an initial crop rectangle.
- Chart selection takes precedence over a selected table, panel, or generic Figure crop for the initial rectangle.
- A selected chart sets the asset-type field to `chart`, but the operator may change it.
- A selected caption supplies an initial Figure number only when the Figure-number field is empty.
- When a question reference and detected caption number disagree, the question reference is retained and Figure Crop displays a conflict warning.
- Manual resizing or redrawing remains available immediately.
- Resetting the crop removes automatic assist evidence from the current session.
- Adjusting an assisted crop retains the fact that automatic assistance was used.
- `proposedType` and `finalType` remain separate so an operator override is auditable.
- The evidence does not claim that the candidate, angle, caption, structure, chart type, or relationship was correct.

## Boundaries

- Layout, Caption, Structure, and Chart Assist propose likely regions and relationships but cannot guarantee correctness.
- Unnumbered captions are not linked automatically.
- Sparse diagrams, dense text blocks, tables, borders, multi-part Figures, complex performance charts, and instrument illustrations can produce missed or false candidates.
- Chart Assist does not digitize plotted values or establish the semantic relationship between axes, units, legend entries, and data series.
- Perspective correction, page-edge detection, and semantic diagram understanding are not included.
- Cropped image bytes are downloaded by the operator and are not stored inside localStorage.
- The renderer-to-crop PNG is held temporarily in IndexedDB and deleted after successful loading or after its 24-hour expiry.
- Browser-local registration stores metadata only; the downloaded PNG must be added to the repository path recorded in `delivery.path`.
- Copyright and permitted-use review remains mandatory before publication.
