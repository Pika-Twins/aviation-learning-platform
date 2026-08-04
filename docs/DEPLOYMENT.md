# ALP Deployment Guide

## Prerequisites

- Node.js 22
- npm
- A static web host with HTTPS

## Verification

```bash
npm install --ignore-scripts --no-audit --no-fund
npm run check
npm run check:release
```

Do not deploy when release readiness contains blocking errors.

## PDF.js offline assets

The PDF Page Renderer and PDF OCR Intake use Mozilla PDF.js `6.1.200`. Before a production deployment that must support offline PDF rendering, synchronize the pinned modern and legacy builds:

```bash
npm run sync:pdfjs
```

This creates:

- `vendor/pdfjs/pdf.mjs`
- `vendor/pdfjs/pdf.worker.mjs`
- `vendor/pdfjs/legacy/pdf.mjs`
- `vendor/pdfjs/legacy/pdf.worker.mjs`
- `vendor/pdfjs/LICENSE`
- `vendor/pdfjs/manifest.json`

Deploy these generated files with the repository web root. If they are absent, the renderer falls back to the same pinned version through jsDelivr and therefore requires network access.

## Tesseract.js offline OCR assets

PDF OCR Intake and Caption Link Assist use Tesseract.js `7.0.0` and Tesseract.js Core `7.0.0`. Synchronize the default English OCR bundle before an offline-capable deployment:

```bash
npm run sync:tesseract
```

To include Korean language data as well:

```bash
node scripts/sync-tesseract-assets.mjs --languages=eng,kor
```

The script creates:

- `vendor/tesseract/tesseract.esm.min.js`
- `vendor/tesseract/worker.min.js`
- `vendor/tesseract/core/` LSTM, SIMD-LSTM, and relaxed-SIMD-LSTM JavaScript/WASM builds
- `vendor/tesseract/lang-data/eng.traineddata.gz`
- optional `vendor/tesseract/lang-data/kor.traineddata.gz`
- Apache-2.0 license files
- `vendor/tesseract/manifest.json`

The manifest is checked before local OCR starts. If the requested language is missing or the local versions do not match, the application uses the same pinned Tesseract versions and official language-data host through the network.

## Static deployment

Deploy the repository web root, including HTML, CSS, JavaScript, JSON data, icons, `manifest.json`, `sw.js`, and generated `vendor/pdfjs` and `vendor/tesseract` assets when offline PDF workflows are required. Preserve relative paths.

PDF Layout Assist and text-layer Caption Link Assist have no additional runtime dependency. Their thresholding, projection-profile deskew, connected-region grouping, positioned-text segmentation, relationship scoring, and overlays run through browser Canvas and PDF.js APIs. Image-page caption fallback reuses the pinned Tesseract assets.

## Cache release procedure

1. Update the package version.
2. Update the lockfile version.
3. Bump `CACHE_NAME` in `sw.js`.
4. Verify all new application-shell paths are cached when needed.
5. Run `npm run sync:pdfjs` when the pinned PDF.js version changes.
6. Run `npm run sync:tesseract` when the pinned OCR library, core, or language data changes.
7. Test first load, refresh, offline navigation, PDF rendering, Layout Assist, Caption Link Assist, OCR processing, Figure Crop handoff, and update activation.

Generated PDF.js and Tesseract vendor files are not included in `APP_SHELL` because they are deployment assets. Once present, same-origin files are stored in runtime cache on first use; Tesseract language data also uses the library's browser cache.

## Post-deployment checks

- Open the CBT and operational entry pages.
- Verify Golden Dashboard data loading.
- Verify Content Studio, Review, Publish, and History navigation.
- Open PDF Page Renderer and confirm the engine status reports `local` for an offline-capable deployment.
- Render a text PDF page and run Layout Assist. Confirm Figure candidates, gray body blocks, and green numbered captions remain aligned at desktop and iPad widths.
- Select a caption relationship and confirm the linked Figure candidate becomes selected.
- Render an image PDF page and run candidate-band caption OCR. Confirm only candidate-adjacent bands are processed and temporary canvases are released.
- Apply a small-angle correction and confirm positioned-text caption data is invalidated until caption OCR is rerun.
- Send a selected relationship to Figure Crop and confirm the Figure number, candidate crop, and caption evidence arrive together.
- Test a deliberate question-reference/caption-number mismatch and confirm Figure Crop retains the question number while showing a conflict warning.
- Reset or redraw the crop and confirm the final Evidence JSON retains automatic-assist verification when assistance was used.
- Open PDF OCR Intake, process one text-layer page and one image page, and confirm PDF.js and Tesseract both report `local`.
- Confirm an OCR queue can pause, resume, edit text, mark pages reviewed, and create a Parsed Draft.
- Confirm the service worker activates without missing assets.
- Confirm generated QA reports match the deployed commit.

## Rollback

Redeploy the previous verified commit and its matching service-worker cache version. Include the PDF.js and Tesseract vendor directories matching that commit. For content-only rollback, use a publication snapshot after validating its schema and integrity hash.
