# ALP RC1 Release Freeze Runbook

## Purpose

This runbook defines the final release-candidate freeze procedure for Aviation Learning Platform RC1. It is intended for the operator performing the final validation, package review, and release handoff.

## 1. Freeze Preconditions

- The target branch is `develop/alp-complete`.
- All release PRs are merged.
- No open blocking defect remains in the Release Command Center.
- `package.json`, `package-lock.json`, `release-manifest.json`, and `sw.js` use the same package/cache version.
- Every release entry point is present and included in the service-worker application shell.

## 2. Automated Validation

Run the following commands from a clean checkout:

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm run check:release
```

The freeze must stop when any command fails. Validation reports under `reports/` must be retained with the release evidence.

## 3. Browser Acceptance

Open `rc1-preview.html` and complete the acceptance checklist.

Open `rc1-self-test.html` and confirm:

- browser capability checks pass;
- learner and operator entry points return successfully;
- service worker and Cache Storage are available on the deployment origin;
- local storage is writable;
- no critical runtime error appears in the browser console.

## 4. Learner Flow

Verify the following sequence without reloading application state manually:

1. Start SU6 bilingual study mode.
2. Confirm English and Korean question content and choices are visible.
3. Create and submit a mock exam.
4. Review results and incorrect answers.
5. Confirm progress and analytics persist after reopening the platform.

## 5. Operator Flow

Verify the following sequence:

1. Create a PDF intake manifest and draft question batch.
2. Open the draft in Content Studio.
3. Review evidence and figure links.
4. Approve and move the dataset through Publish.
5. Confirm publication history records the resulting dataset version.

## 6. PWA and Offline Check

1. Load all release entry points once while online.
2. Confirm the active service-worker cache name matches the package version.
3. Switch the browser offline.
4. Reopen `rc1-preview.html`, learner study, exam, Content Studio, and release status pages.
5. Confirm static pages and cached release data load without a network connection.

## 7. Release Evidence

Archive the following items:

- successful GitHub Actions run URL;
- `reports/release-readiness.json`;
- `reports/feature-complete.json`;
- RC1 acceptance checklist result;
- browser self-test result;
- package version and release commit SHA;
- known limitations accepted for RC1.

## 8. Freeze Decision

The final decision must be one of:

- **GO** — all automated and manual gates passed;
- **GO WITH WARNINGS** — no blocking failure, with documented accepted limitations;
- **NO-GO** — any blocking validation, content, runtime, or offline failure remains.

Do not tag or publish the release when the decision is **NO-GO**.

## 9. Release Handoff

After a GO decision:

1. Record the final commit SHA.
2. Create the RC tag from that exact commit.
3. Publish release notes and known limitations.
4. Deploy the immutable RC package.
5. Perform a post-deployment browser self-test on the public origin.
