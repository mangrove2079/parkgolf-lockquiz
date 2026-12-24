#!/usr/bin/env python3
"""「파크퀴즈」 단일 HTML 빌드 스크립트 (v4.1).

입력:
  data/cert_bank_900.json    파크골프 기존 문제은행 814문항 (OX 294 · 단답 285 · 구술 235, 원문 그대로)
  data/parkgolf_mc_300.json   파크골프 공식 규정 기반 4지선다 300문항 (기초 규칙·심화 규칙·판정·지도자·심판 각 75)
  data/national_tracks.json   국가자격 구술·실기 연습 43문항 (생활 14 · 노인 15 · 유소년 14)
  data/written_bank.json      생체·노인·유소년 필기 9과목 4지선다 900문항 (과목별 100, priority core/high/deep)
  src/index.html · src/style.css · src/app.js
출력:
  www/index.html                              Capacitor www (manifest·SW 연결 유지)
  ../../downloads/parkgolf-lockquiz.html      단일 실행 HTML (외부 CDN 0, 100% 오프라인)
  data/bank_stats.json                        문항 분포 통계(보고서용)

v4.1 문항 구성 (총 2,057문항):
  - 파크골프 기존 OX·단답·구술 814 (기초 규칙 148 · 심화 규칙·판정 150 · 지도자 222 · 심판 294 · 파크구술 235)
  - 파크골프 4지선다 300 (p2_basic→basic 75 · p1→adv 75 · p2_leader→coach 75 · judge→judge 75)
  - 생체·노인·유소년 필기 4지선다 900 (9과목 × 100: life 700 · senior 100 · youth 100)
  - 국가자격 구술·실기 연습 43
  합계 = 814 + 300 + 900 + 43 = 2,057
"""
import json
import re
from collections import Counter
from pathlib import Path

# 특정 기관·안전교실 출처가 붙은 문항은 싣지 않는다 (대소문자 무관)
BANNED_SOURCE_TERMS = ("khs_lab", "khs", "국민건강안전연구소", "스포츠안전재단", "안전교실", "ep.")
SOURCE_FIELDS = ("q", "a", "exp", "point", "ref", "src", "source", "basis", "subject", "choices")
USER_VISIBLE_FIELDS = ("q", "exp", "point", "ref", "subject", "choices", "answer", "accept")

WRITTEN_SUBJECTS = ["스포츠교육학", "한국체육사", "운동역학", "운동생리학", "스포츠사회학", "스포츠심리학", "스포츠윤리", "노인체육론", "유아체육론"]
WRITTEN_TRACK_BY_SUBJECT = {s: ("senior" if s == "노인체육론" else ("youth" if s == "유아체육론" else "life")) for s in WRITTEN_SUBJECTS}
WRITTEN_SRC = "체육지도자 필기 핵심 개념 · 자체 제작 4지선다"
PARK_MC_SRC = "대한파크골프협회 공식 규정·지침 기반 · 자체 제작 4지선다"
PRACTICE_SRC = "자체 핵심 연습 · 저작권 준수"
PARK_TRACKS = ("basic", "adv", "coach", "judge")
PARK_MC_TRACK = {"p2_basic": "basic", "p1": "adv", "p2_leader": "coach", "judge": "judge"}
PARK_MC_SUBJECT = {"p2_basic": "기초 규칙", "p1": "심화 규칙·판정", "p2_leader": "지도자", "judge": "심판"}
PRIORITIES = ("core", "high", "deep")

ROOT = Path(__file__).resolve().parent.parent
DL = ROOT.parent.parent / "downloads"

ADV_TERMS = [
    "벌타", "실격", "퇴장", "대회본부", "대회위원회", "로컬룰", "포섬", "베스트 볼", "스코어카드",
    "분쟁", "조언", "중단", "천재지변", "오너", "서명", "이의", "제재", "기권", "연장", "추첨",
    "OB", "분실", "로스트", "구제", "집어 올림", "교체", "기물", "페널티",
    "제15-3조", "제18조", "제23조", "제25조", "제12조", "제14조", "제6조", "제22조", "제3조",
    "제8조", "제17조 제7항", "제19조",
]


def adv_score(x):
    txt = x.get("q", "") + " " + x.get("ref", "") + " " + x.get("exp", x.get("a", ""))
    return sum(1 for k in ADV_TERMS if k in txt)


def idnum(x):
    m = re.search(r"(\d+)$", x["id"])
    return int(m.group(1)) if m else 0


