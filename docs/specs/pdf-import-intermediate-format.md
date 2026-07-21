# ALP PDF Import Intermediate Format

This document defines the handoff format between PDF extraction/translation and ALP Import Preview.

## Purpose

PDF conversion must not write directly to `data/questions.json`. A converter produces an intermediate JSON file, which is reviewed in `import.html` and merged only after validation.

## Root format

```json
{
  "format": "alp-import-intermediate",
  "version": 1,
  "source": {
    "fileName": "ATPL-bank.pdf",
    "bank": "ATPL",
    "authority": "unknown",
    "convertedAt": "2026-07-21T00:00:00.000Z"
  },
  "questions": []
}
```

A bare array or an object containing a `questions` array is also accepted by the current preview screen.

## Question requirements

Each question should include:

- `id`: stable unique identifier. Missing IDs may be replaced in Import Preview with a temporary `ATPL-IMP-0001` style ID.
- `bank`, `authority`
- `subjectId`, `chapterId`
- `difficulty`: integer 1–5
- `status`: normally `draft`
- bilingual `content.ko` and `content.en`
- exactly four non-empty choices per language
- `answer.correctChoice`: integer 0–3
- `tags`
- `source`: original PDF page, printed question number, and extraction notes
- `revision`

## Source traceability example

```json
{
  "source": {
    "type": "pdf-import",
    "fileName": "ATPL-bank.pdf",
    "page": 12,
    "originalNumber": "Q37",
    "language": "en",
    "translation": "ai-assisted",
    "confidence": 0.92,
    "notes": []
  }
}
```

## Review policy

- Imported questions default to `draft`.
- Missing translation or explanation is classified as `review`.
- Invalid choices, answer indexes, subjects, or chapters are classified as `error`.
- ID or content matches are classified as `duplicate`.
- AI-assisted translations and explanations require human review before activation.
