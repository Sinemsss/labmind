"""Soar-inspired simulated student (reduced model).

Kept from Soar (Laird, 2012; Laird, Newell & Rosenbloom, 1987):
  * each step is chosen by an operator in a decision cycle (~50 ms)
  * if no production proposes a unique best operator -> operator-tie IMPASSE
  * the impasse creates a SUBGOAL that evaluates candidate operators one by one
    using semantic knowledge (look-ahead); each evaluation costs time
  * when the subgoal returns a result, CHUNKING builds a production that will
    fire directly next time (fast, no impasse)
  * reject preferences learned from feedback remove candidates from later search
Chunks are built from whatever the subgoal returned, so a wrong choice can be
chunked (over-learning); only feedback that localises the error can repair it.
Omitted: full working-memory graph, problem-space operators beyond step choice,
episodic/semantic memory modules, RL tuning of numeric preferences.
"""

LEVEL_PRIOR_CHUNK = {"low": 0.10, "mid": 0.40, "high": 0.80}  # P(step already chunked)
LEVEL_SEMANTIC = {"low": 0.45, "mid": 0.65, "high": 0.85}     # P(evaluation recognises right op)


class SoarStudent:
    arch = "soar"

    def __init__(self, level, rng, cycle=0.05, chunk_cycles=3, eval_time=0.9,
                 motor=0.6, n_options=4, false_accept=0.25,
                 prior_chunk=None, semantic=None):
        self.level, self.rng = level, rng
        self.cycle, self.chunk_cycles, self.eval_time = cycle, chunk_cycles, eval_time
        self.motor, self.n_options, self.false_accept = motor, n_options, false_accept
        self.p_sem = (semantic or LEVEL_SEMANTIC)[level]
        self.prior_chunk = (prior_chunk or LEVEL_PRIOR_CHUNK)[level]
        self.chunks = {}      # (item, k) -> chosen option (0 = correct)
        self.rejects = {}     # (item, k) -> set of rejected wrong options
        self.seen = set()
        self.just_built = {}  # (item, k) built in the latest attempt

    def _init_item(self, item):
        if item.item_id in self.seen:
            return
        self.seen.add(item.item_id)
        p = self.prior_chunk / (1 + 0.3 * (item.difficulty - 1))
        for k in range(item.n_steps):
            if self.rng.random() < p:
                self.chunks[(item.item_id, k)] = 0

    def attempt(self, item, now):
        self._init_item(item)
        self.just_built = {}
        steps, trace, t = [], [], 0.0
        for k in range(item.n_steps):
            key = (item.item_id, k)
            if key in self.chunks:
                choice = self.chunks[key]
                dt = self.chunk_cycles * self.cycle + self.motor
                trace.append(f"step {k}: chunk fires -> op{choice} ({dt:.2f}s)")
            else:
                choice, n_eval = self._subgoal(key)
                dt = n_eval * self.eval_time + self.chunk_cycles * self.cycle + self.motor
                self.chunks[key] = choice            # chunking on subgoal result
                self.just_built[key] = choice
                trace.append(f"step {k}: tie impasse -> subgoal, {n_eval} evaluations "
                             f"-> op{choice}, chunk built ({dt:.2f}s)")
            steps.append({"ok": choice == 0, "rt": dt})
            t += dt
        return {"steps": steps, "correct": all(s["ok"] for s in steps),
                "first_rt": steps[0]["rt"], "total_rt": t, "trace": trace}

    def _subgoal(self, key):
        cands = [o for o in range(self.n_options) if o not in self.rejects.get(key, set())]
        self.rng.shuffle(cands)
        for i, o in enumerate(cands, start=1):
            if o == 0 and self.rng.random() < self.p_sem:
                return 0, i
            if o != 0 and self.rng.random() < self.false_accept * (1 - self.p_sem):
                return o, i
        return self.rng.choice(cands), len(cands)   # search exhausted: pick one

    def receive_feedback(self, item, result, fb, now):
        repaired = []
        if fb == "verification":
            if not result["correct"]:
                # error cannot be localised: distrust what was just chunked
                for key in self.just_built:
                    self.chunks.pop(key, None)
        elif fb == "hint":
            wrong = [k for k, s in enumerate(result["steps"]) if not s["ok"]]
            if wrong:
                key = (item.item_id, wrong[0])
                self.rejects.setdefault(key, set()).add(self.chunks.get(key))
                self.chunks[key] = 0; repaired.append(wrong[0])
        elif fb == "elaborated":
            for k, s in enumerate(result["steps"]):
                key = (item.item_id, k)
                if not s["ok"]:
                    self.rejects.setdefault(key, set()).add(self.chunks.get(key))
                self.chunks[key] = 0; repaired.append(k)
        return {"repaired_steps": repaired}
