# 🔐 파크골프 자격증 잠금퀴즈 (KHS_LAB)

> 잠금화면처럼 매일 푸는 **파크골프 지도사 2급 · 지도사 1급 · 심판 · 생활스포츠지도사 2급 · 노인스포츠지도사 · 유소년스포츠지도사** 문제은행 앱

- 앱 ID: `com.khslab.parkgolflockquiz`
- 앱 이름(런처): `파크퀴즈` · 문서·스토어 제목: `파크골프 자격증 잠금퀴즈`
- 버전: `1.0.0` (v2 빌드: 네이티브 한국어 읽어주기)
- 배포 형태: **Capacitor 6.2.4** 안드로이드 앱 + **단일 실행 HTML**(외부 CDN 0, 100% 오프라인)
- 문의: `khslab@naver.com`

---

## 1. 어떤 앱인가요?

워드빗(WordBit)처럼 **잠금화면을 닮은 풀스크린 UX**로 매일 정해진 문제를 풀게 해 주는 학습 앱입니다.
Play Store 심사 리스크가 큰 `SYSTEM_ALERT_WINDOW`(다른 앱 위에 표시) · 강제 잠금화면 오버레이 권한은 **일절 쓰지 않습니다.**
대신 **풀스크린 잠금화면 UX + 밀어서 해제 + 정해진 시간 로컬 알림(탭하면 오늘의 1문제 잠금화면이 바로 열림)** 방식입니다.

### 화면 3개
1. **🔒 잠금 퀴즈** — 실시간 큰 디지털 시계(`HH:MM`)·날짜·오늘 목표 진행률(`3 / 10 문제`)·연속 학습일(`🔥 N일째`) / 큰 문제 카드(유형·분야 배지) / OX는 큰 `O`·`X` 버튼, 단답은 입력+`정답 확인`+자가 채점(`알았음`/`헷갈림`), 구술은 `구술 · 면접` 전용 UX(생각 시간 30초 타이머 → `모범 답안 · 핵심 키워드 보기` → `합격 감!`/`다시 연습`) / 피드백의 `🔊 해설 듣기`·`🔊 모범 답안 듣기`(읽어주기 텍스트 정제: HTML·이모지 제거, OX→오 엑스) / 하단 `☆ 복습함`·`🔊 읽어주기(Android 네이티브 TTS → Web Speech 폴백 · 버튼으로 정지)`·`✗ 오답 노트` / 카드 왼쪽 스와이프 또는 **밀어서 잠금 해제** 바(탭도 가능)
2. **📚 복습 · 문제은행** — 유형 필터(`전체·OX·단답·구술 · 면접`) + 분야(트랙) 필터 6종 + `오답 노트`·`즐겨찾기`·키워드 검색 / 정답률·완료율 통계 바 / `▶ 오답 노트 다시 풀기`·`▶ 즐겨찾기 복습` / **60초 OX 타임어택**(콤보 보너스 최대 +20, 최고 기록 저장) / 문제 목록(정답·해설 펼치기, ▶ 풀기, ☆ 복습함)
3. **⏰ 알림 · 설정** — 하루 목표(`5/10/20/30문제`), 알림 시간 최대 3개 ON/OFF(`@capacitor/local-notifications`), 야간 다크(OLED)·에메랄드·크림 라이트 테마, 글자 크기 3단계(`보통·크게·아주 크게`), 국가자격증 공식 기출·일정 링크 카드(`sqms.kspo.or.kr`), `khslab@naver.com` 문의, **학습 기록 JSON 백업·복원**

### 테마
- 딥에메랄드 `#0B3D2E` · 골드 `#D4AF37` · 크림 `#F8F4E8`
- `html[data-theme]` 로 **야간 다크(OLED `#04090A`)** ↔ **에메랄드·크림 라이트** 전환
- `html[data-font]` 로 글자 크기 3단계(`normal` 16px · `large` 18.5px · `xlarge` 21px)

---

