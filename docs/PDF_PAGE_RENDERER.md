# PDF Page Renderer

## Purpose

`pdf-page-render.html` renders a selected local PDF page directly in the browser and transfers the rendered PNG into the existing Figure Crop workflow.

The source PDF is never uploaded by ALP. PDF bytes remain in browser memory, and only one rendered page image is stored temporarily in IndexedDB for the handoff.

## Workflow

1. Open `pdf-page-render.html` from PDF Import, Figure Crop, or a Figure reference suggestion.
2. Select the source PDF again. Browser security does not allow a file selection to persist across pages.
3. Choose the page, render scale, and rotation.
4. Review the rendered page dimensions and any memory-limit warning.
5. Download the page PNG for archival use, or choose `Figure Crop으로 전달`.
6. Figure Crop loads the rendered page automatically and preserves the PDF page, Figure number, question ID, and return URL.
7. Select the Figure area and continue through Crop Evidence and Figure Editor review.

## Render limits

- Scale range: 0.5x to 4x internally; the UI exposes 1x, 1.5x, 2x, 3x, and 4x.
- Default scale: 2x.
- Maximum output: 16,000,000 pixels.
- If the requested output exceeds the limit, the effective scale is reduced automatically.
- Rotation: 0, 90, 180, or 270 degrees.
- A previous render task is cancelled before a new page render begins.

The pixel cap protects iPad and mobile browsers from excessive canvas memory use.

## PDF.js loading policy

ALP pins Mozilla PDF.js `6.1.200`.

Loading order:

1. Local modern build: `vendor/pdfjs/pdf.mjs`
2. Local legacy build: `vendor/pdfjs/legacy/pdf.mjs`
3. Pinned CDN modern build
4. Pinned CDN legacy build

Run the following command before an offline production deployment:

```bash
node scripts/sync-pdfjs-assets.mjs
```

The command downloads the modern and legacy display modules, workers, and Apache-2.0 license into `vendor/pdfjs/`. The service worker caches these same-origin files when the renderer first loads them.

If local vendor files are absent, the renderer can operate through the pinned CDN while online. The UI displays a warning in CDN mode.

## Handoff storage

Rendered pages use IndexedDB:

- Database: `alp-binary-assets-v1`
- Store: `pdf-render-handoffs`
- Record type: `alp-pdf-render-handoff`
- Expiration: 24 hours
- Consumption: deleted only after Figure Crop confirms that the image loaded successfully

A record contains the rendered PNG blob, PDF filename and checksum, page number, page count, rotation, effective scale, rendered dimensions, Intake ID, Figure reference, question ID, and return URL.

## Security and review boundaries

- `isEvalSupported` is disabled when opening the PDF.
- Password-protected PDFs request the password locally through the browser.
- Direct rendering does not perform OCR or automatic Figure recognition.
- Rendering and cropping do not approve copyright or permitted use.
- Figure Editor and the Evidence Gate remain required before publication.
