# Local Edition Daily-Use Mode

## Purpose

Aviation Learning Platform Local Edition is primarily a personal study application. The default dashboard therefore shows only the routes needed for daily study, review, statistics, settings, backup, and personal question-bank management.

Content production, PDF conversion, review, publication, QA, and release tooling remains available but is hidden from the normal learner navigation until explicitly enabled.

## Default learner mode

The first launch uses learner mode.

Visible daily-use routes include:

- dashboard
- question banks
- review
- analytics
- settings
- study and mock exam
- Local Bank Manager
- complete Local Edition backup and restore

The following owner tools are hidden from the dashboard navigation:

- PDF and JSON import
- advanced production and review tools
- publication and release operations reachable through the advanced tools hub

Hiding a route does not delete its data or disable the page. It only removes routine navigation clutter.

## Enabling owner tools

Open `platform.html#settings` and use:

```text
개인 문제은행 관리 → 제작·검수 도구 표시
```

After saving settings, PDF import and the advanced tools hub appear in the sidebar, dashboard hero area, and settings owner-tools panel.

The preference is stored under:

```text
alp.platform.settings.v1.ownerTools
```

Only the boolean value `true` enables owner tools. Missing, malformed, or non-boolean values safely fall back to learner mode.

## Data safety

Changing the UI mode does not modify:

- the active question bank
- answers
- wrong-answer IDs
- favorites
- resume sessions
- exam history
- backup files

The UI-mode writer preserves the existing language, learning mode, daily goal, and dark-mode settings.

## Browser validation

The Chrome rehearsal verifies:

1. learner mode is the default
2. owner-only links are hidden
3. Local Bank Manager remains visible
4. owner tools can be enabled
5. normal platform settings remain unchanged
6. the preference survives reload
7. learner mode can be restored
8. the settings page has no horizontal overflow at iPad width

Evidence is written to:

```text
reports/local-edition-ui-mode-rehearsal.json
reports/local-edition-owner-tools-visible.png
reports/local-edition-learner-mode-ipad.png
```
