# Aviation Learning Platform — Local Edition

Aviation Learning Platform(ALP)은 개인이 PC에서 문제은행을 가져오고 학습계획·학습·플래시카드·시험·오답·통계·백업을 사용하는 브라우저 기반 CBT 플랫폼입니다.

현재 Local Edition의 운영 범위는 다음과 같습니다.

- 사용자 1명
- Windows PC 우선
- 서버 계정·클라우드 동기화 없음
- 브라우저 LocalStorage에 문제은행과 학습기록 저장
- JSON·PDF 기반 문제 가져오기와 검수
- 주간 학습계획, 적응형 다음 계획, 계획 이력, 학습, 플래시카드, 모의시험, 오답, 즐겨찾기, 이어풀기, 통계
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

## PC 준비 상태 점검

플랫폼의 `설정 → 개인 문제은행 관리 → PC 준비 상태 점검`에서 현재 Windows 작업공간을 검사합니다.

점검 대상:

- 고정 주소와 ALP 로컬 서버
- 브라우저 저장소 읽기·쓰기
- frozen v1 개인 문제은행 계약
- 현재 작업공간 전체 백업 생성·재검증
- 저장공간과 파일 입출력 API
- Service Worker와 필수 오프라인 캐시
- Windows 수동 확인 3개

점검 결과는 `alp-pc-acceptance-YYYY-MM-DD.json` 승인 보고서로 내보낼 수 있습니다.

자세한 안내: [`docs/V1_LOCAL_EDITION_FREEZE_CHECKLIST.md`](docs/V1_LOCAL_EDITION_FREEZE_CHECKLIST.md)

## 일상 학습 화면

Local Edition은 기본적으로 학습자 모드로 시작합니다. 대시보드, 문제은행, 복습, 통계, 설정, 개인 문제은행 관리만 표시하며 PDF 변환과 제작·검수·릴리스 도구는 숨깁니다.

제작 도구가 필요할 때는 다음 위치에서 켭니다.

```text
설정 → 개인 문제은행 관리 → 제작·검수 도구 표시
```

이 설정은 화면 메뉴만 바꾸며 문제은행, 오답, 즐겨찾기, 시험 이력과 백업 데이터에는 영향을 주지 않습니다. 전체 백업은 이 표시 상태도 함께 보존합니다.

자세한 안내: [`docs/LOCAL_EDITION_DAILY_USE_MODE.md`](docs/LOCAL_EDITION_DAILY_USE_MODE.md)

## 주간 학습계획

`study-plan.html`은 현재 학습기록을 분석해 5~14일의 날짜별 실행 목록을 생성합니다.

- 간격 반복 복습 예정 문제
- 오답과 플래그가 누적된 취약 문제
- 아직 풀지 않은 새 문제
- 최근 `다시 / 어려움`으로 평가한 플래시카드
- 마지막 날 모의시험 옵션
- 작업별 바로가기와 완료 체크

계획은 별도 저장소가 아니라 기존 `alp.platform.settings.v1.weeklyStudyPlan`에 저장되어 전체 백업·복원에 포함됩니다. 문제은행이 교체되면 데이터셋 ID가 다른 기존 계획은 자동으로 열지 않습니다.

자세한 안내: [`docs/WEEKLY_STUDY_PLAN.md`](docs/WEEKLY_STUDY_PLAN.md)

## 적응형 다음 계획

`study-plan.html`은 현재 계획의 실행률·정답률·활동일·미실행 단원을 분석해 다음 계획을 자동 조정합니다.

- 실행률이 낮으면 하루 목표를 5문제 단위로 낮추고 기간 연장
- 정답률이 낮으면 오답·취약 단원을 우선 배치
- 실행률과 정답률이 모두 높을 때만 하루 목표를 5문제 상향
- 시작 전이거나 근거가 없으면 기존 설정 유지
- 최대 3개 취약 단원을 다음 계획의 우선 단원으로 저장
- 이전 계획 ID, 적용 전략, 변경 전후 설정을 계획 안에 보존

