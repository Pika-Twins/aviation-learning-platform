# Figure Crop MVP

## Workflow

1. Complete a PDF Intake in `pdf-import.html` so the original file name, publisher, edition, page range, and PDF checksum are available.
2. Open `pdf-page-render.html` and select the source PDF.
3. Choose the PDF page, scale, and right-angle rotation.
4. Optionally run Layout Assist, review the proposed small-angle correction, and generate Figure candidates.
5. Analyze the positioned text layer or run candidate-band OCR to find numbered Figure captions.
6. Select one caption-to-Figure relationship, or select a Figure candidate without a caption.
7. Send the rendered page to Figure Crop.
8. Figure Crop automatically receives the rendered PNG, PDF page, checksum context, related question ID, selected candidate, and selected caption number when present.
9. Compare the suggested Figure number and crop with the original page. Adjust the crop with mouse, stylus, or touch and correct the number when needed.
10. Confirm the full-resolution crop preview and enter the Figure metadata.
11. Download the cropped PNG and the crop evidence JSON.
12. Register the draft asset in the browser-local Figure Editor registry.
13. Open the asset in Figure Editor, complete alt text and usage metadata, then perform source, automatic-assist, caption-link, and permitted-use review before marking it ready.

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
- Page text line and block counts
- Page-image file name and SHA-256 checksum
- Figure number, titles, delivery path, linked questions, and linked concepts
- Required source-verification, automatic-assist, caption-link, and permitted-use review reasons

## Assisted crop and caption behavior

- The selected candidate is only an initial crop rectangle.
- A selected caption supplies an initial Figure number only when the Figure-number field is empty.
- When a question reference and detected caption number disagree, the question reference is retained and Figure Crop displays a conflict warning.
- Manual resizing or redrawing remains available immediately.
- Resetting the crop removes Layout Assist and Caption Link evidence from the current session.
- Adjusting an assisted crop retains the fact that automatic assistance was used.
- The evidence does not claim that the candidate, angle, caption, or relationship was correct.

## Boundaries

- Layout Assist and Caption Link Assist propose likely regions and numbered relationships but cannot guarantee correctness.
- Unnumbered captions are not linked automatically.
- Sparse diagrams, dense text blocks, tables, borders, and multi-part Figures can produce missed or false candidates.
- Perspective correction, page-edge detection, semantic diagram understanding, and multi-candidate batch export are not included.
- Cropped image bytes are downloaded by the operator and are not stored inside localStorage.
- The renderer-to-crop PNG is held temporarily in IndexedDB and deleted after successful loading or after its 24-hour expiry.
- Browser-local registration stores metadata only; the downloaded PNG must be added to the repository path recorded in `delivery.path`.
- Copyright and permitted-use review remains mandatory before publication.
