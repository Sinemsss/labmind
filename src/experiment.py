"""Runs the LabMind simulation: 2 architectures x 3 levels x 4 feedback policies.

Usage:  python src/experiment.py [--n 100] [--seed 2026] [--params results/fitted_params.json]
Outputs (results/): trials.csv, summary_by_block.csv, summary_conditions.csv,
worked_trace.txt, fig1_learning_curves.png, fig2_gain_efficiency.png,
fig3_rt_distribution.png
"""
import argparse
import csv
import json
import random
import sys
from collections import defaultdict
from pathlib import Path
from statistics import mean, median

sys.path.insert(0, str(Path(__file__).parent))
from items import load_items                       # noqa: E402
from actr_student import ACTRStudent               # noqa: E402
from soar_student import SoarStudent               # noqa: E402
from assistant import Assistant, feedback_time     # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "results"
LEVELS = ("low", "mid", "high")
POLICIES = ("verification", "hint", "elaborated", "adaptive")
ARCHS = {"soar": SoarStudent, "actr": ACTRStudent}
N_ITEMS, N_BLOCKS, ITI = 10, 4, 5.0


def run(n, seed, params):
    items = load_items()
    rows, traces = [], []
    for arch, cls in ARCHS.items():
        for level in LEVELS:
            for policy in POLICIES:
                for s in range(n):
                    rng = random.Random(f"{seed}-{arch}-{level}-{policy}-{s}")
                    stu = cls(level, rng, **params.get(arch, {}))
                    tutor = Assistant(policy)
                    chosen = rng.sample(items, N_ITEMS)
                    now = 0.0
                    for b in range(1, N_BLOCKS + 1):
                        order = chosen[:]
                        rng.shuffle(order)
                        for it in order:
                            res = stu.attempt(it, now)
                            now += res["total_rt"]
                            fb, warn, ttrace = tutor.step(s, it, res)
                            learn = stu.receive_feedback(it, res, fb, now)
                            fbt = feedback_time(fb, it)
                            now += fbt + ITI
                            k = it.safety_critical_step
                            rows.append({
                                "arch": arch, "level": level, "policy": policy, "student": s,
                                "block": b, "item": it.item_id, "difficulty": it.difficulty,
                                "correct": int(res["correct"]),
                                "step_acc": round(mean(x["ok"] for x in res["steps"]), 3),
                                "first_rt": round(res["first_rt"], 3),
                                "total_rt": round(res["total_rt"], 3),
                                "feedback": fb, "feedback_time": fbt,
                                "safety_missed": int(k >= 0 and not res["steps"][k]["ok"]),
                                "warned": int(warn is not None)})
                            if s == 0 and level == "low" and policy == "adaptive" and \
                                    it.item_id == chosen[0].item_id:
                                traces.append((arch, b, it, res, fb, warn, ttrace, learn))
    return rows, traces


def summarise(rows):
    by_block = defaultdict(list)
    for r in rows:
        by_block[(r["arch"], r["level"], r["policy"], r["block"])].append(r)
    blk = []
    for (a, l, p, b), rs in sorted(by_block.items()):
        blk.append({"arch": a, "level": l, "policy": p, "block": b,
                    "accuracy": round(mean(r["correct"] for r in rs), 3),
                    "step_acc": round(mean(r["step_acc"] for r in rs), 3),
                    "median_first_rt": round(median(r["first_rt"] for r in rs), 3),
                    "mean_first_rt": round(mean(r["first_rt"] for r in rs), 3)})
    cond = defaultdict(list)
    for r in rows:
        cond[(r["arch"], r["level"], r["policy"])].append(r)
    summ = []
    for (a, l, p), rs in sorted(cond.items()):
        b1 = [r for r in rs if r["block"] == 1]
        b4 = [r for r in rs if r["block"] == N_BLOCKS]
        students = len({r["student"] for r in rs})
        minutes = sum(r["total_rt"] + r["feedback_time"] + ITI for r in rs) / 60 / students
        gain = mean(r["correct"] for r in b4) - mean(r["correct"] for r in b1)
        summ.append({"arch": a, "level": l, "policy": p,
                     "acc_block1": round(mean(r["correct"] for r in b1), 3),
                     "acc_block4": round(mean(r["correct"] for r in b4), 3),
                     "gain": round(gain, 3),
                     "first_rt_block1": round(mean(r["first_rt"] for r in b1), 2),
                     "first_rt_block4": round(mean(r["first_rt"] for r in b4), 2),
                     "session_min": round(minutes, 2),
                     "gain_per_10min": round(10 * gain / minutes, 3),
                     "safety_missed_b4": round(mean(r["safety_missed"] for r in b4), 3)})
    return blk, summ


def rt_shape(rows):
    """H3 metric: share of an item's first-step time reduction that happens in its
    single largest block-to-block drop (1.0 = one step-like drop). Adaptive policy,
    student-items whose total reduction exceeds 0.3 s."""
    seq = defaultdict(dict)
    for r in rows:
        if r["policy"] == "adaptive":
            seq[(r["arch"], r["level"], r["student"], r["item"])][r["block"]] = r["first_rt"]
    agg = defaultdict(list)
    for (a, l, _, _), d in seq.items():
        xs = [d[b] for b in range(1, N_BLOCKS + 1)]
        drops = [max(0.0, xs[k] - xs[k + 1]) for k in range(N_BLOCKS - 1)]
        if sum(drops) > 0.3:
            agg[(a, l)].append(max(drops) / sum(drops))
    return [{"arch": a, "level": l, "largest_drop_share": round(mean(v), 3), "n_student_items": len(v)}
            for (a, l), v in sorted(agg.items())]


