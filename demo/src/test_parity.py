"""Checks that demo/src/engine.js behaves exactly like the project's Python models.

Both sides use the same small random generator, so every attempt must match:
correctness of each step, response times, feedback type and safety warning.
Needs Node.js.  Usage: python demo/src/test_parity.py
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / "src"))
from items import load_items                     # noqa: E402
from actr_student import ACTRStudent             # noqa: E402
from soar_student import SoarStudent             # noqa: E402
from assistant import Assistant, feedback_time   # noqa: E402

M = 0xFFFFFFFF
STUDENTS = 25


class Rng:
    """Same generator as Rng in engine.js."""
    def __init__(self, seed):
        self.a = seed & M

    def random(self):
        self.a = (self.a + 0x6D2B79F5) & M
        t = ((self.a ^ (self.a >> 15)) * (1 | self.a)) & M
        t = ((t + (((t ^ (t >> 7)) * (61 | t)) & M)) & M) ^ t
        return (t ^ (t >> 14)) / 4294967296

    def uniform(self, a, b):
        return a + (b - a) * self.random()

    def choice(self, xs):
        return xs[int(self.random() * len(xs))]

    def shuffle(self, xs):
        for i in range(len(xs) - 1, 0, -1):
            j = int(self.random() * (i + 1))
            xs[i], xs[j] = xs[j], xs[i]

    def sample(self, xs, n):
        c = list(xs)
        self.shuffle(c)
        return c[:n]


def run_python(items, params):
    out = []
    for arch, cls in (("soar", SoarStudent), ("actr", ACTRStudent)):
        for level in ("low", "mid", "high"):
            for policy in ("verification", "hint", "elaborated", "adaptive"):
                for seed in range(STUDENTS):
                    rng = Rng(seed)
                    stu, tutor, now = cls(level, rng, **params[arch]), Assistant(policy), 0.0
                    chosen, rows = rng.sample(items, 10), []
                    for _ in range(4):
                        order = chosen[:]
                        rng.shuffle(order)
                        for it in order:
                            res = stu.attempt(it, now)
                            now += res["total_rt"]
                            fb, warn, _ = tutor.step(0, it, res)
                            stu.receive_feedback(it, res, fb, now)
                            now += feedback_time(fb, it) + 5.0
                            rows.append([it.item_id, [bool(s["ok"]) for s in res["steps"]],
                                         [s["rt"] for s in res["steps"]], fb, warn is not None])
                    out.append({"arch": arch, "level": level, "policy": policy, "seed": seed, "rows": rows})
    return out


JS = """
const fs = require("fs"), E = require(process.argv[1]);
const d = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
let n = 0, bad = 0;
for (const c of d.cases) {
  const js = E.runStudent(c.arch, c.level, c.policy, d.items, d.params, c.seed);
  if (js.length !== c.rows.length) { bad++; console.log("length differs", c.arch, c.level, c.policy, c.seed); continue; }
  c.rows.forEach((r, i) => {
    n++;
    const j = js[i], st = j.res.steps;
    const same = j.item === r[0] && st.length === r[1].length && st.every((s, k) => s.ok === r[1][k] &&
      Math.abs(s.rt - r[2][k]) < 1e-9) && j.act.fb === r[3] && j.act.warn === r[4];
    if (!same && bad++ < 5) console.log("MISMATCH", c.arch, c.level, c.policy, c.seed, i);
  });
}
console.log(`${n} attempts compared, ${bad} mismatches`);
process.exit(bad || !n ? 1 : 0);
"""


def main():
    items = load_items()
    params = json.load(open(ROOT / "results" / "fitted_params.json", encoding="utf-8"))
    data = {"params": params, "cases": run_python(items, params),
            "items": [{"id": i.item_id, "steps": list(i.steps), "difficulty": i.difficulty,
                       "safety": i.safety_critical_step} for i in items]}
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "cases.json"
        path.write_text(json.dumps(data), encoding="utf-8")
        sys.exit(subprocess.run(["node", "-e", JS, str(HERE / "engine.js"), str(path)]).returncode)


if __name__ == "__main__":
    main()
