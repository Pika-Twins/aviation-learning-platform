# Local Bank Manager

`local-bank-manager.html` is the PC-first Local Edition workspace for inspecting and maintaining the canonical question bank stored under `alp-v0.3-editor-bank`.

## Capabilities

- schema and duplicate-ID diagnostics
- active, draft, archived, subject, and chapter counts
- standalone canonical JSON export
- validated replacement from a local JSON file
- automatic snapshot before replacement or deletion
- restoration of the most recent automatic snapshot
- typed `DELETE` confirmation before removing the bank

## Safety

A replacement candidate is validated before LocalStorage changes. Invalid banks are rejected. Replacement and deletion create `alp-local-bank-snapshot-v1` when a current bank exists. Removing the bank does not remove learning records; the bundled sample becomes the fallback source.

The manager does not call GitHub, cloud storage, deployment APIs, or any network write endpoint. For full PC migration, use the Local Edition schema-v2 backup from `platform.html#settings`, because a standalone bank export does not contain learning records or exam history.
