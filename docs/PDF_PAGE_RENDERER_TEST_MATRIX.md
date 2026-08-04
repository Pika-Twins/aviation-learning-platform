# PDF Page Renderer Test Matrix

| Area | Case | Expected result |
|---|---|---|
| Loading | Local modern assets present | Engine reports `local/modern` |
| Loading | Modern unsupported, local legacy present | Engine reports `local/legacy` |
| Loading | Local assets absent and online | Pinned CDN modern or legacy loads with warning |
| Loading | Local assets absent and offline | Clear load error; existing ALP pages remain available |
| PDF | Standard document | Page count and first requested page render |
| PDF | Password protected | Local password prompt and render after valid password |
| PDF | Native rotated page | Native rotation plus operator adjustment is applied |
| Navigation | Page below 1 or above count | Page number is clamped |
| Memory | Requested render above 16 MP | Effective scale is reduced and warning appears |
| Replacement | Select another PDF | Active render is cancelled and previous document is destroyed |
| Download | Download rendered page | Safe PDF-name/page PNG filename |
| Handoff | Send to Figure Crop | IndexedDB record includes PNG and source evidence |
| Handoff | Crop image loads | Record is deleted after load confirmation |
| Handoff | Crop image fails | Record remains available for retry |
| Expiry | Record older than 24 hours | Record is rejected and removed |
| Studio | Missing Figure with source page | Renderer link includes Figure, question, page, and return URL |
| Studio | Existing screenshot workflow | Manual Figure Crop link remains available |
| Offline | Vendor synchronized | Renderer and worker are cached on first use |
| Review | Rendered/cropped draft | Figure Editor and Evidence Gate remain required |
