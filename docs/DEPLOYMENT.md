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

## Static deployment

Deploy the repository web root, including HTML, CSS, JavaScript, JSON data, icons, `manifest.json`, and `sw.js`. Preserve relative paths.

## Cache release procedure

1. Update the package version.
2. Update the lockfile version.
3. Bump `CACHE_NAME` in `sw.js`.
4. Verify all new application-shell paths are cached when needed.
5. Test first load, refresh, offline navigation, and update activation.

## Post-deployment checks

- Open the CBT and operational entry pages.
- Verify Golden Dashboard data loading.
- Verify Content Studio, Review, Publish, and History navigation.
- Confirm the service worker activates without missing assets.
- Confirm generated QA reports match the deployed commit.

## Rollback

Redeploy the previous verified commit and its matching service-worker cache version. For content-only rollback, use a publication snapshot after validating its schema and integrity hash.
