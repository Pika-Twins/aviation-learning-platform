# Local Edition 내 문제은행 운영 콘솔

## 목적

`Snapshot Browser`를 PC 중심 Local Edition의 문제은행 운영·복구 화면으로 확장한다. 사용자는 `snapshot.html`에서 현재 브라우저에 저장된 문제은행의 상태를 확인하고, 안전 Snapshot을 만들고, 과거 상태와 비교한 뒤 복원할 수 있다.

## 저장 위치

모든 데이터는 현재 PC 브라우저 LocalStorage에 저장된다.

- 현재 문제은행: `alp-v0.3-editor-bank`
- Local Snapshot: `alp-local-bank-snapshots-v1`
- 문제은행 작업 이력: `alp-local-bank-operations-v1`
- 학습 상태 참조: `alp.platform.state.v2`
- 모의시험 이력 참조: `alp-exam-history-v1`

서버, 계정, 클라우드 동기화 또는 GitHub 쓰기 API는 사용하지 않는다.

## Snapshot

Snapshot은 다음 내용을 포함한다.

- 전체 canonical 문제은행
- Dataset ID와 버전
- 문제·과목·챕터 및 상태별 문제 수
- 생성 시각, 작업자, 이름, 메모, 생성 원인
- 문제은행 fingerprint

fingerprint는 Snapshot 파일의 변경 여부를 감지하는 결정적 drift detector다. 암호학적 서명이나 외부 기관의 진위 보증을 의미하지 않는다.

Local Snapshot은 최대 30개까지 보관된다. 동일한 Snapshot ID는 중복 저장되지 않는다.

## 비교

현재 문제은행과 선택한 Snapshot을 문제 ID 기준으로 비교한다.

- 복원 시 추가될 문제
- 복원 시 제거될 문제
- 내용이 변경될 문제
- 상태가 변경될 문제
- Dataset ID 또는 버전 변경

## 학습기록 영향

복원 전에 오답, 즐겨찾기, Flag, 이어풀기, 학습 세션, 진행 중 시험, 시험 이력의 문제 ID를 대상 문제은행과 비교한다.

대상 문제은행에 없는 문제 ID가 있으면 경고한다. 복원 작업은 학습기록을 삭제하지 않는다. 따라서 문제은행에서 사라진 문제의 기록은 남지만 해당 문제를 다시 열 수 없을 수 있다.

## 안전 복원

복원에는 작업자, 복원 사유, 명시적 확인 체크가 필요하다.

복원 직전에 현재 문제은행 전체를 `auto-before-rollback` 자동 안전 Snapshot으로 먼저 저장한다. 이후 선택한 Snapshot의 문제은행으로 `alp-v0.3-editor-bank`를 교체하고 다음 메타데이터를 기록한다.

- `lastRollbackAt`
- `lastRollbackSnapshotId`
- `lastRollbackBy`

복원 작업 이력은 최대 100개까지 보관한다.

## Import와 Export

Local Snapshot JSON은 파일로 내보내 다른 PC에 보관할 수 있다. 가져오기 시 schema, 문제은행 구조, Snapshot fingerprint를 검증하며 유효하지 않은 파일은 저장하지 않는다.

현재 문제은행도 별도 JSON 파일로 내보낼 수 있다. 학습기록까지 포함한 전체 이전은 Local Edition 완전 백업 v2를 사용한다.

## 운영 권장 순서

1. 실제 문제은행을 가져온다.
2. 검수와 상태 변경이 끝난 시점마다 수동 안전 Snapshot을 만든다.
3. 대규모 Import 또는 편집 전 현재 Snapshot을 확인한다.
4. 문제가 발생하면 비교 화면에서 제거·변경 항목과 학습기록 영향을 확인한다.
5. 복원 사유를 기록하고 안전 복원을 실행한다.
6. PC 교체에 대비해 중요한 Snapshot과 전체 백업 v2를 별도 파일로 보관한다.
