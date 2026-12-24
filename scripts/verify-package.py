#!/usr/bin/env python3
"""「파크골프 자격증 잠금퀴즈」 안드로이드 패키지 자동 점검 스크립트.

검사 항목:
  1. 필수 파일 존재 (www · resources · scripts · workflow · README · 개인정보처리방침)
  2. JSON / YAML 파싱 + capacitor.config · package.json · manifest.json 내용
  3. www/index.html
     - 금지 토큰(prompt:, 피클, SYSTEM_ALERT_WINDOW) 0건 · 외부 CDN 리소스 0건
     - HTML id 중복 0건 · 모든 getElementById("X") 대상 id 존재
     - 필수 UI id 존재 (잠금·복습·설정 화면)
     - 인라인 스크립트 문법(node --check)
     - 문항 데이터 857 = OX 312 + 단답 300 + 구술·면접 245 (2026 공식규정 반영 후: cert 814 + 국가자격 43)
       · cert_bank_900.json 814문항 반영 · 금지 출처 키워드(KHS_LAB·스포츠안전재단·안전교실·EP.) 0건
       · 2026 팩트체크 삭제 8건(ox219·ox231·ox254·sh205·sh206·sh244·or124·or184) 미포함
  4. manifest.json 아이콘 · PNG 해상도
  5. 단일 실행 HTML(downloads/parkgolf-lockquiz.html) 존재·내용 일치
  6. GitHub Actions 워크플로 필수 단계 포함 · SYSTEM_ALERT_WINDOW 금지 가드 포함
  7. patch-android-manifest.py 정적 점검 (POST_NOTIFICATIONS 추가 · 금지 권한 검사)

실행: python3 scripts/verify-package.py
"""
import json
import re
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DL = ROOT.parent.parent / "downloads"
ERRORS = []
PASSES = []


def ok(msg):
    PASSES.append(msg)
    print("  [OK] " + msg)


def fail(msg):
    ERRORS.append(msg)
    print("  [FAIL] " + msg)


def check_file(rel):
    if (ROOT / rel).exists():
        ok(f"파일 존재: {rel}")
    else:
        fail(f"파일 없음: {rel}")


REQUIRED_IDS = [
    "clockTime", "clockDate", "goalProg", "goalBar", "streakTxt", "streakSub", "trackInfo", "trackPillText", "btnTrackSheet",
    "doneBanner", "doneBannerTxt", "btnDoneReview", "qCard", "btnFav", "btnSpeak", "btnGoWrong", "swipeHint", "unlockBar", "unlockKnob", "unlockText",
    "scrReview", "searchInput", "btnSearchClear", "typeChips", "trackChips", "modeChips", "cntOx", "cntShort", "cntOral", "cntWrong", "cntFav",
    "stAcc", "stAccBar", "stDone", "stDoneBar", "stNumbers", "btnStartWrongPractice", "btnStartFavPractice", "btnTimeAttack", "taBest", "searchInfo", "bankList", "btnLoadMore",
    "scrSettings", "goalSeg", "timeToggle1", "timeToggle2", "timeToggle3", "timeInput1", "timeInput2", "timeInput3", "btnApplyNotif", "notifStatus",
    "btnThemeDark", "btnThemeLight", "fontSeg", "btnCopyEmail", "btnExport", "btnImport", "fileImport", "btnPasteImport", "backupStatus", "settingsTrackName",
    "sheetTrack", "sheetTrackList", "sheetClose", "modalPractice", "practiceCard", "btnPracticeNext", "btnPracticeFav", "btnPracticeClose",
    "modalTA", "btnTAStart", "taTime", "taScore", "taCombo", "taCorrect", "taQ", "taO", "taX", "taFeedback", "btnTAEnd", "taResult", "btnTARetry", "btnTAFinish", "btnTAClose", "taBestIn", "taPoolInfo",
    "modalPaste", "pasteArea", "btnDoPasteImport", "modalCopy", "copyOut", "btnCopyOut", "toast", "tabbar"
]


