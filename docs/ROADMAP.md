# ALP Roadmap

## v1.0 — Simple PDF to CBT Local Edition

Product goal:

> Enter a title, upload a PDF question bank, review the automatically extracted questions, and study them as a personal CBT.

Delivered in the code baseline:

- Windows one-click Local Edition launcher at `127.0.0.1:4173`
- Browser-local problem bank and learning records
- PDF.js text-layer extraction
- Local OCR workspace for scanned PDFs
- English and Korean question-pattern parsing
- Simple title-based question-bank creation without required exam-family classification
- Korean-only dataset behaviour
- English source plus Korean translation review
- General study, mock exam, wrong-answer review, favorites, resume, search, and accuracy
- Question-bank export, replacement, automatic snapshot, and complete backup/restore
- Frozen question-bank contract and 1k / 5k / 10k scale validation
- Chrome browser rehearsal and strict release checks

Normal v1.0 navigation intentionally excludes:

- flashcards;
- weekly and monthly learning plans;
- mandatory authority, publisher, edition, subject, or chapter setup;
- advanced release and content-production tools.

Owner acceptance still required:

- Complete the three Windows manual acceptance confirmations
- Export and retain the PC acceptance report
- Convert the first real PDF problem bank
- Complete one real-bank study → exam → backup → restore rehearsal
- Correct any PDF-specific parsing defects discovered in that rehearsal
- Promote the package from `0.42.0-rc.2` to `1.0.0`

## v1.1 — PDF conversion quality

- More Korean and English page-layout patterns
- Better table and multi-column reading order
- Integrated OCR handoff without reselecting the file
- Bulk answer-key matching when answers are listed at the end of a PDF
- Figure attachment to extracted questions
- Import performance profiling with real large PDFs
- Optional translation-provider interface chosen by the user

## v1.2 — Local Edition hardening

- Versioned desktop release packaging
- Expanded iPad and iPhone browser automation
- Storage-capacity guidance for media-heavy banks
- Migration reports for future question-bank schema revisions

## v2.0 — Optional connected platform

- Multiple simultaneously installed question banks
- Optional authenticated synchronization
- Centralized database and role-based administration
- Airline or training-organization profiles
- Secure server-side content processing when explicitly deployed
