# ALP Data Specification

## Question bank root

```json
{
  "schemaVersion": "1.0.0",
  "dataset": {},
  "subjects": [],
  "chapters": [],
  "questions": []
}
```

## Question

Required operational fields:

- `id`: 영문·숫자·점·밑줄·하이픈으로 구성된 고유 ID
- `bank`: FAA, ATPL, ICAO, EPTA, AIRLINE 등
- `subjectId`: `subjects[].id` 참조
- `chapterId`: 같은 과목에 속한 `chapters[].id` 참조
- `learningObjective`: 학습 목표
- `difficulty`: 1–5
- `status`: `active`, `draft`, `retired`
- `content.ko` / `content.en`: 질문, 보기, 해설
- `answer.correctChoice`: 0부터 시작하는 보기 인덱스
- `tags`: 검색·분류 태그
- `source`: 출처와 검수 정보
- `revision`: 버전과 갱신일

At least one language must contain a complete question, explanation, and 3–4 choices during staging. Publication quality requires both languages and four choices unless the content type explicitly defines another format.

## Media asset

- `id`: 고유 자산 ID
- `type`: `figure`, `table`, `chart`
- `title.ko` / `title.en`
- `source`: publisher, edition, figure, page
- `status`: `draft`, `pending-extraction`, `ready`
- `usage.questionIds`: 관련 문제 ID
- `usage.conceptIds`: 관련 Concept ID
- `delivery.path`: 실제 파일 경로
- `delivery.alt.ko` / `delivery.alt.en`: 접근성 대체텍스트

## Concept

Concept 파일은 상위 개념과 `subconcepts`를 가질 수 있습니다. 각 subconcept는 고유 ID와 관련 문제 ID를 보유합니다. Concept의 `media`는 `data/media-assets.json`의 자산 ID를 참조합니다.

## Referential integrity

Development validation treats references to not-yet-imported staged content as warnings. Strict release validation treats every missing Question, Concept, and Media reference as an error.

## Versioning

- 데이터 구조 변경: `schemaVersion`
- 문제·개념·미디어 수정: `revision.version`
- 데이터셋 갱신: `dataset.updatedAt`
- 기존 ID는 의미가 바뀌더라도 재사용하지 않습니다.
