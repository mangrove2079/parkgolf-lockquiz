#!/usr/bin/env python3
"""「파크골프 자격증 잠금퀴즈」 단일 HTML 빌드 스크립트.

입력:
  data/cert_bank_900.json    파크골프 문제은행 (2026-12-24 출처 정리·2026 공식규정 반영 후 814문항: OX 294 · 단답 285 · 구술 235)
  data/national_tracks.json   국가자격증 3트랙 자체 연습 43문항 (생활 14 · 노인 15 · 유소년 14)
  src/index.html · src/style.css · src/app.js
출력:
  www/index.html                              Capacitor www (manifest·SW 연결 유지)
  ../../downloads/parkgolf-lockquiz.html      단일 실행 HTML (외부 CDN 0, 100% 오프라인)
  data/bank_stats.json                        문항 분포 통계(보고서용)

트랙 매핑(파크골프 문제은행):
  - cat == '지도자'  → p2  (파크골프 지도사 2급)
  - cat == '심판'    → judge (파크골프 심판)
  - cat == '경기규칙' → 유형별 심화 점수 상위 50문항은 p1(파크골프 지도사 1급: 심화 경기규칙·운영/판정),
                        나머지는 p2(지도사 2급: 기초 경기규칙)
"""
import json
import re
from collections import Counter
from pathlib import Path

# 2026-12-24 지시: 특정 기관·안전교실 출처가 붙은 문항은 싣지 않는다 (대소문자 무관)
BANNED_SOURCE_TERMS = ("khs_lab", "khs", "국민건강안전연구소", "스포츠안전재단", "안전교실", "ep.")
SOURCE_FIELDS = ("q", "a", "exp", "point", "ref", "src", "source", "basis")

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


def prepare_items(cert, nat):
    out = {"ox": [], "short": [], "oral": []}
    split_stats = {}
    for tp in ("ox", "short", "oral"):
        arr = cert[tp]
        assert arr, (tp, len(arr))
        rules = [x for x in arr if x["cat"] == "경기규칙"]
        scored = sorted(rules, key=lambda x: (-adv_score(x), idnum(x)))
        p1_ids = {x["id"] for x in scored[:50]}
        split_stats[tp] = {"p1": len(p1_ids), "p2_basic": len(rules) - len(p1_ids)}
        for x in arr:
            it = dict(x)
            if x["cat"] == "지도자":
                it["tr"] = "p2"
            elif x["cat"] == "심판":
                it["tr"] = "judge"
            elif x["cat"] == "경기규칙":
                it["tr"] = "p1" if x["id"] in p1_ids else "p2"
            else:
                raise SystemExit(f"알 수 없는 cat: {x['cat']}")
            out[tp].append(it)
        # 국가자격증 3트랙 (자체 연습) 병합
        for tr in ("life", "senior", "youth"):
            for x in nat[tr]:
                if x["type"] != tp:
                    continue
                it = {"id": x["id"], "cat": x["cat"], "q": x["q"], "tr": tr, "src": x["src"], "official": x["official"]}
                if tp == "ox":
                    it.update({"a": x["a"], "exp": x["exp"], "ref": x["ref"]})
                elif tp == "short":
                    it.update({"accept": x["accept"], "answer": x["answer"], "exp": x["exp"], "ref": x["ref"]})
                else:
                    it.update({"a": x["a"], "ref": x["ref"], "point": x["point"]})
                out[tp].append(it)

    # ---- 무결성 검증 ----
    ids = set()
    for tp in ("ox", "short", "oral"):
        for x in out[tp]:
            assert x["id"] not in ids, f"중복 id {x['id']}"
            ids.add(x["id"])
            assert x["q"].strip() and x["cat"].strip() and x.get("ref", "").strip(), x["id"]
            if tp == "ox":
                assert isinstance(x["a"], bool) and x.get("exp", "").strip(), x["id"]
            elif tp == "short":
                assert x.get("accept") and x.get("answer", "").strip() and x.get("exp", "").strip(), x["id"]
            else:
                assert x.get("a", "").strip() and x.get("point", "").strip(), x["id"]
                if x.get("src"):
                    assert "<b>" in x["a"], x["id"]
            if x.get("src"):
                assert x["src"] == "자체 핵심 연습 · 저작권 준수"

    # 입력 문제은행 그대로 보존 확인
    cert_ids = {x["id"] for tp in ("ox", "short", "oral") for x in cert[tp]}
    assert cert_ids <= ids, "cert_bank_900.json 문항 id 누락"
    nat_expected = Counter(x["type"] for tr in ("life", "senior", "youth") for x in nat[tr])
    assert len(out["ox"]) == len(cert["ox"]) + nat_expected["ox"], len(out["ox"])
    assert len(out["short"]) == len(cert["short"]) + nat_expected["short"], len(out["short"])
    assert len(out["oral"]) == len(cert["oral"]) + nat_expected["oral"], len(out["oral"])

    # 출처 정리 가드: 금지 출처 키워드가 한 문항도 남아 있으면 빌드 실패
    for tp in ("ox", "short", "oral"):
        for x in out[tp]:
            for k in SOURCE_FIELDS:
                v = x.get(k)
                if not isinstance(v, str):
                    continue
                low = v.lower()
                for w in BANNED_SOURCE_TERMS:
                    assert w not in low, f"금지 출처 '{w}' 잔존: {x['id']} ({k})"

    # 트랙별 분포
    tr_counts = Counter(x["tr"] for tp in out.values() for x in tp)
    type_tr = {}
    for tp in ("ox", "short", "oral"):
        type_tr[tp] = Counter(x["tr"] for x in out[tp])
    stats = {
        "total": sum(len(v) for v in out.values()),
        "by_type": {tp: len(v) for tp, v in out.items()},
        "by_track": dict(tr_counts),
        "type_by_track": {tp: dict(type_tr[tp]) for tp in type_tr},
        "basic_split": split_stats,
        "national": {tr: len(nat[tr]) for tr in ("life", "senior", "youth")},
        "cert_bank_items": sum(len(cert[tp]) for tp in ("ox", "short", "oral")),
        "national_items": sum(nat_expected.values()),
        "ids_unique": len(ids) == len(out["ox"]) + len(out["short"]) + len(out["oral"]),
        "source_cert_preserved": True,
        "banned_source_hits": 0,
    }
    return out, stats


def build():
    cert = json.loads((ROOT / "data" / "cert_bank_900.json").read_text(encoding="utf-8"))
    nat = json.loads((ROOT / "data" / "national_tracks.json").read_text(encoding="utf-8"))
    bank, stats = prepare_items(cert, nat)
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
    print("[build] 문항:", stats["total"], stats["by_type"], "트랙:", stats["by_track"])
    return stats


if __name__ == "__main__":
    build()