def prepare_items(cert, nat, written, parkmc):
    out = {"ox": [], "short": [], "oral": [], "mc": []}
    split_stats = {}

    # ---- 파크골프 기존 814문항 (원문 그대로, 트랙 라벨만 정직하게 재매핑) ----
    for tp in ("ox", "short", "oral"):
        arr = cert[tp]
        assert arr, (tp, len(arr))
        rules = [x for x in arr if x["cat"] == "경기규칙"]
        scored = sorted(rules, key=lambda x: (-adv_score(x), idnum(x)))
        adv_ids = {x["id"] for x in scored[:50]}
        split_stats[tp] = {"adv": len(adv_ids), "basic": len(rules) - len(adv_ids)}
        for x in arr:
            it = dict(x)
            if x["cat"] == "지도자":
                it["tr"] = "coach"
            elif x["cat"] == "심판":
                it["tr"] = "judge"
            elif x["cat"] == "경기규칙":
                it["tr"] = "adv" if x["id"] in adv_ids else "basic"
            else:
                raise SystemExit(f"알 수 없는 cat: {x['cat']}")
            it["grp"] = "park"
            out[tp].append(it)
        # ---- 국가자격 구술·실기 연습 43문항 (기존 그대로) ----
        for tr in ("life", "senior", "youth"):
            for x in nat[tr]:
                if x["type"] != tp:
                    continue
                it = {"id": x["id"], "cat": x["cat"], "q": x["q"], "tr": tr, "src": x["src"], "official": x["official"], "grp": "practice"}
                if tp == "ox":
                    it.update({"a": x["a"], "exp": x["exp"], "ref": x["ref"]})
                elif tp == "short":
                    it.update({"accept": x["accept"], "answer": x["answer"], "exp": x["exp"], "ref": x["ref"]})
                else:
                    it.update({"a": x["a"], "ref": x["ref"], "point": x["point"]})
                out[tp].append(it)

    # ---- 생체·노인·유소년 필기 9과목 4지선다 900문항 (v4.1, v4.0 180문항 원문 그대로 포함) ----
    w_items = written["items"]
    assert len(w_items) == 900, len(w_items)
    for x in w_items:
        subj = x["subject"]
        assert subj in WRITTEN_TRACK_BY_SUBJECT, subj
        assert x["tr"] == WRITTEN_TRACK_BY_SUBJECT[subj], x["id"]
        assert x["cat"] == subj, x["id"]
        assert x["track"] == x["tr"], x["id"]
        assert x["type"] == "mc", x["id"]
        assert x["src"] == WRITTEN_SRC, x["id"]
        assert x["priority"] in PRIORITIES, x["id"]
        assert isinstance(x["choices"], list) and len(x["choices"]) == 4, x["id"]
        assert len(set(x["choices"])) == 4, x["id"]
        assert isinstance(x["ans"], int) and 0 <= x["ans"] <= 3, x["id"]
        out["mc"].append({
            "id": x["id"], "cat": subj, "subject": subj, "tr": x["tr"], "q": x["q"],
            "choices": list(x["choices"]), "ans": x["ans"], "exp": x["exp"], "ref": x["ref"],
            "src": x["src"], "priority": x["priority"], "grp": "written",
        })

    # ---- 파크골프 공식 규정 기반 4지선다 300문항 (v4.1 신규) ----
    assert len(parkmc) == 300, len(parkmc)
    for x in parkmc:
        track = x["track"]
        assert track in PARK_MC_TRACK, x["id"]
        tr = PARK_MC_TRACK[track]
        subj = x["subject"]
        assert subj == PARK_MC_SUBJECT[track], (x["id"], subj)
        assert x["type"] == "mc", x["id"]
        assert x["src"] == PARK_MC_SRC, x["id"]
        assert x["priority"] in PRIORITIES, x["id"]
        assert isinstance(x["choices"], list) and len(x["choices"]) == 4, x["id"]
        assert len(set(x["choices"])) == 4, x["id"]
        assert isinstance(x["ans"], int) and 0 <= x["ans"] <= 3, x["id"]
        out["mc"].append({
            "id": x["id"], "cat": subj, "subject": subj, "tr": tr, "q": x["q"],
            "choices": list(x["choices"]), "ans": x["ans"], "exp": x["exp"], "ref": x["ref"],
            "src": x["src"], "priority": x["priority"], "grp": "parkmc",
        })

    # ---- 무결성 검증 ----
    ids = set()
    for tp in ("ox", "short", "oral", "mc"):
        for x in out[tp]:
            assert x["id"] not in ids, f"중복 id {x['id']}"
            ids.add(x["id"])
            assert x["q"].strip() and x["cat"].strip() and x.get("ref", "").strip(), x["id"]
            if tp == "ox":
                assert isinstance(x["a"], bool) and x.get("exp", "").strip(), x["id"]
            elif tp == "short":
                assert x.get("accept") and x.get("answer", "").strip() and x.get("exp", "").strip(), x["id"]
            elif tp == "oral":
                assert x.get("a", "").strip() and x.get("point", "").strip(), x["id"]
                if x.get("src"):
                    assert "<b>" in x["a"], x["id"]
            else:
                assert x["choices"] and x.get("exp", "").strip() and x.get("subject"), x["id"]
                assert x.get("grp") in ("written", "parkmc"), x["id"]
                assert x.get("priority") in PRIORITIES, x["id"]
                assert len(x["choices"]) == 4 and len(set(x["choices"])) == 4, x["id"]
                if x["grp"] == "written":
                    assert x["cat"] == x["subject"], x["id"]
                else:
                    assert x["cat"] == x["subject"] and x["tr"] in PARK_TRACKS, x["id"]
            if x.get("src"):
                assert x["src"] in (PRACTICE_SRC, WRITTEN_SRC, PARK_MC_SRC), x["id"]
            if x.get("grp") in ("park", "practice"):
                assert x["tr"] in ("basic", "adv", "coach", "judge", "life", "senior", "youth"), x["id"]

    # 입력 문제은행 그대로 보존 확인
    cert_ids = {x["id"] for tp in ("ox", "short", "oral") for x in cert[tp]}
    assert cert_ids <= ids, "cert_bank_900.json 문항 id 누락"
    nat_expected = Counter(x["type"] for tr in ("life", "senior", "youth") for x in nat[tr])
    assert len(out["ox"]) == len(cert["ox"]) + nat_expected["ox"], len(out["ox"])
    assert len(out["short"]) == len(cert["short"]) + nat_expected["short"], len(out["short"])
    assert len(out["oral"]) == len(cert["oral"]) + nat_expected["oral"], len(out["oral"])
    assert len(out["mc"]) == 1200, len(out["mc"])
    written_mc = [x for x in out["mc"] if x["grp"] == "written"]
    park_mc = [x for x in out["mc"] if x["grp"] == "parkmc"]
    assert len(written_mc) == 900, len(written_mc)
    assert len(park_mc) == 300, len(park_mc)
    subj_counts = Counter(x["subject"] for x in written_mc)
    assert len(subj_counts) == 9 and all(subj_counts[s] == 100 for s in WRITTEN_SUBJECTS), dict(subj_counts)
    assert Counter(x["subject"] for x in park_mc) == Counter({"기초 규칙": 75, "심화 규칙·판정": 75, "지도자": 75, "심판": 75})
    assert Counter(x["tr"] for x in park_mc) == Counter({"basic": 75, "adv": 75, "coach": 75, "judge": 75})
    assert Counter(x["priority"] for x in written_mc) == Counter({"core": 342, "high": 378, "deep": 180})
    assert Counter(x["priority"] for x in park_mc) == Counter({"core": 66, "high": 136, "deep": 98})
    assert all(x in ids for x in cert_ids)
    # 파크골프 기존 트랙 분포: basic 148 · adv 150 · coach 222 · judge 294
    park_tr = Counter(x["tr"] for tp in ("ox", "short", "oral") for x in out[tp] if x["grp"] == "park")
    assert park_tr == Counter({"basic": 148, "adv": 150, "coach": 222, "judge": 294}), dict(park_tr)
    park_oral = sum(1 for tp in ("ox", "short", "oral") for x in out[tp] if x["grp"] == "park" and tp == "oral")
    assert park_oral == 235, park_oral
    # v4.0 180문항(w-*-01~20) 원문 그대로 포함 확인
    legacy_ids = {f"w-{code}-{i:02d}" for code in ("ped", "hist", "bio", "phy", "soc", "psy", "eth", "old", "kid") for i in range(1, 21)}
    assert legacy_ids <= ids, "v4.0 필기 180문항 누락"

    # 출처 정리 가드: 금지 출처 키워드가 한 문항도 남아 있으면 빌드 실패
    for tp in ("ox", "short", "oral", "mc"):
        for x in out[tp]:
            for k in SOURCE_FIELDS:
                v = x.get(k)
                vals = v if isinstance(v, list) else [v]
                for vv in vals:
                    if not isinstance(vv, str):
                        continue
                    low = vv.lower()
                    for w in BANNED_SOURCE_TERMS:
                        assert w not in low, f"금지 출처 '{w}' 잔존: {x['id']} ({k})"
            # 문항 본문에 '기출'로 기출 원문을 주장하는 표현 금지
            for k in USER_VISIBLE_FIELDS:
                v = x.get(k)
                vals = v if isinstance(v, list) else [v]
                for vv in vals:
                    if isinstance(vv, str):
                        assert "기출" not in vv, f"문항 본문 '기출' 표현: {x['id']} ({k})"
            assert x.get("priority") is None or x.get("priority") in PRIORITIES, x["id"]

    # 통계
    park_existing = [x for tp in ("ox", "short", "oral") for x in out[tp] if x["grp"] == "park"]
    park_all = park_existing + park_mc
    tr_counts = Counter(x["tr"] for tp in out.values() for x in tp)
    type_tr = {tp: dict(Counter(x["tr"] for x in out[tp])) for tp in out}
    stats = {
        "version": "4.1.0",
        "total": sum(len(v) for v in out.values()),
        "by_type": {tp: len(v) for tp, v in out.items()},
        "by_track": dict(tr_counts),
        "type_by_track": type_tr,
        "park": {
            "total": len(park_all),
            "existing": len(park_existing),
            "mc": len(park_mc),
            "by_track": dict(Counter(x["tr"] for x in park_all)),
            "existing_by_track": dict(park_tr),
            "oral": park_oral,
            "basic_split": split_stats,
        },
        "park_mc": {
            "total": len(park_mc),
            "by_track": dict(Counter(x["tr"] for x in park_mc)),
            "by_subject": dict(Counter(x["subject"] for x in park_mc)),
            "by_priority": dict(Counter(x["priority"] for x in park_mc)),
        },
        "national_practice": {tr: len(nat[tr]) for tr in ("life", "senior", "youth")},
        "written": {
            "total": len(written_mc),
            "by_subject": {s: subj_counts[s] for s in WRITTEN_SUBJECTS},
            "by_track": dict(Counter(x["tr"] for x in written_mc)),
            "by_priority": dict(Counter(x["priority"] for x in written_mc)),
        },
        "priority_total": dict(Counter(x["priority"] for x in out["mc"])),
        "cert_bank_items": len(cert_ids),
        "national_items": sum(nat_expected.values()),
        "ids_unique": len(ids) == sum(len(v) for v in out.values()),
        "source_cert_preserved": True,
        "banned_source_hits": 0,
    }
    return out, stats


