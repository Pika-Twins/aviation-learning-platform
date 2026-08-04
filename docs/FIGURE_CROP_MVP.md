# Figure Crop MVP

## Workflow

1. Complete a PDF Intake in `pdf-import.html` so the original file name, publisher, edition, page range, and PDF checksum are available.
2. Open `pdf-page-render.html` and select the source PDF.
3. Choose the PDF page, scale, and rotation, then send the rendered page to Figure Crop.
4. Figure Crop automatically receives the rendered PNG, PDF page, checksum context, Figure number, and related question ID.
5. Drag across the source canvas with a mouse, stylus, or touch to select the Figure region.
6. Confirm the full-resolution crop preview and enter the Figure metadata.
7. Download the cropped PNG and the crop evidence JSON.
8. Register the draft asset in the browser-local Figure Editor registry.
9. Open the asset in Figure Editor, complete alt text and usage metadata, then perform source and permitted-use review before marking it ready.

A manually saved or captured PNG, JPEG, or WebP page image can still be selected directly in `figure-crop.html`.

## Evidence retained

- PDF Intake ID and PDF checksum
- PDF page number
- Render rotation, effective scale, and page-image dimensions
- Page-image file name and SHA-256 checksum
- Pixel crop rectangle
- Normalized crop rectangle for reproducibility
- Figure number, titles, delivery path, linked questions, and linked concepts
- Required source-verification and permitted-use review reasons

## Boundaries

- PDF Page Renderer creates a page image but does not identify the Figure region automatically.
- Cropped image bytes are downloaded by the operator and are not stored inside localStorage.
- The renderer-to-crop PNG is held temporarily in IndexedDB and deleted after successful loading or after its 24-hour expiry.
- Browser-local registration stores metadata only; the downloaded PNG must be added to the repository path recorded in `delivery.path`.
- Automatic Figure region recognition, deskew, OCR, and repository image upload are not included yet.
- Copyright and permitted-use review remains mandatory before publication.
