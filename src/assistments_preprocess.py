"""Preprocess ASSISTments 2009-2010 Skill Builder data into calibration targets.

Download the CORRECTED skill-builder file linked from
https://sites.google.com/site/assistmentsdata/home/2009-2010-assistment-data/skill-builder-data-2009-2010
and run:
    python src/assistments_preprocess.py path/to/skill_builder_data_corrected.csv

Steps
 1. keep original problems (original == 1), drop duplicate order_id x skill rows
 2. keep first responses between 1 s and 300 s
 3. LEVEL: each student's first-attempt accuracy over their first K_DIAG = 5
    problems (diagnostic window); students split into tertiles low / mid / high.
    Only problems AFTER the window are used for curves (no leakage).
 4. CURVES: per level and practice opportunity (1..4) within a skill:
    P(correct on first attempt), median ms_first_response, and the
    time ratio rt_k / rt_1 (domain-free shape used for calibration)
 5. FEEDBACK EFFECT: P(correct at k+1 | incorrect at k) vs | correct at k,
    and | hint used at k  (ASSISTments gives immediate correctness feedback;
    hints are the richer feedback)
Outputs: results/assistments_levels.csv, results/calibration_targets.json
"""
import csv
import json
import sys
from collections import defaultdict
from pathlib import Path
from statistics import median, mean

K_DIAG, MAX_OPP = 5, 4
OUT = Path(__file__).resolve().parent.parent / "results"


def load(path):
    seen, rows = set(), []
    with open(path, encoding="latin-1", newline="") as f:
        for r in csv.DictReader(f):
            if r.get("original", "1") != "1":
                continue
            key = (r["order_id"], r.get("skill_id", ""))
            if key in seen or not r.get("skill_id"):
                continue
            seen.add(key)
            try:
                ms = float(r["ms_first_response"])
                row = {"order": int(r["order_id"]), "user": r["user_id"], "skill": r["skill_id"],
                       "correct": int(float(r["correct"])), "ms": ms,
                       "hint": int(float(r.get("hint_count") or 0))}
            except (ValueError, KeyError):
                continue
            if 1000 <= ms <= 300000:
                rows.append(row)
    rows.sort(key=lambda r: r["order"])
    return rows


def tertiles(values):
    v = sorted(values)
    return v[len(v) // 3], v[2 * len(v) // 3]


def main(path):
    rows = load(path)
    by_user = defaultdict(list)
    for r in rows:
        by_user[r["user"]].append(r)
    # diagnostic window = first K_DIAG distinct problems (a problem tagged with
    # several skills appears in several rows but is counted once)
    diag, cut_order = {}, {}
    for u, rs in by_user.items():
        firsts, seen_o = [], set()
        for x in rs:
            if x["order"] not in seen_o:
                seen_o.add(x["order"]); firsts.append(x)
            if len(firsts) == K_DIAG:
                break
        if len(firsts) == K_DIAG and len(seen_o) < len({x["order"] for x in rs}):
            diag[u] = mean(x["correct"] for x in firsts)
            cut_order[u] = firsts[-1]["order"]
    t1, t2 = tertiles(list(diag.values()))
    # accuracy over 5 problems takes only 6 values, so tertile cuts fall on ties;
    # rule: low < t1 <= mid < t2 <= high
    level = {u: ("low" if a < t1 else "mid" if a < t2 else "high") for u, a in diag.items()}
    # ties at a cut can unbalance groups; report sizes
    curves = defaultdict(lambda: defaultdict(list))
    fb = defaultdict(lambda: defaultdict(list))
    for u, rs in by_user.items():
        if u not in level:
            continue
        opp = defaultdict(int)
        prev = {}
        for r in (x for x in rs if x["order"] > cut_order[u]):
            opp[r["skill"]] += 1
            k = opp[r["skill"]]
            if k <= MAX_OPP:
                curves[level[u]][k].append(r)
            if r["skill"] in prev:
                p = prev[r["skill"]]
                cond = "after_hint" if p["hint"] > 0 else ("after_correct" if p["correct"] else "after_error")
                fb[level[u]][cond].append(r["correct"])
            prev[r["skill"]] = r
    OUT.mkdir(exist_ok=True)
    table, targets = [], {"source": str(path), "k_diag": K_DIAG, "cuts": [t1, t2], "levels": {}}
    for lv in ("low", "mid", "high"):
        rt1 = median(x["ms"] for x in curves[lv][1]) if curves[lv][1] else None
        lvl_t = {"n_students": sum(1 for u in level if level[u] == lv), "acc": [], "rt_ratio": [],
                 "median_rt_ms": []}
        for k in range(1, MAX_OPP + 1):
            xs = curves[lv][k]
            if not xs:
                continue
            acc = mean(x["correct"] for x in xs)
            rt = median(x["ms"] for x in xs)
            lvl_t["acc"].append(round(acc, 4)); lvl_t["median_rt_ms"].append(rt)
            lvl_t["rt_ratio"].append(round(rt / rt1, 4))
            table.append({"level": lv, "opportunity": k, "n": len(xs), "accuracy": round(acc, 4),
                          "median_rt_ms": rt, "rt_ratio": round(rt / rt1, 4)})
        lvl_t["feedback"] = {c: round(mean(v), 4) for c, v in fb[lv].items() if v}
        targets["levels"][lv] = lvl_t
    with open(OUT / "assistments_levels.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(table[0])); w.writeheader(); w.writerows(table)
    with open(OUT / "calibration_targets.json", "w") as f:
        json.dump(targets, f, indent=1)
    print(json.dumps(targets, indent=1))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
