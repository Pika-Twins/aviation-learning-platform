# Figure Accessibility Approval Package

## 목적

Figure 접근성 검수 큐에서 완료된 영문·한국어 제목과 대체텍스트를 감사 가능한 변경 패키지로 만들고, 현재 `data/media-assets.json`에 안전하게 반영하기 위한 브라우저 로컬 작업 흐름이다.

이 기능은 저장소를 직접 수정하지 않는다. 최종 `media-assets.json`은 코드 리뷰와 ALP CI를 거쳐 반영해야 한다.

## 작업 순서

1. `figure-accessibility-review.html`에서 네 개의 접근성 필드를 검수 완료한다.
2. `figure-accessibility-package.html`에서 검수 완료 자산을 선택한다.
3. 승인자와 패키지 메모를 입력한다.
4. Approval Package JSON을 생성하고 보관한다.
5. 같은 화면에서 패키지를 다시 불러온다.
6. 현재 기준 데이터셋과 자산별 fingerprint 비교 결과를 확인한다.
7. 충돌이 없을 때 병합 결과를 생성한다.
8. 다음 세 파일을 함께 보관한다.
   - `media-assets.json`
   - integration report JSON
   - Rollback package JSON
9. 병합된 `media-assets.json`을 별도 Git 브랜치에서 반영하고 전체 CI를 실행한다.

## 패키지 계약

Approval Package 유형:

```text
alp-figure-accessibility-approval-package
```

Rollback Package 유형:

```text
alp-figure-accessibility-rollback-package
```

각 자산 작업은 다음을 포함한다.

- Asset ID
- `upsert` 또는 `delete` 작업
- 패키지 생성 시점의 기준 자산 fingerprint
- 검수 완료 자산 fingerprint
- 접근성 문구 content fingerprint
- 검수자와 검수 완료 시각
- 정식 반영할 전체 자산 본문

한 패키지는 최대 100개 자산을 포함한다.

## 충돌 판정

전체 데이터셋 fingerprint가 달라져도 선택되지 않은 다른 자산만 변경되었다면 경고로 처리한다.

다음 경우에는 해당 자산을 `conflict`로 차단한다.

- 패키지 생성 후 같은 Asset ID의 내용이 변경됨
- 기준에 있던 자산이 삭제됨
- 신규 추가 예정 Asset ID가 현재 데이터셋에 이미 존재함
- 패키지 내부 fingerprint와 자산 본문이 일치하지 않음
- 접근성 검수 완료 상태나 네 개 필드가 유효하지 않음

충돌 자산을 자동 덮어쓰지 않는다. 최신 데이터셋에서 다시 검수하거나 새 패키지를 생성해야 한다.

## Rollback

병합 결과를 생성하면 반대 작업으로 구성된 Rollback Package가 함께 생성된다.

- 기존 자산 수정: 이전 자산 본문으로 복원
- 신규 자산 추가: 해당 자산 삭제
- 자산 삭제: 이전 자산 다시 추가

Rollback도 현재 자산 fingerprint를 비교하므로, 병합 후 자산이 다시 변경되었다면 자동 복원을 차단한다.

## 통합 리포트

통합 리포트에는 다음이 기록된다.

- Package ID
- 적용 승인자와 시각
- 적용 전·후 registry fingerprint
- 생성·수정·삭제·동일 자산 수
- 자산별 작업
- 변경된 `titleEn`, `titleKo`, `altEn`, `altKo`의 이전·이후 값

## 안전 경계

- 브라우저 로컬 registry는 정식 데이터셋이 아니다.
- 접근성 승인 패키지는 저작권, 출처, Crop, Caption, Layout, Structure, Chart 검수를 대신하지 않는다.
- Approval Package 생성이나 병합 파일 다운로드만으로 자산이 `ready` 또는 게시 상태가 되지 않는다.
- 저장소 파일을 직접 수정하지 않는다.
- 생성된 JSON은 반드시 Git diff와 CI 검증을 거쳐야 한다.
- fingerprint는 충돌 감지를 위한 결정적 해시이며 전자서명이나 보안 서명으로 취급하지 않는다.
