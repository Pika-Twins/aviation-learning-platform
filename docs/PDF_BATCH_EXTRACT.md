# PDF Batch Extract

## 목적

PDF Page Renderer에서 탐지한 여러 Figure, 표, 다중 패널 또는 개별 패널을 한 작업 단위로 검수하고 추출한다. 자동 탐지는 후보 제안이며, 자산 승인이나 게시를 자동 수행하지 않는다.

## 작업 흐름

1. `pdf-page-render.html`에서 PDF 페이지를 렌더링한다.
2. Layout Assist, Caption Link, Structure Assist를 필요한 순서로 실행한다.
3. Batch Extract의 `후보 새로고침`을 누른다.
4. Figure·표·패널 후보를 최대 20개까지 큐에 추가한다.
5. 추출 순서를 조정하고 `일괄 추출 작업공간으로 전달`을 누른다.
6. `pdf-batch-extract.html`에서 Asset ID, 영문·한국어 제목, 대체텍스트, 저장 경로를 검수한다.
7. `PNG·Evidence ZIP 생성`으로 결과 패키지를 보관한다.
8. `Figure Library 초안 등록`으로 브라우저 편집본에 draft 메타데이터를 등록한다.
9. Figure Editor에서 원본, 저작권·사용 허가, 제목, 대체텍스트와 Crop 경계를 최종 검수한다.

## 추출 대상

- 일반 Figure 후보
- 선 교차 기반 표 후보
- 다중 패널 Figure 전체
- 다중 패널 안의 개별 패널

Caption Link 결과가 있으면 Figure 번호와 캡션 문구를 큐 메타데이터에 상속한다. 표와 패널은 구조 유형, 예상 행·열, 패널 위치와 라벨 근거를 보존한다.

## 제한

- 큐 최대 항목: 20개
- 총 Crop 픽셀: 40,000,000 이하
- 원본 페이지 handoff 보존: 24시간
- PNG 생성: 한 항목씩 순차 처리
- ZIP 방식: 브라우저 로컬 무압축 ZIP
- 이미지와 PDF는 외부 서버로 전송하지 않음

픽셀 제한은 여러 고해상도 Canvas와 PNG 압축 버퍼가 동시에 메모리를 점유해 iPad Safari가 종료되는 상황을 줄이기 위한 차단 기준이다.

## ZIP 구조

```text
assets/figures/<asset-id>.png
evidence/<asset-id>-crop-evidence.json
batch-manifest.json
media-assets-draft.json
```

각 PNG 경로는 사용자가 검수한 `deliveryPath`를 따른다. `batch-manifest.json`은 원본 PDF 체크섬, 페이지, 순서, Crop 좌표, 탐지 후보와 draft 자산 요약을 포함한다.

## draft 등록

Figure Library 초안 등록은 `alp-media-assets-editor-v1` 편집본에 메타데이터를 upsert한다. PNG 바이너리를 Local Storage에 저장하지 않는다. 따라서 운영자는 반드시 ZIP을 별도로 보관하고 실제 배포 자산 경로에 PNG를 반영해야 한다.

동일 Asset ID가 이미 있으면 편집본의 해당 자산을 교체한다. 큐 안에서 중복 Asset ID는 등록 전에 차단한다.

## 검수 게이트

모든 일괄 자산은 다음 사유를 유지한다.

- Source crop verification required
- Copyright and permitted-use review required
- Automatic layout assist verification required
- 자동 캡션 연계 사용 시 Automatic caption linkage verification required
- 표·패널 구조 사용 시 Automatic table or panel structure verification required
- 대체텍스트 미완성 시 alt-text-incomplete

일괄 등록 결과의 상태는 항상 `draft`이며 자동 게시되지 않는다.

## 알려진 한계

- 병합 셀과 테두리 없는 표를 구조화하지 않는다.
- 다중 패널의 의미 관계나 읽기 순서를 자동 판정하지 않는다.
- PNG를 Git 저장소나 배포 서버에 자동 업로드하지 않는다.
- 브라우저가 파일 다운로드를 차단하면 ZIP 저장 권한을 사용자가 허용해야 한다.
- ZIP은 호환성과 구현 단순성을 위해 압축하지 않으므로 파일 크기가 PNG 합계와 비슷하다.
