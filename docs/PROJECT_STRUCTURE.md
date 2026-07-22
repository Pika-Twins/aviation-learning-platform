# Aviation Learning Platform — Project Structure

## Runtime entry points

- `index.html`: 일반 학습
- `exam.html`: 모의시험
- `adaptive.html`: 맞춤 학습
- `dashboard.html`: 학습 분석
- `glossary.html`: 항공 용어
- `media.html`: Figure·Table·Chart 브라우저

## Content Studio

- `admin.html`: 문제 편집기
- `bank.html`: 문제은행 관리
- `import.html`: Import Preview와 스테이징
- `review.html`: 검수·승인 워크플로
- `validation.html`: 콘텐츠 품질 검사
- `figure-editor.html`: 미디어 메타데이터 편집
- `qa-dashboard.html`: 최종 QA
- `rc-status.html`: RC 진단
- `developer.html`: 런타임 개발자 진단

## JavaScript layers

- `*-engine.js`: DOM에 의존하지 않는 규칙·계산·검증
- 화면별 `.js`: 데이터 로딩, 이벤트 바인딩, 렌더링
- `platform-shell.js`: 공통 테마·설정 셸
- `accessibility-shell.js`: Focus·Skip Link·오류 복구
- `ux-shell.js`: Toast·Confirm·Loading
- `platform-state-shell.js`: Offline·Empty State

## Data

- `data/questions.json`: 기본 문제은행
- `data/question-schema.json`: 문제 데이터 명세
- `data/media-assets.json`: 미디어 자산
- `data/concepts/`: 개념 데이터
- `data/golden/`: 검수 기준 Golden Dataset
- `data/terminology*.json`: 항공 용어

## Quality and release

- `tests/`: Node 단위 테스트
- `scripts/validate-project.mjs`: 프로젝트 무결성 검사
- `.github/workflows/validate.yml`: 개발 CI
- `.github/workflows/release-gate.yml`: 정식 릴리스 strict gate
- `docs/RELEASE_CHECKLIST.md`: 출시 체크리스트
