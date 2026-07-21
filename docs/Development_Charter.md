# ALP Development Charter

## 1. 목적

Aviation Learning Platform(ALP)은 ATPL, FAA, ICAO, EPTA 및 항공사 문제은행을 지원하는 다국어·오프라인 우선 CBT 플랫폼이다.

## 2. 핵심 원칙

1. 문제 데이터와 사용자 인터페이스를 분리한다.
2. 학습 기록은 데이터 버전과 독립적으로 보존한다.
3. 모든 기능은 iPad와 데스크톱에서 사용할 수 있어야 한다.
4. 문제 데이터는 검증을 통과해야 배포할 수 있다.
5. 안정 버전은 `main`, 개발 작업은 기능 브랜치에서 관리한다.
6. 개인 학습용 소스와 라이선스가 불명확한 문제는 공개 저장소에 배포하지 않는다.

## 3. 기술 스택

- HTML5
- CSS3
- Vanilla JavaScript (ES Modules)
- JSON question bank
- LocalStorage / 향후 IndexedDB
- PWA (Manifest + Service Worker)

프레임워크 도입은 현재 구조로 유지보수가 어려워지는 시점에 별도 Issue에서 결정한다.

## 4. Git 규칙

### 브랜치

- `main`: 배포 가능한 안정 버전
- `feature/<name>`: 기능 개발
- `fix/<name>`: 버그 수정
- `docs/<name>`: 문서 작업

### 커밋

- `feat: ...`
- `fix: ...`
- `docs: ...`
- `refactor: ...`
- `test: ...`
- `chore: ...`

### 버전

Semantic Versioning을 사용한다.

- `0.x.0`: 정식 1.0 이전 기능 추가
- `0.x.y`: 버그 수정 및 소규모 개선
- `1.0.0`: 첫 안정 공개 버전

## 5. 개발 절차

Issue → Specification → Feature Branch → Implementation → Test → Pull Request → Merge → Release

## 6. 완료 조건

기능은 다음 조건을 모두 만족해야 완료로 본다.

- Acceptance Criteria 충족
- JavaScript 구문 오류 없음
- 기존 학습 기능 회귀 없음
- iPad 레이아웃 확인
- 데이터 가져오기·내보내기 확인
- README 및 CHANGELOG 갱신
