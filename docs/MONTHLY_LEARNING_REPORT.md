# Monthly Learning Report

## Purpose

The monthly learning report combines long-term Local Edition learning evidence into one analytics view. It is designed to answer four questions:

1. Is the learner studying more consistently over time?
2. Is objective-question accuracy improving?
3. Are mock-exam, flashcard, and weekly-plan outcomes moving in the same direction?
4. Which chapters remain weak across multiple months or plan cycles?

## Location

Open:

```text
platform.html → 통계 → 월간 학습 리포트
```

The report supports 3, 6, and 12-month windows.

## Evidence sources

The report reads existing Local Edition data only:

- `alp-learning-records-v1` for objective-question attempt history
- `alp.platform.state.v2.answers` as a fallback when detailed attempt history is unavailable
- `alp.platform.state.v2.sessions` for mock exams and flashcard ratings
- `alp-exam-history-v1` for detailed mock-exam history
- `alp.platform.settings.v1.weeklyStudyPlan`
- `alp.platform.settings.v1.weeklyStudyPlanHistory`

No new LocalStorage key and no backup schema version are introduced.

## Monthly metrics

Each month includes:

- objective-question attempts and accuracy
- active study days
- elapsed-day-adjusted question pace
- flashcard rating volume and `known` recall rate
- mock-exam count, average score, and pass count
- weekly-plan count, average execution rate, and plan accuracy

## Current-month pace adjustment

A raw comparison between a complete previous month and an incomplete current month can be misleading. The report therefore compares question volume as attempts per elapsed day.

For example, on August 5:

- August question pace uses 5 elapsed days
- July question pace uses all 31 days

The displayed month-over-month trend combines:

- question pace
- objective-question accuracy
- active-day frequency
- weekly-plan execution when both months contain plans

The result is classified as:

- 장기 성과 개선
- 장기 성과 유지
- 장기 성과 하락

## Persistent weak chapters

Chapter trends combine:

- repeated incorrect objective-question attempts
- recent monthly accuracy
- accuracy change from the previous active month
- appearances in weekly-plan gap snapshots
- remaining planned questions

The report links each chapter directly to adaptive remediation.

## Print and PDF retention

After selecting the report window, use `인쇄·PDF 저장` to open the browser print dialog.

The print workflow:

- prints only the monthly report panel
- adds the active question-bank label, analysis range, generated time, and summary
- uses an A4 portrait layout
- prevents monthly rows and weak-chapter rows from splitting across pages
- changes the browser document title to a predictable PDF filename
- restores the original screen and document title after printing or cancellation

The dedicated print layout is activated only by the report button. Normal browser printing elsewhere in the platform is not redirected to the monthly report.

Detailed guidance: [`MONTHLY_LEARNING_REPORT_PRINT.md`](MONTHLY_LEARNING_REPORT_PRINT.md)

## Dataset isolation

The report uses the active question bank as its context.

- objective attempts are accepted only when their question IDs exist in the active bank
- flashcard and exam sessions use question-ID overlap when available
- explicit session dataset IDs are used as a fallback
- weekly-plan history is filtered by dataset ID

This prevents records from a previous question bank from being mixed into the current report.

## Duplicate handling

The same evidence may exist in more than one Local Edition store.

- the latest answer fallback is ignored when a detailed attempt exists for the same question and timestamp
- mock-exam records are deduplicated by exam ID
- the richer exam record with more question IDs is retained

## Offline behavior

The following assets are included in the PWA app shell:

- `js/monthly-learning-report-engine.js`
- `js/monthly-learning-report-print.js`
- `js/platform-monthly-learning-report-ui.js`
- `css/monthly-learning-report.css`

## Validation

Automated coverage verifies:

- 3, 6, and 12-month normalization
- detailed-attempt and latest-answer deduplication
- state-session and exam-history deduplication
- active-dataset isolation
- elapsed-day pace comparison
- monthly totals and weighted averages
- persistent weak-chapter ordering
- print metadata, document-title restoration, and explicit print-request scoping
- A4 print isolation and page-break contracts
- analytics mounting and responsive UI contracts
- syntax and offline app-shell inclusion
