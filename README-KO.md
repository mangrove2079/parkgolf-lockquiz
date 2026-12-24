# ⛳ 파크퀴즈 (파크골프 자격증 문제은행)

> **시험에 집중! 파크퀴즈** — 파크골프 814문항 + 생체·노인·유소년 필기 9과목 4지선다 180문항 + 국가자격 구술·실기 연습 43문항 = **총 1,037문항**

- 앱 ID: `com.khslab.parkgolflockquiz`
- 앱 이름(런처): **`파크퀴즈`** · 패키지 문서 제목: `파크퀴즈 — 파크골프 자격증 문제은행`
- 버전: **`4.0.0`** (v4: 정직한 과목 개편 · 생체 필기 4지선다 180문항 · 공식 기출 다운로드 탭 · TTS 자동 정지 훅)
- 배포 형태: **Capacitor 6.2.4** 안드로이드 앱 + **단일 실행 HTML**(외부 CDN 0, 100% 오프라인)
- 문의: `khslab@naver.com`

---

## 1. 어떤 앱인가요?

파크골프 지도자·심판·구술 시험과 **생활스포츠지도사 2급 · 노인스포츠지도사 · 유소년스포츠지도사** 필기 시험을 한 앱에서 준비하는 문제은행 앱입니다.
`SYSTEM_ALERT_WINDOW`(다른 앱 위에 표시) · 강제 잠금화면 오버레이 권한은 **일절 쓰지 않습니다.** 풀스크린 퀴즈 UX + 밀어서 해제 + 정해진 시간 로컬 알림(탭하면 오늘의 1문제가 바로 열림) 방식입니다.

### 하단 탭 5개
1. **🔒 잠금 퀴즈** — 실시간 큰 시계·날짜·오늘 목표 진행률·연속 학습일 / 오늘의 문제 카드(OX·단답·구술·**4지선다**) / 해설·모범 답안 읽어주기(Android 네이티브 TTS → Web Speech 폴백) / ☆ 복습함 · ✗ 오답 노트 / 밀어서 잠금 해제
2. **📚 파크골프** — 파크골프 814문항 문제은행. **실제 출처·과목 기준의 정직한 트랙 탭** `전체 814 · 기초 규칙 148 · 심화 규칙·판정 150 · 지도자 222 · 심판 294 · 📖 파크구술 235` + 유형 필터(OX·단답·구술) + 오답 노트/즐겨찾기 + 키워드 검색 + 통계 + 60초 OX 타임어택
3. **📝 생체 필기** — **생체·노인·유소년 필기 9과목 4지선다 180문항**(과목별 20문항) + 국가자격 구술·실기 연습 43문항 분리. 4지선다 카드: 보기 ①~④ 버튼(최소 높이 48px) → 정답 초록/오답 빨강 → 해설 → 다음 문제 흐름
4. **📥 공식 기출** — 국민체육진흥공단 체육지도자 자격검정원 **필기시험 문제·정답 게시판**(2026년도 문제지·최종정답 PDF 무료) · 공식 홈페이지 · 연간 일정 · 자격제도 안내 / **대한파크골프협회 자격증 안내 · 공식 홈페이지** / 저작권 안내. 모든 링크는 새 창(외부 브라우저)으로 열립니다.
5. **⏰ 설정** — 하루 목표(5/10/20/30), 알림 시간 최대 3개, 다크/라이트 테마, 글자 크기 3단계, 학습 기록 JSON 백업·복원, 문의

### 테마
- 딥에메랄드 `#0B3D2E` · 골드 `#D4AF37` · 크림 `#F8F4E8`
- `html[data-theme]` 야간 다크(OLED `#04090A`) ↔ 에메랄드·크림 라이트
- `html[data-font]` 글자 크기 3단계(`normal` 16px · `large` 18.5px · `xlarge` 21px)

---

## 2. 문항 구성 (총 1,037문항 · 100% 오프라인 내장)

| 구분 | 수량 | 비고 |
|---|---:|---|
| 파크골프 문제은행 | 814 | `data/cert_bank_900.json` — 2026-12-24 출처 정리 + 2026.07.14 검정규정 팩트체크 반영 후 원문 그대로 보존 (OX 294 · 단답 285 · 구술 235) |
| 생체·노인·유소년 필기 4지선다 | 180 | `data/written_bank.json` — 9과목 × 20문항, 실제 기출 수준 자체 제작 |
| 국가자격 구술·실기 연습 | 43 | `data/national_tracks.json` — 생활 14 · 노인 15 · 유소년 14 (OX 18 · 단답 15 · 구술 10) |
| **합계** | **1,037** | OX 312 · 단답 300 · 구술·면접 245 · 4지선다 180 |

