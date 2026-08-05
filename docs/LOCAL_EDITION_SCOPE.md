# ALP Local Edition Scope

## Product target

ALP Local Edition is a single-user aviation question-bank and CBT application designed primarily for the owner's Windows PC browser.

The immediate goal is not a commercial service. The platform must be comfortable and reliable for one person to:

- launch ALP from the project folder without typing commands
- import aviation question banks
- organize subjects and chapters
- study and take mock exams
- review wrong answers and favorites
- inspect learning analytics
- manage, export, replace, and recover the current local question bank
- backup and restore the complete local workspace
- continue using the application without a remote server

Tablet and iPad support remains a responsive compatibility target, but Windows PC is the primary runtime and the first actual-use gate.

## Primary navigation

The normal Local Edition workflow exposes only:

1. Local Edition home
2. question banks
3. study
4. mock exams
5. review and wrong answers
6. analytics
7. question import
8. local question-bank management
9. settings and backup

Content-production and release tooling remains available through `advanced-tools.html`, but is intentionally excluded from normal study navigation.

## PC execution model

Windows users start the platform by double-clicking `ALP-Local-Start.cmd`.

The launcher:

- requires Node.js 22 or later
- binds only to `127.0.0.1`
- keeps the normal workspace at `http://127.0.0.1:4173`
- opens the Local Edition home in the default browser
- reuses an already-running ALP server instead of starting a duplicate
- removes its temporary `.alp-local/server.json` state on normal shutdown

The fixed origin is intentional because LocalStorage is isolated by scheme, host, and port. `localhost:4173`, `127.0.0.1:4173`, and another port are different browser workspaces.

Detailed instructions are in `docs/PC_LOCAL_LAUNCHER.md`.

## Storage model

Local Edition stores the question bank and learning data in browser storage.

Primary keys:

- `alp-v0.3-editor-bank`
- `alp.platform.state.v2`
- `alp.platform.settings.v1`
- `alp.platform.recent.v1`

A valid bank under `alp-v0.3-editor-bank` is automatically used by study and mock-exam pages. If no valid local bank exists, the bundled sample remains the safe fallback.

The local bank manager validates the current bank, exports standalone canonical JSON, validates replacements before storage changes, creates an automatic snapshot before replacement or deletion, and restores the most recent snapshot. Learning records are preserved when only the question bank is removed.

The user is responsible for keeping periodic JSON backups. The Local Edition home supports complete backup export and replacement restore. Restore validates all content before changing LocalStorage.

Supported backup inputs:

- `alp-local-edition-backup` schema version 2, including the complete question bank
- `alp-local-edition-backup` schema version 1, preserving the current question bank
- the previous ALP platform `schemaVersion: 2` learning export, preserving the current question bank

Backup files larger than 25MB are rejected by the Local Edition restore flow.

## Dataset contract

The Local Edition CBT question-bank contract is frozen at `schemaVersion: 1.0.0`.

- machine-readable schema: `data/question-schema.json`
- runtime validator: `js/question-bank-schema.js`
- operations guide: `docs/LOCAL_DATASET_SCALE_CONTRACT.md`

Strict CBT banks require complete English and Korean content. Import drafts may temporarily contain one language, but they must pass the strict profile before they can be loaded as an active study bank.

Automated tests exercise deterministic banks containing 1,000, 5,000, and 10,000 questions. The tests cover schema validation, lookup, CBT loading, search, mock-exam selection, chunking, learning-state generation, and complete backup serialization including the bank.

## Browser rehearsal

The blocking Chrome rehearsal is documented in `docs/LOCAL_EDITION_BROWSER_REHEARSAL.md`.

It performs the visible end-to-end sequence:

```text
JSON file import
→ Manifest validation
→ active merge
→ CBT search and wrong answer
→ favorite
→ mock exam
→ complete backup download
→ LocalStorage clear
→ file restore
→ restored CBT verification
→ responsive layout check
```

Release readiness does not run unless this browser rehearsal succeeds.

## Offline use

The installed PWA starts at `platform.html`. The application shell continues to cache study and maintenance pages for offline use.

The local question-bank manager link is exposed only after its HTML, CSS, JavaScript, and validator dependencies are available in CacheStorage. This prevents an offline navigation from falling back to the platform home.

A local HTTP server is required instead of opening HTML files directly because browser module, fetch, service-worker, and file-origin restrictions vary by browser.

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

- Windows starts ALP through the one-click loopback launcher
- the normal browser origin remains stable at `127.0.0.1:4173`
- primary navigation is study-focused
- the current question bank can be diagnosed, exported, replaced, deleted, and restored safely
- complete question-bank and learning backup and restore work from the Local Edition home
- the PWA launches into the Local Edition home
- advanced tools are separated from normal use
- the question schema is stable
- synthetic large-bank performance checks pass
- the complete import-to-study-to-restore browser rehearsal passes

These criteria are automated. Once CI is green, remaining work is a short smoke test on the owner's Windows PC with the first real uploaded bank.

New commercial or server features do not increase Local Edition completion and should not be prioritized before these criteria.
