/* Browser port of src/assistant.py, src/soar_student.py, src/actr_student.py and
   the student loop of src/experiment.py. Rules and constants must stay identical
   to the Python files; demo/src/test_parity.py checks this. */
(function (root) {
  "use strict";

  // ---- seeded random numbers (same generator is written in test_parity.py) ----
  class Rng {
    constructor(seed) { this.a = seed >>> 0; }
    random() {
      this.a = (this.a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(this.a ^ (this.a >>> 15), 1 | this.a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    uniform(a, b) { return a + (b - a) * this.random(); }
    choice(xs) { return xs[Math.floor(this.random() * xs.length)]; }
    shuffle(xs) {
      for (let i = xs.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [xs[i], xs[j]] = [xs[j], xs[i]];
      }
    }
    sample(xs, n) { const c = xs.slice(); this.shuffle(c); return c.slice(0, n); }
  }

  const median = xs => {
    const s = xs.slice().sort((a, b) => a - b), m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };

  // ---- assistant (CoALA agent) ----
  function feedbackTime(fb, item) {
    if (fb === "elaborated") return 3.0 + 1.5 * item.steps.length;
    return { verification: 1.5, hint: 4.0 }[fb];
  }

  class Assistant {
    // rtLimit is 2.0 s in the project. Only the live tab passes another value.
    constructor(policy = "adaptive", window = 6, rtLimit = 2.0) {
      this.policy = policy; this.window = window; this.rtLimit = rtLimit;
      this.episodes = [];
    }
    estimateLevel() {
      const eps = this.episodes.slice(-this.window), n = eps.length;
      if (n < 3) return { level: "mid", rule: "default", n, acc: null, rt: null };
      const acc = eps.reduce((s, e) => s + (e.correct ? 1 : 0), 0) / n;
      const rt = median(eps.map(e => e.firstRt));
      const level = acc >= 0.75 && rt < this.rtLimit ? "high" : acc < 0.40 ? "low" : "mid";
      return { level, rule: level, n, acc, rt };
    }
    step(item, result) {
      let est = null, fb = this.policy, override = false;
      if (this.policy === "adaptive") {
        est = this.estimateLevel();
        fb = { low: "elaborated", mid: "hint", high: "verification" }[est.level];
      }
      const k = item.safety;
      const warn = k >= 0 && !result.steps[k].ok;
      if (warn && this.policy === "adaptive" && fb !== "elaborated") { fb = "elaborated"; override = true; }
      this.episodes.push({ item: item.id, correct: result.correct, firstRt: result.firstRt, fb });
      return { fb, warn, est, override };
    }
  }

  function finish(steps) {
    return { steps, correct: steps.every(s => s.ok), firstRt: steps[0].rt,
             totalRt: steps.reduce((s, x) => s + x.rt, 0) };
  }

  // ---- reduced Soar learner ----
  const SEMANTIC = { low: 0.45, mid: 0.65, high: 0.85 };

  class SoarStudent {
    constructor(level, rng, params) {
      this.rng = rng; this.cycle = 0.05; this.chunkCycles = 3; this.motor = 0.6;
      this.nOptions = 4; this.falseAccept = 0.25;
      this.evalTime = params.eval_time; this.pSem = SEMANTIC[level];
      this.priorChunk = params.prior_chunk[level];
      this.chunks = new Map(); this.rejects = new Map(); this.seen = new Set(); this.justBuilt = new Set();
    }
    _init(item) {
      if (this.seen.has(item.id)) return;
      this.seen.add(item.id);
      const p = this.priorChunk / (1 + 0.3 * (item.difficulty - 1));
      item.steps.forEach((_, k) => { if (this.rng.random() < p) this.chunks.set(item.id + ":" + k, 0); });
    }
    attempt(item) {
      this._init(item);
      this.justBuilt = new Set();
      return finish(item.steps.map((_, k) => {
        const key = item.id + ":" + k, base = this.chunkCycles * this.cycle + this.motor;
        if (this.chunks.has(key)) {
          const choice = this.chunks.get(key);
          return { ok: choice === 0, rt: base, how: "chunk", choice, nEval: 0 };
        }
        const [choice, nEval] = this._subgoal(key);
        this.chunks.set(key, choice); this.justBuilt.add(key);
        return { ok: choice === 0, rt: nEval * this.evalTime + base, how: "impasse", choice, nEval };
      }));
    }
    _subgoal(key) {
      const rej = this.rejects.get(key) || new Set(), cands = [];
      for (let o = 0; o < this.nOptions; o++) if (!rej.has(o)) cands.push(o);
      this.rng.shuffle(cands);
      for (let i = 0; i < cands.length; i++) {
        const o = cands[i];
        if (o === 0 && this.rng.random() < this.pSem) return [0, i + 1];
        if (o !== 0 && this.rng.random() < this.falseAccept * (1 - this.pSem)) return [o, i + 1];
      }
      return [this.rng.choice(cands), cands.length];
    }
    _reject(key) {
      if (!this.rejects.has(key)) this.rejects.set(key, new Set());
      this.rejects.get(key).add(this.chunks.get(key));
    }
    receiveFeedback(item, result, fb) {
      if (fb === "verification") {
        if (!result.correct) for (const key of this.justBuilt) this.chunks.delete(key);
      } else if (fb === "hint") {
        const w = result.steps.findIndex(s => !s.ok);
        if (w >= 0) { const key = item.id + ":" + w; this._reject(key); this.chunks.set(key, 0); }
      } else {
        result.steps.forEach((s, k) => {
          const key = item.id + ":" + k;
          if (!s.ok) this._reject(key);
          this.chunks.set(key, 0);
        });
      }
    }
  }

  // ---- reduced ACT-R learner ----
  class ActrStudent {
    constructor(level, rng, params) {
      this.rng = rng; this.d = 0.5; this.s = 0.35; this.tau = -3.0; this.motor = 0.6;
      this.guessTime = 1.0; this.nOptions = 4;
      this.F = params.F; this.lam = params.level_prior[level]; this.pres = new Map();
    }
    _poisson(lam) {
      const L = Math.exp(-lam); let k = 0, p = 1.0;
      for (;;) { p *= this.rng.random(); if (p <= L) return k; k++; }
    }
    _init(item) {
      item.steps.forEach((_, k) => {
        const key = item.id + ":" + k;
        if (this.pres.has(key)) return;
        const n = this._poisson(this.lam / (1 + 0.3 * (item.difficulty - 1))), ts = [];
        for (let i = 0; i < n; i++) ts.push(-this.rng.uniform(600, 3600));
        this.pres.set(key, ts);
      });
    }
    activation(key, now) {
      let total = 0;
      for (const t of this.pres.get(key) || []) if (now - t > 0.05) total += Math.pow(now - t, -this.d);
      return total > 0 ? Math.log(total) : -Infinity;
    }
    attempt(item, now) {
      this._init(item);
      let t = 0;
      return finish(item.steps.map((_, k) => {
        const key = item.id + ":" + k, A = this.activation(key, now + t);
        const u = Math.min(Math.max(this.rng.random(), 1e-9), 1 - 1e-9);
        const noise = this.s * Math.log(u / (1 - u));
        let lat, ok, how;
        if (A + noise > this.tau) {
          lat = this.F * Math.exp(-A); ok = true; how = "retrieved";
          this.pres.get(key).push(now + t + lat);
        } else {
          lat = this.F * Math.exp(-this.tau) + this.guessTime;
          ok = this.rng.random() < 1 / this.nOptions; how = "guess";
        }
        const rt = lat + this.motor;
        t += rt;
        return { ok, rt, how, A };
      }));
    }
    receiveFeedback(item, result, fb, now) {
      const present = k => this.pres.get(item.id + ":" + k).push(now);
      if (fb === "verification") { if (result.correct) result.steps.forEach((_, k) => present(k)); }
      else if (fb === "hint") { const w = result.steps.findIndex(s => !s.ok); if (w >= 0) present(w); }
      else result.steps.forEach((_, k) => present(k));
    }
  }

  // ---- one simulated student: 10 items x 4 shuffled blocks (experiment.py run()) ----
  function runStudent(arch, level, policy, items, params, seed) {
    const rng = new Rng(seed);
    const stu = new (arch === "soar" ? SoarStudent : ActrStudent)(level, rng, params[arch]);
    const tutor = new Assistant(policy), chosen = rng.sample(items, 10), rows = [];
    let now = 0;
    for (let b = 1; b <= 4; b++) {
      const order = chosen.slice(); rng.shuffle(order);
      for (const it of order) {
        const res = stu.attempt(it, now); now += res.totalRt;
        const act = tutor.step(it, res);
        stu.receiveFeedback(it, res, act.fb, now);
        now += feedbackTime(act.fb, it) + 5.0;
        rows.push({ block: b, item: it.id, res, act });
      }
    }
    return rows;
  }

  const api = { Rng, Assistant, SoarStudent, ActrStudent, runStudent, feedbackTime, median };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Engine = api;
})(typeof window !== "undefined" ? window : globalThis);
