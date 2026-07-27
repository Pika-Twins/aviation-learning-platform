# ALP v1.0 Migration Guide

## Supported upgrade path

This guide covers upgrades from ALP `0.40.0-rc.x` builds to the v1.0 release candidate.

## Before upgrading

1. Export any browser-only Content Studio drafts.
2. Export edited `media-assets.json` from Figure Editor.
3. Preserve publication snapshots and release reports.
4. Run `npm run check:release` on the source branch.

## Browser storage

The v1.0 candidate retains existing storage keys for settings, operator identity, review state, collaboration state, drafts, and media edits. Resilient storage helpers create backups before replacing critical settings.

After deployment:

1. Reload once to activate the new Service Worker.
2. Confirm the displayed operator profile.
3. Open Golden Dashboard and Content Studio.
4. Verify one draft, one review item, and one media record.

## Dataset migration

Golden Dataset JSON files must remain registered in `data/golden/manifest.json`. Each question should preserve its stable ID. Do not renumber published questions during migration.

Required release evidence includes publisher, edition, page, reference, original question number, translation state, and resolved media extraction.

## Rollback

If validation fails:

1. restore the previous deployment,
2. clear only the new Service Worker cache,
3. retain browser data unless corruption is confirmed,
4. restore the last valid publication snapshot.
