# PDF Batch Extract

## 목적

PDF Page Renderer에서 탐지한 Figure, 표, 다중 패널, 개별 패널 또는 차트를 여러 PDF 페이지에 걸쳐 하나의 작업 단위로 검수하고 추출한다. 자동 탐지와 차트 분류는 후보 제안이며, 자산 승인이나 게시를 자동 수행하지 않는다.

## 작업 흐름

1. `pdf-page-render.html`에서 첫 PDF 페이지를 렌더링한다.
2. Layout Assist, Caption Link, Structure Assist와 Chart Assist를 필요한 순서로 실행한다.
3. Cross-Page Batch에서 현재 페이지 후보를 선택하거나 모두 추가한다.
4. 다른 PDF 페이지로 이동해 같은 절차를 반복한다.
5. 최대 20개 항목과 12개 페이지까지 큐에 누적한다.
6. `다중 페이지 추출 작업공간으로 전달`을 누른다.
7. `pdf-batch-extract.html`에서 페이지별 원본 Crop, Asset ID, 영문·한국어 제목, 대체텍스트, 저장 경로를 검수한다.
8. `PNG·Evidence ZIP 생성`으로 결과 패키지를 보관한다.
9. `Figure Library 초안 등록`으로 브라우저 편집본에 draft 메타데이터를 등록한다.
10. Figure Editor에서 원본, 저작권·사용 허가, 제목, 대체텍스트, Crop 경계와 차트 유형을 최종 검수한다.

## 페이지 스냅샷

후보를 큐에 처음 추가할 때 현재 렌더링 Canvas를 PNG Blob으로 저장한다. 각 스냅샷은 다음 정보를 함께 보존한다.

- `pageKey`
- PDF 페이지 번호
- 렌더링 폭과 높이
- 직각 회전값
- 렌더링 배율
- 페이지 PNG 파일명
- PNG Blob

큐 항목은 페이지 번호만 참조하지 않고 자신이 생성된 `pageKey`를 참조한다. 따라서 페이지마다 크기, 회전 또는 배율이 달라도 Crop 좌표가 다른 페이지 이미지에 적용되지 않는다.

같은 페이지를 다시 렌더링하더라도 기존 큐 항목은 원래 스냅샷과 좌표를 유지한다. 새 렌더링 좌표로 교체하려면 기존 항목을 제거한 뒤 다시 추가해야 한다.

## 큐 복원

페이지 스냅샷과 큐는 기존 `alp-binary-assets-v1` IndexedDB의 `pdf-render-handoffs` 저장소를 재사용한다.

- 세션 유형: `alp-pdf-cross-page-batch-session`
- PDF SHA-256에 기반한 결정적 세션 ID
- 유효기간: 24시간
- 같은 PDF 체크섬을 다시 열면 페이지 스냅샷과 큐 복원
- 다른 PDF를 열면 별도 큐 세션 사용
- 항목을 삭제하면 더 이상 참조되지 않는 페이지 스냅샷도 제거

Local Storage에는 작업공간의 텍스트 메타데이터만 저장하며, 페이지 PNG Blob은 저장하지 않는다.

## 추출 대상

- 일반 Figure 후보
- 선 교차 기반 표 후보
- 다중 패널 Figure 전체
- 다중 패널 안의 개별 패널
- 막대·선·산점·원형·계기형 차트 후보

Caption Link 결과가 있으면 Figure 번호와 캡션 문구를 큐 메타데이터에 상속한다. 표와 패널은 구조 유형, 예상 행·열, 패널 위치와 라벨 근거를 보존한다.

차트는 다음 분석 근거를 보존한다.

- 자동 제안 유형 `proposedType`
- 운영자 검수 유형 `finalType`
- `operatorOverride`
- 유형별 점수
- 플롯 영역
- 가로축과 세로축
- 범례 후보 영역
- 단위 문자열
- 구조 특징

동일한 후보 ID가 서로 다른 페이지에 존재하는 것은 허용한다. 동일 페이지의 동일 후보는 배율이 달라도 중복 추가하지 않는다. 한 Figure 후보와 그 안의 차트 분류 결과는 서로 다른 검수 대상으로 큐에 추가할 수 있다.

## 제한