def main():
    print("== 1. 필수 파일 존재 ==")
    for rel in [
        "README-KO.md", "PRIVACY-POLICY-TEMPLATE.md", "package.json", "package-lock.json", "capacitor.config.json",
        ".github/workflows/android-build.yml", ".gitignore",
        "www/index.html", "www/manifest.json", "www/sw.js",
        "www/icon-192.png", "www/icon-512.png", "www/icon-maskable-512.png",
        "resources/icon.png", "resources/icon-foreground.png", "resources/icon-background.png",
        "scripts/patch-android-manifest.py", "scripts/build.py", "scripts/make-icons.py", "scripts/verify-package.py",
        "data/cert_bank_900.json", "data/national_tracks.json", "data/bank_stats.json",
        "src/index.html", "src/style.css", "src/app.js",
        "tests/test_lockquiz.js",
    ]:
        check_file(rel)
    for fp in (DL / "parkgolf-lockquiz.html", DL / "parkgolf-lockquiz-icon-1024.png"):
        if fp.exists():
            ok(f"파일 존재: downloads/{fp.name}")
        else:
            print(f"  [SKIP] downloads/{fp.name} 없음 — 압축 해제된 저장소 단독 환경(작업 공간 밖 산출물)")

    print("== 2. JSON / YAML 파싱 ==")
    manifest = cfg = pkg = stats = None
    try:
        manifest = json.loads((ROOT / "www/manifest.json").read_text(encoding="utf-8"))
        ok("www/manifest.json JSON 파싱 성공")
    except Exception as e:
        fail(f"www/manifest.json 파싱 실패: {e}")
    try:
        cfg = json.loads((ROOT / "capacitor.config.json").read_text(encoding="utf-8"))
        ok("capacitor.config.json JSON 파싱 성공")
    except Exception as e:
        fail(f"capacitor.config.json 파싱 실패: {e}")
    try:
        pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
        ok("package.json JSON 파싱 성공")
    except Exception as e:
        fail(f"package.json 파싱 실패: {e}")
    try:
        stats = json.loads((ROOT / "data/bank_stats.json").read_text(encoding="utf-8"))
        ok("data/bank_stats.json JSON 파싱 성공")
    except Exception as e:
        fail(f"data/bank_stats.json 파싱 실패: {e}")

    try:
        import yaml
        wf = yaml.safe_load((ROOT / ".github/workflows/android-build.yml").read_text(encoding="utf-8"))
        ok("android-build.yml YAML 파싱 성공")
        triggers = wf.get("on", wf.get(True))
        if isinstance(triggers, dict) and "workflow_dispatch" in triggers and "push" in triggers:
            ok("워크플로 트리거: workflow_dispatch + push")
        else:
            fail(f"워크플로 트리거 확인 실패: {triggers}")
        steps = wf["jobs"]["build-debug-apk"]["steps"]
        run_text = "\n".join(str(s.get("run", "")) + " " + str(s.get("uses", "")) for s in steps)
        for need in ["actions/checkout", "actions/setup-node", "actions/setup-java", "npm install",
                     "cap add android", "patch-android-manifest.py", "cap sync android",
                     "assembleDebug", "upload-artifact"]:
            (ok if need in run_text else fail)(f"워크플로 단계 포함: {need}" if need in run_text else f"워크플로 단계 누락: {need}")
        raw_wf = (ROOT / ".github/workflows/android-build.yml").read_text(encoding="utf-8")
        if '! grep -q "SYSTEM_ALERT_WINDOW"' in raw_wf:
            ok("워크플로에 SYSTEM_ALERT_WINDOW 금지 가드 포함")
        else:
            fail("워크플로에 SYSTEM_ALERT_WINDOW 금지 가드 없음")
        if 'node-version: "20"' in raw_wf:
            ok("워크플로 Node 20 설정")
        else:
            fail("워크플로 Node 20 설정 없음")
        if 'java-version: "17"' in raw_wf:
            ok("워크플로 Java 17 설정")
        else:
            fail("워크플로 Java 17 설정 없음")
        if "parkgolf-lockquiz-debug-apk" in raw_wf:
            ok("워크플로 아티팩트 이름: parkgolf-lockquiz-debug-apk")
        else:
            fail("워크플로 아티팩트 이름 확인 실패")
    except ImportError:
        print("  [SKIP] PyYAML 없음 — YAML 파싱 검사 생략")
    except Exception as e:
        fail(f"android-build.yml 파싱 실패: {e}")

    print("== 3. www/index.html 검사 ==")
    html = (ROOT / "www/index.html").read_text(encoding="utf-8")
    for token, label in [("prompt:", "prompt: 스킴"), ("피클", "피클 문구"), ("SYSTEM_ALERT_WINDOW", "SYSTEM_ALERT_WINDOW 문자열")]:
        n = html.count(token)
        (ok if n == 0 else fail)(f"{label} 잔존 {n}건")

    # 외부 CDN 리소스 0 (앵커 href·JSON 안의 공식 링크 문자열은 제외)
    no_script = re.sub(r'<script id="bankData"[^>]*>.*?</script>', "", html, flags=re.S)
    no_script = re.sub(r"<script[^>]*>.*?</script>", "", no_script, flags=re.S)
    ext_res = re.findall(r'(?:src|href)\s*=\s*"(https?://[^"]+)"', no_script)
    ext_res = [u for u in ext_res if not u.startswith("https://sqms.kspo.or.kr") and not u.startswith("mailto:")]
    if ext_res:
        fail(f"외부 리소스(CDN) 링크 발견: {ext_res}")
    else:
        ok("외부 CDN 리소스 0건 (오프라인 동작)")
    if "<script src" in html.lower() or "@import" in html:
        fail("외부 스크립트/CSS import 존재")
    else:
        ok("외부 <script src>·@import 없음")

    html_markup_only = re.sub(r"<script[^>]*>.*?</script>", "", html, flags=re.S)
    ids = [m.group(1) for m in re.finditer(r'\bid="([^"]+)"', html_markup_only)]
    cnt = Counter(ids)
    dups = {k: v for k, v in cnt.items() if v > 1}
    if dups:
        fail(f"HTML id 중복: {dups}")
    else:
        ok(f"HTML id {len(ids)}개 모두 고유")

    gets = set(re.findall(r'getElementById\(\s*["\']([^"\']+)["\']\s*\)', html))
    missing = sorted(g for g in gets if g not in cnt)
    if missing:
        fail(f"getElementById 대상 누락: {missing}")
    else:
        ok(f"getElementById 대상 {len(gets)}개 모두 존재")

    missing_req = [i for i in REQUIRED_IDS if i not in cnt]
    if missing_req:
        fail(f"필수 UI id 누락: {missing_req}")
    else:
        ok(f"필수 UI id {len(REQUIRED_IDS)}개 존재")

    dyn = set(re.findall(r"\$\('([A-Za-z]+)'\s*\+", html))
    ok(f"동적 id 접두사: {sorted(dyn)}")

    scripts = re.findall(r"<script(?![^>]*\bsrc=)([^>]*)>(.*?)</script>", html, re.S)
    json_scripts = [(a, b) for a, b in scripts if "application/json" in a]
    js_scripts = [b for a, b in scripts if "application/json" not in a]
    if len(json_scripts) == 1 and len(js_scripts) == 1:
        ok("인라인 스크립트 구성: JSON 데이터 1개 + 앱 JS 1개")
    else:
        fail(f"인라인 스크립트 개수 이상: json={len(json_scripts)} js={len(js_scripts)}")

    bank = None
    try:
        bank = json.loads(json_scripts[0][1])
        ok("은행 데이터 JSON 파싱 성공")
    except Exception as e:
        fail(f"은행 데이터 JSON 파싱 실패: {e}")

    if bank:
        ox, sh, oral = bank.get("ox", []), bank.get("short", []), bank.get("oral", [])
        if (len(ox), len(sh), len(oral)) == (312, 300, 245) and len(ox) + len(sh) + len(oral) == 857:
            ok("문항 수: OX 312 · 단답 300 · 구술·면접 245 = 총 857 (파크골프 814 + 국가자격 43)")
        else:
            fail(f"문항 수 불일치: {len(ox)} / {len(sh)} / {len(oral)}")
        allids = [x["id"] for t in (ox, sh, oral) for x in t]
        if len(set(allids)) == 857:
            ok("문항 id 857개 전부 고유")
        else:
            fail(f"문항 id 중복: {len(allids) - len(set(allids))}건")
        # 출처 정리: 금지 키워드 잔존 0건 (대소문자 무관, 전 필드 검사)
        banned_terms = ("khs_lab", "khs", "국민건강안전연구소", "스포츠안전재단", "안전교실", "ep.")
        source_keys = ("q", "a", "exp", "point", "ref", "src", "source", "basis")
        banned_hits = []
        for t in (ox, sh, oral):
            for x in t:
                for k in source_keys:
                    v = x.get(k)
                    if isinstance(v, str) and any(w in v.lower() for w in banned_terms):
                        banned_hits.append(x.get("id") + ":" + k)
        (ok if not banned_hits else fail)("금지 출처 키워드(KHS_LAB·스포츠안전재단·안전교실·EP.) 잔존 0건" if not banned_hits else f"금지 출처 잔존: {banned_hits[:5]}")
        # 원본 cert_bank_900.json(출처 정리 후 822문항) 100% 반영
        cert_raw = json.loads((ROOT / "data/cert_bank_900.json").read_text(encoding="utf-8"))
        cert_ids = [x["id"] for tp in ("ox", "short", "oral") for x in cert_raw[tp]]
        cert_total = len(cert_ids)
        idset = set(allids)
        if cert_total == 814 and all(i in idset for i in cert_ids):
            ok("cert_bank_900.json 814문항 100% 앱에 반영")
        else:
            fail(f"cert_bank_900.json 반영 이상: {cert_total}문항 / 누락 {sum(1 for i in cert_ids if i not in idset)}개")
        nat = [x for t in (ox, sh, oral) for x in t if x.get("src")]
        trc = Counter(x.get("tr") for x in nat)
        if len(nat) == 43 and trc == Counter({"life": 14, "senior": 15, "youth": 14}):
            ok("국가자격 연습 43문항 (생활 14 · 노인 15 · 유소년 14)")
        else:
            fail(f"국가자격 문항 분포 이상: {len(nat)} {dict(trc)}")
        if all(x.get("src") == "자체 핵심 연습 · 저작권 준수" and x.get("official", "").startswith("https://sqms.kspo.or.kr") for x in nat):
            ok("국가자격 43문항 모두 '자체 핵심 연습 · 저작권 준수' 배지 + sqms.kspo.or.kr 공식 링크")
        else:
            fail("국가자격 문항 배지/공식 링크 누락")
        if "nlife-or4" not in idset and "nyouth-or4" not in idset:
            ok("KHS_LAB 근거 2문항(nlife-or4 · nyouth-or4) 삭제 확인")
        else:
            fail("nlife-or4 / nyouth-or4 가 아직 남아 있음")
        fc_deleted = ("ox219", "ox231", "ox254", "sh205", "sh206", "sh244", "or124", "or184")
        left = [i for i in fc_deleted if i in idset]
        (ok if not left else fail)("2026 팩트체크 삭제 8건(ox219·ox231·ox254·sh205·sh206·sh244·or124·or184) 미포함" if not left else f"팩트체크 삭제 문항 잔존: {left}")
        tr_all = Counter(x.get("tr") for t in (ox, sh, oral) for x in t)
        expect_tr = Counter({"p2": 370, "p1": 150, "judge": 294, "life": 14, "senior": 15, "youth": 14})
        if tr_all == expect_tr:
            ok("트랙 분포: 지도사 2급 370 · 지도사 1급 150 · 심판 294 · 생활 14 · 노인 15 · 유소년 14")
        else:
            fail(f"트랙 분포 이상: {dict(tr_all)}")
        if (stats and stats.get("total") == 857 and stats.get("source_cert_preserved") is True
                and stats.get("cert_bank_items") == 814 and stats.get("national_items") == 43
                and stats.get("banned_source_hits") == 0):
            ok("bank_stats.json 이 은행 데이터와 일치(857 · cert 814+국가 43 · 금지 출처 0)")
        else:
            fail("bank_stats.json 불일치")
        # 각 문항 필수 필드
        bad = []
        for tname, arr in (("ox", ox), ("short", sh), ("oral", oral)):
            for x in arr:
                if not (x.get("q") and x.get("cat") and x.get("ref") and x.get("tr")):
                    bad.append(x.get("id"))
                if tname == "ox" and (not isinstance(x.get("a"), bool) or not x.get("exp")):
                    bad.append(x.get("id"))
                if tname == "short" and (not x.get("accept") or not x.get("answer") or not x.get("exp")):
                    bad.append(x.get("id"))
                if tname == "oral" and (not x.get("a") or not x.get("point")):
                    bad.append(x.get("id"))
        if bad:
            fail(f"필수 필드 누락 문항 {len(bad)}개: {bad[:5]}")
        else:
            ok("857문항 필수 필드(질문·분야·근거·해설/정답/모범답안·포인트) 완비")

    for i, sc in enumerate(js_scripts):
        bad_ctrl = [c for c in sc if ord(c) < 32 and c not in "\n\r\t"]
        if bad_ctrl:
            fail(f"스크립트[{i}] 제어문자 {len(bad_ctrl)}개")
        if "</script" in sc.lower():
            fail(f"스크립트[{i}] 내부에 </script 문자열")
        if "\ufffd" in sc:
            fail(f"스크립트[{i}] U+FFFD 깨진 문자")
    ok("스크립트 내부 제어문자·</script>·깨진 문자 없음")

    node = shutil.which("node")
    if not node:
        for cand in ("/workspace/.tools/nodejs/nodejs/bin/node", "/usr/local/bin/node", "/usr/bin/node"):
            if Path(cand).exists():
                node = cand
                break
    if node:
        with tempfile.TemporaryDirectory() as td:
            for i, sc in enumerate(js_scripts):
                f = Path(td) / f"s{i}.js"
                f.write_text(sc, encoding="utf-8")
                r = subprocess.run([node, "--check", str(f)], capture_output=True, text=True)
                (ok if r.returncode == 0 else fail)(f"node --check 앱 스크립트 문법 정상" if r.returncode == 0 else f"node --check 실패: {r.stderr.strip()[:300]}")
            r = subprocess.run([node, "--check", str(ROOT / "www/sw.js")], capture_output=True, text=True)
            (ok if r.returncode == 0 else fail)("node --check sw.js 정상" if r.returncode == 0 else f"node --check sw.js 실패: {r.stderr.strip()[:300]}")
    else:
        print("  [SKIP] node 없음 — JS 문법(node --check) 검사 생략")

    hrefs = re.findall(r'<a\b[^>]*?href="([^"]*)"[^>]*>', html)
    dead = [h for h in hrefs if h.strip() in ("", "#")]
    (ok if not dead else fail)(f"빈 링크(href=\"\") 0건 (정적 href {len(hrefs)}개)" if not dead else f"빈 링크 발견: {dead}")
    ext_links = sorted(set(h.split("?")[0] for h in hrefs if h.startswith("http")))
    ok(f"외부 공식 링크 {len(ext_links)}개: " + ", ".join(ext_links))
    if all("sqms.kspo.or.kr" in u for u in ext_links) and len(ext_links) >= 3:
        ok("공식 기출 링크가 모두 sqms.kspo.or.kr (저작권 준수)")
    else:
        fail("외부 링크가 sqms.kspo.or.kr 로만 구성되지 않음")
    if any(h.startswith("mailto:khslab@naver.com") for h in hrefs):
        ok("문의 메일 링크 mailto:khslab@naver.com")
    else:
        fail("문의 메일 링크 누락")
    for need in ['<link rel="manifest" href="manifest.json">', '<meta name="theme-color" content="#0B3D2E">',
                 'rel="apple-touch-icon"', "serviceWorker.register('./sw.js')",
                 "#0B3D2E", "#D4AF37", "#F8F4E8", "sqms.kspo.or.kr"]:
        (ok if need in html else fail)(f"필수 요소 포함: {need[:56]}" if need in html else f"필수 요소 누락: {need}")
    # 네이티브 한국어 읽어주기 (v2) 정적 확인
    tts_marks = [
        ("capPlugin('TextToSpeech')", "Capacitor TextToSpeech 플러그인 호출"),
        ("lang: 'ko-KR', rate: 0.95, pitch: 1.0, volume: 1.0, category: 'ambient'", "네이티브 TTS 옵션 ko-KR·0.95·1.0·ambient"),
        ("typeof T.stop === 'function'", "TTS 정지 stop() 호출"),
        ("typeof window.speechSynthesis !== 'undefined'", "Web Speech 폴백 분기"),
        ("이 기기에서는 읽어주기를 지원하지 않아요.", "둘 다 없을 때만 안내 토스트"),
        ("function cleanTtsText", "읽어주기 텍스트 정제 함수"),
        ('js-fb-speak', "해설·모범 답안 읽기 버튼"),
    ]
    for mark, label in tts_marks:
        (ok if mark in html else fail)(f"TTS: {label}" if mark in html else f"TTS 누락: {label} ({mark})")
    if html.count("js-fb-speak") >= 3:
        ok("TTS: 공용 카드 2개(잠금·연습) 피드백 읽기 버튼 마크업 포함")
    else:
        fail("TTS: 피드백 읽기 버튼 마크업 부족")

    print("== 4. manifest.json / capacitor.config.json / package.json 내용 ==")
    if manifest:
        checks = [
            (manifest.get("name") == "파크골프 자격증 잠금퀴즈", "manifest name = 파크골프 자격증 잠금퀴즈"),
            (manifest.get("short_name") == "잠금퀴즈", "manifest short_name = 잠금퀴즈"),
            (manifest.get("start_url") == "./index.html", "manifest start_url = ./index.html"),
            (manifest.get("display") == "standalone", "manifest display = standalone"),
            (manifest.get("theme_color") == "#0B3D2E", "manifest theme_color = #0B3D2E"),
            (manifest.get("background_color") == "#04090A", "manifest background_color = #04090A"),
        ]
        for cond, label in checks:
            (ok if cond else fail)(f"manifest: {label}")
        try:
            from PIL import Image
            for ic in manifest.get("icons", []):
                fp = ROOT / "www" / ic["src"]
                if not fp.exists():
                    fail(f"manifest 아이콘 파일 없음: {ic['src']}")
                    continue
                with Image.open(fp) as im:
                    want = tuple(int(x) for x in ic["sizes"].split("x"))
                    if im.size == want:
                        ok(f"manifest 아이콘 {ic['src']} {ic['sizes']} ({ic.get('purpose')}) 해상도 일치")
                    else:
                        fail(f"manifest 아이콘 {ic['src']} 해상도 불일치: 실제 {im.size} != {want}")
        except Exception as e:
            fail(f"manifest 아이콘 검사 실패: {e}")
    if cfg:
        checks = [
            (cfg.get("appId") == "com.khslab.parkgolflockquiz", "appId = com.khslab.parkgolflockquiz"),
            (cfg.get("appName") == "파크퀴즈", "appName = 파크퀴즈 (런처 이름 4자)"),
            (cfg.get("webDir") == "www", "webDir = www"),
            (cfg.get("android", {}).get("allowMixedContent") is False, "android.allowMixedContent = false"),
        ]
        for cond, label in checks:
            (ok if cond else fail)(f"capacitor.config: {label}")
    if pkg:
        deps = {**pkg.get("dependencies", {}), **pkg.get("devDependencies", {})}
        for name, ver in [("@capacitor/core", "^6.2.4"), ("@capacitor/cli", "^6.2.4"), ("@capacitor/android", "^6.2.4"),
                          ("@capacitor/local-notifications", "^6.1.3"), ("@capacitor/filesystem", "^6.0.4"), ("@capacitor/share", "^6.0.4"),
                          ("@capacitor-community/text-to-speech", "^5.1.0")]:
            (ok if deps.get(name) == ver else fail)(f"package.json 의존성: {name} {deps.get(name, '없음')}" + ("" if deps.get(name) == ver else f" (기대 {ver})"))
        lock = json.loads((ROOT / "package-lock.json").read_text(encoding="utf-8"))
        pk = lock.get("packages", {})
        for name, want in [("@capacitor/local-notifications", "6.1.3"), ("@capacitor/filesystem", "6.0.4"), ("@capacitor/share", "6.0.4"), ("@capacitor/android", "6.2.4"), ("@capacitor/core", "6.2.4"),
                           ("@capacitor-community/text-to-speech", "5.1.0")]:
            got = pk.get("node_modules/" + name, {}).get("version")
            (ok if got == want else fail)(f"package-lock: {name} {got}" + ("" if got == want else f" (기대 {want})"))
        tts_lock = pk.get("node_modules/@capacitor-community/text-to-speech", {})
        peer = (tts_lock.get("peerDependencies") or {}).get("@capacitor/core")
        (ok if peer == "^6.0.0" else fail)(f"TTS 플러그인 Capacitor 6 호환 peer dep: @capacitor/core {peer} (기대 ^6.0.0)")

    print("== 5. 아이콘 해상도 ==")
    try:
        from PIL import Image
        for rel, size in [("resources/icon.png", (1024, 1024)), ("resources/icon-foreground.png", (1024, 1024)),
                          ("resources/icon-background.png", (1024, 1024)), ("www/icon-512.png", (512, 512)),
                          ("www/icon-192.png", (192, 192)), ("www/icon-maskable-512.png", (512, 512))]:
            fp = ROOT / rel
            with Image.open(fp) as im:
                if im.size == size:
                    ok(f"{rel}: {im.size[0]}x{im.size[1]}, {im.mode}, {fp.stat().st_size:,} bytes")
                else:
                    fail(f"{rel}: 해상도 {im.size} != {size}")
        dl_icon = DL / "parkgolf-lockquiz-icon-1024.png"
        if dl_icon.exists():
            with Image.open(dl_icon) as im:
                (ok if im.size == (1024, 1024) else fail)(f"스토어 아이콘 1024: {im.size[0]}x{im.size[1]}")
    except Exception as e:
        fail(f"아이콘 검사 실패: {e}")

    print("== 6. 단일 실행 HTML(downloads/parkgolf-lockquiz.html) ==")
    single = DL / "parkgolf-lockquiz.html"
    if single.exists():
        st = single.read_text(encoding="utf-8")
        ok(f"단일 HTML 크기: {single.stat().st_size:,} bytes")
        if "@CAP_ONLY" not in st and 'href="manifest.json"' not in st:
            ok("단일 HTML: Capacitor 전용 태그 제거됨")
        else:
            fail("단일 HTML에 Capacitor 전용 태그 잔존")
        if 'id="bankData"' in st and "serviceWorker.register" in st and "https://sqms.kspo.or.kr" in st:
            ok("단일 HTML: 문항 데이터·SW 등록 스크립트·공식 링크 포함")
        else:
            fail("단일 HTML 내용 누락")
        bank_single = json.loads(re.search(r'<script id="bankData" type="application/json">(.*?)</script>', st, re.S).group(1))
        if sum(len(v) for v in bank_single.values()) == 857:
            ok("단일 HTML 문항 857개 포함")
        else:
            fail("단일 HTML 문항 수 불일치")
    else:
        print("  [SKIP] downloads/parkgolf-lockquiz.html 없음 — 저장소 단독 환경")

    print("== 7. patch-android-manifest.py 정적 점검 ==")
    patch_src = (ROOT / "scripts/patch-android-manifest.py").read_text(encoding="utf-8")
    checks = [
        ("android.permission.POST_NOTIFICATIONS" in patch_src, "POST_NOTIFICATIONS 권한 추가"),
        ("android.permission.SYSTEM_ALERT_WINDOW" in patch_src and "FORBIDDEN_PERMISSIONS" in patch_src, "SYSTEM_ALERT_WINDOW 금지 목록 포함"),
        ("LocalNotificationRestoreReceiver" not in patch_src, "복원 리시버를 중복 추가하지 않음 (플러그인 매니페스트 병합)"),
        ("assert_forbidden_absent" in patch_src, "금지 권한 검사 함수 포함"),
        ("patch_launcher_icons" in patch_src, "런처 아이콘 교체 포함"),
        ("android.permission.ACCESS_FINE_LOCATION" not in patch_src, "위치 권한 없음"),
        ("DISABLE_KEYGUARD" in patch_src, "DISABLE_KEYGUARD 금지 목록 포함"),
        ("LAUNCHER_APP_NAME = \"파크퀴즈\"" in patch_src and "def patch_app_name" in patch_src, "런처 이름 app_name = 파크퀴즈 패치 포함"),
    ]
    for cond, label in checks:
        (ok if cond else fail)(label)
    # patch_app_name 실제 동작 검증 (임시 strings.xml)
    try:
        import importlib.util
        spec = importlib.util.spec_from_file_location("patch_android_manifest", str(ROOT / "scripts/patch-android-manifest.py"))
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        with tempfile.TemporaryDirectory() as td:
            tdir = Path(td)
            (tdir / "values").mkdir(parents=True)
            (tdir / "values/strings.xml").write_text(
                '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
                '    <string name="app_name">파크골프 자격증 잠금퀴즈</string>\n'
                '    <string name="title_activity_main">파크골프 자격증 잠금퀴즈</string>\n'
                '    <string name="package_name">com.khslab.parkgolflockquiz</string>\n</resources>\n', encoding="utf-8")
            mod.patch_app_name(tdir)
            st = (tdir / "values/strings.xml").read_text(encoding="utf-8")
            ok_bool = ('<string name="app_name">파크퀴즈</string>' in st and '<string name="title_activity_main">파크퀴즈</string>' in st
                       and 'com.khslab.parkgolflockquiz' in st)
            (ok if ok_bool else fail)("patch_app_name() 동작: strings.xml app_name → 파크퀴즈" if ok_bool else f"patch_app_name() 결과 이상: {st[:200]}")
    except Exception as e:
        fail(f"patch_app_name() 동작 검증 실패: {e}")

    print("\n================ 결과 ================")
    print(f"통과 {len(PASSES)}건 / 실패 {len(ERRORS)}건")
    if ERRORS:
        for e in ERRORS:
            print(" - " + e)
        sys.exit(1)
    print("모든 점검 통과 ✅")


if __name__ == "__main__":
    main()
