# Figure Crop MVP

## Workflow

1. Complete a PDF Intake in `pdf-import.html` so the original file name, publisher, edition, page range, and PDF checksum are available.
2. Open `figure-crop.html`.
3. Save or capture the required PDF page as PNG, JPEG, or WebP and select the page image.
4. Drag across the source canvas with a mouse, stylus, or touch to select the Figure region.
5. Confirm the full-resolution crop preview and enter the Figure metadata.
6. Download the cropped PNG and the crop evidence JSON.
7. Register the draft asset in the browser-local Figure Editor registry.
8. Open the asset in Figure Editor, complete alt text and usage metadata, then perform source and permitted-use review before marking it ready.

## Evidence retained

- PDF Intake ID and PDF checksum
- PDF page number
- Page-image file name, dimensions, and SHA-256 checksum
- Pixel crop rectangle
- Normalized crop rectangle for reproducibility
- Figure number, titles, delivery path, linked questions, and linked concepts
- Required source-verification and permitted-use review reasons

## Boundaries

- The MVP accepts a rendered or captured PDF page image. It does not render arbitrary PDF pages directly.
- Cropped image bytes are downloaded by the operator and are not stored inside localStorage.
- Browser-local registration stores metadata only; the downloaded PNG must be added to the repository path recorded in `delivery.path`.
- Automatic figure-number recognition, automatic question linking, deskew, rotation, and OCR are not included yet.
- Copyright and permitted-use review remains mandatory before publication.