## 2. 문항 구성 (총 857문항 · 100% 오프라인 내장 — 2026 공식규정 반영)

| 구분 | 수량 | 비고 |
|---|---:|---|
| 파크골프 문제은행 | 814 | 2026-12-24 출처 정리 + 2026.07.14 검정규정 팩트체크 반영 후 `data/cert_bank_900.json` (OX 294 · 단답 285 · 구술 235) — 질문·정답·해설·포인트 그대로 탑재 |
| 국가자격 연습 | 43 | 생활스포츠지도사 2급 14 · 노인스포츠지도사 15 · 유소년스포츠지도사 14 (OX 6·단답 5·구술 3/4/3) |
| **합계** | **857** | OX 312 · 단답 300 · 구술·면접 245 |

### 분야(트랙) 필터 — 잠금 퀴즈 · 복습 문제은행 공통
| 트랙 | 문항 수 | 매핑 |
|---|---:|---|
| 전체 | 857 | 전체 문제은행 |
| **파크골프 지도사 2급** | 370 | `지도자` 222 + 기초 `경기규칙` 148 |
| **파크골프 지도사 1급** | 150 | 심화 `경기규칙` 150 (유형별 상위 50문항) |
| **파크골프 심판** | 294 | `심판` 294 |
| **생활스포츠지도사 2급** | 14 | 자체 핵심 연습 · 저작권 준수 |
| **노인스포츠지도사** | 15 | 자체 핵심 연습 · 저작권 준수 |
| **유소년스포츠지도사** | 14 | 자체 핵심 연습 · 저작권 준수 |

> ⚠️ **저작권 준수**: 국민체육진흥공단 스포츠지도사(`sqms.kspo.or.kr`) 기출 PDF 원문은 전재하지 않았습니다.
> 2026-12-24 사용자 지시로 `KHS_LAB`·`KHS`·`국민건강안전연구소`·`스포츠안전재단`·`안전교실`·`EP.` 키워드가 붙은 문항 80개(파크골프 78 + 국가자격 2: `nlife-or4`·`nyouth-or4`)를 제외했습니다. `scripts/build.py` 가 출처 정리 가드로 잔존 0건을 강제합니다.
> 같은 날 팩트체크(`downloads/parkgolf-865-factcheck-report.md`) ⚠️ 56건을 반영해 **삭제 8문항**(`ox219`·`ox231`·`ox254`·`sh205`·`sh206`·`sh244`·`or124`·`or184` — 근거 조항 소멸)과 **수정 48문항**(`ox247` 정답 O 교정, 2026.07.14 검정규정 수치·요건, 상충 해설 병기, `or57` 공 교체 제외)을 적용했습니다. 파크골프 문제은행 822 → 814문항.
> 국가자격 43문항은 일반 체육·스포츠지도 원리와 공개 안내(예: 실기·구술 각각 만점의 70% 이상 합격)를 바탕으로 만든 **자체 연습 문항**이며, 앱 안에 `자체 핵심 연습 · 저작권 준수` 배지와 공식 링크가 붙습니다.
> 공식 기출·일정은 설정 화면 링크(또는 아래)에서 확인하세요.
> - https://sqms.kspo.or.kr/main/main.kspo
> - https://sqms.kspo.or.kr/info/licenseInfo.kspo
> - https://sqms.kspo.or.kr/info/schedPlan.kspo

### 잠금 퀴즈 데일리 큐 규칙
- 날짜 + 분야 시드(seed)로 매일 같은 문제 세트를 뽑습니다(OX 50% · 단답 30% · 구술·면접 20%, 패턴으로 섞음).
- 분야를 바꾸면 그 분야의 오늘 큐가 새로 시작되고, 이전 분야의 오늘 진행률은 날짜별로 따로 보존됩니다.
- 목표를 다 채우면 `🎉 오늘 목표 달성!` 배너가 뜨고 **보너스 문제**(`+1 보너스`)로 계속 풀 수 있습니다.
- 정답 처리하면 오답 노트에서 빠지고, 틀리면 오답 노트에 담깁니다. 연속 학습일은 그날 첫 문제를 풀면 이어집니다.

