#!/usr/bin/env python3
"""「파크퀴즈」 단일 HTML 빌드 스크립트 (v4.0).

입력:
  data/cert_bank_900.json    파크골프 문제은행 (출처 정리·2026 공식규정 반영 후 814문항: OX 294 · 단답 285 · 구술 235)
  data/national_tracks.json   국가자격 구술·실기 연습 43문항 (생활 14 · 노인 15 · 유소년 14)
  data/written_bank.json      생체·노인·유소년 필기 9과목 4지선다 180문항 (과목별 20)
  src/index.html · src/style.css · src/app.js
출력:
  www/index.html                              Capacitor www (manifest·SW 연결 유지)
  ../../downloads/parkgolf-lockquiz.html      단일 실행 HTML (외부 CDN 0, 100% 오프라인)
  data/bank_stats.json                        문항 분포 통계(보고서용)

v4 트랙 매핑(파크골프 814문항 — 실제 출처·과목 기준의 정직한 분류):
  - cat == '지도자'  → coach (지도자 222)
  - cat == '심판'    → judge (심판 294)
  - cat == '경기규칙' → 유형별 심화 점수 상위 50문항은 adv(심화 규칙·판정 150: 심화 경기규칙·운영/판정),
                        나머지는 basic(기초 규칙 148: 기초 경기규칙)
  - 파크구술(235)은 별도 전용 필터: 파크골프 814 중 type == 'oral' 전체
"""
import json
import re
from collections import Counter
from pathlib import Path

# 특정 기관·안전교실 출처가 붙은 문항은 싣지 않는다 (대소문자 무관)
BANNED_SOURCE_TERMS = ("khs_lab", "khs", "국민건강안전연구소", "스포츠안전재단", "안전교실", "ep.")
SOURCE_FIELDS = ("q", "a", "exp", "point", "ref", "src", "source", "basis", "subject", "choices")

WRITTEN_SUBJECTS = ["스포츠교육학", "한국체육사", "운동역학", "운동생리학", "스포츠사회학", "스포츠심리학", "스포츠윤리", "노인체육론", "유아체육론"]
WRITTEN_TRACK_BY_SUBJECT = {s: ("senior" if s == "노인체육론" else ("youth" if s == "유아체육론" else "life")) for s in WRITTEN_SUBJECTS}
WRITTEN_SRC = "체육지도자 필기 핵심 개념 · 자체 제작 4지선다"
PRACTICE_SRC = "자체 핵심 연습 · 저작권 준수"
PARK_TRACKS = ("basic", "adv", "coach", "judge")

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


def prepare_items(cert, nat, written):
    out = {"ox": [], "short": [], "oral": [], "mc": []}
    split_stats = {}
    # ---- 파크골프 814문항 (원문 그대로, 트랙 라벨만 정직하게 재매핑) ----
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

    # ---- 생체·노인·유소년 필기 9과목 4지선다 180문항 (v4 신규) ----
    assert len(written["items"]) == 180, len(written["items"])
    for x in written["items"]:
        subj = x["subject"]
        assert subj in WRITTEN_TRACK_BY_SUBJECT, subj
        assert x["tr"] == WRITTEN_TRACK_BY_SUBJECT[subj], x["id"]
        assert x["cat"] == subj, x["id"]
        assert x["src"] == WRITTEN_SRC, x["id"]
        assert isinstance(x["choices"], list) and len(x["choices"]) == 4, x["id"]
        assert len(set(x["choices"])) == 4, x["id"]
        assert isinstance(x["ans"], int) and 0 <= x["ans"] <= 3, x["id"]
        out["mc"].append({
            "id": x["id"], "cat": subj, "subject": subj, "tr": x["tr"], "q": x["q"],
            "choices": list(x["choices"]), "ans": x["ans"], "exp": x["exp"], "ref": x["ref"], "src": x["src"], "grp": "written",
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
            if x.get("src"):
                assert x["src"] in (PRACTICE_SRC, WRITTEN_SRC), x["id"]
            if x.get("grp") in ("park", "practice"):
                assert x["tr"] in ("basic", "adv", "coach", "judge", "life", "senior", "youth"), x["id"]

    # 입력 문제은행 그대로 보존 확인
    cert_ids = {x["id"] for tp in ("ox", "short", "oral") for x in cert[tp]}
    assert cert_ids <= ids, "cert_bank_900.json 문항 id 누락"
    nat_expected = Counter(x["type"] for tr in ("life", "senior", "youth") for x in nat[tr])
    assert len(out["ox"]) == len(cert["ox"]) + nat_expected["ox"], len(out["ox"])
    assert len(out["short"]) == len(cert["short"]) + nat_expected["short"], len(out["short"])
    assert len(out["oral"]) == len(cert["oral"]) + nat_expected["oral"], len(out["oral"])
    assert len(out["mc"]) == 180, len(out["mc"])
    subj_counts = Counter(x["subject"] for x in out["mc"])
    assert all(subj_counts[s] == 20 for s in WRITTEN_SUBJECTS), dict(subj_counts)
    assert len(subj_counts) == 9
    # 파크골프 트랙 분포: basic 148 · adv 150 · coach 222 · judge 294
    park_tr = Counter(x["tr"] for tp in ("ox", "short", "oral") for x in out[tp] if x["grp"] == "park")
    assert park_tr == Counter({"basic": 148, "adv": 150, "coach": 222, "judge": 294}), dict(park_tr)
    park_oral = sum(1 for tp in ("ox", "short", "oral") for x in out[tp] if x["grp"] == "park" and tp == "oral")
    assert park_oral == 235, park_oral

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

    # 통계
    tr_counts = Counter(x["tr"] for tp in out.values() for x in tp)
    type_tr = {tp: dict(Counter(x["tr"] for x in out[tp])) for tp in out}
    stats = {
        "version": "4.0.0",
        "total": sum(len(v) for v in out.values()),
        "by_type": {tp: len(v) for tp, v in out.items()},
        "by_track": dict(tr_counts),
        "type_by_track": type_tr,
        "park": {
            "total": sum(1 for tp in ("ox", "short", "oral") for x in out[tp] if x["grp"] == "park"),
            "by_track": dict(park_tr),
            "oral": park_oral,
            "basic_split": split_stats,
        },
        "national_practice": {tr: len(nat[tr]) for tr in ("life", "senior", "youth")},
        "written": {
            "total": len(out["mc"]),
            "by_subject": {s: subj_counts[s] for s in WRITTEN_SUBJECTS},
            "by_track": dict(Counter(x["tr"] for x in out["mc"])),
        },
        "cert_bank_items": sum(len(cert[tp]) for tp in ("ox", "short", "oral")),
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
    bank, stats = prepare_items(cert, nat, written)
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
    print("[build] 파크골프:", stats["park"]["by_track"], "파크구술:", stats["park"]["oral"])
    print("[build] 필기 9과목:", stats["written"]["total"], stats["written"]["by_subject"])
    return stats


if __name__ == "__main__":
    build()