추천 근거를 확인한 뒤 `추천 설정으로 다음 계획 생성`을 누르면 기존 `weeklyStudyPlan` 위치에 새 계획이 저장됩니다. 새 LocalStorage 키나 백업 스키마는 추가하지 않습니다.

자세한 안내: [`docs/ADAPTIVE_WEEKLY_PLAN.md`](docs/ADAPTIVE_WEEKLY_PLAN.md)

## 주간계획 이력

새 일반 계획 또는 적응형 계획을 생성하거나 현재 계획을 초기화하면 직전 계획의 결과가 자동으로 이력에 보관됩니다.

- 현재 계획과 최근 보관 계획의 실행률·정답률·완료율 비교
- 직전 계획 대비 성과 개선·유지·하락 표시
- 평균 실행률과 평균 정답률
- 여러 계획에 반복 등장한 취약 단원
- 같은 시작일로 다시 생성한 계획도 별도 스냅샷으로 유지
- 현재 활성 문제은행과 같은 데이터셋의 이력만 표시
- 최대 24개 계획 결과 보관

이력은 새 저장소가 아니라 기존 `alp.platform.settings.v1.weeklyStudyPlanHistory`에 저장됩니다. 전체 문항 목록 대신 결과 요약만 보관해 장기간 사용 시 저장 용량을 제한합니다.

자세한 안내: [`docs/WEEKLY_PLAN_HISTORY.md`](docs/WEEKLY_PLAN_HISTORY.md)

## 주간 계획 결과 분석

플랫폼의 `통계` 화면은 저장된 주간 계획과 실제 학습기록을 비교합니다.

- 수동 완료 체크와 실제 실행 근거 분리
- 계획 작업 수와 목표 항목 수
- 실제 실행률과 남은 학습량
- 문제 정답·플래시카드 `알겠음`을 결합한 성과 성공률
- 날짜별 계획 대비 실행량과 목표 달성일
- 기한이 지난 미실행 작업
- 단원별 계획 문항, 실제 풀이, 정답률과 보완 링크
- 현재 문제은행과 다른 데이터셋 계획 자동 차단

현재 계획 분석은 따로 저장하지 않습니다. 기존 주간 계획, `alp-learning-records-v1`, 통합 시험·플래시카드 세션을 읽어 매번 다시 계산합니다. 새 계획으로 교체할 때만 비교용 결과 스냅샷이 계획 이력에 저장됩니다.

자세한 안내: [`docs/STUDY_PLAN_ANALYTICS.md`](docs/STUDY_PLAN_ANALYTICS.md)

## 플래시카드 학습

`flashcards.html`은 현재 활성 문제은행을 카드 형식으로 복습합니다.

- 취약·미학습 우선, 오답, 즐겨찾기, 미학습, 전체 무작위 구성
- 과목·챕터·카드 수·표시 언어 선택
- 정답과 해설 공개 후 `다시 / 어려움 / 알겠음` 자기평가
- 브라우저를 닫아도 현재 카드 위치 이어보기
- 이전 자기평가를 다음 취약 카드 우선순위에 반영
- 기존 객관식 정답률을 변경하지 않고 플랫폼 세션 이력에만 기록

플랫폼 홈의 `플래시카드` 또는 `플래시카드 이어보기` 링크에서 시작합니다.

자세한 안내: [`docs/FLASHCARDS.md`](docs/FLASHCARDS.md)

## 플래시카드 분석

플랫폼의 `통계` 화면은 완료된 플래시카드 세션을 분석해 어려운 카드와 개선 추세를 표시합니다.

- 14일·28일·60일·90일 평가 추세
- 완료 세션, 평가 카드, 회상 성공률
- 최신 평가가 `다시 / 어려움`인 카드 우선순위
- 과거 취약 상태에서 `알겠음`으로 바뀐 개선 카드
- 단원별 어려움 비율과 바로 학습 링크
- 현재 활성 문제은행과 다른 데이터셋 기록 자동 제외

분석 결과는 별도로 저장하지 않고 기존 `alp.platform.state.v2.sessions`에서 다시 계산합니다. 따라서 플래시카드 세션을 포함한 전체 백업을 복원하면 같은 결과가 재생성됩니다.

