# Monthly Goal-Linked Weekly Study Plans

## Purpose

The goal-linked planner translates the active question bank's remaining monthly target into a safe weekly workload. It connects the monthly goal forecast with both regular weekly plan generation and adaptive next-plan generation.

## Location

Open:

```text
study-plan.html
```

The `월간 목표를 이번 계획에 반영` panel appears below the weekly workload controls.

## Prerequisites

A monthly goal must already exist for:

- the current calendar month
- the active question-bank dataset

Goals are created from:

```text
platform.html → 통계 → 월간 학습 리포트 → 이번 달 목표와 달성 예상
```

If no matching goal exists, the weekly planner remains available but the monthly-goal toggle is disabled.

## Inputs

The planner reads existing Local Edition data only:

- `alp.platform.settings.v1.monthlyLearningGoals`
- `alp.platform.settings.v1.weeklyStudyPlan`
- `alp.platform.settings.v1.weeklyStudyPlanHistory`
- `alp.platform.state.v2`
- `alp-learning-records-v1`
- `alp-exam-history-v1`
- the active question bank

No new LocalStorage key or backup schema version is introduced.

## Workload calculation

The engine starts from the workload currently shown in the weekly-plan form.

It then considers:

- remaining monthly objective-question attempts
- remaining monthly active days
- the number of calendar days left in the goal month
- the weekly plan start date
- the current regular or adaptive plan recommendation

The remaining question target is distributed across the remaining target activity days. The result is rounded upward to the configured question step.

## Safety bounds

Monthly goals cannot create an unlimited workload.

### Regular plan

Compared with the learner's current form values, automatic adjustment is limited to:

- at most 15 additional questions per day
- at most 3 additional plan days
- maximum 100 questions per day
- maximum 14 plan days

### Adaptive next plan

The adaptive strategy remains the primary safety signal. Monthly-goal adjustment is therefore limited to:

- at most 5 additional questions per day after the adaptive recommendation
- at most 2 additional plan days after the adaptive recommendation

For example, a recovery plan reduced from 20 to 15 questions may be nudged back only to 20 questions, rather than being raised directly to an excessive monthly catch-up target.

## Month boundary

The current monthly goal is applied only when the generated plan starts inside the same goal month.

A plan starting in the next month is generated normally and does not inherit the previous month's remaining target.

Only plan days whose dates fall inside the goal month count toward the monthly allocation metadata.

## Objective-question contribution

The saved plan link recalculates contribution from the actual generated tasks.

Included:

- review questions
- adaptive questions
- new questions
- mixed practice questions
- mock-exam questions

Excluded:

- flashcard ratings

This prevents flashcard volume from being incorrectly counted as objective-question progress.

## Remaining gap

The weekly plan is not required to complete the entire monthly target in one generation.

The saved plan records:

- objective questions allocated inside the goal month
- plan days allocated inside the goal month
- residual monthly questions
- residual monthly active days
- whether a safety limit was reached

Residual work remains available for the next weekly plan instead of forcing an unrealistic current plan.

## User control

The checkbox:

```text
계획 생성 시 월간 목표 자동 반영
```

is enabled by default when a matching monthly goal exists.

The learner may turn it off before generating either:

- a regular weekly plan
- an adaptive next plan

Turning it off preserves the original weekly and adaptive behavior.

## Plan history and backup

When a new regular or adaptive plan replaces the current plan:

1. the stored previous plan is archived first
2. the new plan is saved
3. monthly-goal linkage metadata remains inside the saved weekly plan

The complete Local Edition backup preserves:

- monthly goals
- the linked weekly plan
- goal allocation metadata
- residual monthly workload
- adaptive evidence when present

The backup schema remains version 2.

## Offline behavior

The PWA app shell includes:

- `study-plan.html`
- `css/study-plan.css`
- `css/study-plan-monthly-goal.css`
- `js/study-plan-engine.js`
- `js/study-plan-adaptive-engine.js`
- `js/study-plan-monthly-goal-engine.js`
- `js/study-plan.js`

## Validation

Automated coverage verifies:

- regular-plan workload and duration adjustment
- regular safety bounds
- adaptive recovery-plan safety bounds
- month-boundary protection
- achieved-goal behavior
- objective-question contribution excluding flashcards
- combined adaptive and monthly-goal metadata
- stored previous-plan archival ordering
- complete backup and restore retention
- responsive UI and offline asset contracts
