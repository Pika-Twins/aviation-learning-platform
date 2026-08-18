# ALP 1.0.0-rc.4-r22 — T'way 2023 content checkpoint

This branch records the packaged r22 content pass built from the verified `1.0.0-rc.4-r21` payload. The repository `main` branch remains older than the packaged release train, so this checkpoint intentionally does not merge the full application payload onto stale `main`.

## Scope

- Bank: `TWAY-PILOT-RECALL-2023`
- Questions: 55
- Audited/corrected: 19
- Answer-key changes: 0
- Scored-state changes: 0
- Stable library: 49 banks / 9,234 question IDs
- Library totals: 7,235 Scored / 1,999 Review
- IndexedDB: `alp-bookshelf-v1`, schema 1 unchanged
- Seed catalog: 39 → 40
- Seed refresh scope: T'way 2023 only
- Saved-answer reconciliation: not required

## r22 policy

Raw 2023 recall memory is retained separately when it conflicts with or incompletely describes current standards. Current learning text is not allowed to silently present a historical recall value as current official truth.

Notable examples include the historical 12-hour alcohol memory, MEL Category A=1 day memory, visual-approach “airport and traffic both required” memory, the `TAF P2000/M0050` label, and the fly-over waypoint S-turn memory. These remain source/history metadata while the learner-facing wording is scoped to current Korean or FAA material as appropriate.

## Important corrections

- Q027: `CLEARANCE VOID IF NOT OFF BY` now distinguishes expiration of IFR departure authority under the release from cancellation of the underlying IFR flight plan/departure clearance.
- Q043: `P2000/M0050` is correctly presented in METAR/SPECI RVR-group context rather than TAF context.
- Q018/Q031/Q039/Q044: historical recall values remain recorded separately from current learning guidance.
- FAA-specific items explicitly state their jurisdiction instead of appearing to be universal ICAO/Korean rules.

## Release integrity

- Question IDs added/removed/remapped: 0 / 0 / 0
- Answer-index errors: 0
- Changed seed bank: `data/tway/questions-2023.json` only
- Windows/iPad web parity: 867/867 files byte-identical
- JavaScript syntax: 70 files PASS
- JSON parse: 98 files PASS
- Windows launcher unit + HTTP lifecycle/handoff tests: PASS
- iPad ZIP integrity: PASS
- Actual Windows GUI smoke test: `PENDING_USER_TEST`

## Artifact SHA-256

- Windows: `424fda7d661d961b34e019020934f9a4318ed667d8b88d5fae1c230bf7a2a333`
- iPad ZIP: `8c30f1a685a2cfd3a5de1988e586ec0b672598a6fdc688ea8b14ae0e963d2dd1`
- Quality report: `c25d7499b3ebb5af395d7ce4a0de93670d9f9dcfc8d66520c1e8d8e9a5e7cb44`
- T'way 2023 source audit: `9cac17233c6f62e65dac9350dada86d538a8d1c034fd94bebda43a54821675d4`

See `tway-2023-r22-checkpoint.json` for the machine-readable checkpoint.
