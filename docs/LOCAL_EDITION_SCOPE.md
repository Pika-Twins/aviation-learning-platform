# ALP Local Edition Scope

## Product target

ALP Local Edition is a single-user aviation question-bank and CBT application designed for the owner's Windows PC and iPad browser.

The immediate goal is not a commercial service. The platform must be comfortable and reliable for one person to:

- import aviation question banks
- organize subjects and chapters
- study and take mock exams
- review wrong answers and favorites
- inspect learning analytics
- back up and restore local learning data
- continue using the application without a server

## Primary navigation

The normal Local Edition workflow exposes only:

1. Local Edition home
2. question banks
3. study
4. mock exams
5. review and wrong answers
6. analytics
7. question import
8. settings and backup

Content-production and release tooling remains available through `advanced-tools.html`, but is intentionally excluded from normal study navigation.

## Storage model

Local Edition stores learning data in browser storage.

Primary keys:

- `alp.platform.state.v2`
- `alp.platform.settings.v1`
- `alp.platform.recent.v1`

The user is responsible for keeping periodic JSON backups. The Local Edition home supports backup export and replacement restore. Restore validates the file before replacing the current learning state.

Supported backup inputs:

- `alp-local-edition-backup` schema version 1
- the previous ALP platform `schemaVersion: 2` export

Backup files larger than 25MB are rejected by the Local Edition restore flow.

## Dataset contract

The Local Edition CBT question-bank contract is frozen at `schemaVersion: 1.0.0`.

- machine-readable schema: `data/question-schema.json`
- runtime validator: `js/question-bank-schema.js`
- operations guide: `docs/LOCAL_DATASET_SCALE_CONTRACT.md`

Strict CBT banks require complete English and Korean content. Import drafts may temporarily contain one language, but they must pass the strict profile before they can be loaded as an active study bank.

Automated tests exercise deterministic banks containing 1,000, 5,000, and 10,000 questions. The tests cover schema validation, lookup, CBT loading, search, mock-exam selection, chunking, learning-state generation, and backup serialization.

## Offline use

The installed PWA starts at `platform.html`. The application shell continues to cache study and maintenance pages for offline use.

A local HTTP server remains preferable to opening HTML files directly because browser module, fetch, service-worker, and file-origin restrictions vary by browser.

## Explicitly deferred

The following items are outside the current Local Edition development scope:

- user registration and login
- server database
- cloud synchronization
- multi-user collaboration
- organization roles and permissions
- subscription or payment systems
- production deployment automation
- server-side audit storage
- online service monitoring
- commercial release operations

Existing Release Bundle, Deployment Ledger, and Promotion Gate pages are retained as future work. They must not appear in the normal Local Edition study flow.

## Completion rule

Local Edition is ready for actual question-bank use when:

- primary navigation is study-focused
- backup and restore work from the Local Edition home
- the PWA launches into the Local Edition home
- advanced tools are separated from normal use
- the question schema is stable
- synthetic large-bank performance checks pass
- the complete import-to-study browser flow passes

The question schema and synthetic 10,000-question gate are now automated. The remaining product-level gate is the complete browser import-to-study rehearsal with a representative user-supplied bank.

New commercial or server features do not increase Local Edition completion and should not be prioritized before these criteria.
