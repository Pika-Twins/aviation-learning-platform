# ALP 1.0.0-rc.4-r31 checkpoint

This checkpoint continues from the exact `r30-sehwa-law-patch` release state. It is **not** a merge-ready representation of the older/stale `main` branch.

## Sehwa Aviation Law Batch 3

- Scope: `SEHWA-AVIATION-LAW-2025-18`, source IDs Q0181-Q0231 (51 items)
- 29 Review → Scored
- 22 remain Review under the conservative current-law policy
- Sehwa after r31: 147 Scored / 424 Review
- Whole ALP after r31: 49 banks / 9,234 stable question IDs / 7,712 Scored / 1,522 Review

Key current-law normalizations include the current one-half flight-time credit for a non-PIC pilot aboard a one-pilot aircraft, the 200-hour type-addition partial practical-test exemption threshold (training flight time excluded), and current Class 1/2/3 medical-certificate validity rules. Legacy Q216/Q217 remain Review because current Rule 89 uses a 180-day designated type-course practical-test exemption window, while the printed choices do not contain 180 days.

## Migration / compatibility

- Seed catalog: 48 → 49
- Only `SEHWA-AVIATION-LAW-2025-18` refreshes for the r30→r31 migration
- IndexedDB remains `alp-bookshelf-v1`, schema version 1
- Stable question IDs and user selections are preserved
- Newly scored saved answers are reconciled without clearing favorites, resume state, or submitted exam history
- Portable backup format remains compatible

## Windows packaging

The standard Windows build retains the PCA compatibility manifest (`asInvoker`, Windows supportedOS, PerMonitorV2, longPathAware), fixed origin `http://127.0.0.1:41731`, and the lifecycle/handoff/close shutdown contract. Windows and iPad payloads contain 894 byte-identical web files.

## Final artifact SHA-256

- Windows EXE: `bd723730fb8c8c1258c2315e250b65be5cef7d6b1c74aed2927150e2c6c3db0c`
- iPad ZIP: `c657c316d704c76b59aa290cb4a03ed2afe1507bd5924c284ab42f03814f7b38`
- Quality report: `e612cff45d10dedd451b085b86637a6f08dd9ee25c621d361f13bd6d776c2c3e`
- Audit JSON: `52fe5a865db6ef36d6423416c0c0c5811df84ad4d4794b4d0a7ff0bfccdb6348`
- Audit CSV: `98eb1e8b00df21e3f09a233dcc0292273672a55a75115f0fee332a643c6e22d3`
- Frozen web tree: `9088476da06dbc453775933f329bf17ff557bc80cea1af6f2f72eea5ca69e0ff`

Use this branch as a release checkpoint only. Do not merge it into stale `main` as though `main` already contains the complete packaged r31 source history.
