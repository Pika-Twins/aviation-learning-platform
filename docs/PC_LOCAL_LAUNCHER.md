# ALP Local Edition — Windows PC 실행기

## 목적

ALP Local Edition을 Windows PC에서 로컬 프로그램처럼 실행한다. 서버는 PC 내부 loopback에만 열리며 외부 네트워크나 다른 기기에서는 접근할 수 없다.

rc.5 계열부터 Windows 배포 패키지는 **Native launcher**를 기본 실행기로 제공하고, Node launcher는 개발/진단용 fallback으로 유지한다.

## 1. Windows Native launcher

배포 ZIP 루트의 다음 파일을 실행한다.

```text
ALP-Local-Windows-x64.exe
```

Native launcher는 다음 작업을 수행한다.

1. 실행 파일이 있는 Local Edition 폴더 확인
2. `127.0.0.1:41731`에서 로컬 서버 시작
3. 기본 브라우저에서 `platform.html` 열기
4. 열린 ALP 브라우저 페이지마다 client heartbeat 추적
5. 마지막 ALP 브라우저 페이지가 닫히면 짧은 grace period 후 서버와 Windows 프로세스 종료
6. 브라우저가 비정상 종료되어 close 신호를 보내지 못해도 heartbeat timeout 후 자동 종료

여러 ALP 탭을 열어 둔 경우 한 탭을 닫았다고 서버가 종료되지 않는다. **마지막 활성 ALP 페이지가 사라진 경우에만 종료**한다.

브라우저가 전혀 열리지 못한 경우에도 startup idle timeout 후 launcher가 스스로 종료하므로 장시간 orphan background process로 남지 않도록 한다.

### Native 고정 주소

```text
http://127.0.0.1:41731/platform.html
```

이 주소는 Windows용 `.alppack` Updater와 동일하다. IndexedDB는 origin 단위로 분리되므로 학습 데이터와 문제은행을 유지하려면 고정 origin을 바꾸지 않는다.

## 2. Node launcher — 개발/진단용

소스 저장소에서는 기존 실행기도 계속 사용할 수 있다.

```text
ALP-Local-Start.cmd
```

또는:

```bat
node scripts\start-alp-local.mjs
```

준비 사항:

- Windows 10 또는 Windows 11
- Node.js 22 이상
- Chrome 또는 Edge 권장

Node launcher의 기본 주소는 다음과 같다.

```text
http://127.0.0.1:4173/platform.html
```

기본 실행에서는 HTML에 lifecycle client를 주입한다. 브라우저 페이지는 주기적으로 heartbeat를 보내며 마지막 페이지가 닫히면 Node 서버도 자동 종료된다.

`--no-open`은 브라우저 자동 열기를 생략하는 수동 서버 모드이므로 자동 client shutdown을 사용하지 않는다.

```bat
node scripts\start-alp-local.mjs --no-open
node scripts\start-alp-local.mjs --check
node scripts\start-alp-local.mjs --port 4174
```

- `--no-open`: 브라우저 자동 열기 생략 / 수동 종료 모드
- `--check`: 임시 포트에서 서버와 필수 화면을 검사한 뒤 종료
- `--port`: 다른 포트 사용. 기존 브라우저 저장공간과 분리되므로 진단 외에는 권장하지 않음

## Native와 Node origin은 서로 다름

다음 두 주소는 브라우저 관점에서 완전히 별개의 저장공간이다.

```text
127.0.0.1:41731  → Windows Native Local Edition
127.0.0.1:4173   → Node 개발용 launcher
```

또한 `localhost`와 `127.0.0.1`도 서로 다른 origin이다. 일상 Windows 사용에서는 Native launcher가 여는 `127.0.0.1:41731` 주소를 유지한다.

## 문제은행 독립 업데이트

Windows Native Local Edition의 문제은행은 Core 재빌드 없이 `.alppack`으로 업데이트할 수 있다.

```text
tools\ALP-Bank-Updater-Windows-x64.exe
```

Updater 역시 `127.0.0.1:41731`을 사용하므로 **ALP 본체를 먼저 완전히 종료한 뒤** 실행한다. 자세한 패키지 규격은 `docs/ALP_BANK_PACKAGE.md`를 참고한다.

## 문제은행과 학습기록 백업

- 문제은행 원본만 저장: `내 문제은행 관리` → `문제은행 JSON 저장`
- 문제은행과 모든 학습기록 저장: `설정` → `백업 파일 내보내기`

브라우저 데이터 삭제, 브라우저 프로필 초기화, PC 교체 전에는 전체 Local Edition 백업을 만든다.

Node launcher의 `.alp-local/server.json`은 실행 중인 서버를 찾기 위한 임시 상태 파일일 뿐이며 실제 문제은행이나 학습기록은 포함하지 않는다. 서버 종료 시 자동 삭제된다.

## 문제 해결

### X를 눌렀는데 ALP 프로세스가 잠깐 남아 있음

정상 종료에서도 close beacon/heartbeat 판정을 위해 짧은 grace period가 있다. 보통 수 초 내 종료되어야 한다. 브라우저 crash처럼 close 신호가 누락된 경우에는 heartbeat timeout이 추가되어 조금 더 걸릴 수 있다.

수십 초 이상 계속 남아 있다면 해당 버전의 launcher 결함으로 본다. 작업 관리자에서 종료한 뒤 최신 Windows Native launcher로 교체한다.

### `127.0.0.1:41731` 포트 사용 오류

ALP 본체 또는 Bank Updater 중 하나가 이미 실행 중인지 확인한다. 두 프로그램은 같은 브라우저 저장소를 사용하기 위해 의도적으로 동일 포트를 사용하며 동시에 실행하지 않는다.

### Node.js를 찾을 수 없음

Native launcher에는 Node.js가 필요하지 않다. `ALP-Local-Start.cmd`를 사용하는 개발/진단 모드에서만 Node.js 22 이상이 필요하다.

### 문제은행이나 학습기록이 보이지 않음

현재 주소와 브라우저 프로필을 확인한다. `41731`과 `4173`, `localhost`와 `127.0.0.1`, 서로 다른 브라우저 프로필은 모두 별도 저장공간이다.