---

## 3. 만드는 방법 (빌드)

### 3-1. 단일 실행 HTML (바로 열어 보기)
```bash
python3 scripts/build.py
```
- 결과: `downloads/parkgolf-lockquiz.html` (외부 CDN 0, 파일 하나로 오프라인 동작)
- 문항 데이터는 `<script id="bankData" type="application/json">` 안에 내장됩니다.
- 소스: `src/index.html` + `src/style.css` + `src/app.js` → `www/index.html` / `downloads/parkgolf-lockquiz.html`

### 3-2. 아이콘 재생성
```bash
python3 scripts/make-icons.py
```
- 3D 에메랄드·골드 자물쇠 + 골프공: `resources/icon.png`(1024), `icon-foreground.png`, `icon-background.png`, `www/icon-192.png`·`icon-512.png`·`icon-maskable-512.png`, `downloads/parkgolf-lockquiz-icon-1024.png`

### 3-3. 국가자격 연습 문항 수정
```bash
python3 scripts/make_national_tracks.py   # data/national_tracks.json 재생성
python3 scripts/build.py                  # HTML 재빌드
```

### 3-4. 자동 테스트 · 패키지 검증
```bash
# jsdom 기능 테스트 (319개 체크)
/workspace/.tools/nodejs/nodejs/bin/node tests/test_lockquiz.js
# 패키지 무결성 점검
python3 scripts/verify-package.py
```
- jsdom 테스트 항목: 857문항 전수 무결성(cert 814문항 100% 동일성 · 금지 출처 키워드 0건 · 팩트체크 삭제 8문항 미포함) · OX/단답/구술 풀이 · 자가 채점 · 오답 노트 · 복습함 · 스트릭 · 네이티브 TTS 스텁 호출·정지·옵션(ko-KR 0.95/1.0/ambient)·Web Speech 폴백·텍스트 정제(OX→오 엑스·HTML/이모지 제거)·해설/모범 답안 읽기 · 복습/문제은행 필터(유형 4 × 트랙 7 × 모드 3)·검색·통계 · 연습 플레이어 · 60초 OX 타임어택(콤보·최고 기록) · 알림 설정 저장 + 네이티브 플러그인 스텁 호출 · 다크/라이트/글씨 3단계 · JSON 백업/복원 3단 경로 · 잠금 분야 시트 · 목표 달성·보너스 · localStorage 영속성.

---

## 4. GitHub 저장소 → APK 빌드 (주연님 단계별 안내)

> Pickle 의 GitHub 연결에는 `workflows` 쓰기 권한이 없어서 **워크플로 파일(`.github/workflows/android-build.yml`)은 GitHub 웹에서 직접** 넣어야 합니다(파크골프의 모든 것 앱과 같은 방식).

1. **저장소 만들기** — https://github.com/new
   - Repository name: **`parkgolf-lockquiz`** (추천)
   - Public 권장(Actions 무료 시간 제한 없음) · Initialize 옵션(README/.gitignore)은 체크하지 말 것.
2. **파일 올리기** — 이 프로젝트 폴더(`work/parkgolf-lockquiz/`)에서 `android/`·`node_modules/`·`screenshots/`를 뺀 나머지를 저장소에 push:
   ```
   .github/  .gitignore  PRIVACY-POLICY-TEMPLATE.md  README-KO.md  capacitor.config.json
   package.json  package-lock.json  data/  resources/  scripts/  src/  tests/  www/
   ```
   - Pickle 이 연결된 GitHub 계정(`mangrove2079`)으로 저장소 생성·push 를 도와줄 수 있습니다. 단 `.github/workflows/android-build.yml` 은 push 가 막히면 아래처럼 웹에서 만드세요.
