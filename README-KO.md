# ⛳ 파크퀴즈 (파크골프 자격증 문제은행)

> **시험에 집중! 파크퀴즈** — 파크골프 1,114문항(기존 OX·단답·구술 814 + 공식 규정 기반 4지선다 300) + 생체·노인·유소년 필기 9과목 4지선다 900문항 + 국가자격 구술·실기 연습 43문항 = **총 2,057문항**

- 앱 ID: `com.khslab.parkgolflockquiz`
- 앱 이름(런처): **`파크퀴즈`** · 패키지 문서 제목: `파크퀴즈 — 파크골프 자격증 문제은행`
- 버전: **`4.1.0`** (v4.1: 파크골프 4지선다 300 · 필기 9과목 4지선다 900 · 🔥 핵심 빈출 유형 필터 · priority 배지)
- 배포 형태: **Capacitor 6.2.4** 안드로이드 앱 + **단일 실행 HTML**(외부 CDN 0, 100% 오프라인)
- 문의: `khslab@naver.com`

---

## 1. 어떤 앱인가요?

파크골프 지도자·심판·구술 시험과 **생활스포츠지도사 2급 · 노인스포츠지도사 · 유소년스포츠지도사** 필기 시험을 한 앱에서 준비하는 문제은행 앱입니다.
`SYSTEM_ALERT_WINDOW`(다른 앱 위에 표시) · 강제 잠금화면 오버레이 권한은 **일절 쓰지 않습니다.** 풀스크린 퀴즈 UX + 밀어서 해제 + 정해진 시간 로컬 알림(탭하면 오늘의 1문제가 바로 열림) 방식입니다.

### 하단 탭 5개
1. **🔒 잠금 퀴즈** — 실시간 큰 시계·날짜·오늘 목표 진행률·연속 학습일 / 오늘의 문제 카드(OX·단답·구술·**4지선다**) / 해설·모범 답안 읽어주기(Android 네이티브 TTS → Web Speech 폴백, 탭·화면·백그라운드 전환 시 자동 정지) / ☆ 복습함 · ✗ 오답 노트 / 밀어서 잠금 해제
2. **📚 파크골프** — 파크골프 **1,114문항** 문제은행. 정직한 트랙 탭 `전체 1,114 · 기초 규칙 223 · 심화 규칙·판정 225 · 지도자 297 · 심판 369 · 📖 파크구술 235` + 유형 필터(**전체 / OX 294 / 단답 285 / 구술·면접 235 / 4지선다 300**) + **🔥 핵심 빈출만 풀기 / 전체** 필터 + 오답 노트/즐겨찾기 + 키워드 검색 + 통계 + 60초 OX 타임어택. 4지선다 카드는 정답·해설·`ref` 조항을 함께 보여 줍니다.
3. **📝 생체 필기** — **생체·노인·유소년 필기 9과목 4지선다 900문항**(과목별 100문항) + 국가자격 구술·실기 연습 43문항 분리. **🔥 핵심 빈출만 풀기 / 전체** 필터와 과목별 `핵심 / 높음 / 심화` 배지. 4지선다 카드: 보기 ①~④ 버튼(최소 높이 48px) → 정답 초록/오답 빨강 → 해설 → 다음 문제 흐름
4. **📥 공식 기출** — 국민체육진흥공단 체육지도자 자격검정원 **필기시험 문제·정답 게시판**(2026년도 문제지·최종정답 PDF 무료) · 공식 홈페이지 · 연간 일정 · 자격제도 안내 / **대한파크골프협회 자격증 안내 · 공식 홈페이지** / 저작권 안내. 모든 링크는 새 창(외부 브라우저)으로 열립니다. (6개 공식 링크 유지)
5. **⏰ 설정** — 하루 목표(5/10/20/30), 알림 시간 최대 3개, 다크/라이트 테마, 글자 크기 3단계, 학습 기록 JSON 백업·복원, 문의

### 테마
- 딥에메랄드 `#0B3D2E` · 골드 `#D4AF37` · 크림 `#F8F4E8`
- `html[data-theme]` 야간 다크(OLED `#04090A`) ↔ 에메랄드·크림 라이트
- `html[data-font]` 글자 크기 3단계(`normal` 16px · `large` 18.5px · `xlarge` 21px)

---

## 2. 문항 구성 (총 2,057문항 · 100% 오프라인 내장)

