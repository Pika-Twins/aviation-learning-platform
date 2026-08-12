# ALP Question Bank Package (`.alppack`) v1

## 목적

ALP Core 실행 파일과 문제은행 데이터를 분리한다. 새 문제은행이나 개정 문제은행을 배포할 때 Core 전체를 다시 빌드하지 않고 `.alppack` 파일만 교체할 수 있게 하는 것이 v1.3의 핵심이다.

Windows Native Local Edition에서는 다음 두 프로그램이 같은 고정 origin을 사용한다.

```text
http://127.0.0.1:41731
```

- `ALP-Local-Windows-x64.exe`: 학습용 Core launcher
- `ALP-Bank-Updater-Windows-x64.exe`: `.alppack` 설치/업데이트 전용 도구

IndexedDB는 origin 단위로 격리되므로 Updater는 ALP를 완전히 종료한 뒤 실행해야 한다. 둘을 동시에 실행할 수 없도록 같은 포트를 사용한다.

## 패키지 구조

`.alppack`은 ZIP 컨테이너이며 루트에 `alp-pack.json`이 반드시 있어야 한다.

```text
example.alppack
├─ alp-pack.json
├─ data/
│  ├─ bank-a.json
│  └─ bank-b.json
└─ reports/
   └─ optional-parse-report.json
```

현재 v1은 canonical question-bank JSON을 설치하는 데이터 패키지다. 그림/미디어 파일의 독립 설치는 별도 확장 없이 v1에 포함하지 않는다.

## `alp-pack.json`

```json
{
  "type": "alp-question-bank-package",
  "schemaVersion": 1,
  "packageId": "transport-pilot-question-bank",
  "packageVersion": "2026.08.12.1",
  "createdAt": "2026-08-12",
  "minCoreVersion": "1.0.0-rc.5",
  "collection": {
    "id": "transport",
    "name": "운송용 문제은행"
  },
  "tags": ["운송용 문제은행"],
  "banks": [
    {
      "id": "TRANSPORT-PILOT-KO-1234",
      "title": "운송용 문제은행 · 운송용 조종사",
      "data": "data/TRANSPORT-PILOT-KO-1234.json",
      "sha256": "<64-hex-sha256>",
      "questionCount": 1625,
      "scoredQuestionCount": 1051,
      "reviewQuestionCount": 574,
      "tags": ["운송용 문제은행"]
    }
  ],
  "installPolicy": {
    "stableBankIds": true,
    "stableQuestionIds": true,
    "preserveProgressByBankAndQuestionId": true,
    "createRecoverySnapshotBeforeReplace": true,
    "verifySha256BeforeInstall": true
  }
}
```

### 필수 규칙

- `type`은 `alp-question-bank-package` 고정
- `schemaVersion`은 현재 `1`
- `packageId`는 배포 단위를 식별하는 안정적인 ID
- `packageVersion`은 동일 패키지의 개정판을 식별
- `collection.id`와 `collection.name` 필수
- 각 `banks[].id`는 내부 canonical JSON의 `dataset.id`와 정확히 일치
- 각 bank JSON은 frozen question-bank schema `1.0.0`
- `banks[].sha256`은 패키지 내부 원본 JSON bytes의 SHA-256
- `questionCount`가 지정되면 실제 `questions.length`와 일치해야 함
- 동일 패키지의 개정판에서는 bank ID와 유지되는 question ID를 바꾸지 않는 것을 원칙으로 함

## 설치 동작

Updater는 설치 전에 다음을 검사한다.

1. ZIP 구조와 `alp-pack.json` 존재 여부
2. package type/schemaVersion
3. 중복 bank ID
4. bank data 파일 존재 여부
5. SHA-256 일치
6. bank schemaVersion
7. `dataset.id`와 manifest bank ID 일치
8. 문항 수 일치

검사를 모두 통과한 뒤 `alp-bookshelf-v1` IndexedDB에 저장한다. 같은 bank ID가 이미 있으면 기존 record를 교체하고, 기존 `progress` record는 그대로 유지한다. 패키지 정책상 안정적인 bank/question ID를 사용하므로 기존 학습기록이 같은 문제를 계속 가리킬 수 있다.

교체 전 기존 bank/progress/library 상태는 `settings.questionBankPackageRecoveryV1`에 최근 복구 스냅샷으로 저장한다. 설치된 패키지 버전은 `settings.installedQuestionBankPackagesV1`에 기록한다.

현재 활성 문제은행이 업데이트 대상이면 `alp-v0.3-editor-bank` localStorage도 새 bank JSON으로 교체한다. 그렇지 않으면 다음 ALP 실행에서 오래된 활성 bank JSON이 새 IndexedDB record를 되돌려 쓰는 문제가 생길 수 있기 때문이다.

## 패키지 생성

저장소의 builder를 사용한다.

```bash
node scripts/build-alp-bank-package.mjs \
  --bank data/transport-pilot-ko-1234.json \
  --package-id transport-pilot-question-bank \
  --package-version 2026.08.12.1 \
  --collection-id transport \
  --collection-name "운송용 문제은행" \
  --tag "운송용 문제은행" \
  --report reports/transport-pilot-parse-report.json \
  --out dist/transport-pilot-2026.08.12.1.alppack
```

Builder는 입력 bank가 frozen v1 contract를 통과하는지 검사하고, bank JSON SHA-256과 문항 수를 manifest에 기록한 뒤 store-only ZIP으로 `.alppack`을 만든다.

## Windows 설치 순서

1. ALP를 종료한다.
2. 작업 관리자에서 이전 ALP 프로세스가 남아 있지 않은지 확인한다. rc.5 이후 launcher는 마지막 브라우저 창 종료 후 자동으로 내려가므로 이 단계가 일상적으로 필요하지 않아야 한다.
3. `tools/ALP-Bank-Updater-Windows-x64.exe` 실행
4. `.alppack` 선택 → `패키지 검사`
5. 검사 PASS 확인 → `이 문제은행 설치/업데이트`
6. Updater 종료 또는 브라우저 창 닫기
7. ALP 재실행

## 범위

이 계약은 Core 기능 확장과 별개다. v1.3 범위에서는 문제은행을 독립 패키지로 관리하는 것과 설치/업데이트 안정성에 집중한다.