3. **워크플로 파일 넣기 (웹)** — 저장소 → `Add file` → `Create new file` → 파일 이름 `.github/workflows/android-build.yml` → 이 프로젝트의 `.github/workflows/android-build.yml` 내용을 그대로 붙여넣기 → `Commit changes`.
4. **APK 빌드** — 저장소 상단 **Actions** 탭 → `Android Debug APK Build` → `Run workflow` → `Run workflow` (약 3~6분).
   - 성공하면 실행 화면 아래 **Artifacts** 에서 `parkgolf-lockquiz-debug-apk` 를 내려받습니다 → 압축을 풀면 `app-debug.apk`.
5. **폰에 설치** — APK를 폰으로 옮겨 "출처를 알 수 없는 앱 설치" 허용 후 설치.
   - 디버그 APK는 빌드마다 서명이 새로 생겨 이전 버전 위에 덮어 설치되지 않을 수 있습니다. 그럴 땐 기존 앱을 지우고 설치하세요(학습 기록은 백업 JSON으로 옮길 수 있어요).
6. **알림 권한** — 앱 첫 실행 후 `⏰ 알림 · 설정` 에서 알림 시간을 켜고 `⏰ 알림 예약 적용` → Android 13+ 알림 권한 팝업을 허용하세요.

### 워크플로가 하는 일 (`android-build.yml`)
1) checkout → 2) Node 20 → 3) JDK 17 → 4) Android SDK 34 → 5) `npm install` → 6) `npx cap add android` → 7) `python3 scripts/patch-android-manifest.py` → 8) `npx cap sync android` → 9) `./gradlew assembleDebug` → 10) APK 확인 → 11) 아티팩트 업로드.

### `scripts/patch-android-manifest.py` 가 하는 일
- 권한 추가(중복 없이 정확히 1회): `INTERNET`, `POST_NOTIFICATIONS`(Android 13+ 알림), `RECEIVE_BOOT_COMPLETED`(재부팅 후 예약 알림 복원).
- **금지 권한 0건 검사**: `SYSTEM_ALERT_WINDOW`, `USE_FULL_SCREEN_INTENT`, `DISABLE_KEYGUARD`, `WRITE_SETTINGS`, `SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM`, `REQUEST_INSTALL_PACKAGES`, `QUERY_ALL_PACKAGES` — 앱 매니페스트와 `node_modules/@capacitor/*` 플러그인 매니페스트에 하나라도 있으면 **즉시 실패**합니다.
- **런처 이름**: `strings.xml` 의 `app_name`·`title_activity_main` 을 `파크퀴즈`(4자)로 패치합니다(`capacitor.config.json` `appName` 도 `파크퀴즈`).
  - 참고: `@capacitor/local-notifications` 자체 매니페스트가 `WAKE_LOCK` 과 알림 복원 리시버(`com.capacitorjs.plugins.localnotifications.LocalNotificationRestoreReceiver`)를 병합합니다. 그래서 이 스크립트는 리시버를 따로 넣지 않습니다(중복·오타 방지).
- 런처 아이콘 교체: `resources/icon.png`(3D 에메랄드·골드 자물쇠+골프공)로 `mipmap-*` 의 `ic_launcher`·`ic_launcher_round`·`ic_launcher_foreground` 와 적응형 배경(`#0E5A41 → #04231A`)을 생성. Pillow 가 없으면 순수 Python PNG 경로로 폴백.

### 사용 플러그인 (모두 Capacitor 6 호환)
| 플러그인 | 버전 | 용도 |
|---|---|---|
| `@capacitor/core` · `@capacitor/android` · `@capacitor/cli` | `^6.2.4` | Capacitor 6 |
| `@capacitor/local-notifications` | `^6.1.3` | 매일 정해진 시간 알림(최대 3개) · 알림 탭 시 잠금 화면 열기 |
| `@capacitor/filesystem` | `^6.0.4` | 학습 기록 JSON 을 CACHE 에 저장 |
| `@capacitor/share` | `^6.0.4` | 저장한 JSON 파일을 공유 시트로 내보내기 |
| `@capacitor-community/text-to-speech` | `^5.1.0` | 실기기 안드로이드 네이티브 한국어 읽어주기(ko-KR · rate 0.95 · pitch 1.0 · category ambient · `stop()`). ※ 6.x/5.1.0 확인 결과 Capacitor 6 호환은 5.1.0(peer `@capacitor/core ^6.0.0`) |
| `@capacitor/assets` (dev) | `^4.0.0` | 스플래시·아이콘 보조 생성 |

