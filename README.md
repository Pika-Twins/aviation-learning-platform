# Aviation Learning Platform — Local Edition

Aviation Learning Platform(ALP)은 개인이 PC에서 문제은행을 가져오고 학습·시험·오답·통계·백업을 사용하는 브라우저 기반 CBT 플랫폼입니다.

현재 Local Edition의 운영 범위는 다음과 같습니다.

- 사용자 1명
- Windows PC 우선
- 서버 계정·클라우드 동기화 없음
- 브라우저 LocalStorage에 문제은행과 학습기록 저장
- JSON·PDF 기반 문제 가져오기와 검수
- 학습, 모의시험, 오답, 즐겨찾기, 이어풀기, 통계
- 문제은행 관리와 전체 작업공간 백업·복원

## Windows에서 실행

Node.js 22 이상을 설치한 뒤 프로젝트 폴더에서 다음 파일을 더블클릭합니다.

```text
ALP-Local-Start.cmd
```

기본 브라우저가 다음 주소로 열립니다.

```text
http://127.0.0.1:4173/platform.html
```

검은 실행기 창을 닫으면 ALP 로컬 서버가 종료됩니다. 이미 실행 중일 때 파일을 다시 열면 중복 서버를 만들지 않고 기존 ALP 창을 엽니다.

자세한 안내: [`docs/PC_LOCAL_LAUNCHER.md`](docs/PC_LOCAL_LAUNCHER.md)

## 주요 화면

- `platform.html` — Local Edition 홈, 문제은행, 복습, 통계, 설정
- `index.html` — 학습
- `exam.html` — 모의시험
- `pdf-import.html` — 문제 가져오기
- `local-bank-manager.html` — 현재 문제은행 진단·내보내기·교체·삭제·복원
- `advanced-tools.html` — 고급 제작·검수 도구

## 데이터 보관

문제은행과 학습기록은 브라우저 프로필과 주소에 연결됩니다. 일상 사용에서는 항상 실행기가 여는 `127.0.0.1:4173` 주소를 사용하세요.

- 문제은행 JSON만 저장: `내 문제은행 관리`
- 문제은행과 모든 학습기록 저장: `설정 → 백업 파일 내보내기`

브라우저 데이터 삭제나 PC 교체 전에는 전체 백업 파일을 보관해야 합니다.

## 개발 검증

```bash
npm test
npm run check
npm run check:release
node scripts/start-alp-local.mjs --check
```

표준 CI는 다음 순서로 실행됩니다.

1. 구문·데이터·문서·단위 테스트
2. 실제 Chrome Local Edition 리허설
3. 엄격한 Release Readiness 검사

## 범위 문서

- [`docs/LOCAL_EDITION_SCOPE.md`](docs/LOCAL_EDITION_SCOPE.md)
- [`docs/LOCAL_DATASET_SCALE_CONTRACT.md`](docs/LOCAL_DATASET_SCALE_CONTRACT.md)
- [`docs/LOCAL_EDITION_BROWSER_REHEARSAL.md`](docs/LOCAL_EDITION_BROWSER_REHEARSAL.md)
- [`docs/PC_LOCAL_LAUNCHER.md`](docs/PC_LOCAL_LAUNCHER.md)