def build():
    cert = json.loads((ROOT / "data" / "cert_bank_900.json").read_text(encoding="utf-8"))
    nat = json.loads((ROOT / "data" / "national_tracks.json").read_text(encoding="utf-8"))
    written = json.loads((ROOT / "data" / "written_bank.json").read_text(encoding="utf-8"))
    parkmc = json.loads((ROOT / "data" / "parkgolf_mc_300.json").read_text(encoding="utf-8"))
    bank, stats = prepare_items(cert, nat, written, parkmc)
    (ROOT / "data" / "bank_stats.json").write_text(json.dumps(stats, ensure_ascii=False, indent=2), encoding="utf-8")

    tpl = (ROOT / "src" / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "src" / "style.css").read_text(encoding="utf-8")
    js = (ROOT / "src" / "app.js").read_text(encoding="utf-8")
    bank_json = json.dumps(bank, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")

    html = tpl
    assert "/*__STYLE__*/" in html and "/*__BANK_JSON__*/" in html and "/*__APP_JS__*/" in html
    html = html.replace("/*__STYLE__*/", css, 1).replace("/*__BANK_JSON__*/", bank_json, 1).replace("/*__APP_JS__*/", js, 1)

    www_html = ROOT / "www" / "index.html"
    www_html.write_text(html, encoding="utf-8")

    # 단일 실행 HTML: Capacitor 전용 태그(manifest·apple-touch-icon) 제거
    standalone = re.sub(r"<!--@CAP_ONLY_START-->.*?<!--@CAP_ONLY_END-->\s*", "", html, flags=re.S)
    assert "manifest.json" not in standalone
    DL.mkdir(parents=True, exist_ok=True)
    single = DL / "parkgolf-lockquiz.html"
    single.write_text(standalone, encoding="utf-8")

    print(f"[build] www/index.html            {www_html.stat().st_size:,} bytes")
    print(f"[build] downloads/{single.name}   {single.stat().st_size:,} bytes")
    print("[build] 총 문항:", stats["total"], stats["by_type"])
    print("[build] 파크골프:", stats["park"]["total"], "= 기존", stats["park"]["existing"], "+ 4지선다", stats["park"]["mc"],
          "· 트랙", stats["park"]["by_track"], "· 파크구술", stats["park"]["oral"])
    print("[build] 필기 9과목:", stats["written"]["total"], stats["written"]["by_subject"], "· priority", stats["written"]["by_priority"])
    print("[build] 파크골프 4지선다 priority:", stats["park_mc"]["by_priority"])
    return stats


if __name__ == "__main__":
    build()
