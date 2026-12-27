"""Builds demo/index.html: one offline file holding the page, the model code and the data.

Usage: python demo/src/build_demo.py   (re-run after changing results/ or demo/src/)
"""
import csv
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent


def text(path):
    return path.read_text(encoding="utf-8")


def rows(name):
    with open(ROOT / "results" / name, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def main():
    tr = json.loads(text(HERE / "content_tr.json"))
    with open(ROOT / "data" / "lab_questions.csv", encoding="utf-8", newline="") as f:
        bank = {r["item_id"]: r for r in csv.DictReader(f)}
    items = []
    for qid, t in tr["items"].items():
        r = bank[qid]
        assert len(t["steps"]) == int(r["n_steps"]), f"{qid}: step count differs from the question bank"
        pols = r["policy_ids"].split(";")
        assert all(p in tr["policies"] for p in pols), f"{qid}: policy text missing"
        items.append({"id": qid, **t, "difficulty": int(r["difficulty"]), "policies": pols,
                      "safety": int(r["safety_critical_step"])})
    params = json.loads(text(ROOT / "results" / "fitted_params.json"))
    targets = json.loads(text(ROOT / "results" / "calibration_targets.json"))
    data = {
        "items": items, "policies": tr["policies"],
        "params": {"soar": params["soar"], "actr": params["actr"]},
        "conditions": rows("summary_conditions.csv"),
        "blocks": rows("summary_by_block.csv"),
        "fit": rows("calibration_fit.csv"),
        "human": {lv: {"n": t["n_students"], "rt": t["median_rt_ms"][0] / 1000}
                  for lv, t in targets["levels"].items()},
    }
    blob = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    page = text(HERE / "page.html")
    for mark, value in (("/*__ENGINE__*/", text(HERE / "engine.js")),
                        ("/*__DATA__*/", f"const DATA = {blob};"),
                        ("/*__APP__*/", text(HERE / "app.js"))):
        assert page.count(mark) == 1, mark
        page = page.replace(mark, value)
    out = HERE.parent / "index.html"
    out.write_text(page, encoding="utf-8", newline="\n")
    print(f"{out} ({out.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
