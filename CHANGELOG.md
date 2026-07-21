# Changelog

## [0.3.1] - 2026-07-21

### Fixed
- Bumped the service-worker cache and switched editor/question data requests to network-first loading so stale cached editor assets do not mask v0.3.1 fixes.
- Tightened question-bank schema and runtime validation to require four non-empty KO/EN choices, answer indexes 0-3, valid ID characters, revision metadata, and chapter membership in the selected subject.
- Escaped question-bank text rendered by the learner choice and filter UI to keep editor-authored content safe outside the admin preview.
- Made duplicated question IDs unique by default and kept chapter selection aligned when subjects change.

## [0.3.0] - 2026-07-21
### Added
- Administrator question editor
- Create, edit, duplicate and delete questions
- Live preview and validation
- JSON import and export
- Local editor draft persistence

## [0.2.0] - 2026-07-21
### Added
- Extensible question data engine
- Search and compound filters
- PWA base structure
