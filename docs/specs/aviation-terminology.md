# ALP Aviation Terminology Model

## Purpose

ALP stores an abbreviation, its English expansion, the source Korean translation, and ALP's reviewed Korean recommendation as separate fields. This prevents a questionable source translation from silently becoming the platform standard and keeps English visible for learners.

## Required fields

- `id`: stable ALP terminology identifier
- `abbreviation`: official abbreviation when one exists
- `english`: official or commonly accepted English term
- `korean.recommended`: ALP recommended Korean learning term
- `korean.sourceTranslation`: wording preserved from the supplied source
- `definition.en` / `definition.ko`: concise educational definitions
- `category`: grouping used by glossary filters
- `references`: source traceability
- `review.status`: `draft`, `reviewed`, or `verified`

## Review policy

1. Preserve the supplied English term and source Korean translation.
2. Do not overwrite the source translation when ALP recommends different wording.
3. Prefer terminology that remains understandable when learners later read FAA or ICAO material in English.
4. Mark institution-specific differences in `review.note` or `korean.alternatives`.
5. A term may become `verified` only after checking an authoritative primary source relevant to its jurisdiction.

## Question linking

Questions may include a `terminology` array containing stable term IDs.

```json
{
  "id": "FAA-ATP-SU6-001",
  "terminology": ["FL", "MSL", "AGL"]
}
```

The learner UI can use these IDs for glossary popovers, related-term navigation, and terminology-focused review.
