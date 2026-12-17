"""Draws results/fig0_coala_model.png: the LabMind CoALA model with mechanism locations."""
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch

OUT = Path(__file__).resolve().parent.parent / "results" / "fig0_coala_model.png"
fig, ax = plt.subplots(figsize=(11, 6.6))
ax.set_xlim(0, 110); ax.set_ylim(0, 66); ax.axis("off")


def box(x, y, w, h, title, body, fc):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.4", fc=fc, ec="#33415c", lw=1.2))
    ax.text(x + w / 2, y + h - 2.2, title, ha="center", va="top", fontsize=10.5, weight="bold")
    ax.text(x + w / 2, y + h - 6.2, body, ha="center", va="top", fontsize=8.6, linespacing=1.35)


def arrow(p, q, label="", rad=0.0):
    ax.add_patch(FancyArrowPatch(p, q, arrowstyle="-|>", mutation_scale=14, lw=1.3, color="#33415c",
                                 connectionstyle=f"arc3,rad={rad}"))
    if label:
        ax.text((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 1.2, label, ha="center", fontsize=8, color="#1f3a93",
                style="italic")


# Assistant (CoALA agent)
ax.add_patch(FancyBboxPatch((1, 1), 66, 63, boxstyle="round,pad=0.6", fc="#f4f6fb", ec="#2a4fd6", lw=1.6))
ax.text(34, 62.2, "LabMind assistant (CoALA agent)", ha="center", fontsize=12, weight="bold", color="#2a4fd6")
box(4, 41, 28, 17, "Working memory", "question, student answer,\nestimated level, chosen\nfeedback, safety flag", "#ffffff")
box(36, 41, 28, 17, "Episodic memory", "per-student episodes:\n(item, correct, first_rt,\nfeedback)", "#ffffff")
box(4, 19, 28, 17, "Semantic memory", "question bank (40 items,\nordered steps) +\npolicies P01-P07", "#ffffff")
box(36, 19, 28, 17, "Procedural memory", "level rule (acc, RT)\nfeedback rule (low->elab.,\nmid->hint, high->verif.)\nsafety override rule", "#ffffff")
box(4, 3, 60, 12, "Decision cycle", "observe answer -> retrieve episodes -> estimate level -> select feedback -> act -> store episode",
    "#e8edfb")
arrow((36, 49), (32, 49), "")
arrow((32, 46), (36, 46), "")
arrow((18, 36), (18, 41), "")
arrow((50, 36), (50, 41), "")

# Student models
ax.add_patch(FancyBboxPatch((76, 1), 32, 63, boxstyle="round,pad=0.6", fc="#fbf6ee", ec="#b9770e", lw=1.6))
ax.text(92, 62.2, "Simulated student", ha="center", fontsize=12, weight="bold", color="#b9770e")
box(78, 35, 28, 23, "Soar learner", "operator tie -> IMPASSE\n-> SUBGOAL evaluates\ncandidates (time cost)\n-> CHUNKING builds rule\nreject prefs from feedback", "#ffffff")
box(78, 7, 28, 23, "ACT-R learner", "step chunks with\nBASE-LEVEL activation\nP(retrieve) vs threshold\nLATENCY T = F e^-A\nfeedback = presentation", "#ffffff")
ax.text(92, 32.3, "(one of the two, same interface)", ha="center", fontsize=7.8, style="italic")

arrow((76.5, 30), (64.8, 12.5))
arrow((64.8, 6), (76.5, 6))
ax.text(71.2, 25.5, "answer +\nfirst_rt", ha="center", fontsize=7.6, color="#1f3a93", style="italic")
ax.text(70.6, 8.0, "feedback\n+ warning", ha="center", fontsize=7.6, color="#1f3a93", style="italic")
ax.text(92, 2.5, "external environment of the agent", ha="center", fontsize=7.8, style="italic", color="#7e5109")
fig.tight_layout()
fig.savefig(OUT, dpi=170)
print(OUT)
