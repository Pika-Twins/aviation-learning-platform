# Aviation Learning Platform — Local Edition

Aviation Learning Platform(ALP)은 **사용자가 보유한 PDF 문제은행을 CBT 문제은행으로 바꾸어 학습하는 Windows용 개인 프로그램**입니다.

## v1.0 핵심 흐름

```text
PDF 선택
→ 문제은행 제목 입력
→ PDF 텍스트 자동 추출
→ 문제·보기·정답·해설 자동 분리
→ 간단한 검수
→ 내 문제은행으로 저장
→ 일반 학습 또는 모의시험
```

문제은행 종류를 미리 ATPL, FAA, ICAO, 항공사 등으로 정의하지 않습니다. 사용자가 입력한 제목이 문제은행 이름이 됩니다.

### 언어 처리

- **한글 PDF:** 한글 CBT로 저장하고 학습 화면의 영문 전환을 숨깁니다.
- **영문 PDF:** 영어 원문과 한글 번역을 함께 검수한 뒤 이중언어 문제은행으로 저장합니다.
- 영문 자동 번역은 브라우저 내장 번역 기능이 지원되는 경우에만 로컬에서 시도합니다. 지원되지 않으면 검수 화면의 한글 칸을 직접 수정합니다.
- 스캔 PDF처럼 텍스트 레이어가 없는 파일은 기존 OCR 화면으로 연결합니다.

## Windows에서 실행

Node.js 22 이상을 설치한 뒤 압축을 푼 폴더에서 다음 파일을 더블클릭합니다.

```text
ALP-Local-Start.cmd
```

기본 브라우저가 다음 주소로 열립니다.

```text
http://127.0.0.1:4173/platform.html
```

검은 실행기 창을 닫으면 ALP 로컬 서버가 종료됩니다. 이미 실행 중일 때 다시 열면 기존 서버를 재사용합니다.

자세한 안내: [`docs/PC_LOCAL_LAUNCHER.md`](docs/PC_LOCAL_LAUNCHER.md)

## 사용 방법

1. 플랫폼 홈에서 `PDF 문제은행 만들기`를 누릅니다.
2. 문제은행 제목을 입력하고 PDF를 선택합니다.
3. `PDF 자동 변환`을 누릅니다.
4. 자동으로 분리된 문제, 보기, 정답, 해설을 확인합니다.
5. 영문 PDF는 한글 번역도 확인합니다.
6. `내 문제은행으로 저장`을 누릅니다.
7. `학습` 또는 `모의시험`을 시작합니다.

## v1.0 기본 기능

- PDF 텍스트 자동 추출
- 한글·영문 문항 패턴 분석
- 스캔 PDF OCR 연결
- 문제별 간단 검수와 수정
- 한글 전용 또는 영문·한글 문제은행
- 일반 학습
- 모의시험
- 문제·선택지 순서 구성
- 정답 확인과 해설
- 오답 자동 저장
- 오답만 다시 풀기
- 즐겨찾기
- 이어풀기
- 문제 검색
- 정답률과 최근 학습기록
- 문제은행 JSON 내보내기
- 문제은행과 전체 학습기록 백업·복원
- iPad 크기 반응형 화면
- PWA·오프라인 자산

## 단순화 원칙

정상 사용 화면은 다음 항목만 중심으로 구성합니다.

- PDF 문제은행 만들기
- 내 문제은행
- 학습
- 모의시험
- 오답·즐겨찾기
- 학습기록
- 백업·복원

기존 플래시카드와 주간 학습계획 파일은 과거 백업·개발 호환성을 위해 저장소에 남아 있지만, v1.0 기본 화면과 정상 학습 경로에서는 노출하지 않습니다.

## 데이터 보관

모든 PDF 처리와 문제은행 저장은 현재 PC의 브라우저에서 수행합니다.

- 서버 계정 없음
- 중앙 데이터베이스 없음
- 클라우드 동기화 없음
- 업로드한 PDF를 외부 서버로 전송하지 않음
- 문제은행과 학습기록은 `127.0.0.1:4173` 브라우저 저장소에 보관

브라우저 데이터 삭제나 PC 교체 전에는 반드시 전체 백업 JSON을 보관해야 합니다.

- 문제은행 JSON만 저장: `내 문제은행 관리`
- 문제은행과 모든 학습기록 저장: `설정 → 백업 파일 내보내기`
- 준비 상태 확인: `PC 준비 상태 점검`

## 주요 화면

- `platform.html` — Local Edition 홈
- `pdf-import.html` — PDF 자동 추출·검수·CBT 저장
- `index.html` — 일반 학습, 오답, 즐겨찾기, 이어풀기
- `exam.html` — 모의시험
- `local-bank-manager.html` — 문제은행 내보내기·교체·삭제·복원
- `pc-readiness.html` — Windows 실행 및 저장 상태 확인
- `advanced-tools.html` — 고급 제작·정밀 검수 도구

## 현재 릴리스 경계

현재 버전은 `0.42.0-rc.2`입니다. 다음 실제 확인을 마치면 `1.0.0`으로 확정합니다.

1. 실제 Windows PC에서 실행기 확인
2. 종료·재실행 후 데이터 유지 확인
3. 전체 백업 파일 보관
4. 첫 실제 PDF 문제은행 변환
5. 실제 문제은행으로 학습 → 시험 → 백업 → 복원 완료

자세한 동결 기준: [`docs/V1_LOCAL_EDITION_FREEZE_CHECKLIST.md`](docs/V1_LOCAL_EDITION_FREEZE_CHECKLIST.md)

## 개발 검증

```bash
npm test
npm run check
npm run check:release
node scripts/start-alp-local.mjs --check
```

주요 설계 문서:

- [`docs/SIMPLE_PDF_TO_CBT.md`](docs/SIMPLE_PDF_TO_CBT.md)
- [`docs/V1_DATA_CONTRACT.md`](docs/V1_DATA_CONTRACT.md)
- [`docs/LOCAL_EDITION_SCOPE.md`](docs/LOCAL_EDITION_SCOPE.md)
- [`docs/PC_LOCAL_LAUNCHER.md`](docs/PC_LOCAL_LAUNCHER.md)
- [`docs/V1_LOCAL_EDITION_FREEZE_CHECKLIST.md`](docs/V1_LOCAL_EDITION_FREEZE_CHECKLIST.md)
