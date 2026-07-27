# ALP v1.0 Known Technical Debt

## Scope

This document records known limitations that do not block the v1.0 platform feature-complete milestone.

## Browser-local collaboration

Assignments, editing locks, comments, drafts, and operator profiles currently use browser storage. They are suitable for a single workstation or controlled demonstration environment, but they are not a multi-user server-backed collaboration system.

Planned follow-up: replace browser-local collaboration state with authenticated API storage and optimistic concurrency control.

## Content completion

Platform feature completion is separate from question-bank content completion. FAA Airspace Golden Dataset authoring, educational review, evidence verification, and media extraction remain ongoing content work.

## CI status visibility

The release gate requires CI, but the connected GitHub status endpoint may return no status until a workflow run is associated with the latest commit. A successful GitHub Actions run must be confirmed before creating a production release tag.

## Build and bundling

The v1.0 application is delivered as native HTML, CSS, and ES modules. There is no production bundling or minification stage. This keeps deployment transparent but leaves potential network and parsing optimizations for a later release.

## End-to-end browser automation

The repository contains contract, smoke, validation, workflow, and unit tests. Full browser automation across every user interaction remains a v1.1 candidate.

## Acceptance rule

These items do not block feature-complete status when all automated release gates pass and no blocking quality errors remain. They must remain visible in release notes and future planning.