### 2-1. 파크골프 정직한 트랙 (실제 출처·과목 기준)
| 탭/트랙 | 문항 수 | 내용 |
|---|---:|---|
| 전체 | 814 | 파크골프 문제은행 전체 |
| **기초 규칙** | 148 | `경기규칙` 기초 100+100+98 중 심화 150을 제외한 148 |
| **심화 규칙·판정** | 150 | `경기규칙` 유형별 심화 점수 상위 50문항 (OX 50 · 단답 50 · 구술 50) |
| **지도자** | 222 | `지도자` 과목 전체 (OX 95 · 단답 86 · 구술 41) |
| **심판** | 294 | `심판` 과목 전체 (OX 99 · 단답 99 · 구술 96) |
| **📖 파크구술** | 235 | 파크골프 814 중 `type === 'oral'` 전체를 모아 보는 전용 탭/필터 |

> ⚠️ **정직 안내**: 협회가 1·2급 기출문제를 별도 PDF로 공개하지 않으므로, 기존의 `지도사 1급/2급` 라벨을 없애고 **공식 규정·검정지침 원문을 과목별로 정리한 학습 문제은행**임을 앱 안에 표시합니다.

### 2-2. 생체 · 노인 · 유소년 필기 9과목 4지선다 (과목별 20문항 = 180)
| 과목 | 트랙 | 수 |
|---|---|---:|
| 스포츠교육학 · 한국체육사 · 운동역학 · 운동생리학 · 스포츠사회학 · 스포츠심리학 · 스포츠윤리 | 공통 7과목 (`life`) | 140 |
| 노인체육론 (노인스포츠지도사 필수) | `senior` | 20 |
| 유아체육론 (유소년스포츠지도사 필수) | `youth` | 20 |

- 각 문항: `id` · `subject` · `track` · `q` · `choices`(4개) · `ans`(0~3) · `exp`(핵심 개념 1~2줄 해설) · `ref` · `src` = `체육지도자 필기 핵심 개념 · 자체 제작 4지선다`
- 실제 KSPO 필기 기출 수준(학자·이론·용어·원리 + 헷갈리는 유사 개념 오답 선지)으로 출제하고, 확실한 학술 정설만 담았습니다. 정답 위치는 과목별로 균형 배치했습니다.
- **공식 기출 원문이 아니며**, 공식 문제지·최종정답 PDF는 `https://sqms.kspo.or.kr/exam/wrQnaList.kspo` 에서 무료로 내려받습니다.

### 2-3. 공식 기출·자격 링크 (모두 새 창 · `target="_blank" rel="noopener noreferrer"`)
- 국민체육진흥공단 체육지도자 자격검정원 필기시험 문제·정답: https://sqms.kspo.or.kr/exam/wrQnaList.kspo
- 스포츠지도사 공식 홈페이지: https://sqms.kspo.or.kr/main/main.kspo
- 연간 일정 계획: https://sqms.kspo.or.kr/info/schedPlan.kspo
- 자격제도 안내: https://sqms.kspo.or.kr/info/licenseInfo.kspo
- 대한파크골프협회 자격증 안내: https://www.kpga7330.com/park-golf/certification
- 대한파크골프협회 공식 홈페이지: https://www.kpga7330.com/

> ⚠️ **저작권 준수**: 공식 기출 PDF 원문은 전재하지 않았습니다. `KHS_LAB`·`KHS`·`국민건강안전연구소`·`스포츠안전재단`·`안전교실`·`EP.` 키워드가 붙은 문항은 0건이며 `scripts/build.py` 가 빌드 시 강제합니다. 팩트체크 삭제 8문항(`ox219`·`ox231`·`ox254`·`sh205`·`sh206`·`sh244`·`or124`·`or184`)은 미포함입니다.

### 2-4. 잠금 퀴즈 데일리 큐 규칙
- 날짜 + 분야 시드로 매일 같은 문제 세트를 뽑습니다. 이용 가능한 유형에만 가중치(OX 4 · 단답 3 · 구술 2 · 4지선다 4)를 두고 최소 1문제씩, 가중 라운드 로빈으로 섞습니다.
- 전체 분야(목표 10)면 OX 3 · 4지선다 3 · 단답 2 · 구술 2 형태로 매일 4유형이 모두 나옵니다. 생체 필기 트랙은 4지선다만, 파크구술 트랙은 구술만 나옵니다.
- 목표를 다 채우면 `🎉 오늘 목표 달성!` 배너와 보너스 문제가 이어집니다.

---

## 3. 만드는 방법 (빌드)

### 3-1. 필기 문제은행 재생성
```bash
python3 scripts/make_written_bank.py   # scripts/written_src/*.json → data/written_bank.json (검증 포함)
```
- 과목별 원본: `scripts/written_src/{ped,hist,bio,phy,soc,psy,eth,old,kid}.json` (과목별 20문항)
- 스크립트가 보기 4개·중복·정답 인덱스·해설·금지 출처를 검증하고, 정답 위치를 과목별로 균형 있게 회전합니다(수치 오름차순 보기는 유지).

### 3-2. 단일 실행 HTML
```bash
python3 scripts/build.py
```
- 결과: `www/index.html`(Capacitor), `downloads/parkgolf-lockquiz.html`(단일 실행 HTML), `data/bank_stats.json`
- 소스: `src/index.html` + `src/style.css` + `src/app.js`

### 3-3. 아이콘 재생성 (커스텀 3D 자물쇠 — 변경 없음)
```bash
python3 scripts/make-icons.py
```

