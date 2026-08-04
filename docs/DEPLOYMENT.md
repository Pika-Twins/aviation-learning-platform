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

The PDF Page Renderer uses Mozilla PDF.js `6.1.200`. Before a production deployment that must support offline PDF rendering, synchronize the pinned modern and legacy builds:

```bash
node scripts/sync-pdfjs-assets.mjs
```

This creates:

- `vendor/pdfjs/pdf.mjs`
- `vendor/pdfjs/pdf.worker.mjs`
- `vendor/pdfjs/legacy/pdf.mjs`
- `vendor/pdfjs/legacy/pdf.worker.mjs`
- `vendor/pdfjs/LICENSE`
- `vendor/pdfjs/manifest.json`

Deploy these generated files with the repository web root. If they are absent, the renderer falls back to the same pinned version through jsDelivr and therefore requires network access.

## Static deployment

Deploy the repository web root, including HTML, CSS, JavaScript, JSON data, icons, `manifest.json`, `sw.js`, and generated `vendor/pdfjs` assets when offline PDF rendering is required. Preserve relative paths.

## Cache release procedure

1. Update the package version.
2. Update the lockfile version.
3. Bump `CACHE_NAME` in `sw.js`.
4. Verify all new application-shell paths are cached when needed.
5. Run `node scripts/sync-pdfjs-assets.mjs` when the pinned PDF.js version changes.
6. Test first load, refresh, offline navigation, PDF rendering, Figure Crop handoff, and update activation.

PDF.js vendor modules are not included in `APP_SHELL` because they are generated deployment assets. Once present, the service worker stores them in runtime cache on first use.

## Post-deployment checks

- Open the CBT and operational entry pages.
- Verify Golden Dashboard data loading.
- Verify Content Studio, Review, Publish, and History navigation.
- Open PDF Page Renderer and confirm the engine status reports `local` for an offline-capable deployment.
- Render a PDF page and confirm Figure Crop receives it without a manual screenshot.
- Confirm the service worker activates without missing assets.
- Confirm generated QA reports match the deployed commit.

## Rollback

Redeploy the previous verified commit and its matching service-worker cache version. Include the PDF.js vendor directory matching that commit. For content-only rollback, use a publication snapshot after validating its schema and integrity hash.
