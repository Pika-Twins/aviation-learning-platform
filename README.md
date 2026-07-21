# Aviation Learning Platform v0.3

ALP v0.3은 v0.2 문제 데이터 엔진에 관리자용 Question Editor를 추가한 버전입니다.

## 추가 기능
- 문제 생성, 수정, 삭제, 복제
- 한국어/영어 동시 입력
- 과목·챕터·난이도·상태·태그 편집
- 실시간 문제 미리보기
- 중복 ID 및 필수 데이터 검증
- 편집본 브라우저 임시 저장
- 문제은행 JSON 가져오기/내보내기
- iPad 반응형 관리자 화면

## 실행
```bash
python -m http.server 8000
```
학습 화면: `http://localhost:8000`  
편집기: `http://localhost:8000/admin.html`

## GitHub 반영 절차
편집기에서 내보낸 `questions.json`을 저장소의 `data/questions.json`에 업로드하고 커밋합니다. 브라우저 보안상 웹 앱이 저장소 파일을 직접 덮어쓰지는 않습니다.

## v0.3.1 editor reliability update

The editor now restores unsaved form drafts, warns before discarding changes, validates the full question bank before import/export, supports Cmd/Ctrl+S, and safely escapes preview content.

Development documents are located in `docs/`, and the manual editor test checklist is located in `tests/`.
