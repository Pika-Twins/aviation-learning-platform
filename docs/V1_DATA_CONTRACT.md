# ALP v1 Question-Bank Data Contract

## Status

The canonical ALP Local Edition question-bank contract is **frozen at schemaVersion `1.0.0`**.

The contract applies to question banks that are stored as the user's active Local Edition bank, exported from the bank manager, embedded in a complete Local Edition backup, or restored from that backup. Draft authoring and extraction tools may temporarily hold incomplete records, but a bank cannot become the active learner-facing bank until it satisfies this contract.

The source JSON Schema remains `data/question-schema.json`. Runtime enforcement is implemented by `js/question-bank-contract.js` on top of the canonical structural validator in `js/question-bank-schema.js`.

## Compatibility policy

ALP v1 uses **exact-version-only compatibility**.

- `1.0.0` is accepted.
- A missing or malformed `schemaVersion` is rejected.
- An earlier version is rejected until an explicit migration is implemented.
- A future patch or minor version is rejected until an explicit adapter is implemented.
- A different major version is rejected.
- ALP never silently guesses a schema version or rewrites a bank during study startup.

Question-bank schema versions are separate from Local Edition backup schema versions. A backup may be migrated by the backup engine, while any embedded question bank must still satisfy the frozen question-bank contract before browser storage is changed.

## Required top-level fields

Every canonical bank must contain:

- `schemaVersion`: exactly `1.0.0`
- `dataset`: dataset identity and revision metadata
- `subjects`: subject taxonomy
- `chapters`: chapter taxonomy connected to subjects
- `questions`: canonical question records

### Dataset

Required dataset fields:

- `dataset.id`: stable non-empty identifier
- `dataset.title.en`: English display title
- `dataset.title.ko`: Korean display title
- `dataset.updatedAt`: `YYYY-MM-DD`

`authority` and `license` should be supplied whenever known. They are recommended provenance fields but do not replace question-level authority and source evidence.

### Subjects and chapters

Each subject requires:

- a stable `id`
- `name.en`
- `name.ko`

Each chapter requires:

- a stable `id`
- an existing `subjectId`
- `name.en`
- `name.ko`

Duplicate IDs are rejected. A chapter cannot reference a missing subject. A question cannot reference a missing subject or a chapter owned by another subject.

## Required question fields

Each learner-facing canonical question requires:

- `id`
- `bank`
- `authority`
- `subjectId`
- `chapterId`
- `difficulty`
- `type`
- `status`
- `content.en`
- `content.ko`
- `answer.correctChoice`
- `tags`
- `source.reference`
- `revision.version`
- `revision.updatedAt`

`learningObjective` is strongly recommended and produces a warning when absent.

### IDs

Question, subject, and chapter IDs must start with an ASCII letter or digit. The remaining characters may contain ASCII letters, digits, `.`, `_`, `:`, or `-`.

IDs are permanent references used by learning records, wrong answers, favorites, resume sessions, exam history, snapshots, and backups. Editing question wording must not change an existing question ID. A materially different question must receive a new ID and the old record should be retired.

### Language content

Both English and Korean content are required for a published Local Edition bank.

Each language contains:

- a non-empty question
- three or four non-empty choices
- a non-empty explanation

English and Korean choice counts must match. `answer.correctChoice` is zero-based and must point to an available choice.

### Status lifecycle

Supported status values:

- `draft`: retained for authoring and review but excluded from normal study and exam selection
- `active`: available to the learner and exam engine
- `retired`: preserved for history and record integrity but excluded from new study and exam selection

The deprecated UI term `archived` may be displayed as a bucket label, but canonical JSON must use `retired`.

### Source and revision

`source.reference` is mandatory. It should identify the publication, regulation, page, question number, internal evidence record, or other traceable origin.

`revision.version` starts at `1` and increases whenever the canonical record changes. `revision.updatedAt` uses `YYYY-MM-DD`.

The contract permits extension properties such as media, terminology, pedagogy, review evidence, and publication metadata. Extensions may add information but may not redefine the meaning of frozen core fields.

## Activation boundaries

The frozen contract is enforced when:

1. The Local Bank Manager analyzes or replaces a personal bank.
2. The study and exam loaders read a personal bank from LocalStorage.
3. A complete Local Edition backup is built with an embedded bank.
4. A complete Local Edition backup containing a bank is validated or restored.
5. Synthetic scale validation builds release evidence.

An invalid local bank is ignored by learner-facing loading, and the bundled sample bank remains available. Replacement and restore operations fail before LocalStorage is modified.

## Migration guarantee

There are currently no legacy canonical question-bank migrations because `1.0.0` is the first frozen contract.

Any future migration must:

1. identify the source version explicitly;
2. produce a new object rather than mutating the source in place;
3. preserve stable question IDs where semantic identity is unchanged;
4. emit a migration report with warnings and rejected records;
5. pass the full frozen target contract;
6. pass 1k, 5k, and 10k scale validation;
7. preserve complete-backup restore behavior.

Until such an adapter exists, unsupported versions are rejected rather than partially loaded.

## Validation commands

Generate a disposable synthetic bank:

```bash
node scripts/generate-synthetic-bank.mjs --questions 1000 --out reports/synthetic-1000.json --pretty
```

Run the release scale gate:

```bash
node scripts/validate-scale.mjs
```

The scale command writes `reports/scale-validation.json`. Synthetic banks contain no real examination content and are not distributed as learning material.