- 큐 최대 항목: 20개
- 큐 최대 페이지 스냅샷: 12개
- 총 Crop 픽셀: 40,000,000 이하
- 사용 중인 전체 페이지 스냅샷 픽셀: 120,000,000 이하
- IndexedDB 세션 및 handoff 보존: 24시간
- PNG 생성: 한 항목씩 순차 처리
- 페이지 이미지 디코딩: 한 번에 한 페이지
- ZIP 방식: 브라우저 로컬 무압축 ZIP
- 이미지와 PDF는 외부 서버로 전송하지 않음

Crop 픽셀 제한은 PNG 인코딩 메모리를 제한하고, 페이지 스냅샷 픽셀 제한은 여러 고해상도 페이지 Blob과 디코딩 이미지가 iPad Safari 메모리를 과도하게 사용하는 상황을 줄이기 위한 차단 기준이다.

## Batch Extract 작업공간

항목을 선택할 때 해당 항목의 `pageKey`에 맞는 페이지 이미지만 로딩한다. 다른 페이지 항목을 선택하면 이전 디코딩 이미지를 해제하고 새 페이지를 로딩한다.

ZIP 생성에서도 같은 원칙을 적용한다.

1. 항목의 페이지 이미지 로딩
2. Crop Canvas 하나 생성
3. PNG 인코딩
4. Crop Canvas 해제
5. 다음 항목으로 이동

각 페이지 PNG의 SHA-256은 필요할 때 한 번 계산하고 같은 페이지의 다른 자산에서 재사용한다.

## ZIP 구조

```text
assets/figures/<asset-id>.png
evidence/<asset-id>-crop-evidence.json
batch-manifest.json
media-assets-draft.json
```

각 PNG 경로는 사용자가 검수한 `deliveryPath`를 따른다. `batch-manifest.json`은 다음 정보를 포함한다.

- 원본 PDF 파일명과 SHA-256
- 전체 PDF 페이지 수
- 큐가 사용한 페이지 번호와 범위
- 페이지별 `pageKey`, 렌더링 크기, 회전, 배율, PNG SHA-256
- 항목별 페이지 번호와 `pageKey`
- 추출 순서와 Crop 좌표
- 탐지 후보와 draft 자산 요약
- 차트 후보의 유형·플롯·축·범례·단위 Evidence

단일 페이지 handoff의 기존 `pageImageFileName`과 `pageImageChecksum` 필드도 하위 호환을 위해 유지한다.

## draft 등록

Figure Library 초안 등록은 `alp-media-assets-editor-v1` 편집본에 메타데이터를 upsert한다. PNG 바이너리를 Local Storage에 저장하지 않는다. 따라서 운영자는 반드시 ZIP을 별도로 보관하고 실제 배포 자산 경로에 PNG를 반영해야 한다.

각 draft 자산에는 해당 항목이 위치한 PDF 페이지 번호, 페이지 PNG 파일명, 페이지별 PNG SHA-256과 원본 해상도가 기록된다. 차트 항목의 자산 유형은 `chart`이며 `source.extractionAssist.chartAssist`에 분류 근거가 기록된다.

동일 Asset ID가 이미 있으면 편집본의 해당 자산을 교체한다. 큐 안에서 중복 Asset ID는 등록 전에 차단한다.

## 검수 게이트

모든 일괄 자산은 다음 사유를 유지한다.

- Source crop verification required
- Copyright and permitted-use review required
- Automatic layout assist verification required
- 자동 캡션 연계 사용 시 Automatic caption linkage verification required
- 표·패널 구조 사용 시 Automatic table or panel structure verification required
- 차트 분류 사용 시 Automatic chart classification verification required
- 대체텍스트 미완성 시 alt-text-incomplete

일괄 등록 결과의 상태는 항상 `draft`이며 자동 게시되지 않는다.

## 알려진 한계

- 여러 PDF 파일을 하나의 큐에 섞지 않는다.
- PDF를 닫은 뒤 24시간이 지나면 저장된 스냅샷과 큐가 만료된다.
- 병합 셀과 테두리 없는 표를 구조화하지 않는다.
- 다중 패널의 의미 관계나 읽기 순서를 자동 판정하지 않는다.
- 복합 차트, 항공 성능 도표와 계기 그림의 의미를 자동 확정하지 않는다.
- 차트 데이터 포인트를 숫자로 디지털화하지 않는다.
- PNG를 Git 저장소나 배포 서버에 자동 업로드하지 않는다.
- 브라우저가 파일 다운로드를 차단하면 ZIP 저장 권한을 사용자가 허용해야 한다.
- ZIP은 호환성과 구현 단순성을 위해 압축하지 않으므로 파일 크기가 PNG 합계와 비슷하다.
