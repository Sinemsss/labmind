"""LabMind assistant: the CoALA-organised tutoring agent.

CoALA mapping (Sumers et al., 2024)
  working memory   : current question, the student's answer, estimated level
  episodic memory  : per-student list of past episodes (item, correct, first_rt, feedback)
  semantic memory  : question bank (steps) + policies P01-P07
  procedural memory: level-estimation rule, feedback-selection rules, safety rule
  internal actions : retrieve episodes, estimate level, look up item/policy, store episode
  external actions : give feedback (verification | hint | elaborated) + safety warning
Decision cycle: observe answer -> retrieve episodes -> estimate level -> select
feedback -> act -> store episode. The assistant only recommends; it never
controls equipment.
"""
from statistics import median

FEEDBACK_TIME = {"verification": 1.5, "hint": 4.0}  # seconds to read/process


def feedback_time(fb, item):
    if fb == "elaborated":
        return 3.0 + 1.5 * item.n_steps
    return FEEDBACK_TIME[fb]


class Assistant:
    def __init__(self, policy="adaptive", window=6):
        self.policy, self.window = policy, window
        self.episodes = {}  # episodic memory: student_id -> list of dicts

    def estimate_level(self, sid):
        eps = self.episodes.get(sid, [])[-self.window:]
        if len(eps) < 3:
            return "mid", "too few episodes -> default mid"
        acc = sum(e["correct"] for e in eps) / len(eps)
        rt = median(e["first_rt"] for e in eps)
        if acc >= 0.75 and rt < 2.0:
            return "high", f"acc={acc:.2f}, median first_rt={rt:.2f}s"
        if acc < 0.40:
            return "low", f"acc={acc:.2f}"
        return "mid", f"acc={acc:.2f}, median first_rt={rt:.2f}s"

    def step(self, sid, item, result):
        """One decision cycle. Returns (feedback_type, warning, trace)."""
        trace = []
        if self.policy == "adaptive":
            level, why = self.estimate_level(sid)
            fb = {"low": "elaborated", "mid": "hint", "high": "verification"}[level]
            trace.append(f"estimated level={level} ({why}) -> {fb}")
        else:
            fb = self.policy
            trace.append(f"fixed policy -> {fb}")
        warning = None
        k = item.safety_critical_step
        if k >= 0 and not result["steps"][k]["ok"]:
            warning = f"safety step '{item.steps[k]}' missed ({', '.join(item.policy_ids)})"
            if self.policy == "adaptive" and fb != "elaborated":
                fb = "elaborated"
                trace.append("safety rule overrides -> elaborated + warn")
        if result["correct"] and fb == "hint":
            pass  # a hint on a correct answer is just confirmation
        self.episodes.setdefault(sid, []).append(
            {"item": item.item_id, "correct": result["correct"],
             "first_rt": result["first_rt"], "fb": fb})
        return fb, warning, trace