### 알림 동작
- 앱: `LocalNotifications.checkPermissions/requestPermissions` → `createChannel({ id:'lockquiz_daily', importance:4 })` → 매일 `schedule.on = {hour, minute}`, id `4100·4101·4102` → 알림 탭(`localNotificationActionPerformed`) 시 잠금 퀴즈 탭으로 이동.
- 웹(브라우저): 플러그인이 없으면 예약하지 않고 **안내 토스트 + 설정 저장**으로 안전하게 폴백합니다(APK 에서 실제 알림).
- 정확한 분 단위 보장이 필요 없는 매일 알림이라 `SCHEDULE_EXACT_ALARM` 은 쓰지 않습니다(Play 정책상 안전).

---

## 5. Play Store 등록 메모

- **앱 이름(런처)**: `파크퀴즈` · 스토어 제목 `파크골프 자격증 잠금퀴즈` / **패키지**: `com.khslab.parkgolflockquiz` / **버전**: `1.0.0`
- **권한**: 알림(`POST_NOTIFICATIONS`)만 요청. 위치·카메라·연락처·오버레이 없음. → Play Console "앱 액세스/권한" 질문에서 오버레이·포그라운드 서비스 없음으로 답변.
- **데이터 안전성**: 수집·공유하는 개인정보 없음. 모든 학습 기록은 기기 `localStorage` 에만 저장. (앱 내 백업 파일은 사용자가 직접 내보내는 것)
- **광고**: 없음(현재). 추후애드몹을 넣는다면 별도 고지 필요.
- **개인정보처리방침**: `PRIVACY-POLICY-TEMPLATE.md` 를 GitHub Pages 로 공개(예: `https://mangrove2079.github.io/parkgolf-lockquiz/privacy.html`) 후 Play Console 에 등록.
- **콘텐츠 등급 설문**: 폭력·성·도박 등 없음 → 전체 이용가.
- 정식 `.aab` 는 서명 키(keystore)가 필요합니다. 디버그 APK 와 달리 Play 업로드용 서명은 별도 보관하세요.

---

## 6. 프로젝트 구조

```
work/parkgolf-lockquiz/
├─ src/
│  ├─ index.html          화면 3개 + 오버레이(분야 시트·연습·타임어택·붙여넣기·복사창) 템플릿
│  ├─ style.css           KHS_LAB 에메랄드·골드·크림 + 야간 다크/글자 3단계 CSS
│  └─ app.js              앱 로직(IIFE) — 잠금 큐·카드 컴포넌트·복습/타임어택·알림·백업
├─ data/
│  ├─ cert_bank_900.json  파크골프 문제은행 814문항 (출처 정리·2026 공식규정 반영 후)
│  ├─ national_tracks.json 국가자격 연습 43문항
│  └─ bank_stats.json     문항 분포 통계(빌드 시 생성)
├─ www/                   Capacitor webDir (빌드 산출물 + manifest.json + sw.js + 아이콘)
│  └─ index.html          build.py 가 src 를 인라인해 생성
├─ resources/             icon.png(1024) · icon-foreground.png · icon-background.png
├─ scripts/
│  ├─ build.py            단일 HTML 빌드(www + downloads)
│  ├─ make-icons.py       아이콘 생성
│  ├─ make_national_tracks.py  국가자격 연습 문항 생성
│  ├─ patch-android-manifest.py  권한·금지권한 검사·런처 이름(파크퀴즈)·아이콘 교체 (CI 7단계)
│  └─ verify-package.py   패키지 무결성 점검 (139건)
├─ tests/test_lockquiz.js jsdom 자동 기능 테스트 (319건)
├─ screenshots/           headless Chrome 390×844 스크린샷
├─ .github/workflows/android-build.yml
├─ capacitor.config.json  appId com.khslab.parkgolflockquiz · appName 파크퀴즈
├─ package.json · package-lock.json
├─ README-KO.md · PRIVACY-POLICY-TEMPLATE.md · .gitignore
```

