# ALP Architecture

## Purpose
Aviation Learning Platform (ALP) is a browser-based CBT and question-bank CMS for FAA, ATPL, ICAO, EPTA, and airline examination content.

## Layers

1. **Presentation** — HTML screens and CSS for CBT, dashboards, authoring, review, publishing, and administration.
2. **Application** — ES modules under `js/` implement workflow, validation, collaboration, release readiness, and study behavior.
3. **Data** — JSON question banks, concepts, terminology, media registries, and Golden Dataset batches under `data/`.
4. **Persistence** — repository JSON is the source of truth; browser drafts and operational state use resilient local storage.
5. **Quality** — CLI checks, unit tests, integrity hashes, workflow contracts, and GitHub Actions.

## Core workflow

`Golden Dashboard → Content Studio → Review Queue → Publish Manager → Publication History`

## Key boundaries

- Question content is independent from rendering.
- Review state is independent from authoring drafts.
- Media assets are referenced by stable asset IDs.
- Release readiness is computed, not manually asserted.
- Browser edits must be exported and committed before becoming repository truth.

## Runtime

ALP is an ES-module PWA. `sw.js` caches the application shell and uses network-first behavior for operational JSON and workflow screens.

## Security and integrity

- No secrets are stored in client code.
- Imported data is validated before publication.
- Dataset hashes detect unexpected changes.
- Destructive actions require explicit confirmation.
