# Question Editor Specification

## 목표

코드를 직접 수정하지 않고 ALP 표준 문제를 생성·수정·삭제하고, 검증된 JSON 파일로 내보낼 수 있는 관리자 도구를 제공한다.

## 사용자 흐름

1. 저장소의 `data/questions.json`을 로드한다.
2. 문제를 선택하거나 새 문제를 만든다.
3. 메타데이터와 한국어·영어 콘텐츠를 입력한다.
4. 실시간 미리보기로 내용을 확인한다.
5. 문제를 브라우저 편집본에 저장한다.
6. 전체 문제은행 검증 후 JSON으로 내보낸다.
7. 내보낸 파일을 GitHub의 `data/questions.json`에 반영한다.

## 필수 기능

- Create, Read, Update, Delete
- Duplicate
- KO/EN content editing
- Four-choice single-answer editing
- Subject/chapter relationship validation
- Duplicate ID detection
- Automatic local draft
- Import/export validation
- iPad responsive layout

## 데이터 규칙

- `id`는 유일해야 한다.
- `id`에는 영문, 숫자, `.`, `_`, `-`만 사용한다.
- 난이도는 1~5 정수다.
- 정답 인덱스는 0~3이다.
- 한국어와 영어에 각각 문제, 선택지 4개, 해설이 있어야 한다.
- 챕터는 선택한 과목에 속해야 한다.

## 저장 정책

브라우저는 GitHub 파일을 직접 변경하지 않는다.

- 저장 버튼: 브라우저 문제은행(LocalStorage)에 반영
- 자동 임시저장: 작성 중 폼만 별도 LocalStorage에 보관
- JSON 내보내기: 전체 검증 성공 시 파일 생성
- GitHub 반영: 사용자가 내보낸 파일을 저장소에 커밋

## Acceptance Criteria

- 새 문제를 작성하고 저장할 수 있다.
- 기존 문제를 수정·삭제·복제할 수 있다.
- 새로고침 후 저장된 편집본이 유지된다.
- 저장하지 않은 작성 내용이 자동 복원된다.
- 중복 ID가 저장되지 않는다.
- 오류가 있는 문제은행은 내보낼 수 없다.
- 잘못된 JSON은 가져올 수 없다.
- 사용자 입력 HTML이 미리보기에서 실행되지 않는다.