산출물(작업 폴더 밖):
- `downloads/parkgolf-lockquiz.html` — 단일 실행 HTML
- `downloads/parkgolf-lockquiz-android.zip` — Capacitor 안드로이드 프로젝트 zip
- `downloads/parkgolf-lockquiz-icon-1024.png` — 스토어용 1024 아이콘

---

## 7. 학습 기록 저장 · 백업 형식

- 저장 위치: `localStorage["parkgolfLockQuiz_v1"]`
- 구조(요약):
  ```json
  {
    "v": 1,
    "settings": { "goal": 10, "theme": "dark", "font": "normal", "lockTrack": "all",
                  "times": [{ "on": false, "time": "08:00" }, { "on": false, "time": "12:30" }, { "on": true, "time": "20:30" }] },
    "hist":  { "ox1": { "c": 1, "w": 1, "last": "2026-12-24" } },
    "wrong": { "sh12": true },
    "fav":   { "or5": true },
    "streak": { "last": "2026-12-24", "count": 4, "best": 4 },
    "daily": { "2026-12-24|all": { "ids": ["ox1", "..."], "pos": 4, "done": 4, "correct": 1 } },
    "bestTA": { "score": 22, "combo": 2, "correct": 2, "date": "2026-12-24" }
  }
  ```
- 백업 파일: `parkgolf-lockquiz-backup-YYYYMMDD.json` — `{ app:"parkgolf-lockquiz", appVersion, schema:1, exportedAt, state:{...} }`
- 내보내기 3단: ① Capacitor `Filesystem.writeFile(CACHE)` + `Share.share` → ② `<a download>` → ③ 복사창(모달 textarea)
- 가져오기 2경로: 파일 선택(`FileReader.readAsText`) / 붙여넣기 모달. 다른 앱의 JSON·깨진 JSON 은 거부하고 학습 항목 id·설정값을 검증해 안전하게 병합합니다.

---

## 8. 알려진 참고사항

- `npm install` 시 `@capacitor/assets@4.x` 가 Node ≥20.9 를 요구해 Node 18 환경에서 `EBADENGINE` 경고가 납니다. GitHub Actions 는 Node 20 을 쓰므로 문제없고, 이 프로젝트는 `@capacitor/assets` 없이도 아이콘·빌드가 모두 동작합니다(`scripts/make-icons.py`·`patch-android-manifest.py` 사용).
- 디버그 APK 는 빌드마다 임시 디버그 키로 서명되어 이전 설치본 위에 덮어쓰기되지 않을 수 있습니다.
- 읽어주기(`🔊 읽어주기`)는 ① Capacitor `TextToSpeech` 네이티브 플러그인(실기기, `ko-KR`·`rate 0.95`·`pitch 1.0`·`category ambient`) → ② 브라우저 `speechSynthesis` 폴백 → ③ 둘 다 없을 때만 안내 토스트 순서입니다. 버튼을 다시 누르면 `stop()`으로 정지합니다. 기기에 한국어 음성 데이터가 없으면 설치 안내 토스트가 뜹니다. 피드백의 `🔊 해설 듣기`·`🔊 모범 답안 듣기`와 문제은행의 `🔊 읽기`·`🔊 문제·해설 듣기`에서도 같은 TTS로 읽습니다(HTML·이모지 제거, OX→오 엑스 정제).
- `www/index.html` 은 `scripts/build.py` 산출물입니다. 직접 고치지 말고 `src/` 를 고친 뒤 다시 빌드하세요.