자세한 안내: [`docs/FLASHCARD_ANALYTICS.md`](docs/FLASHCARD_ANALYTICS.md)

## 주요 화면

- `platform.html` — Local Edition 홈, 문제은행, 복습, 통계, 설정
- `pc-readiness.html` — Windows PC 준비 상태와 v1.0 승인 보고서
- `study-plan.html` — 주간 학습량 자동 배분, 적응형 다음 계획과 완료 관리
- `index.html` — 객관식 학습
- `flashcards.html` — 능동 회상 플래시카드 학습과 이어보기
- `exam.html` — 모의시험
- `local-bank-manager.html` — 현재 문제은행 진단·내보내기·교체·삭제·복원
- `pdf-import.html` — 문제 가져오기; 제작·검수 도구 표시를 켰을 때 메뉴에 노출
- `advanced-tools.html` — 고급 제작·검수 도구; 제작·검수 도구 표시를 켰을 때 메뉴에 노출

## 데이터 보관

문제은행과 학습기록은 브라우저 프로필과 주소에 연결됩니다. 일상 사용에서는 항상 실행기가 여는 `127.0.0.1:4173` 주소를 사용하세요.

- 문제은행 JSON만 저장: `내 문제은행 관리`
- 문제은행과 모든 학습기록 저장: `설정 → 백업 파일 내보내기`
- PC 승인 증거 저장: `PC 준비 상태 점검 → 승인 보고서 내보내기`

플래시카드 진행 위치와 완료 이력은 기존 `alp.platform.state.v2`의 `resume`와 `sessions`에 포함됩니다. 주간 계획, 적응형 생성 메타데이터와 최대 24개의 계획 결과 이력은 기존 `alp.platform.settings.v1`에 포함됩니다. 따라서 모두 Local Edition 전체 백업과 복원에 함께 포함됩니다.

브라우저 데이터 삭제나 PC 교체 전에는 전체 백업 파일을 보관해야 합니다.

## 개발 검증

```bash
npm test
npm run check
npm run check:release
node scripts/start-alp-local.mjs --check
node scripts/rehearse-local-edition-ui-mode.mjs
node scripts/rehearse-local-edition-pc-readiness.mjs
```

표준 CI는 다음 순서로 실행됩니다.

1. 구문·데이터·문서·단위 테스트
2. 실제 Chrome Local Edition 리허설
3. 학습자 모드와 제작 도구 모드 전환 리허설
4. 4173 포트의 실제 ALP 서버 PC 준비 상태 리허설
5. 엄격한 Release Readiness 검사

## 범위 문서

- [`docs/LOCAL_EDITION_SCOPE.md`](docs/LOCAL_EDITION_SCOPE.md)
- [`docs/LOCAL_EDITION_DAILY_USE_MODE.md`](docs/LOCAL_EDITION_DAILY_USE_MODE.md)
- [`docs/LOCAL_DATASET_SCALE_CONTRACT.md`](docs/LOCAL_DATASET_SCALE_CONTRACT.md)
- [`docs/LOCAL_EDITION_BROWSER_REHEARSAL.md`](docs/LOCAL_EDITION_BROWSER_REHEARSAL.md)
- [`docs/PC_LOCAL_LAUNCHER.md`](docs/PC_LOCAL_LAUNCHER.md)
- [`docs/V1_LOCAL_EDITION_FREEZE_CHECKLIST.md`](docs/V1_LOCAL_EDITION_FREEZE_CHECKLIST.md)
- [`docs/FLASHCARDS.md`](docs/FLASHCARDS.md)
- [`docs/FLASHCARD_ANALYTICS.md`](docs/FLASHCARD_ANALYTICS.md)
- [`docs/WEEKLY_STUDY_PLAN.md`](docs/WEEKLY_STUDY_PLAN.md)
- [`docs/STUDY_PLAN_ANALYTICS.md`](docs/STUDY_PLAN_ANALYTICS.md)
- [`docs/ADAPTIVE_WEEKLY_PLAN.md`](docs/ADAPTIVE_WEEKLY_PLAN.md)
- [`docs/WEEKLY_PLAN_HISTORY.md`](docs/WEEKLY_PLAN_HISTORY.md)
