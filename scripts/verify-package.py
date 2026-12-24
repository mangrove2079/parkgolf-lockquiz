#!/usr/bin/env python3
"""「파크퀴즈」 v4.1 패키지 자동 점검 스크립트.

검사 항목:
  1. 필수 파일 존재 (www · resources · scripts · workflow · README · 개인정보처리방침 · 필기/파크골프 4지선다 문제은행)
  2. JSON / YAML 파싱 + capacitor.config · package.json · manifest.json 내용
  3. www/index.html
     - 금지 토큰(prompt:, 피클, SYSTEM_ALERT_WINDOW) 0건 · 외부 CDN 리소스 0건
     - HTML id 중복 0건 · 모든 getElementById("X") 대상 id 존재 · 필수 UI id 존재
     - 문항 데이터: OX 312 · 단답 300 · 구술·면접 245 · 4지선다 1,200 = 총 2,057
       · 파크골프 1,114 = 기존 OX·단답·구술 814 + 공식 규정 기반 4지선다 300
       · 파크구술 전용 필터 235 · 국가자격 구술·실기 연습 43 (life 14 · senior 15 · youth 14)
       · 생체·노인·유소년 필기 9과목 × 100 = 900 4지선다 (data/written_bank.json 과 100% 일치)
       · priority core 408 · high 514 · deep 278 (필기 342/378/180 · 파크 4지선다 66/136/98)
       · 금지 출처 키워드(KHS_LAB·스포츠안전재단·안전교실·EP.) 0건
  4. manifest.json 아이콘 · PNG 해상도
  5. 단일 실행 HTML(downloads/parkgolf-lockquiz.html) 존재·내용 일치
  6. GitHub Actions 워크플로 필수 단계 포함 · SYSTEM_ALERT_WINDOW 금지 가드 포함
  7. patch-android-manifest.py 정적 점검 (POST_NOTIFICATIONS 추가 · 금지 권한 검사)
  8. v4.1 기능 정적 점검 (4지선다 UI min-height 48px · 공식 기출 링크 6개 · TTS 자동 정지 훅 · 4지선다 필터 · 핵심 빈출 필터 · priority 배지)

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
    "cntBasic", "cntAdv", "cntCoach", "cntJudge", "cntOralTrack", "cntPark", "cntMc", "parkCoreChips", "wrCoreChips",
    "stAcc", "stAccBar", "stDone", "stDoneBar", "stNumbers", "btnStartWrongPractice", "btnStartFavPractice", "btnTimeAttack", "taBest", "searchInfo", "bankList", "btnLoadMore", "btnGoWritten",
    "scrWritten", "wrCount", "wrSearchInput", "wrSearchClear", "subjectChips", "btnWrittenQuiz", "wrInfo", "wrStat", "writtenList", "btnWrLoadMore", "btnGoOfficial",
    "scrOfficial", "linkKspoExam", "linkKspoMain", "linkKspoSchedule", "linkKspoLicense", "linkKpgaCert", "linkKpgaMain",
    "scrSettings", "goalSeg", "timeToggle1", "timeToggle2", "timeToggle3", "timeInput1", "timeInput2", "timeInput3", "btnApplyNotif", "notifStatus",
    "btnThemeDark", "btnThemeLight", "fontSeg", "btnCopyEmail", "btnExport", "btnImport", "fileImport", "btnPasteImport", "backupStatus", "settingsTrackName", "btnOpenOfficialFromSettings",
    "sheetTrack", "sheetTrackList", "sheetClose", "modalPractice", "practiceCard", "btnPracticeNext", "btnPracticeFav", "btnPracticeClose",
    "modalTA", "btnTAStart", "taTime", "taScore", "taCombo", "taCorrect", "taQ", "taO", "taX", "taFeedback", "btnTAEnd", "taResult", "btnTARetry", "btnTAFinish", "btnTAClose", "taBestIn", "taPoolInfo",
    "modalPaste", "pasteArea", "btnDoPasteImport", "modalCopy", "copyOut", "btnCopyOut", "toast", "tabbar"
]

WRITTEN_SUBJECTS = ["스포츠교육학", "한국체육사", "운동역학", "운동생리학", "스포츠사회학", "스포츠심리학", "스포츠윤리", "노인체육론", "유아체육론"]
WRITTEN_SRC = "체육지도자 필기 핵심 개념 · 자체 제작 4지선다"
ALLOWED_LINK_HOSTS = ("sqms.kspo.or.kr", "www.kpga7330.com")


def main():
    print("== 1. 필수 파일 존재 ==")
    for rel in [
        "README-KO.md", "PRIVACY-POLICY-TEMPLATE.md", "package.json", "package-lock.json", "capacitor.config.json",
        ".github/workflows/android-build.yml", ".gitignore",
        "www/index.html", "www/manifest.json", "www/sw.js",
        "www/icon-192.png", "www/icon-512.png", "www/icon-maskable-512.png",
        "resources/icon.png", "resources/icon-foreground.png", "resources/icon-background.png",
        "scripts/patch-android-manifest.py", "scripts/build.py", "scripts/make-icons.py", "scripts/verify-package.py",
        "scripts/make_written_bank.py", "scripts/written_src/ped.json", "scripts/written_src/hist.json", "scripts/written_src/bio.json",
        "scripts/written_src/phy.json", "scripts/written_src/soc.json", "scripts/written_src/psy.json", "scripts/written_src/eth.json",
        "scripts/written_src/old.json", "scripts/written_src/kid.json",
        "data/cert_bank_900.json", "data/national_tracks.json", "data/written_bank.json", "data/parkgolf_mc_300.json", "data/bank_stats.json",
        "scripts/import_v41_banks.py",
        "src/index.html", "src/style.css", "src/app.js",
        "tests/test_lockquiz.js",
    ]:
        check_file(rel)
    for fp in (DL / "parkgolf-lockquiz.html", DL / "parkgolf-lockquiz-icon-1024.png"):
        if fp.exists():
            ok(f"파일 존재: downloads/{fp.name}")
        else:
            print(f"  [SKIP] downloads/{fp.name} 없음 — 저장소 단독 환경")

    print("== 2. JSON / YAML 파싱 ==")
    manifest = cfg = pkg = stats = None
    for name, var in (("www/manifest.json", "manifest"), ("capacitor.config.json", "cfg"), ("package.json", "pkg"), ("data/bank_stats.json", "stats")):
        try:
            obj = json.loads((ROOT / name).read_text(encoding="utf-8"))
            ok(f"{name} JSON 파싱 성공")
            if var == "manifest": manifest = obj
            elif var == "cfg": cfg = obj
            elif var == "pkg": pkg = obj
            else: stats = obj
        except Exception as e:
            fail(f"{name} 파싱 실패: {e}")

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

    no_script = re.sub(r'<script id="bankData"[^>]*>.*?</script>', "", html, flags=re.S)
    no_script = re.sub(r"<script[^>]*>.*?</script>", "", no_script, flags=re.S)
    ext_res = re.findall(r'(?:src|href)\s*=\s*"([^"]+)"', no_script)
    ext_res = [u for u in ext_res if u.startswith(("http://", "https://")) and "://" in u]
    bad_ext = [u for u in ext_res if not any(h in u for h in ALLOWED_LINK_HOSTS) and not u.startswith("mailto:")]
    if bad_ext:
        fail(f"허용되지 않은 외부 리소스 링크: {bad_ext}")
    else:
        ok(f"외부 CDN 리소스 0건 (오프라인 동작) · 공식 링크만 {len(ext_res)}개")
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
        ox, sh, oral, mc = bank.get("ox", []), bank.get("short", []), bank.get("oral", []), bank.get("mc", [])
        if (len(ox), len(sh), len(oral), len(mc)) == (312, 300, 245, 1200) and sum(map(len, (ox, sh, oral, mc))) == 2057:
            ok("문항 수: OX 312 · 단답 300 · 구술·면접 245 · 4지선다 1,200 = 총 2,057")
        else:
            fail(f"문항 수 불일치: {len(ox)} / {len(sh)} / {len(oral)} / {len(mc)}")
        all_items = [x for t in (ox, sh, oral, mc) for x in t]
        allids = [x["id"] for x in all_items]
        if len(set(allids)) == 2057:
            ok("문항 id 2,057개 전부 고유")
        else:
            fail(f"문항 id 중복: {len(allids) - len(set(allids))}건")

        # 금지 출처 키워드 0건
        banned_terms = ("khs_lab", "khs", "국민건강안전연구소", "스포츠안전재단", "안전교실", "ep.")
        source_keys = ("q", "a", "exp", "point", "ref", "src", "source", "basis", "subject", "choices")
        banned_hits = []
        for x in all_items:
            for k in source_keys:
                v = x.get(k)
                vals = v if isinstance(v, list) else [v]
                for vv in vals:
                    if isinstance(vv, str) and any(w in vv.lower() for w in banned_terms):
                        banned_hits.append(x.get("id") + ":" + k)
        (ok if not banned_hits else fail)("금지 출처 키워드(KHS_LAB·스포츠안전재단·안전교실·EP.) 잔존 0건" if not banned_hits else f"금지 출처 잔존: {banned_hits[:5]}")
        # 문항 본문에 '기출' 표현(기출 원문 주장) 0건
        gi_hits = []
        for x in all_items:
            for k in ("q", "a", "exp", "point", "ref", "subject", "choices", "answer", "accept"):
                v = x.get(k)
                vals = v if isinstance(v, list) else [v]
                for vv in vals:
                    if isinstance(vv, str) and "기출" in vv:
                        gi_hits.append(x.get("id") + ":" + k)
        (ok if not gi_hits else fail)("문항 본문 '기출' 원문 주장 표현 0건 (핵심 빈출 유형은 자체 분류)" if not gi_hits else f"문항 '기출' 표현 잔존: {gi_hits[:5]}")

        # 파크골프 기존 814 보존 + 정직한 트랙 재매핑
        cert_raw = json.loads((ROOT / "data/cert_bank_900.json").read_text(encoding="utf-8"))
        cert_ids = [x["id"] for tp in ("ox", "short", "oral") for x in cert_raw[tp]]
        cert_oral_ids = {x["id"] for x in cert_raw["oral"]}
        idset = set(allids)
        if len(cert_ids) == 814 and all(i in idset for i in cert_ids):
            ok("cert_bank_900.json 814문항 100% 앱에 반영")
        else:
            fail(f"cert_bank 반영 이상: {len(cert_ids)}문항 / 누락 {sum(1 for i in cert_ids if i not in idset)}개")
        park_existing = [x for x in all_items if x.get("grp") == "park"]
        ptr = Counter(x.get("tr") for x in park_existing)
        expect_park = Counter({"basic": 148, "adv": 150, "coach": 222, "judge": 294})
        if len(park_existing) == 814 and ptr == expect_park:
            ok("파크골프 기존 814 트랙 보존: 기초 규칙 148 · 심화 규칙·판정 150 · 지도자 222 · 심판 294")
        else:
            fail(f"파크골프 기존 트랙 분포 이상: {len(park_existing)} {dict(ptr)}")
        if not any(x.get("tr") in ("p1", "p2") for x in all_items):
            ok("억지 라벨 p1/p2 제거")
        else:
            fail("p1/p2 라벨 잔존")
        park_oral = [x for x in park_existing if x["id"] in cert_oral_ids]
        if len(park_oral) == 235 and all(x in park_existing for x in park_oral):
            ok("파크구술 전용 필터 대상 235문항 (파크골프 oral 전체)")
        else:
            fail(f"파크구술 235문항 이상: {len(park_oral)}")
        if len([x for x in oral if x["id"] in cert_oral_ids]) == 235:
            ok("구술·면접 245 = 파크구술 235 + 국가자격 연습 구술 10")
        else:
            fail("파크구술 235 + 연습 10 분해 이상")

        # 국가자격 구술·실기 연습 43
        nat = [x for x in all_items if x.get("grp") == "practice"]
        trc = Counter(x.get("tr") for x in nat)
        if len(nat) == 43 and trc == Counter({"life": 14, "senior": 15, "youth": 14}):
            ok("국가자격 구술·실기 연습 43문항 (생활 14 · 노인 15 · 유소년 14)")
        else:
            fail(f"국가자격 연습 분포 이상: {len(nat)} {dict(trc)}")
        if all(x.get("src") == "자체 핵심 연습 · 저작권 준수" and x.get("official", "").startswith("https://sqms.kspo.or.kr") for x in nat):
            ok("국가자격 43문항 모두 '자체 핵심 연습 · 저작권 준수' 배지 + sqms.kspo.or.kr 공식 링크")
        else:
            fail("국가자격 43문항 배지/공식 링크 누락")
        if "nlife-or4" not in idset and "nyouth-or4" not in idset:
            ok("KHS_LAB 근거 2문항(nlife-or4 · nyouth-or4) 삭제 확인")
        else:
            fail("nlife-or4 / nyouth-or4 가 아직 남아 있음")
        fc_deleted = ("ox219", "ox231", "ox254", "sh205", "sh206", "sh244", "or124", "or184")
        left = [i for i in fc_deleted if i in idset]
        (ok if not left else fail)("2026 팩트체크 삭제 8건 미포함" if not left else f"팩트체크 삭제 문항 잔존: {left}")

        # 파크골프 공식 규정 기반 4지선다 300 (v4.1 신규)
        PSRC = "대한파크골프협회 공식 규정·지침 기반 · 자체 제작 4지선다"
        park_mc = [x for x in all_items if x.get("grp") == "parkmc"]
        pm_tr = Counter(x.get("tr") for x in park_mc)
        pm_sub = Counter(x.get("subject") for x in park_mc)
        if len(park_mc) == 300 and pm_tr == Counter({"basic": 75, "adv": 75, "coach": 75, "judge": 75}):
            ok("파크골프 4지선다 300문항 (기초 규칙·심화 규칙·판정·지도자·심판 각 75)")
        else:
            fail(f"파크골프 4지선다 분포 이상: {len(park_mc)} {dict(pm_tr)}")
        if pm_sub == Counter({"기초 규칙": 75, "심화 규칙·판정": 75, "지도자": 75, "심판": 75}):
            ok("파크골프 4지선다 과목: 기초 규칙·심화 규칙·판정·지도자·심판 각 75")
        else:
            fail(f"파크골프 4지선다 과목 이상: {dict(pm_sub)}")
        park_all = park_existing + park_mc
        pa_tr = Counter(x.get("tr") for x in park_all)
        if len(park_all) == 1114 and pa_tr == Counter({"basic": 223, "adv": 225, "coach": 297, "judge": 369}):
            ok("파크골프 전체 1,114 = 기존 814 + 4지선다 300 · 트랙 223/225/297/369")
        else:
            fail(f"파크골프 전체 분포 이상: {len(park_all)} {dict(pa_tr)}")

        pm_raw = json.loads((ROOT / "data/parkgolf_mc_300.json").read_text(encoding="utf-8"))
        pm_map = {x["id"]: x for x in pm_raw}
        pm_bad = []
        for x in park_mc:
            if not isinstance(x.get("choices"), list) or len(x["choices"]) != 4 or len(set(x["choices"])) != 4:
                pm_bad.append(x.get("id") + ":choices")
            if not isinstance(x.get("ans"), int) or not (0 <= x["ans"] <= 3):
                pm_bad.append(x.get("id") + ":ans")
            if not x.get("exp") or not x.get("ref") or not x.get("q"):
                pm_bad.append(x.get("id") + ":field")
            if x.get("src") != PSRC or x.get("cat") != x.get("subject"):
                pm_bad.append(x.get("id") + ":src")
            if x.get("priority") not in ("core", "high", "deep"):
                pm_bad.append(x.get("id") + ":priority")
            s = pm_map.get(x.get("id"))
            if not s or s["q"] != x.get("q") or s["choices"] != x.get("choices") or s["ans"] != x.get("ans") or s["exp"] != x.get("exp") or s["subject"] != x.get("subject"):
                pm_bad.append(x.get("id") + ":diff")
        (ok if not pm_bad else fail)("파크골프 4지선다 300문항: data/parkgolf_mc_300.json 과 100% 동일 · 보기 4개·해설·근거·priority" if not pm_bad else f"파크골프 4지선다 이상: {pm_bad[:6]}")
        pm_pd = Counter(x.get("priority") for x in park_mc)
        if pm_pd == Counter({"core": 66, "high": 136, "deep": 98}):
            ok("파크골프 4지선다 priority: core 66 · high 136 · deep 98")
        else:
            fail(f"파크골프 4지선다 priority 이상: {dict(pm_pd)}")
        pm_ad = Counter(x.get("ans") for x in park_mc)
        if pm_ad == Counter({0: 76, 1: 76, 2: 76, 3: 72}):
            ok("파크골프 4지선다 정답 위치 균형: ①76 ②76 ③76 ④72")
        else:
            fail(f"파크골프 4지선다 정답 위치 이상: {dict(pm_ad)}")

        # 생체·노인·유소년 필기 9과목 × 100 = 900 4지선다
        wraw = json.loads((ROOT / "data/written_bank.json").read_text(encoding="utf-8"))
        witems = wraw.get("items", [])
        written_mc = [x for x in mc if x.get("grp") == "written"]
        if len(witems) == 900 and len(written_mc) == 900:
            ok("data/written_bank.json 900문항 = 앱 필기 4지선다 900문항")
        else:
            fail(f"필기 문항 수 이상: json {len(witems)} / app {len(written_mc)}")
        wsub = Counter(x.get("subject") for x in written_mc)
        if len(wsub) == 9 and all(wsub[s] == 100 for s in WRITTEN_SUBJECTS):
            ok("필기 9과목 × 100문항 = 900 (스포츠교육학·한국체육사·운동역학·운동생리학·스포츠사회학·스포츠심리학·스포츠윤리·노인체육론·유아체육론)")
        else:
            fail(f"필기 과목 분포 이상: {dict(wsub)}")
        wtr = Counter(x.get("tr") for x in written_mc)
        if wtr == Counter({"life": 700, "senior": 100, "youth": 100}):
            ok("필기 트랙: 공통 7과목 life 700 · 노인체육론 senior 100 · 유아체육론 youth 100")
        else:
            fail(f"필기 트랙 분포 이상: {dict(wtr)}")
        wbad = []
        for x in written_mc:
            if not isinstance(x.get("choices"), list) or len(x["choices"]) != 4 or len(set(x["choices"])) != 4:
                wbad.append(x.get("id") + ":choices")
            if not isinstance(x.get("ans"), int) or not (0 <= x["ans"] <= 3):
                wbad.append(x.get("id") + ":ans")
            if not x.get("exp") or not x.get("ref") or not x.get("q"):
                wbad.append(x.get("id") + ":field")
            if x.get("src") != WRITTEN_SRC or x.get("cat") != x.get("subject"):
                wbad.append(x.get("id") + ":src")
            if x.get("priority") not in ("core", "high", "deep"):
                wbad.append(x.get("id") + ":priority")
            subj = x.get("subject")
            want_tr = "senior" if subj == "노인체육론" else ("youth" if subj == "유아체육론" else "life")
            if x.get("tr") != want_tr:
                wbad.append(x.get("id") + ":tr")
        (ok if not wbad else fail)("필기 4지선다 900문항: 보기 4개·고유·정답 0~3·해설·근거·priority·자체 제작 src 정합" if not wbad else f"필기 4지선다 이상: {wbad[:6]}")
        # written_bank.json 과 앱 mc 100% 동일
        wmap = {x["id"]: x for x in witems}
        wdiff = 0
        for x in written_mc:
            s = wmap.get(x["id"])
            if not s or s["q"] != x.get("q") or s["choices"] != x.get("choices") or s["ans"] != x.get("ans") or s["exp"] != x.get("exp") or s["subject"] != x.get("subject") or s["tr"] != x.get("tr") or s.get("priority") != x.get("priority"):
                wdiff += 1
        (ok if wdiff == 0 else fail)("written_bank.json 900문항 내용 100% 동일 (질문·보기·정답·해설·과목·priority)" if wdiff == 0 else f"written_bank.json 불일치 {wdiff}건")
        legacy_ids = {f"w-{code}-{i:02d}" for code in ("ped", "hist", "bio", "phy", "soc", "psy", "eth", "old", "kid") for i in range(1, 21)}
        (ok if legacy_ids <= set(x["id"] for x in written_mc) else fail)("v4.0 필기 180문항(w-*-01~20) 원문 그대로 포함")
        # 정답 위치 균형
        ad = Counter(x.get("ans") for x in written_mc)
        if ad == Counter({0: 225, 1: 225, 2: 225, 3: 225}):
            ok("필기 4지선다 정답 위치 균형: ①225 ②225 ③225 ④225")
        else:
            fail(f"필기 정답 위치 편중: {dict(ad)}")
        wpd = Counter(x.get("priority") for x in written_mc)
        if wpd == Counter({"core": 342, "high": 378, "deep": 180}):
            ok("필기 4지선다 priority: core 342 · high 378 · deep 180")
        else:
            fail(f"필기 priority 이상: {dict(wpd)}")
        allpd = Counter(x.get("priority") for x in mc)
        if allpd == Counter({"core": 408, "high": 514, "deep": 278}):
            ok("4지선다 1,200 priority 합계: core 408 · high 514 · deep 278")
        else:
            fail(f"4지선다 priority 합계 이상: {dict(allpd)}")

        # bank_stats.json 일치
        if (stats and stats.get("total") == 2057 and stats.get("version") == "4.1.0"
                and stats.get("by_type", {}).get("mc") == 1200
                and stats.get("park", {}).get("total") == 1114
                and stats.get("park", {}).get("existing") == 814
                and stats.get("park", {}).get("mc") == 300
                and stats.get("park", {}).get("by_track", {}) == {"basic": 223, "adv": 225, "coach": 297, "judge": 369}
                and stats.get("park", {}).get("existing_by_track", {}) == {"basic": 148, "adv": 150, "coach": 222, "judge": 294}
                and stats.get("park", {}).get("oral") == 235
                and stats.get("park_mc", {}).get("total") == 300
                and stats.get("park_mc", {}).get("by_priority", {}) == {"core": 66, "deep": 98, "high": 136}
                and stats.get("written", {}).get("total") == 900
                and stats.get("written", {}).get("by_priority", {}) == {"core": 342, "deep": 180, "high": 378}
                and stats.get("national_items") == 43
                and stats.get("cert_bank_items") == 814
                and stats.get("banned_source_hits") == 0
                and stats.get("ids_unique") is True):
            ok("bank_stats.json 이 은행 데이터와 일치 (2057 · park 1114/814+300 · oral 235 · written 900 · priority · 금지 출처 0)")
        else:
            fail("bank_stats.json 불일치")

        # 각 문항 필수 필드
        bad = []
        for tname, arr in (("ox", ox), ("short", sh), ("oral", oral), ("mc", mc)):
            for x in arr:
                if not (x.get("q") and x.get("cat") and x.get("ref") and x.get("tr")):
                    bad.append(x.get("id"))
                if tname == "ox" and (not isinstance(x.get("a"), bool) or not x.get("exp")):
                    bad.append(x.get("id"))
                if tname == "short" and (not x.get("accept") or not x.get("answer") or not x.get("exp")):
                    bad.append(x.get("id"))
                if tname == "oral" and (not x.get("a") or not x.get("point")):
                    bad.append(x.get("id"))
                if tname == "mc" and x.get("priority") not in ("core", "high", "deep"):
                    bad.append(x.get("id") + ":priority")
        if bad:
            fail(f"필수 필드 누락 문항 {len(bad)}개: {bad[:5]}")
        else:
            ok("2,057문항 필수 필드(질문·분야·근거·해설/정답/모범답안·포인트·보기·4지선다 priority) 완비")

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

    # 링크 검사
    anchors = re.findall(r'<a\b([^>]*?)href="([^"]*)"([^>]*)>', html)
    dead = [h for _, h, _ in anchors if h.strip() in ("", "#")]
    (ok if not dead else fail)(f"빈 링크(href=\"\") 0건 (정적 href {len(anchors)}개)" if not dead else f"빈 링크 발견: {dead}")
    ext_anchors = [(a + c, h) for a, h, c in anchors if h.startswith("http")]
    ext_links = sorted(set(h.split("?")[0] for _, h in ext_anchors))
    ok(f"외부 공식 링크 {len(ext_links)}개: " + ", ".join(ext_links))
    required_links = [
        "https://sqms.kspo.or.kr/exam/wrQnaList.kspo",
        "https://sqms.kspo.or.kr/main/main.kspo",
        "https://sqms.kspo.or.kr/info/licenseInfo.kspo",
        "https://sqms.kspo.or.kr/info/schedPlan.kspo",
        "https://www.kpga7330.com/park-golf/certification",
        "https://www.kpga7330.com/",
    ]
    miss_links = [u for u in required_links if u not in ext_links]
    (ok if not miss_links else fail)("공식 기출 링크 6개 모두 포함 (KSPO 4 + 대한파크골프협회 2)" if not miss_links else f"공식 링크 누락: {miss_links}")
    if ext_links and all(any(h in u for h in ALLOWED_LINK_HOSTS) for u in ext_links):
        ok("모든 외부 링크가 sqms.kspo.or.kr 또는 www.kpga7330.com (지어낸 URL 없음)")
    else:
        fail("허용되지 않은 외부 링크 존재")
    bad_target = [h for attrs, h in ext_anchors if ("target=\"_blank\"" not in attrs or "noopener" not in attrs or "noreferrer" not in attrs)]
    (ok if not bad_target else fail)("모든 외부 링크 target=_blank + rel=noopener noreferrer" if not bad_target else f"새 창/noopener 누락: {bad_target}")
    if any(h.startswith("mailto:khslab@naver.com") for _, h, _ in anchors):
        ok("문의 메일 링크 mailto:khslab@naver.com")
    else:
        fail("문의 메일 링크 누락")

    for need in ['<link rel="manifest" href="manifest.json">', '<meta name="theme-color" content="#0B3D2E">',
                 'rel="apple-touch-icon"', "serviceWorker.register('./sw.js')",
                 "#0B3D2E", "#D4AF37", "#F8F4E8", "sqms.kspo.or.kr", "kpga7330.com",
                 "기초 규칙", "심화 규칙·판정", "파크구술", "생체 필기", "공식 기출", "4지선다", "별도 PDF로 공개하지 않으므로",
                 "핵심 빈출", "파크골프 1,114", "9과목 × 100", "data-core=\"core\"", "4지선다 300", "900문항"]:
        (ok if need in html else fail)(f"필수 요소 포함: {need[:56]}" if need in html else f"필수 요소 누락: {need}")
    if "잠금화면" not in html:
        ok("마케팅 과장 표현 '잠금화면' 0건")
    else:
        fail("'잠금화면' 표현 잔존")

    # 네이티브 한국어 읽어주기 + 자동 정지 훅
    tts_marks = [
        ("capPlugin('TextToSpeech')", "Capacitor TextToSpeech 플러그인 호출"),
        ("lang: 'ko-KR', rate: 0.95, pitch: 1.0, volume: 1.0, category: 'ambient'", "네이티브 TTS 옵션 ko-KR·0.95·1.0·ambient"),
        ("typeof T.stop === 'function'", "TTS 정지 stop() 호출"),
        ("typeof window.speechSynthesis !== 'undefined'", "Web Speech 폴백 분기"),
        ("이 기기에서는 읽어주기를 지원하지 않아요.", "둘 다 없을 때만 안내 토스트"),
        ("function cleanTtsText", "읽어주기 텍스트 정제 함수"),
        ('js-fb-speak', "해설·모범 답안 읽기 버튼"),
        ("document.addEventListener('visibilitychange'", "visibilitychange 자동 정지 훅"),
        ("window.addEventListener('pagehide'", "pagehide 자동 정지 훅"),
        ("addListener('appStateChange'", "Capacitor appStateChange 자동 정지 훅"),
        ("function initBackdropHooks", "백그라운드 자동 정지 초기화 함수"),
        ("function stopSpeak", "공용 stopSpeak()"),
    ]
    for mark, label in tts_marks:
        (ok if mark in html else fail)(f"TTS: {label}" if mark in html else f"TTS 누락: {label} ({mark})")
    if html.count("js-fb-speak") >= 3:
        ok("TTS: 공용 카드 2개(잠금·연습) 피드백 읽기 버튼 마크업 포함")
    else:
        fail("TTS: 피드백 읽기 버튼 마크업 부족")

    # 4지선다 UI
    mc_marks = [
        ("js-mc-area", "4지선다 보기 영역 마크업(잠금·연습 공용)"),
        ("js-mc-choices", "4지선다 보기 컨테이너"),
        ("card.answerMC = function", "4지선다 채점 함수"),
        ("mcBtn", "4지선다 버튼 클래스"),
        ("min-height: 48px", "4지선다 버튼 최소 높이 48px"),
        ("TYPE_LABEL = { ox: 'OX', short: '단답', oral: '구술 · 면접', mc: '4지선다' }", "유형 라벨 4지선다"),
    ]
    for mark, label in mc_marks:
        (ok if mark in html else fail)(f"4지선다 UI: {label}" if mark in html else f"4지선다 UI 누락: {label} ({mark})")
    if html.count("js-mc-area") >= 2 and html.count("js-mc-choices") >= 2:
        ok("4지선다 UI: 잠금 카드·연습 카드 2곳에 보기 영역 포함")
    else:
        fail("4지선다 UI: 보기 영역 마크업 부족")
    if html.count("js-mc-area") >= 2 and "min-height: 48px" in html and ".mcBtn.ok" in html and ".mcBtn.bad" in html:
        ok("4지선다 UI: 정답 초록(.ok)·오답 빨강(.bad) 스타일 포함")
    else:
        fail("4지선다 정오답 색 스타일 누락")

    # v4.1: 파크골프 4지선다 필터 + 핵심 빈출 필터 + priority 배지
    v41_marks = [
        ("data-type=\"mc\"", "파크골프 탭 4지선다 유형 필터 버튼"),
        ("id=\"cntMc\"", "4지선다 300 카운트 배지"),
        ("id=\"parkCoreChips\"", "파크골프 핵심 빈출 필터"),
        ("id=\"wrCoreChips\"", "생체 필기 핵심 빈출 필터"),
        ("🔥 핵심 빈출만 풀기", "핵심 빈출만 풀기 토글 라벨"),
        ("PRIORITY_LABEL = { core: '핵심', high: '높음', deep: '심화' }", "priority 배지 라벨 핵심/높음/심화"),
        ("function priorityBadgeHtml", "priority 배지 렌더 함수"),
        ("priority === 'core'", "core 필터 조건"),
        ("it.isParkMC", "파크골프 4지선다 그룹 판별"),
        ("js-pri-badge", "잠금·연습 카드 priority 배지"),
        ("핵심 빈출 유형", "핵심 빈출 유형 표현(기출 원문 아님)"),
        ("class=\"chip corePill\"", "핵심 빈출 pill 스타일"),
    ]
    for mark, label in v41_marks:
        (ok if mark in html else fail)(f"v4.1: {label}" if mark in html else f"v4.1 누락: {label} ({mark})")
    if html.count("js-pri-badge") >= 2:
        ok("v4.1: 잠금 카드·연습 카드 2곳에 priority 배지 포함")
    else:
        fail("v4.1: priority 배지 마크업 부족")

    print("== 4. manifest.json / capacitor.config.json / package.json 내용 ==")
    if manifest:
        checks = [
            ("파크퀴즈" in manifest.get("name", ""), "manifest name 에 파크퀴즈 포함"),
            (manifest.get("short_name") == "파크퀴즈", "manifest short_name = 파크퀴즈"),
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
        eq_list = [("version", pkg.get("version"), "4.1.0", "package.json version 4.1.0")]
        deps = {**pkg.get("dependencies", {}), **pkg.get("devDependencies", {})}
        for name, ver in [("@capacitor/core", "^6.2.4"), ("@capacitor/cli", "^6.2.4"), ("@capacitor/android", "^6.2.4"),
                          ("@capacitor/local-notifications", "^6.1.3"), ("@capacitor/filesystem", "^6.0.4"), ("@capacitor/share", "^6.0.4"),
                          ("@capacitor-community/text-to-speech", "^5.1.0")]:
            eq_list.append(("dep:" + name, deps.get(name), ver, f"package.json 의존성: {name} {deps.get(name, '없음')}"))
        for _, got, want, label in eq_list:
            (ok if got == want else fail)(label)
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
        if 'id="bankData"' in st and "serviceWorker.register" in st and "https://sqms.kspo.or.kr/exam/wrQnaList.kspo" in st and "https://www.kpga7330.com/park-golf/certification" in st:
            ok("단일 HTML: 문항 데이터·SW 등록 스크립트·공식 링크 포함")
        else:
            fail("단일 HTML 내용 누락")
        bal = json.loads(re.search(r'<script id="bankData" type="application/json">(.*?)</script>', st, re.S).group(1))
        if sum(len(v) for v in bal.values()) == 2057:
            ok("단일 HTML 문항 2,057개 포함 (OX 312 · 단답 300 · 구술 245 · 4지선다 1,200)")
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
