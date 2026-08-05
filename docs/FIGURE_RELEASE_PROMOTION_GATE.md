# Figure Release Promotion Gate

## 목적

Figure Release Bundle이 환경을 건너뛰어 Production에 직접 배포되지 않도록 순차 승격 정책을 적용한다.

승격 경로:

```text
Development → Staging → Production
```

Promotion Gate는 기존 Figure Release Deployment Ledger의 append-only 이벤트 체인을 사용한다.

## 안전 경계

이 작업공간은 실제 배포를 수행하지 않는다.

- GitHub 저장소를 수정하지 않는다.
- GitHub Actions를 실행하거나 재실행하지 않는다.
- CDN, 서버, 스토리지, 클라우드 배포 API를 호출하지 않는다.
- Publish 상태를 변경하지 않는다.
- 사용자가 확인한 CI 및 외부 배포 결과를 Ledger 이벤트로만 기록한다.

## 공통 조건

모든 환경 승격에는 다음 조건이 필요하다.

- 유효한 Figure Release Bundle manifest
- Manifest 본문과 Bundle fingerprint 일치
- 유효한 Ledger fingerprint 체인
- 동일 Bundle ID와 fingerprint의 Ledger 등록 이벤트
- 대상 환경에 처리 중인 Rollback 요청이 없음
- 동일 Bundle이 대상 환경에 이미 활성화되어 있지 않음
- 승인자 식별자
- 같은 Bundle과 환경에 사용 가능한 기존 승인이 없음

## Development

Development는 첫 번째 환경이다.

필수 조건:

- Bundle 등록 완료
- 유효한 Ledger
- 승인자 식별자

CI 증빙은 선택 사항이다. CI 값이 제공되었지만 실패 또는 잘못된 SHA 형식이면 경고를 표시한다.

승인은 Promotion Policy `1.0` Evidence와 함께 Ledger에 기록된다.

## Staging

Staging은 Development를 건너뛸 수 없다.

필수 조건:

- Development에 동일 Bundle fingerprint가 활성 상태
- Development 배포가 Promotion Policy `1.0` 승인을 통해 수행됨
- CI 결론이 `success`
- 40자리 Git Commit SHA
- Workflow Run ID 또는 URL
- CI 검증자
- CI 검증 시각

Development의 활성 Bundle fingerprint가 다르면 승격을 차단한다.

## Production

Production은 Staging을 건너뛸 수 없다.

필수 조건:

- Staging에 동일 Bundle fingerprint가 활성 상태
- Staging 배포가 Promotion Policy `1.0` 승인을 통해 수행됨
- CI 결론이 `success`
- 40자리 Git Commit SHA
- Workflow Run ID 또는 URL
- CI 검증자
- CI 검증 시각
- 독립 승인자

### 독립 승인자

Production 승인자는 다음 사람과 달라야 한다.

- Figure Release Bundle 생성 담당자
- 현재 Staging 성공 배포 담당자

이 비교는 공백을 제거한 식별자를 대소문자 구분 없이 수행한다.

Promotion Gate는 조직 계정, 전자서명 또는 실제 사용자 권한을 검증하지 않는다. 운영자는 조직 정책에 맞는 고유 식별자를 사용해야 한다.

## 승인 Evidence

승격 승인 이벤트의 `promotionGate`에는 다음 정보가 고정된다.

- Policy 버전
- 대상 환경
- 선행 환경
- Bundle ID와 fingerprint
- 등록 이벤트 ID
- 선행 배포 이벤트 ID
- 선행 승인 이벤트 ID
- 선행 Bundle fingerprint 일치 여부
- 선행 승격 정책 통과 여부
- CI 결론
- Commit SHA
- Workflow Run
- CI 검증자
- CI 검증 시각
- Production 독립 승인자 판정
- 차단 및 경고
- Gate fingerprint

승인 범위는 성공 배포 한 번이다.

## 배포 결과 검증

배포 성공 또는 실패를 기록할 때 승인 당시 Evidence를 다시 비교한다.

다음 조건이 달라지면 기록을 차단한다.

- Commit SHA
- Workflow Run
- CI 결론
- CI 검증자
- CI 검증 시각
- 선행 환경의 활성 배포 이벤트
- 선행 환경 Bundle fingerprint

따라서 승인 후 Staging 또는 Development의 활성 배포가 바뀌면 기존 승인은 자동으로 무효화된다.

## 실패 배포

배포 실패 기록도 승격 정책 승인이 필요하다.

실패 기록은 승인을 소비하지 않는다. 동일 CI Evidence로 재시도할 수 있다.

성공 기록은 승인을 소비하며 같은 승인으로 추가 성공 기록을 만들 수 없다.

## Rollback과 재승격

Rollback은 기존 Figure Release Ledger 작업공간에서 처리한다.

Rollback 성공 후 환경의 활성 Bundle이 이전 배포로 복원되면, 이후 Staging 또는 Production 승격 Gate는 현재 활성 선행 환경을 기준으로 다시 평가한다.

이전에 받은 승인이 현재 선행 배포와 일치하지 않으면 새 승인이 필요하다.

## Receipt

승격 승인 이벤트는 별도 Promotion Gate Receipt JSON으로 내보낼 수 있다.

Receipt에는 다음이 포함된다.

- 승인 이벤트 ID와 fingerprint
- Bundle ID와 fingerprint
- Release 버전
- 대상 환경
- 승인자
- 전체 Promotion Gate Evidence

## Fingerprint 설명

- PNG 바이너리 무결성: SHA-256
- Bundle 변경 감지: Bundle fingerprint
- Ledger 이벤트 체인: 이벤트 fingerprint
- Promotion Gate Evidence 변경 감지: Gate fingerprint

Bundle, Ledger 및 Gate의 FNV fingerprint는 drift와 로컬 변경 감지용이며 전자서명이나 인증서가 아니다.

## 권장 운영 순서

```text
Release Bundle manifest 등록
→ Development Gate 평가 및 승인
→ 외부 Development 배포
→ 성공 기록
→ Staging Gate 평가
→ CI Evidence 확인
→ Staging 승인 및 배포
→ 성공 기록
→ Production Gate 평가
→ 독립 승인자 및 CI Evidence 확인
→ Production 승인 및 배포
→ 성공 기록과 Receipt 보관
```

## 알려진 제한

- CI 결과를 GitHub Actions에서 자동 조회하지 않는다.
- Commit SHA가 실제 Workflow Run의 대상인지 외부 API로 검증하지 않는다.
- 독립 승인자의 실제 계정과 권한을 확인하지 않는다.
- 서버 측 다중 승인 또는 조직 정책 저장소를 제공하지 않는다.
- LocalStorage는 중앙 감사 저장소가 아니다.