| 구분 | 수량 | 비고 |
|---|---:|---|
| 파크골프 기존 문제은행 | 814 | `data/cert_bank_900.json` — 2026-12-24 출처 정리 + 2026.07.14 검정규정 팩트체크 반영 후 원문 그대로 보존 (OX 294 · 단답 285 · 구술 235) |
| 파크골프 공식 규정 4지선다 | 300 | `data/parkgolf_mc_300.json` — 기초 규칙·심화 규칙·판정·지도자·심판 각 75 (`pg-mc-001~300`), priority core 66 · high 136 · deep 98 |
| 생체·노인·유소년 필기 4지선다 | 900 | `data/written_bank.json` — 9과목 × 100문항, 실제 기출 수준 자체 제작, priority core 342 · high 378 · deep 180 |
| 국가자격 구술·실기 연습 | 43 | `data/national_tracks.json` — 생활 14 · 노인 15 · 유소년 14 (OX 18 · 단답 15 · 구술 10) |
| **합계** | **2,057** | OX 312 · 단답 300 · 구술·면접 245 · 4지선다 1,200 (파크 300 + 필기 900) |

### 2-1. 파크골프 정직한 트랙 (실제 출처·과목 기준)
| 탭/트랙 | 문항 수 | 내용 |
|---|---:|---|
| 전체 | 1,114 | 기존 814 + 공식 규정 4지선다 300 |
| **기초 규칙** | 223 | 기존 기초 규칙 148 + 4지선다 75 |
| **심화 규칙·판정** | 225 | 기존 심화 규칙·판정 150 + 4지선다 75 |
| **지도자** | 297 | 기존 지도자 222 + 4지선다 75 |
| **심판** | 369 | 기존 심판 294 + 4지선다 75 |
| **📖 파크구술** | 235 | 파크골프 기존 814 중 `type === 'oral'` 전체를 모아 보는 전용 탭/필터 |

> ⚠️ **정직 안내**: 협회가 1·2급 기출문제를 별도 PDF로 공개하지 않으므로, **공식 규정·검정지침 원문을 과목별로 정리한 학습 문제은행**임을 앱 안에 표시합니다. 새 4지선다 300문항도 `대한파크골프협회 공식 규정·지침 기반 · 자체 제작 4지선다` 출처이며 기출 원문이 아닙니다.

### 2-2. 생체 · 노인 · 유소년 필기 9과목 4지선다 (과목별 100문항 = 900)
| 과목 | 트랙 | 수 | 핵심 빈출(core) |
|---|---|---:|---:|
| 스포츠교육학 · 한국체육사 · 운동역학 · 운동생리학 · 스포츠사회학 · 스포츠심리학 · 스포츠윤리 | 공통 7과목 (`life`) | 700 | 266 |
| 노인체육론 (노인스포츠지도사 필수) | `senior` | 100 | 38 |
| 유아체육론 (유소년스포츠지도사 필수) | `youth` | 100 | 38 |

- 각 문항: `id` · `subject` · `track` · `q` · `choices`(4개) · `ans`(0~3) · `exp`(핵심 개념 1~2줄 해설) · `ref` · `src` = `체육지도자 필기 핵심 개념 · 자체 제작 4지선다` · `priority` = `core` / `high` / `deep`
- v4.0의 필기 180문항(`w-*-01~20`)은 **원문 그대로** 포함하고, 과목별 21~100번을 새로 보강했습니다(정답 위치 과목별 균형: ①~④ 각 225).
- `priority`는 시험 빈출도를 바탕으로 자체 분류한 **핵심 빈출 유형**입니다 — 앱에는 `핵심 / 높음 / 심화` 배지와 `🔥 핵심 빈출만 풀기` 필터로 표시하며, **기출 문제라고 표기하지 않습니다**.
- **공식 기출 원문이 아니며**, 공식 문제지·최종정답 PDF는 `https://sqms.kspo.or.kr/exam/wrQnaList.kspo` 에서 무료로 내려받습니다.

### 2-3. 공식 기출·자격 링크 (모두 새 창 · `target="_blank" rel="noopener noreferrer"`)
- 국민체육진흥공단 체육지도자 자격검정원 필기시험 문제·정답: https://sqms.kspo.or.kr/exam/wrQnaList.kspo
- 스포츠지도사 공식 홈페이지: https://sqms.kspo.or.kr/main/main.kspo
- 연간 일정 계획: https://sqms.kspo.or.kr/info/schedPlan.kspo
- 자격제도 안내: https://sqms.kspo.or.kr/info/licenseInfo.kspo
- 대한파크골프협회 자격증 안내: https://www.kpga7330.com/park-golf/certification
- 대한파크골프협회 공식 홈페이지: https://www.kpga7330.com/

