"""ACT-R-inspired simulated student (reduced model).

Kept from ACT-R (Anderson, 2007; Anderson & Lebiere, 1998):
  * each procedure step is a declarative chunk (item, step_index)
  * base-level learning  B = ln( sum_j t_j^-d )
  * retrieval with logistic noise: P(retrieve) = 1 / (1 + exp(-(A - tau)/s))
  * retrieval latency   T = F * exp(-A); failed retrieval costs F * exp(-tau)
  * every successful retrieval and every presented answer is a new presentation
Omitted: spreading activation, partial matching, utility learning, production
compilation, perceptual-motor modules. Time is simulated session time (s).
"""
import math

LEVEL_PRIOR = {  # mean number of earlier presentations of each step (briefing)
    "low": 0.3, "mid": 1.5, "high": 4.0,
}


class ACTRStudent:
    arch = "actr"

    def __init__(self, level, rng, d=0.5, s=0.35, tau=-3.0, F=0.35, motor=0.6,
                 guess_time=1.0, n_options=4, level_prior=None):
        self.level, self.rng = level, rng
        self.d, self.s, self.tau, self.F = d, s, tau, F
        self.motor, self.guess_time, self.n_options = motor, guess_time, n_options
        self.pres = {}          # (item_id, k) -> list of presentation times (s)
        self.lam = (level_prior or LEVEL_PRIOR)[level]

    # ---- declarative memory ----
    def _init_item(self, item):
        for k in range(item.n_steps):
            key = (item.item_id, k)
            if key not in self.pres:
                n = self._poisson(self.lam / (1 + 0.3 * (item.difficulty - 1)))
                # earlier briefing: 10-60 min before the session (t <= 0)
                self.pres[key] = [-self.rng.uniform(600, 3600) for _ in range(n)]

    def _poisson(self, lam):
        L, k, p = math.exp(-lam), 0, 1.0
        while True:
            p *= self.rng.random()
            if p <= L:
                return k
            k += 1

    def activation(self, key, now):
        ts = self.pres.get(key, [])
        total = sum((now - t) ** -self.d for t in ts if now - t > 0.05)
        return math.log(total) if total > 0 else -math.inf

    def _present(self, key, now):
        self.pres.setdefault(key, []).append(now)

    # ---- one attempt at a procedure question ----
    def attempt(self, item, now):
        self._init_item(item)
        steps, trace, t = [], [], 0.0
        for k in range(item.n_steps):
            key = (item.item_id, k)
            A = self.activation(key, now + t)
            noise = self._logistic_noise()
            if A + noise > self.tau:
                lat = self.F * math.exp(-(A))
                ok, how = True, "retrieved"
                self._present(key, now + t + lat)      # use = rehearsal
            else:
                lat = self.F * math.exp(-self.tau) + self.guess_time
                ok = self.rng.random() < 1.0 / self.n_options
                how = "retrieval failure -> guess"
            dt = lat + self.motor
            steps.append({"ok": ok, "rt": dt})
            trace.append(f"step {k}: A={A:.2f} {how} rt={dt:.2f}s ok={ok}")
            t += dt
        return {"steps": steps, "correct": all(s["ok"] for s in steps),
                "first_rt": steps[0]["rt"], "total_rt": t, "trace": trace}

    def _logistic_noise(self):
        u = min(max(self.rng.random(), 1e-9), 1 - 1e-9)
        return self.s * math.log(u / (1 - u))

    # ---- learning from feedback ----
    def receive_feedback(self, item, result, fb, now):
        learned = []
        if fb == "verification":
            if result["correct"]:   # confirmed guesses become encoded answers
                for k, s in enumerate(result["steps"]):
                    self._present((item.item_id, k), now); learned.append(k)
        elif fb == "hint":
            wrong = [k for k, s in enumerate(result["steps"]) if not s["ok"]]
            if wrong:
                self._present((item.item_id, wrong[0]), now); learned.append(wrong[0])
        elif fb == "elaborated":
            for k in range(item.n_steps):
                self._present((item.item_id, k), now); learned.append(k)
        return {"presented_steps": learned}
