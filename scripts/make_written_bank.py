#!/usr/bin/env python3
"""생체·노인·유소년 스포츠지도사 필기 9과목 4지선다 문제은행 생성 스크립트.

입력: scripts/written_src/*.json  (과목별 20문항)
출력: data/written_bank.json

- 9과목 × 20문항 = 180문항 (4지선다)
- 공통 7과목(스포츠교육학·한국체육사·운동역학·운동생리학·스포츠사회학·스포츠심리학·스포츠윤리)은
  track = 'life' (생활스포츠지도사 2급 공통 7과목)
- 노인체육론 = 'senior' (노인스포츠지도사 필수), 유아체육론 = 'youth' (유소년스포츠지도사 필수)
- 각 문항: id, cat(=subject), subject, track('tr'), q, choices[4], ans(0~3), exp, ref,
  src('체육지도자 필기 핵심 개념 · 자체 제작 4지선다')

실행: python3 scripts/make_written_bank.py
"""
import json
import random
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "scripts" / "written_src"
OUT = ROOT / "data" / "written_bank.json"

ORDER = ["ped", "hist", "bio", "phy", "soc", "psy", "eth", "old", "kid"]
SUBJECTS = ["스포츠교육학", "한국체육사", "운동역학", "운동생리학", "스포츠사회학", "스포츠심리학", "스포츠윤리", "노인체육론", "유아체육론"]
SRC_TEXT = "체육지도자 필기 핵심 개념 · 자체 제작 4지선다"
BANNED = ("khs_lab", "khs", "국민건강안전연구소", "스포츠안전재단", "안전교실", "ep.")


def is_ordered(choices):
    """수치가 오름차순이거나 지레 종류처럼 순서가 자연스러운 보기는 회전하지 않는다."""
    if any("제1종" in c for c in choices):
        return True
    nums = []
    for c in choices:
        m = re.match(r"^(?:약\s*)?([0-9]+(?:\.[0-9]+)?)", c)
        if not m:
            return False
        nums.append(float(m.group(1)))
    return all(nums[i] <= nums[i + 1] for i in range(3))


def balance_choices(arr, code):
    """정답 위치가 한쪽에 쏠리지 않도록 보기 순서를 과목별로 균형 있게 회전한다."""
    targets = [0, 1, 2, 3] * 5
    random.Random("written-balance-" + code).shuffle(targets)
    ti = 0
    for x in arr:
        if is_ordered(x["choices"]):
            continue
        want = targets[ti % len(targets)]
        ti += 1
        shift = (want - x["ans"]) % 4
        if shift:
            new_choices = [None] * 4
            for old_idx, c in enumerate(x["choices"]):
                new_choices[(old_idx + shift) % 4] = c
            x["choices"] = new_choices
            x["ans"] = want
    return arr


def main():
    items = []
    by_subject = Counter()
    seen_q = set()
    errors = []
    for code in ORDER:
        fp = SRC_DIR / f"{code}.json"
        data = json.loads(fp.read_text(encoding="utf-8"))
        subject = data["subject"]
        tr = data["track"]
        arr = balance_choices(data["items"], code)
        if len(arr) != 20:
            errors.append(f"{subject}: 문항 수 {len(arr)} != 20")
        for i, x in enumerate(arr, 1):
            q = str(x.get("q", "")).strip()
            choices = x.get("choices")
            ans = x.get("ans")
            exp = str(x.get("exp", "")).strip()
            ref = str(x.get("ref", "")).strip()
            if not q or len(q) < 8:
                errors.append(f"{subject}#{i}: 질문 이상")
            if not isinstance(choices, list) or len(choices) != 4 or any(not str(c).strip() for c in choices):
                errors.append(f"{subject}#{i}: 보기 4개 아님")
                choices = choices if isinstance(choices, list) else []
            if len({str(c).strip() for c in choices}) != len(choices):
                errors.append(f"{subject}#{i}: 보기 중복")
            if not isinstance(ans, int) or not (0 <= ans <= 3):
                errors.append(f"{subject}#{i}: 정답 인덱스 이상 {ans}")
            if not exp or len(exp) < 10:
                errors.append(f"{subject}#{i}: 해설 부족")
            if not ref:
                errors.append(f"{subject}#{i}: ref 누락")
            if q in seen_q:
                errors.append(f"{subject}#{i}: 질문 중복")
            seen_q.add(q)
            for field in (q, exp, ref, *choices):
                low = str(field).lower()
                for w in BANNED:
                    if w in low:
                        errors.append(f"{subject}#{i}: 금지 출처 '{w}'")
            items.append({
                "id": f"w-{code}-{i:02d}",
                "cat": subject,
                "subject": subject,
                "tr": tr,
                "q": q,
                "choices": [str(c).strip() for c in choices],
                "ans": ans,
                "exp": exp,
                "ref": ref,
                "src": SRC_TEXT,
            })
            by_subject[subject] += 1

    if errors:
        print("검증 실패:")
        for e in errors:
            print(" -", e)
        raise SystemExit(1)

    out = {
        "meta": {
            "title": "생체·노인·유소년 스포츠지도사 필기 9과목 4지선다",
            "note": "국민체육진흥공단 공식 기출 원문이 아닌, 필기 핵심 개념을 바탕으로 자체 제작한 학습용 4지선다 문제은행입니다.",
            "source": SRC_TEXT,
            "subject_order": SUBJECTS,
            "common_subjects": SUBJECTS[:7],
            "total": len(items),
        },
        "items": items,
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[written] {OUT.relative_to(ROOT)} · {len(items)}문항 · {dict(by_subject)}")
    return out


if __name__ == "__main__":
    main()
