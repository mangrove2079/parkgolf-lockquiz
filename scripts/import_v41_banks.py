#!/usr/bin/env python3
"""v4.1 새 문제은행 반입 스크립트.

원본(downloads/)은 건드리지 않고 저장소 data/ 로 복사하며 최소 무결성만 확인합니다.
  - downloads/kspo-written-900.json  → data/written_bank.json      (9과목 × 100 = 900, priority core/high/deep)
  - downloads/parkgolf-mc-300.json   → data/parkgolf_mc_300.json   (기초 규칙·심화 규칙·판정·지도자·심판 각 75 = 300)

실행: python3 scripts/import_v41_banks.py
"""
import json
import shutil
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DL = ROOT.parent.parent / "downloads"
SUBJECTS = ["스포츠교육학", "한국체육사", "운동역학", "운동생리학", "스포츠사회학", "스포츠심리학", "스포츠윤리", "노인체육론", "유아체육론"]
PRIORITIES = ("core", "high", "deep")


def main():
    wsrc = DL / "kspo-written-900.json"
    psrc = DL / "parkgolf-mc-300.json"
    written = json.loads(wsrc.read_text(encoding="utf-8"))
    parkmc = json.loads(psrc.read_text(encoding="utf-8"))
    witems = written["items"]
    assert len(witems) == 900, len(witems)
    assert Counter(x["subject"] for x in witems) == Counter({s: 100 for s in SUBJECTS})
    assert set(x["priority"] for x in witems) <= set(PRIORITIES)
    assert len(parkmc) == 300, len(parkmc)
    assert Counter(x["track"] for x in parkmc) == Counter({"p2_basic": 75, "p1": 75, "p2_leader": 75, "judge": 75})
    assert set(x["priority"] for x in parkmc) <= set(PRIORITIES)
    shutil.copyfile(wsrc, ROOT / "data" / "written_bank.json")
    shutil.copyfile(psrc, ROOT / "data" / "parkgolf_mc_300.json")
    print("[import] data/written_bank.json ← kspo-written-900.json", len(witems), "문항")
    print("[import] data/parkgolf_mc_300.json ← parkgolf-mc-300.json", len(parkmc), "문항")


if __name__ == "__main__":
    main()