### 3-4. 자동 테스트 · 패키지 검증 · 스크린샷
```bash
/workspace/.tools/nodejs/nodejs/bin/node tests/test_lockquiz.js   # jsdom 기능 테스트
python3 scripts/verify-package.py                                  # 패키지 무결성 점검
/workspace/.tools/nodejs/nodejs/bin/node tests/screenshot.cjs      # headless Chrome 390×844 → screenshots/v4-*.png
```
- jsdom 테스트: 1,037문항 전수 무결성(cert 814 100% 동일 · 필기 180 JSON 일치 · 금지 출처 0 · 트랙 분포) · OX/단답/구술/**4지선다** 풀이(정오답 색·해설·다음 문제) · 자가 채점 · 오답 노트 · 복습함 · 스트릭 · 네이티브 TTS 스텁·정지·옵션·폴백·텍스트 정제 · **읽어주기 자동 정지(visibilitychange·pagehide·appStateChange·탭 전환·문제 전환)** · 파크골프 문제은행(정직한 6트랙·파크구술 235·필터·검색·통계) · 생체 필기 9과목(과목 필터·4지선다 풀기·구술·실기 연습 43) · 공식 기출 링크 6개(새 창·noopener) · 타임어택 · 알림 설정 · 테마/글씨 · JSON 백업/복원 · 잠금 분야 시트 8개 · 목표 달성·보너스 · localStorage 영속성.
- 스크린샷: `screenshots/v4-01-home.png` ~ `v4-13-written-light.png` (홈, 분야 시트, 파크 문제은행, 파크구술, 기초 규칙, 생체 필기 9과목, 4지선다 정오답·해설, 공식 기출, 라이트).

---

## 4. GitHub 저장소 → APK 빌드

> Pickle 의 GitHub 연결에는 `workflows` 쓰기 권한이 없어서 **워크플로 파일(`.github/workflows/android-build.yml`)은 건드리지 않습니다.**

1. `mangrove2079/parkgolf-lockquiz` `main` 에 push → GitHub Actions `Android Debug APK Build` 자동 실행 (또는 Actions 탭에서 `Run workflow`).
2. 성공하면 Artifacts `parkgolf-lockquiz-debug-apk` → `app-debug.apk` (→ `downloads/parkgolf-apk/parkgolf-lockquiz-v4.apk` 로 저장).
3. 워크플로 단계: checkout → Node 20 → JDK 17 → Android SDK 34 → `npm install` → `npx cap add android` → `python3 scripts/patch-android-manifest.py` → `npx cap sync android` → `./gradlew assembleDebug` → APK 확인 → 아티팩트 업로드.

### `scripts/patch-android-manifest.py`
- 권한 추가: `INTERNET`, `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`.
- **금지 권한 0건 검사**: `SYSTEM_ALERT_WINDOW`, `USE_FULL_SCREEN_INTENT`, `DISABLE_KEYGUARD`, `WRITE_SETTINGS`, `SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM`, `REQUEST_INSTALL_PACKAGES`, `QUERY_ALL_PACKAGES`.
- 런처 이름: `strings.xml` `app_name`·`title_activity_main` → **`파크퀴즈`**.
- 런처 아이콘: `resources/icon.png`(3D 에메랄드·골드 자물쇠+골프공)로 `mipmap-*` 교체.

### 사용 플러그인 (Capacitor 6 호환)
| 플러그인 | 버전 | 용도 |
|---|---|---|
| `@capacitor/core` · `@capacitor/android` · `@capacitor/cli` | `^6.2.4` | Capacitor 6 |
| `@capacitor/local-notifications` | `^6.1.3` | 매일 정해진 시간 알림(최대 3개) |
| `@capacitor/filesystem` | `^6.0.4` | 학습 기록 JSON CACHE 저장 |
| `@capacitor/share` | `^6.0.4` | JSON 파일 공유 시트 내보내기 |
| `@capacitor-community/text-to-speech` | `^5.1.0` | 네이티브 한국어 읽어주기(ko-KR · rate 0.95 · pitch 1.0 · category ambient · `stop()`) |
| `@capacitor/assets` (dev) | `^4.0.0` | 아이콘 보조 생성 |

- `@capacitor/app` 은 설치하지 않았습니다. `appStateChange` 자동 정지 훅은 `Capacitor.Plugins.App` 이 있을 때만 연결되며, 없으면 `visibilitychange`·`pagehide` 로 백그라운드 전환을 감지합니다(Android WebView 에서도 `visibilitychange` 가 동작).

---

## 5. Play Store 등록 메모

- **앱 이름(런처)**: `파크퀴즈` · **패키지**: `com.khslab.parkgolflockquiz` · **버전**: `4.0.0`
- **권한**: 알림(`POST_NOTIFICATIONS`)만 요청. 위치·카메라·연락처·오버레이 없음.
- **외부 링크**: `sqms.kspo.or.kr`(국민체육진흥공단), `www.kpga7330.com`(대한파크골프협회) — 새 창/외부 브라우저.
