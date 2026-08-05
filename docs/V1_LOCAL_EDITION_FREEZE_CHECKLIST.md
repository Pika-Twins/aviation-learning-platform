# ALP v1.0 Local Edition 동결 체크리스트

이 문서는 Aviation Learning Platform Local Edition을 개인 Windows PC에서 일상적으로 사용하기 전 확인해야 하는 최종 기준을 정의합니다.

## 현재 상태

- 플랫폼 기능: 동결 후보
- 문제은행 계약: `schemaVersion: 1.0.0` 동결
- 자동 규모 검증: 1,000 / 5,000 / 10,000문제 통과
- 전체 브라우저 흐름: Import → 학습 → 시험 → 백업 → 복원 통과
- Windows 수동 승인: 실제 PC에서 수행 필요
- 실제 문제은행: 아직 투입 전

`featureComplete`와 `contentComplete`는 실제 Windows 승인과 첫 실제 문제은행 검증 전까지 `false`를 유지합니다.

## 자동 기술 점검

`pc-readiness.html`은 다음 항목을 현재 브라우저에서 직접 검사합니다.

1. 고정 실행 주소 `http://127.0.0.1:4173`
2. 안전한 브라우저 컨텍스트
3. `ALP-Local-Start.cmd` 로컬 서버 상태 응답
4. LocalStorage 읽기·쓰기
5. 개인 문제은행 frozen v1 계약
6. 현재 작업공간 전체 백업 생성 및 재검증
7. 브라우저 저장공간 여유
8. JSON 파일 다운로드·복원 API
9. Service Worker 및 필수 오프라인 캐시
10. Windows 대상 환경
11. 브라우저 저장소 유지 보호 상태

개인 문제은행이 없는 상태는 차단 오류가 아니라 콘텐츠 대기 경고로 표시합니다. 저장된 문제은행이 존재하지만 계약 검증에 실패하면 차단 오류입니다.

## Windows 수동 승인

자동 점검과 별도로 실제 Windows PC에서 다음 세 항목을 확인합니다.

- `ALP-Local-Start.cmd`를 더블클릭했을 때 기본 브라우저가 자동으로 열림
- 서버 창을 닫고 재실행한 뒤에도 문제은행과 학습기록이 유지됨
- 전체 백업 JSON 파일을 내려받아 별도 폴더에 보관함

수동 체크 상태는 `alp.pc.acceptance.manual.v1` LocalStorage 키에 저장됩니다.

## 승인 보고서

준비 상태 화면의 `승인 보고서 내보내기` 버튼은 다음 형식의 JSON 파일을 생성합니다.

```text
alp-pc-acceptance-YYYY-MM-DD.json
```

보고서에는 다음 정보가 포함됩니다.

- 실행 주소와 브라우저 환경
- frozen 문제은행 계약 버전
- 자동 점검 결과와 상세 메타데이터
- 전체 백업 크기와 데이터 요약
- Windows 수동 확인 상태
- 기술 준비 여부
- 최종 수동 승인 완료 여부

보고서 형식:

```json
{
  "type": "alp-local-edition-pc-acceptance",
  "schemaVersion": 1
}
```

## 전체 백업 설정 계약

Local Edition v2 전체 백업은 다음 설정을 보존합니다.

- 표시 언어
- 기본 학습 모드
- 일일 문제 목표
- 다크 모드
- 제작·검수 도구 표시 상태(`ownerTools`)

구형 백업에 `ownerTools`가 없으면 안전한 기본값인 `false`로 복원합니다.

## CI 차단 게이트

GitHub Actions는 실제 Chrome과 4173 포트의 ALP PC 서버를 사용해 다음을 자동 검증합니다.

1. 25문항 frozen 합성 문제은행 저장
2. PC 준비 상태 자동 점검
3. 로컬 서버 상태 응답 확인
4. 문제은행 계약 통과
5. 전체 백업에 `ownerTools` 보존
6. 오프라인 필수 자산 캐시
7. 수동 체크 상태 저장
8. 승인 보고서 JSON 다운로드 및 검증
9. 브라우저 콘솔 오류와 런타임 예외 0건

CI 증거:

```text
reports/local-edition-pc-readiness-rehearsal.json
reports/local-edition-pc-readiness.png
```

## v1.0 동결 조건

다음 조건을 모두 충족한 뒤 Local Edition v1.0으로 동결합니다.

- 모든 표준 CI와 Strict Release Readiness 성공
- 10,000문제 규모 게이트 성공
- PC 준비 상태 자동 차단 오류 0건
- 실제 Windows 수동 확인 3개 완료
- 승인 보고서 JSON 보관
- 첫 실제 문제은행 frozen v1 계약 통과
- 실제 문제은행으로 학습·시험·백업·복원 1회 완료

이 기준을 충족하기 전에는 플랫폼 구조를 상용 SaaS 방향으로 확장하지 않습니다.
