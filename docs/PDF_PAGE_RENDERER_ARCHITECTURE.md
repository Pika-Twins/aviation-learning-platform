# PDF Page Renderer Architecture

```text
Local PDF File
  -> PDF.js loader (local modern -> local legacy -> pinned CDN modern -> pinned CDN legacy)
  -> PDFDocument / PDFPage
  -> bounded Canvas render
  -> PNG Blob
  -> IndexedDB pdf-render-handoffs
  -> Figure Crop file-input bridge
  -> Crop Evidence / Figure Editor / Evidence Gate
```

## Trust boundaries

- PDF bytes: browser memory only
- Rendered page: IndexedDB, one-time handoff, 24-hour maximum
- Crop metadata: browser-local media registry
- Final PNG: explicit operator download and repository placement
- Publication: existing review and publish gates only

## Failure isolation

- Missing local PDF.js does not prevent service-worker installation.
- CDN failure affects only PDF rendering, not the rest of ALP.
- Failed Figure Crop image injection retains the handoff record.
- Render cancellation does not replace the last completed canvas until a new render succeeds.
