# Figure Release Deployment Ledger

## 목적

Figure Release Bundle의 생성과 실제 배포 사이에 append-only 승인·결과 기록 계층을 둔다.

Ledger는 다음 정보를 보존한다.

- Bundle ID와 Bundle fingerprint
- Release 버전과 Registry fingerprint
- 대상 환경
- 승인자와 승인 시각
- 배포 담당자와 배포 결과
- Commit SHA, Workflow Run, 배포 URL, 외부 Receipt
- Rollback 요청과 결과
- 이전 배포와 복원 대상
- 이벤트별 이전 fingerprint와 현재 fingerprint

## 안전 경계

이 작업공간은 실제 배포를 수행하지 않는다.

- GitHub 저장소를 수정하지 않는다.
- CDN, 서버, 스토리지 또는 클라우드 API를 호출하지 않는다.
- Publish 상태를 변경하지 않는다.
- Release Bundle ZIP이나 PNG 바이너리를 로컬 저장소에 보관하지 않는다.
- 외부 배포가 끝난 뒤 결과와 증빙만 기록한다.

## 저장 위치

브라우저 LocalStorage:

```text
alp-figure-release-ledger-v1
```

Ledger JSON 전체가 저장된다. Manifest 원문과 PNG 바이너리는 저장하지 않는다.

## 이벤트 모델

지원 이벤트:

1. `bundle-registered`
2. `deployment-approved`
3. `approval-revoked`
4. `deployment-succeeded`
5. `deployment-failed`
6. `rollback-requested`
7. `rollback-succeeded`
8. `rollback-failed`

개별 이벤트는 삭제하거나 수정할 수 없다. 새로운 사실은 새 이벤트로만 추가한다.

## Fingerprint 체인

각 이벤트는 다음 값을 가진다.

- `previousEventFingerprint`
- `eventFingerprint`

첫 이벤트의 이전 fingerprint는 `null`이다. 이후 이벤트는 바로 전 이벤트의 fingerprint를 참조한다.

Ledger를 불러올 때 다음을 검증한다.

- 이벤트 순서
- 이벤트 ID 중복
- 지원 이벤트 유형
- 이전 이벤트 fingerprint
- 이벤트 본문 fingerprint
- 최대 1,000개 이벤트 제한

체인이 유효하지 않으면 등록·승인·배포·Rollback 기록 기능을 모두 차단한다. 자동 수정이나 체인 재생성은 하지 않는다. 훼손된 Ledger는 원본 JSON을 내보낸 뒤 검증된 백업 Ledger로 교체해야 한다.

Fingerprint는 변조 감지와 drift 확인을 위한 FNV 기반 값이며 전자서명이나 인증서가 아니다. PNG 무결성은 Figure Release Bundle의 SHA-256을 사용한다.

## Bundle 등록

`manifest.json`을 선택하면 다음을 다시 검증한다.

- Figure Release Bundle 유형과 스키마
- Bundle fingerprint와 manifest 본문 일치
- Asset ID와 Delivery 경로 중복
- PNG SHA-256 형식
- 자산 수와 전체 용량 summary

같은 Bundle ID가 다른 fingerprint로 이미 등록되어 있으면 변조 또는 충돌로 간주해 차단한다. 같은 ID와 같은 fingerprint의 중복 등록도 차단한다.

## 배포 승인

배포 승인은 Bundle과 환경에 귀속된다.

지원 환경:

- `development`
- `staging`
- `production`

승인 조건:

- 동일 Bundle ID와 fingerprint가 Ledger에 등록되어 있어야 한다.
- 승인자 식별자가 있어야 한다.
- 같은 Bundle과 환경에 사용 가능한 승인이 없어야 한다.
- 같은 Bundle이 해당 환경에 이미 활성화되어 있지 않아야 한다.

승인 범위는 `single-success`다. 성공 배포 한 번에만 사용할 수 있다.

사용되지 않은 승인은 `approval-revoked` 이벤트로 취소할 수 있다. 성공 배포에 사용된 승인은 취소할 수 없다.

## 배포 결과

실제 배포는 외부 시스템에서 수행한다. Ledger에는 다음 결과 중 하나만 기록한다.

- `deployment-succeeded`
- `deployment-failed`

성공과 실패 모두 유효한 승인이 필요하다.

실패 기록은 승인을 소비하지 않는다. 증빙을 보완한 뒤 같은 승인으로 다시 시도할 수 있다. 성공 기록은 승인을 소비한다.

같은 Bundle fingerprint가 같은 환경에 이미 활성화되어 있으면 중복 성공 기록을 차단한다.

성공 이벤트는 직전 활성 배포 이벤트 ID를 `previousDeploymentEventId`로 보존한다.

## Rollback

현재 환경에서 활성 상태인 성공 배포만 Rollback 대상으로 선택할 수 있다.

흐름:

```text
rollback-requested
→ 외부 Rollback 수행
→ rollback-succeeded 또는 rollback-failed
```

동일 환경에 처리 중인 Rollback 요청이 있으면 새 요청을 만들 수 없다.

Rollback 성공 시 대상 배포가 비활성화되고, 해당 배포의 `previousDeploymentEventId`가 다시 환경의 활성 배포로 계산된다.

Rollback 실패는 현재 배포 상태를 변경하지 않는다. 실패 이벤트 기록 후 새 Rollback 요청을 만들 수 있다.

Rollback 성공 후 같은 Bundle을 다시 배포하려면 새 배포 승인이 필요하다.

## Receipt

이벤트를 선택해 독립 Receipt JSON을 생성할 수 있다.

Receipt에는 다음이 포함된다.

- Ledger ID
- Ledger 전체 fingerprint
- Head fingerprint
- 선택 이벤트 전체 본문
- 이벤트 순번
- 이벤트 fingerprint
- 이전 이벤트 fingerprint

Receipt는 외부 Change Ticket, 배포 보고서 또는 감사 증빙에 첨부할 수 있다.

## Import와 Export

Ledger JSON 내보내기는 언제든 가능하다.

Ledger 가져오기는 전체 이벤트 체인이 유효할 때만 허용한다. 가져온 Ledger는 현재 브라우저의 Ledger를 교체한다. 이벤트 병합이나 자동 충돌 해소는 하지 않는다.

## 권장 운영 순서

```text
Figure Release Bundle 생성
→ manifest.json 등록
→ 대상 환경 배포 승인
→ 외부 배포 수행
→ 성공 또는 실패 결과 기록
→ 이벤트 Receipt 보관
→ 장애 시 Rollback 요청 기록
→ 외부 Rollback 수행
→ Rollback 결과 기록
```

## 알려진 제한

- LocalStorage는 서버 기반 감사 저장소가 아니다.
- Ledger fingerprint는 암호학적 서명이 아니다.
- 사용자 또는 브라우저 프로필 간 자동 동기화를 지원하지 않는다.
- 외부 배포 시스템의 결과를 자동 조회하지 않는다.
- 다중 승인자 또는 2인 승인 정책은 포함하지 않는다.
- 서버 측 권한 관리와 조직 감사 보존 정책은 후속 단계다.