def write_csv(path, rows):
    with open(path, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader(); w.writerows(rows)


def write_trace(path, traces):
    with open(path, "w") as f:
        f.write("Worked trace: student 0, true level = low, adaptive assistant, one item across 4 blocks\n")
        for arch, b, it, res, fb, warn, ttrace, learn in traces:
            f.write(f"\n[{arch}] block {b} | {it.item_id} {it.device}: {it.question}\n")
            f.write(f"  steps: {' > '.join(it.steps)}\n")
            for line in res["trace"]:
                f.write(f"  student  {line}\n")
            f.write(f"  answer correct={res['correct']}  first_rt={res['first_rt']:.2f}s\n")
            for line in ttrace:
                f.write(f"  assistant {line}\n")
            if warn:
                f.write(f"  assistant WARN: {warn}\n")
            f.write(f"  feedback={fb}  learning={learn}\n")


def figures(blk, summ, rows):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    colors = {"low": "#c0392b", "mid": "#d68910", "high": "#1e8449"}
    fig, axes = plt.subplots(2, 2, figsize=(10, 7), sharex=True)
    for j, arch in enumerate(ARCHS):
        for lvl in LEVELS:
            pts = [r for r in blk if r["arch"] == arch and r["level"] == lvl and r["policy"] == "adaptive"]
            xs = [r["block"] for r in pts]
            axes[0, j].plot(xs, [r["accuracy"] for r in pts], "o-", color=colors[lvl], label=lvl)
            axes[1, j].plot(xs, [r["mean_first_rt"] for r in pts], "o-", color=colors[lvl], label=lvl)
        axes[0, j].set_title(f"{'Soar' if arch == 'soar' else 'ACT-R'} student, adaptive assistant")
        axes[0, j].set_ylabel("Accuracy (all steps correct)"); axes[0, j].set_ylim(0, 1)
        axes[1, j].set_ylabel("Mean first-step time (s)"); axes[1, j].set_xlabel("Practice block")
        axes[1, j].set_xticks(range(1, N_BLOCKS + 1))
    axes[0, 0].legend(title="Level")
    fig.tight_layout(); fig.savefig(OUT / "fig1_learning_curves.png", dpi=160); plt.close(fig)

    fig, axes = plt.subplots(1, 2, figsize=(11, 4))
    width = 0.2
    for j, metric in enumerate(("gain", "gain_per_10min")):
        ax = axes[j]
        for i, pol in enumerate(POLICIES):
            for a_i, arch in enumerate(ARCHS):
                vals = [next(r[metric] for r in summ if r["arch"] == arch and r["level"] == l
                             and r["policy"] == pol) for l in LEVELS]
                xs = [x + (i - 1.5) * width + (a_i * 3.4) for x in range(3)]
                ax.bar(xs, vals, width, label=pol if a_i == 0 else None,
                       color=["#5b7fd6", "#8e44ad", "#16a085", "#e67e22"][i])
        ax.set_xticks([0, 1, 2, 3.4, 4.4, 5.4])
        ax.set_xticklabels(["Soar\nlow", "Soar\nmid", "Soar\nhigh", "ACT-R\nlow", "ACT-R\nmid", "ACT-R\nhigh"])
        ax.set_ylabel("Accuracy gain (block 4 - block 1)" if metric == "gain"
                      else "Gain per 10 min of session")
        ax.axhline(0, color="#999", lw=0.8)
    axes[0].legend(title="Feedback", fontsize=8)
    fig.tight_layout(); fig.savefig(OUT / "fig2_gain_efficiency.png", dpi=160); plt.close(fig)

    fig, axes = plt.subplots(1, 2, figsize=(10, 3.6))
    for j, arch in enumerate(ARCHS):
        rts = [r["first_rt"] for r in rows if r["arch"] == arch and r["policy"] == "adaptive"]
        axes[j].hist(rts, bins=80, range=(0, 12), color="#2a4fd6", density=True)
        axes[j].set_title(f"{'Soar' if arch == 'soar' else 'ACT-R'}: first-step time, all trials")
        axes[j].set_xlabel("seconds")
    axes[0].set_ylabel("density")
    fig.tight_layout(); fig.savefig(OUT / "fig3_rt_distribution.png", dpi=160); plt.close(fig)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=150)
    ap.add_argument("--seed", type=int, default=2026)
    ap.add_argument("--params", type=str, default="")
    a = ap.parse_args()
    params = json.load(open(a.params)) if a.params else {}
    OUT.mkdir(exist_ok=True)
    rows, traces = run(a.n, a.seed, params)
    blk, summ = summarise(rows)
    write_csv(OUT / "trials.csv", rows)
    write_csv(OUT / "summary_by_block.csv", blk)
    write_csv(OUT / "summary_conditions.csv", summ)
    write_csv(OUT / "summary_rt_shape.csv", rt_shape(rows))
    write_trace(OUT / "worked_trace.txt", traces)
    figures(blk, summ, rows)
    for r in summ:
        print(r)


if __name__ == "__main__":
    main()
