# ALP Local Edition Dataset and Scale Contract

## Status

This document freezes the Local Edition question-bank contract at `schemaVersion: 1.0.0`.

The machine-readable contract is `data/question-schema.json`. Runtime validation is implemented by `js/question-bank-schema.js`.

## Two validation profiles

### Strict bank profile

Files loaded into CBT study and exam screens must contain:

- a dataset record
- unique subjects
- chapters linked to existing subjects
- unique questions linked to an existing subject and chapter
- English and Korean question text
- the same number of English and Korean choices
- three or four non-empty choices
- English and Korean explanations
- a zero-based `answer.correctChoice` inside the choice range
- difficulty from 1 to 5
- type `single-choice`
- status `active`, `draft`, or `retired`
- source and revision evidence

Only valid questions with status `active` are exposed by `QuestionEngine`.

### Import draft profile

PDF and JSON intake may accept a question with only one language so that the operator can complete it during review. Import drafts still require:

- a question ID
- subject and chapter IDs
- at least one language with question text and three or four choices
- a valid integer `correctChoice`
- type `single-choice`

An import draft is not a publishable question bank. It must satisfy the strict bank profile before CBT use.

## Scale fixtures

`scripts/lib/synthetic-question-bank.mjs` produces deterministic test-only question banks. It does not contain real exam questions or copyrighted source material.

Standard scale levels:

- 1,000 questions
- 5,000 questions
- 10,000 questions

Each level verifies:

- strict schema validation
- question lookup creation
- `QuestionEngine` loading
- search-index construction and query
- unique 100-question mock-exam selection
- deterministic 1,000-question chunking
- learning-state generation
- Local Edition backup schema version 2 creation
- complete question-bank inclusion in the backup
- serialized bank and complete backup size

## Frozen budgets

The automated benchmark uses deliberately generous CI budgets to detect regressions without treating shared-runner noise as a product failure.

- one operation: at most 5,000 ms
- complete level: at most 20,000 ms
- serialized synthetic bank: at most 25 MB
- serialized complete Local Edition backup: at most 25 MB
- chunk size: 1,000 questions

The complete backup contains both the synthetic question bank and the generated learning state. These limits are regression gates, not promises that every real 10,000-question bank will have the same size. Real files with long explanations or extensive media metadata can be larger.

## Commands and evidence

Run:

```bash
node scripts/benchmark-local-edition-scale.mjs --check
```

The command writes:

```text
reports/local-edition-scale.json
```

The normal `npm test` path also executes this benchmark through `tests/local-edition-scale-benchmark.test.mjs`, so pull requests cannot bypass the scale gate.

## Change rule

The v1 question contract may gain optional fields without a schema-version change. Any incompatible change to required fields, answer indexing, choice limits, taxonomy references, status values, or bilingual requirements requires a new schema version and an explicit migration path.

The Local Edition backup contract is versioned independently. Backup schema version 2 is the first format that contains the complete question bank.
