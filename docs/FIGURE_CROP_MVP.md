# Figure Crop MVP

## Workflow

1. Complete a PDF Intake in `pdf-import.html` so the original file name, publisher, edition, page range, and PDF checksum are available.
2. Open `pdf-page-render.html` and select the source PDF.
3. Choose the PDF page, scale, and right-angle rotation.
4. Optionally run Layout Assist, review the proposed small-angle correction, and select one Figure candidate.
5. Send the rendered page to Figure Crop.
6. Figure Crop automatically receives the rendered PNG, PDF page, checksum context, Figure number, related question ID, and selected candidate when present.
7. Compare an assisted selection with the original page and adjust it with mouse, stylus, or touch. When no candidate was selected, draw the region manually.
8. Confirm the full-resolution crop preview and enter the Figure metadata.
9. Download the cropped PNG and the crop evidence JSON.
10. Register the draft asset in the browser-local Figure Editor registry.
11. Open the asset in Figure Editor, complete alt text and usage metadata, then perform source, automatic-assist, and permitted-use review before marking it ready.

A manually saved or captured PNG, JPEG, or WebP page image can still be selected directly in `figure-crop.html`.

## Evidence retained

- PDF Intake ID and PDF checksum
- PDF page number
- Right-angle render rotation, effective scale, and page-image dimensions
- Applied small-angle correction and heuristic confidence when Layout Assist was used
- Candidate count, selected candidate ID, candidate score, and detection method
- Suggested pixel and normalized crop rectangles
- Final operator-adjusted pixel and normalized crop rectangles
- Page-image file name and SHA-256 checksum
- Figure number, titles, delivery path, linked questions, and linked concepts
- Required source-verification, automatic-assist verification, and permitted-use review reasons

## Assisted crop behavior

- The selected candidate is only an initial crop rectangle.
- Manual resizing or redrawing remains available immediately.
- Resetting the crop removes the Layout Assist evidence from the current session.
- Adjusting an assisted crop retains the fact that automatic assistance was used.
- The evidence does not claim that the candidate or angle was correct.

## Boundaries

- Layout Assist can propose likely regions but does not identify Figure numbers or captions.
- Sparse diagrams, dense text blocks, tables, borders, and multi-part Figures can produce missed or false candidates.
- Perspective correction, page-edge detection, and multi-candidate batch export are not included.
- Cropped image bytes are downloaded by the operator and are not stored inside localStorage.
- The renderer-to-crop PNG is held temporarily in IndexedDB and deleted after successful loading or after its 24-hour expiry.
- Browser-local registration stores metadata only; the downloaded PNG must be added to the repository path recorded in `delivery.path`.
- Copyright and permitted-use review remains mandatory before publication.
