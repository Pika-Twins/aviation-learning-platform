# Simple PDF to CBT workflow

## Product definition

ALP v1.0 converts a user-owned PDF question bank into one browser-local CBT question bank. The user supplies only:

- a PDF file;
- a question-bank title.

The title becomes the dataset identity. The learner does not need to choose an authority, licence, exam family, subject taxonomy, publisher, or edition before conversion.

## User workflow

1. Select a PDF.
2. Enter a title.
3. Extract the PDF text layer with local PDF.js assets.
4. Detect Korean or English source text.
5. Parse question numbers, choices, answers, explanations, and page references.
6. Review the generated fields.
7. For English sources, complete Korean translation fields.
8. Save the validated bank to the existing Local Edition question-bank key.
9. Start study or a mock exam immediately.

## Language behaviour

### Korean source

The learner sees Korean content only. Internally the Korean text is mirrored into the frozen English fields so the existing `1.0.0` question-bank contract and all old learning engines remain compatible. The dataset records `languageMode: "ko"`, and the normal study interface hides its English switch.

### English source

English source content is retained exactly. Korean fields must be completed before the bank can become active. The importer attempts the browser-native Translator API when available, but does not send the PDF or question text to an ALP server. If native translation is unavailable, the user edits the Korean fields in the same review screen.

The resulting dataset records `languageMode: "bilingual"`. Mock exams display English and Korean together, while normal study permits language switching.

## PDF types

- Text-layer PDFs are extracted directly in the simplified importer.
- Image-only or low-text PDFs are classified as OCR-required.
- OCR-required files are handed to the existing local OCR workspace.

## Parsing patterns

The parser supports common English and Korean patterns, including:

- `Q1`, `Question 1`, `문제 1`, and bare numbered questions;
- `A.` through `H.`;
- numbered choices such as `1)`;
- circled choices such as `①` through `⑧`;
- `Answer`, `Correct Answer`, `정답`, and `답`;
- `Explanation`, `Rationale`, `해설`, and `설명`;
- English and Korean page markers.

Parser output is never silently activated. Questions require a valid question, three or four choices, and a resolved answer. Missing explanations receive a neutral default during canonical bank creation.

## Storage and privacy

- PDF bytes remain in the current browser session.
- The PDF itself is not stored in LocalStorage.
- A compact editable conversion draft may be stored at `alp-simple-pdf-import-v1` for resume.
- The completed bank uses the existing `alp-v0.3-editor-bank` key.
- Replacing a bank continues to create the existing automatic snapshot.
- Complete Local Edition backup schema remains version 2.

## Compatibility

This workflow introduces no new active question-bank schema version. Generated banks continue to validate against frozen `schemaVersion: 1.0.0`, preserving current study, exam, learning-record, scale-validation, and backup behaviour.

## Out of scope for the normal v1.0 experience

- mandatory ATPL, FAA, ICAO, airline, publisher, or edition classification;
- flashcard navigation and analytics;
- weekly or monthly learning-plan navigation;
- server accounts, cloud synchronization, or central content databases;
- automatic external translation services.

Legacy modules remain in the source tree for migration and backward compatibility but are not linked from the normal Local Edition shell.
