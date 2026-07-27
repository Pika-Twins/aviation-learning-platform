# ALP Dataset Contract

## Dataset document

Each dataset contains metadata and a `questions` array.

```json
{
  "schemaVersion": "1.0.0",
  "dataset": {
    "id": "dataset-id",
    "title": {"en": "Title", "ko": "제목"},
    "status": "draft"
  },
  "questions": []
}
```

## Required question fields

- `id`, `bank`, `subjectId`, `chapterId`
- `learningObjective`, `difficulty`, `type`, `status`
- `content.en` and `content.ko`
- `answer.correctChoice`
- `source`
- `pedagogy.conceptId`
- `terminology`
- `review`
- `revision`

## Bilingual content

Each language object contains `question`, `choices`, and `explanation`. Choice order must match across languages and `correctChoice` is zero-based.

## Source evidence

Golden questions require publisher, edition, original page, reference, original question number, and translation status. Pending media extraction blocks review.

## Media

Question media references stable `assetId` values registered in `data/media-assets.json`. Ready assets require a delivery path and bilingual alternative text.

## Lifecycle

`draft → in-review → approved → published`

Repository JSON is authoritative. Browser drafts are temporary working copies and must be exported, reviewed, and committed.
