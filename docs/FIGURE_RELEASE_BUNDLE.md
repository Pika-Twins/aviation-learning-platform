# Figure Release Bundle

## 목적

Figure Release Bundle은 접근성 승인과 정식 `media-assets.json` 병합 이후, 실제 이미지 바이너리와 메타데이터가 함께 배포 가능한지 확인하는 마지막 미디어 검증 단계다.

이 작업공간은 다음 항목을 하나의 불변 Release 후보로 묶는다.

- 승인된 `media-assets.json`
- 실제 `assets/figures/*.png`
- PNG SHA-256 체크섬
- MIME type, 파일 크기, 이미지 해상도
- 영문·한국어 제목과 대체텍스트 검수 Evidence
- 출처 Evidence
- 저작권 및 permitted-use 검수 상태
- 자산별 readiness Evidence
- Bundle manifest

## 작업 순서

1. `figure-accessibility-review.html`에서 영문·한국어 제목과 대체텍스트를 검수한다.
2. `figure-accessibility-package.html`에서 승인 패키지를 생성한다.
3. 현재 데이터셋과 충돌을 확인하고 병합된 `media-assets.json`을 생성한다.
4. Git diff와 ALP CI를 통해 병합 데이터셋을 검토한다.
5. `figure-release-bundle.html`에서 승인된 `media-assets.json`을 불러온다.
6. PNG 폴더를 선택하거나 동일 출처의 Delivery 경로에서 파일을 읽는다.
7. Release 대상 자산을 선택하고 바이너리 검증을 실행한다.
8. 모든 차단 항목이 0일 때 Release ZIP을 생성한다.
9. ZIP과 검증된 데이터셋을 다시 Git diff 및 ALP CI로 확인한 뒤 배포한다.

## 메타데이터 차단 조건

다음 조건 중 하나라도 충족하면 해당 Figure는 Release Bundle에 포함할 수 없다.

- Asset ID가 없거나 허용되지 않은 형식
- Delivery 경로가 `assets/figures/` 밖에 있음
- Delivery 경로가 PNG가 아님
- 동일 Bundle 안에서 Delivery 경로가 중복됨
- 영문·한국어 제목 또는 대체텍스트 누락
- 접근성 검수 fingerprint가 현재 문구와 일치하지 않음
- 출처 publisher·edition 또는 PDF Intake Evidence 누락
- 저작권·license·permitted-use 검수 미완료
- `review.required`가 남아 있음
- 자산 검수 사유가 하나라도 남아 있음
- 이미지 추출 상태가 `pending-extraction`

`draft` 상태는 경고로 남길 수 있지만 모든 독립 검수는 완료되어야 한다. Bundle 생성만으로 자산 상태가 자동 변경되지는 않는다.

## PNG 검증

각 파일은 브라우저에서 순차적으로 처리한다.

1. 로컬 폴더의 상대 경로로 Delivery 경로를 찾는다.
2. 일치 경로가 없으면 고유 파일명으로 찾는다.
3. 로컬 파일이 없으면 동일 출처의 Delivery URL을 요청한다.
4. PNG를 디코딩해 실제 폭과 높이를 확인한다.
5. `crypto.subtle.digest`로 SHA-256을 계산한다.
6. 선언된 체크섬이 있으면 실제 SHA-256과 비교한다.
7. 선언된 체크섬이 없으면 Release 시 계산한 값을 manifest에 기록하고 경고를 남긴다.
8. 이미지 디코더는 확인 직후 해제한다.

차단 조건은 다음과 같다.

- 파일 없음 또는 HTTP 오류
- MIME type이 `image/png`가 아님
- 빈 파일
- 파일당 20MB 초과
- SHA-256 형식 오류
- 선언된 체크섬과 실제 체크섬 불일치
- 실제 이미지 폭·높이 확인 실패
- Crop 또는 Delivery 메타데이터와 실제 해상도 불일치
- Bundle 전체 이미지 용량 250MB 초과

## Bundle 구성

생성 ZIP은 다음 구조를 사용한다.

```text
manifest.json
media-assets.json
evidence/release-readiness.json
evidence/assets/<asset-id>.json
assets/figures/<asset-id>.png
```

`media-assets.json`에는 Bundle에서 확인한 다음 값이 반영된다.

- `delivery.checksum`
- `delivery.mimeType`
- `delivery.bytes`
- `delivery.width`
- `delivery.height`
- `source.releaseBundle.bundleId`
- `source.releaseBundle.bundleFingerprint`
- `source.releaseBundle.verifiedAt`
- `source.releaseBundle.releaseVersion`

## Bundle fingerprint

Bundle fingerprint는 정렬된 manifest 내용을 기반으로 생성하는 deterministic FNV-1a 값이다. 변경 감지와 비교를 위한 값이며 전자서명 또는 암호학적 서명이 아니다.

PNG 무결성의 기준은 각 파일의 SHA-256이다.

## Rollback 관계

Figure Release Bundle은 이미지를 직접 배포하거나 데이터셋을 자동 수정하지 않으므로 자체 자동 Rollback을 수행하지 않는다.

메타데이터 병합을 되돌려야 할 경우 접근성 승인 패키지 단계에서 생성한 Rollback 패키지를 현재 데이터셋과 충돌 검사한 뒤 적용한다. 이후 되돌린 `media-assets.json`을 기준으로 새로운 Figure Release Bundle을 다시 생성해야 한다.

이미 배포된 Bundle은 수정하지 않고 새 Bundle ID와 새 SHA-256 manifest를 가진 후속 Bundle로 대체한다.

## 안전 경계

- 저장소에 직접 쓰지 않는다.
- Publish 상태를 자동 변경하지 않는다.
- 접근성 검수 완료만으로 저작권 검수가 완료된 것으로 간주하지 않는다.
- 관련 없는 검수 사유를 자동 해제하지 않는다.
- 누락 파일을 빈 PNG나 placeholder로 대체하지 않는다.
- 체크섬 불일치를 자동 승인하지 않는다.
- Bundle 내부 경로는 `../`를 허용하지 않는다.
- 생성 결과는 반드시 코드 리뷰와 전체 ALP CI를 거쳐야 한다.
