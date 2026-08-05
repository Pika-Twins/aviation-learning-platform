# Figure 접근성 검수 큐

## 목적

`figure-accessibility-review.html`은 Figure, 표, 패널, 차트 자산의 영문·한국어 제목과 대체텍스트를 한 화면에서 검수하는 운영자 작업공간이다.

기존 PDF Caption, Structure, Chart, Figure Text Draft Evidence를 재사용하며 외부 번역 또는 생성 API를 호출하지 않는다.

## 상태

- `incomplete`: 네 필드 중 하나 이상이 비어 있음
- `suggested`: 네 필드가 자동 제안과 동일함
- `edited`: 자동 제안과 다른 운영자 작성 내용이 존재함
- `reviewed`: 네 필드가 모두 존재하고 현재 내용의 fingerprint가 검수 완료 Evidence와 일치함

검수 완료 후 제목 또는 대체텍스트가 변경되면 fingerprint가 달라지므로 자동으로 `edited` 상태로 돌아간다.

## 작업 순서

1. Figure Library에서 `접근성 검수`를 연다.
2. 상태·유형·검색 필터로 검수 대상을 좁힌다.
3. 원본 이미지, 현재 문구, 자동 제안, 캡션·표·패널·차트 Evidence를 비교한다.
4. 필요한 문구를 수정하고 `수정 저장`을 누른다.
5. 영문·한국어 제목과 대체텍스트가 모두 확인되면 검수자와 메모를 입력하고 `검수 완료`를 누른다.
6. 검수 완료 자산을 다시 수정해야 하면 `검수 다시 열기`를 사용한다.
7. 필요 시 `검수 리포트 JSON`으로 전체 상태와 Evidence를 내보낸다.

## 저장

검수 결과는 브라우저 로컬 Figure editor registry인 `alp-media-assets-editor-v1`에 자산 override로 저장된다.

자산에는 `source.accessibilityReview`가 추가된다.

주요 필드:

- `status`
- `fieldStates`
- `current`
- `suggestions`
- `operatorEditedFields`
- `contentFingerprint`
- `reviewRequired`
- `reviewedAt`
- `reviewer`
- `note`
- `updatedAt`

기존 `source.textDraft`가 있으면 현재 값과 상태도 동기화한다.

## 검수 사유 처리

접근성 검수 완료 시 다음 텍스트 검수 사유만 제거한다.

- `Automatic Figure title and alt-text draft verification required`
- `Figure title and alt-text accessibility review required`

다음 검수는 독립적으로 유지된다.

- 원본 Crop 확인
- 자동 Layout·Caption·Structure·Chart 검증
- 저작권 및 허용 사용 검토
- 출처 확인
- 추출 파일 전달 및 배치 검수

따라서 접근성 검수가 완료되어도 자산이 자동으로 `ready` 또는 게시 상태가 되지 않는다.

## 제한

- 이미지 자체의 의미를 새로 해석하지 않는다.
- 차트 추세, 원인, 교육적 결론을 자동 생성하지 않는다.
- 이미지 안의 범례·축·주석 OCR은 이 작업공간에서 수행하지 않는다.
- Delivery 이미지 파일이 저장소에 없으면 미리보기는 표시되지 않으며, 추출 ZIP과 경로를 별도로 확인해야 한다.
- 브라우저 로컬 registry는 사용자·브라우저별 저장소이므로 정식 데이터 반영 전 JSON 백업과 운영 검수가 필요하다.
