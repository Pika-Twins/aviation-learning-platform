# ALP v1.0 Release Candidate Checklist

## Automated gates

- [ ] `npm run check:js`
- [ ] `npm run smoke`
- [ ] `npm run validate`
- [ ] `npm test`
- [ ] `npm run check` completes successfully
- [ ] `release-report.json` contains no failures
- [ ] Final QA Dashboard health score is 95 or higher

## Functional smoke checks

- [ ] Study mode loads, answers, bookmarks, resumes, and shows explanations
- [ ] Mock Exam creates, resumes, times out, submits, scores, and reviews correctly
- [ ] Adaptive Study opens from Dashboard drill-down links
- [ ] Global Search finds questions, terminology, concepts, and media
- [ ] Settings persist across reloads and themes apply to every main page
- [ ] Media Library opens figure deep links and viewer controls work
- [ ] Content Studio saves, imports, exports, reviews, compares, and validates content
- [ ] Import → Review → Approve → Publish → Snapshot → Rollback rehearsal completes
- [ ] Publication History compares versions and re-downloads Release Notes
- [ ] Destructive actions use the shared confirmation dialog
- [ ] Offline shell opens after one successful online load
- [ ] Service Worker update prompt activates the waiting version

## Content integrity

- [ ] No duplicate question, media, or concept IDs
- [ ] No missing question–media–concept references
- [ ] No broken internal HTML links
- [ ] No missing PWA cache assets
- [ ] Package, lockfile, and PWA cache versions match
- [ ] Required bilingual question, choices, explanations, learning objectives, and references are present
- [ ] Pending copyrighted figures remain marked for extraction and permitted-use review

## Device QA

- [ ] Desktop Chromium
- [ ] Desktop Safari or Firefox
- [ ] iPad Safari portrait and landscape
- [ ] iPhone Safari
- [ ] Android Chrome
- [ ] Keyboard-only navigation
- [ ] Reduced-motion mode
- [ ] Light and dark themes

## Feature freeze

- [ ] `docs/FEATURE_FREEZE.md` has been reviewed
- [ ] New feature work is deferred until Golden Dataset rehearsal is complete
- [ ] Remaining changes are limited to blocking defects, integrity, accessibility, performance, and documentation

## Release decision

The release may be tagged `v1.0.0` only after every automated gate passes and all blocking checklist items are completed. Warnings about intentionally pending source-image extraction may remain documented but must not break runtime behavior.
