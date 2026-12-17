"""Fits level parameters of both student models to calibration targets.

Targets: results/calibration_targets.json (made by assistments_preprocess.py from
the real data) if it exists, otherwise config/placeholder_targets.json
(assumed shapes, clearly labelled). ASSISTments shows correctness at once and
offers hints until the answer is reached, so calibration runs the models under
the 'hint' policy. ASSISTments opportunity k is mapped to practice block k.

Fitted per level : ACT-R mean prior presentations (lam);  Soar P(step pre-chunked)
Fitted globally  : ACT-R latency factor F;                Soar evaluation time
Loss = sum_k (acc_model - acc_target)^2 + 0.5 * sum_k (ratio_model - ratio_target)^2
Writes results/fitted_params.json and results/calibration_fit.csv
"""
import csv
import json
import random
import sys
from pathlib import Path
from statistics import mean

sys.path.insert(0, str(Path(__file__).parent))
from items import load_items                    # noqa: E402
from actr_student import ACTRStudent            # noqa: E402
from soar_student import SoarStudent            # noqa: E402
from assistant import Assistant, feedback_time  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
N, BLOCKS, NI = 40, 4, 10
LAM_GRID = [0.2, 0.4, 0.7, 1.0, 1.5, 2.0, 3.0, 4.0, 5.0, 6.5, 8.0, 10.0]
CHUNK_GRID = [0.0, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]
F_GRID = [0.02, 0.05, 0.1, 0.2, 0.35]
EVAL_GRID = [0.1, 0.2, 0.4, 0.9, 1.5, 2.5]


def simulate(make, items, seed):
    acc = [[] for _ in range(BLOCKS)]
    rt = [[] for _ in range(BLOCKS)]
    for s in range(N):
        rng = random.Random(f"cal-{seed}-{s}")
        stu, tutor = make(rng), Assistant("hint")
        chosen, now = rng.sample(items, NI), 0.0
        for b in range(BLOCKS):
            order = chosen[:]; rng.shuffle(order)
            for it in order:
                res = stu.attempt(it, now); now += res["total_rt"]
                fb, _, _ = tutor.step(s, it, res)
                stu.receive_feedback(it, res, fb, now)
                now += feedback_time(fb, it) + 5.0
                acc[b].append(res["correct"]); rt[b].append(res["first_rt"])
    a = [mean(x) for x in acc]
    r = [mean(x) for x in rt]
    return a, [v / r[0] for v in r]


def loss(a, ratio, t):
    return sum((x - y) ** 2 for x, y in zip(a, t["acc"])) + \
        0.5 * sum((x - y) ** 2 for x, y in zip(ratio, t["rt_ratio"]))


def main():
    real = ROOT / "results" / "calibration_targets.json"
    tpath = real if real.exists() else ROOT / "config" / "placeholder_targets.json"
    targets = json.load(open(tpath))
    items = load_items()
    best = {}
    rows = []
    for arch in ("actr", "soar"):
        best_total = None
        for g in (F_GRID if arch == "actr" else EVAL_GRID):
            per_level, total = {}, 0.0
            for lv, t in targets["levels"].items():
                cands = []
                for p in (LAM_GRID if arch == "actr" else CHUNK_GRID):
                    if arch == "actr":
                        mk = lambda rng: ACTRStudent(lv, rng, F=g, level_prior={lv: p})
                    else:
                        mk = lambda rng: SoarStudent(lv, rng, eval_time=g, prior_chunk={lv: p})
                    a, ratio = simulate(mk, items, f"{arch}{lv}{p}{g}")
                    cands.append((loss(a, ratio, t), p, a, ratio))
                l_, p, a, ratio = min(cands)
                per_level[lv] = (p, l_, a, ratio); total += l_
            if best_total is None or total < best_total[0]:
                best_total = (total, g, per_level)
        total, g, per_level = best_total
        key = "F" if arch == "actr" else "eval_time"
        pkey = "level_prior" if arch == "actr" else "prior_chunk"
        best[arch] = {key: g, pkey: {lv: v[0] for lv, v in per_level.items()}}
        for lv, (p, l_, a, ratio) in per_level.items():
            t = targets["levels"][lv]
            for k in range(BLOCKS):
                rows.append({"arch": arch, "level": lv, "block": k + 1,
                             "acc_target": t["acc"][k], "acc_model": round(a[k], 3),
                             "ratio_target": t["rt_ratio"][k], "ratio_model": round(ratio[k], 3)})
        print(arch, best[arch], "total loss", round(total, 4))
    best["_targets"] = str(tpath.relative_to(ROOT))
    (ROOT / "results").mkdir(exist_ok=True)
    json.dump(best, open(ROOT / "results" / "fitted_params.json", "w"), indent=1)
    with open(ROOT / "results" / "calibration_fit.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
    rmse_acc = {a: round(mean((r["acc_model"] - r["acc_target"]) ** 2 for r in rows if r["arch"] == a) ** .5, 3)
                for a in ("actr", "soar")}
    rmse_rt = {a: round(mean((r["ratio_model"] - r["ratio_target"]) ** 2 for r in rows if r["arch"] == a) ** .5, 3)
               for a in ("actr", "soar")}
    print("RMSE accuracy", rmse_acc, "RMSE rt_ratio", rmse_rt)


if __name__ == "__main__":
    main()
