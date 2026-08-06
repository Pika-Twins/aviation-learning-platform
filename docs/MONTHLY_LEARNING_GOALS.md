# Monthly Learning Goals and Forecast

## Purpose

The monthly goal panel turns the current-month section of the Local Edition report into an actionable target.

It answers four questions:

1. How many objective questions should be completed this month?
2. On how many days should learning activity occur?
3. What objective-question accuracy should be maintained?
4. Is the current pace likely to reach those targets by month end?

## Location

Open:

```text
platform.html → 통계 → 월간 학습 리포트 → 이번 달 목표와 달성 예상
```

The panel is available even before the first activity of the month so a target can be set in advance.

## Goal fields

Each goal contains:

- month in `YYYY-MM` format
- active question-bank dataset ID
- objective-question attempt target
- active-day target
- objective-question accuracy target
- created and updated timestamps

Input limits:

- question target: 10 to 10,000 attempts
- active days: 1 to the number of days in that month
- accuracy: 50% to 100%

## Recommendation

`추천 목표 적용` prepares values without saving them.

When completed activity months exist, the recommendation uses up to the latest three completed active months:

- objective-question target: average monthly attempts rounded to 25
- active-day target: average active days
- accuracy target: average accuracy plus 2 percentage points, bounded to 70%–95%

When no completed month exists, the defaults are:

- 300 objective-question attempts
- 20 active days, bounded by the month length
- 80% accuracy

The learner must press `목표 저장` before the recommendation becomes the current target.

## Forecast calculation

The forecast uses only the current month of the active question bank.

### Objective questions

```text
projected questions = current attempts ÷ elapsed days × total days in month
```

The panel also calculates:

```text
required daily attempts = remaining target attempts ÷ remaining days including today
```

### Active days

```text
projected active days = current active days ÷ elapsed days × total days in month
```

The result is capped at the number of days in the month.

### Accuracy

Accuracy uses the current cumulative objective-question accuracy. It is not artificially extrapolated because future correct and incorrect answers cannot be inferred safely.

When no objective question has been answered, accuracy is shown as `근거 없음`.

## Forecast states

The combined state is one of:

- `이번 달 목표 달성`
- `월말 목표 달성 예상`
- `일부 목표 보완 필요`
- `현재 속도로 목표 미달 예상`
- `학습 시작 필요`

Each individual metric is classified independently as achieved, on track, behind, or waiting for evidence.

## Dataset and month isolation

Goals are matched by both:

- active question-bank dataset ID
- calendar month

A goal created for another question bank never affects the current report. Returning to that bank restores its saved goal for the matching month.

## Storage and retention

No new LocalStorage key is introduced.

Goals are stored inside:

```text
alp.platform.settings.v1.monthlyLearningGoals
```

Rules:

- one latest goal per dataset and month
- duplicate rows are resolved by `updatedAt`
- up to 24 goals are retained
- goals are included in the existing Local Edition complete backup and restore flow
- backup schema version remains unchanged

## Printing

The saved goal and current forecast are included when the monthly report is printed or saved as PDF.

The editable form and buttons are hidden from the printed report.

## Offline behavior

The PWA app shell includes:

- `js/monthly-learning-goal-engine.js`
- `js/platform-monthly-learning-goal-ui.js`
- `css/monthly-learning-goal.css`

## Validation

Automated coverage verifies:

- goal normalization and input limits
- dataset/month deduplication
- 24-goal retention
- recommendation calculation
- month-end question and active-day projection
- remaining daily attempt calculation
- accuracy evidence handling
- dataset and month mismatch protection
- complete backup preservation
- responsive and print-safe UI contracts
- PWA app-shell inclusion