> ⚠️ **저작권 준수**: 공식 기출 PDF 원문은 전재하지 않았습니다. `KHS_LAB`·`KHS`·`국민건강안전연구소`·`스포츠안전재단`·`안전교실`·`EP.` 키워드가 붙은 문항은 0건이며 `scripts/build.py` 가 빌드 시 강제합니다. 문항 본문에 `기출` 원문 주장 표현도 0건입니다. 팩트체크 삭제 8문항(`ox219`·`ox231`·`ox254`·`sh205`·`sh206`·`sh244`·`or124`·`or184`)은 미포함입니다.

### 2-4. 잠금 퀴즈 데일리 큐 규칙
- 날짜 + 분야 시드로 매일 같은 문제 세트를 뽑습니다. 이용 가능한 유형에만 가중치(OX 4 · 단답 3 · 구술 2 · 4지선다 4)를 두고 최소 1문제씩, 가중 라운드 로빈으로 섞습니다.
- 전체 분야(목표 10)면 OX 3 · 4지선다 3 · 단답 2 · 구술 2 형태로 매일 4유형이 모두 나옵니다. 생체 필기 트랙은 4지선다만, 파크구술 트랙은 구술만 나옵니다.
- 목표를 다 채우면 `🎉 오늘 목표 달성!` 배너와 보너스 문제가 이어집니다.

---

## 3. 만드는 방법 (빌드)

### 3-1. v4.1 새 문제은행 반입
```bash
python3 scripts/import_v41_banks.py
# downloads/kspo-written-900.json → data/written_bank.json (900)
# downloads/parkgolf-mc-300.json  → data/parkgolf_mc_300.json (300)
```
- 원본 `downloads/` 두 파일은 수정하지 않습니다.
- `data/cert_bank_900.json`(814) · `data/national_tracks.json`(43)은 v4.0 그대로 보존합니다.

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
/workspace/.tools/nodejs/nodejs/bin/node tests/screenshot.cjs      # headless Chrome 390×844 → screenshots/v41-*.png
```
- jsdom 테스트: 2,057문항 전수 무결성(cert 814 동일 · 필기 900 JSON 일치 · 파크골프 4지선다 300 JSON 일치 · 금지 출처 0 · priority 합계 408/514/278 · 트랙 분포) · OX/단답/구술/**4지선다** 풀이 · **4지선다 필터 300** · **🔥 핵심 빈출 필터 66 / 342** · **priority 배지 핵심/높음/심화** · 과목+핵심 조합 · TTS 자동 정지(visibilitychange·pagehide·appStateChange·탭 전환·문제 전환·목록 필터 재렌더) · 공식 링크 6개 · 잠금 분야 시트 8개 · 목표 달성·보너스 · localStorage 영속성.
- 스크린샷: `screenshots/v41-01-home.png` ~ `v41-08-track-sheet.png` (홈 2,057, 파크골프 4지선다 필터, 해설+ref, 파크 핵심 빈출, 생체 필기 9과목×100, 필기 핵심 빈출, 4지선다 정오답·해설, 분야 시트).

---

## 4. GitHub 저장소 → APK 빌드

> Pickle 의 GitHub 연결에는 `workflows` 쓰기 권한이 없어서 **워크플로 파일(`.github/workflows/android-build.yml`)은 건드리지 않습니다.**

1. `mangrove2079/parkgolf-lockquiz` `main` 에 push → GitHub Actions `Android Debug APK Build` 자동 실행 (또는 Actions 탭에서 `Run workflow`).
2. 성공하면 Artifacts `parkgolf-lockquiz-debug-apk` → `app-debug.apk` (→ `downloads/parkgolf-apk/parkgolf-lockquiz-v4-1.apk` 로 저장).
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

- **앱 이름(런처)**: `파크퀴즈` · **패키지**: `com.khslab.parkgolflockquiz` · **버전**: `4.1.0`
- **권한**: 알림(`POST_NOTIFICATIONS`)만 요청. 위치·카메라·연락처·오버레이 없음.
- **외부 링크**: `sqms.kspo.or.kr`(국민체육진흥공단), `www.kpga7330.com`(대한파크골프협회) — 새 창/외부 브라우저.
