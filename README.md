# Aviation Learning Platform v0.4

ALP v0.4는 v0.1 CBT 기능을 유지하면서 대규모 문제은행을 위한 데이터 엔진을 추가한 실행본입니다.

## v0.4 핵심 변경사항

- 문제은행 메타데이터, 과목, 챕터, 문제를 분리한 표준 JSON 구조
- 문제 ID, 문제은행, 출처 기관, 학습목표, 난이도, 상태, 태그, 개정이력 지원
- 영어/한국어 질문·선택지·해설 통합 구조
- 과목, 챕터, 난이도, 태그, 검색어 복합 필터
- JSON 로딩 시 문제 데이터 자동 검증
- 중복 ID, 잘못된 과목/챕터, 답안 범위, 번역 누락 등의 오류 문제 자동 제외
- JSON Schema 초안 포함
- 기존 오답, 즐겨찾기, 이어풀기, 통계, 인쇄, 백업/복원, PWA 기능 유지

## 실행 방법

HTML 파일을 직접 열면 브라우저 보안 정책 때문에 JSON 로딩과 PWA가 동작하지 않을 수 있습니다.
압축을 푼 폴더에서 로컬 웹 서버를 실행하세요.

```bash
python -m http.server 8000
```

그 다음 브라우저에서 아래 주소를 엽니다.

```text
http://localhost:8000
```

## 폴더 구조

```text
aviation-learning-platform-v0.4/
├── index.html
├── manifest.json
├── sw.js
├── README.md
├── css/
│   └── styles.css
├── js/
│   ├── app.js
│   └── question-engine.js
├── data/
│   ├── questions.json
│   └── question-schema.json
└── icons/
    ├── icon-192.png
    └── icon-512.png
```

## 문제 데이터 핵심 구조

```json
{
  "id": "ATPL-MET-0001",
  "bank": "ATPL",
  "authority": "ALP-SAMPLE",
  "subjectId": "MET",
  "chapterId": "MET-CLOUDS",
  "learningObjective": "MET.2.4",
  "difficulty": 2,
  "type": "single-choice",
  "status": "active",
  "content": {
    "en": {
      "question": "English question",
      "choices": ["A", "B", "C", "D"],
      "explanation": "English explanation"
    },
    "ko": {
      "question": "한국어 문제",
      "choices": ["A", "B", "C", "D"],
      "explanation": "한국어 해설"
    }
  },
  "answer": { "correctChoice": 0 },
  "tags": ["tag-1", "tag-2"],
  "revision": { "version": 1, "updatedAt": "2026-07-21" }
}
```

`correctChoice`는 0부터 시작합니다. A=0, B=1, C=2, D=3입니다.

## 데이터 검증

`js/question-engine.js`가 앱 실행 시 다음 항목을 검사합니다.

- ID 존재 여부 및 중복
- subjectId와 chapterId 유효성
- 난이도 1~5 범위
- 지원 문제 유형과 상태
- 영어/한국어 질문, 선택지, 해설
- 정답 번호가 선택지 범위 안에 있는지 여부

검증에 실패한 문제는 학습 목록에서 제외되며 상세 내용은 브라우저 개발자 콘솔에 표시됩니다.

## Mock Exam

Mock Exam mode in v0.4 provides a timed exam workflow for ATPL question practice. It uses a dedicated active-session storage key (`alp-v0.4-active-mock-exam`) so in-progress attempts are not mixed with completed results. Completed submissions are stored separately in `alp-v0.4-mock-exam-history`, newest first, with a maximum of 50 sessions.

Each completed result preserves the exam start time, submission time, elapsed time, settings, score, percentage, answers, flags, and wrong question IDs. Submitting an exam clears the active session so a browser `beforeunload` event cannot restore a completed attempt as if it were still active.

The default pass threshold is centralized as 70% and copied into each exam session setting as `passPercent`. Result calculations and any result UI should read the session setting instead of hard-coding a separate threshold. Unanswered questions are scored as wrong; flagged questions are review markers and do not affect scoring.

See `docs/specs/mock-exam.md` for the full behavior specification and `tests/v0.4-mock-exam-checklist.md` for manual QA.

## 다음 버전

향후 버전에서는 관리자용 문제 편집기를 추가할 예정입니다.

- 문제 생성·수정·삭제
- JSON 가져오기·내보내기
- 실시간 검증
- 문제 미리보기
- 대량 입력 기반 구조
