# Aviation Learning Platform RC1 Release Notes

## Release

- Product: Aviation Learning Platform (ALP)
- Channel: Release Candidate 1
- Package version: `0.42.0-rc.2`
- Release package: `v1.0.0-rc.7`
- Target branch: `develop/alp-complete`

## Learner Experience

- Bilingual English and Korean question delivery
- Study mode with answer review, favorites, and wrong-answer tracking
- Mock exam workflow with timer, submission, scoring, and resume support
- Learning dashboard, mastery metrics, streaks, heatmap, and recent activity
- Adaptive and spaced-review entry points
- Figure viewer support for question-linked media
- PWA installation and offline application-shell support

## Content Operations

- PDF intake workspace with source metadata and SHA-256 checksum
- Draft question shell generation for Content Studio
- Bilingual authoring and validation workflow
- Figure Library and Figure Editor with revision history
- Evidence, review, approval, publication, snapshot, and rollback workflows
- Golden Dataset progress, authoring, collaboration, and QA dashboards
- Release Command Center and GO / NO-GO status pages

## Quality and Release Controls

- Static navigation and asset integrity validation
- Browser capability and entry-point self-test
- Package, manifest, and service-worker version consistency checks
- Release entry-point and offline-cache coverage checks
- RC1 acceptance checklist with downloadable JSON evidence
- RC1 freeze and handoff runbook
- Automated syntax, content, workflow, documentation, release, and unit checks

## Current Content Scope

RC1 demonstrates the complete platform workflow with the available FAA ATP SU6 Golden Dataset content.

- Golden questions available: 20 of 104
- Bilingual coverage for available Golden questions: 100%
- Remaining SU6 questions: 84
- Some figure assets and source-evidence items remain pending
- Content approval is not complete for the full 104-question scope

## Known Limitations

- RC1 is not a complete FAA ATP SU6 content release.
- PDF intake creates manifests and draft shells; OCR and automatic question extraction are not included.
- Figure extraction and crop automation remain manual.
- Content, review, and publication data are browser-local in this static RC build.
- Multi-user authentication, server synchronization, and role-based access control are not included.
- Offline behavior depends on the deployment origin allowing service workers and Cache Storage.
- Final release approval requires completion of the manual RC1 acceptance checklist and archived evidence.

## Acceptance

Before tagging or publishing RC1:

1. Run `npm ci --ignore-scripts --no-audit --no-fund`.
2. Run `npm run check`.
3. Run `npm run check:release`.
4. Complete `rc1-preview.html` acceptance checks.
5. Complete `rc1-self-test.html` browser checks.
6. Export and archive the RC1 acceptance evidence JSON.
7. Record a final decision of **GO**, **GO WITH WARNINGS**, or **NO-GO**.

## Handoff

The final release commit SHA, successful CI run, validation reports, acceptance evidence, known limitations, and deployment verification result must be retained together as the RC1 release record.
