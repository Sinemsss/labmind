(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const E = window.Engine, ITEMS = DATA.items;
  const LEVEL = { low: "düşük", mid: "orta", high: "yüksek" };
  const FB = { verification: "Doğru/yanlış", hint: "İpucu", elaborated: "Tüm adımlar", adaptive: "Uyarlanan" };
  const COLOR = { soar: "var(--soar)", actr: "var(--actr)", real: "var(--real)" };
  const NAME = { soar: "Soar", actr: "ACT-R", real: "Gerçek öğrenciler" };
  const num = (x, d) => x.toLocaleString("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = x => "%" + num(x * 100, 0);
  const shuffled = xs => { const c = xs.slice(); for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c; };

  // ================= charts =================
  function frame(el, w, h, label) {
    el.innerHTML = `<div class="chart"><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}"></svg><div class="tip" hidden></div></div>`;
    return { box: el.firstChild, svg: el.querySelector("svg"), tip: el.querySelector(".tip") };
  }
  function showTip(f, html, x, y, w, h) {
    f.tip.innerHTML = html; f.tip.hidden = false;
    const bw = f.box.clientWidth, px = x / w * bw, tw = f.tip.offsetWidth;
    f.tip.style.left = Math.max(0, px + 14 + tw > bw ? px - tw - 14 : px + 14) + "px";
    f.tip.style.top = y / h * f.box.clientHeight + "px";
  }
  const key = (c, t) => `<span><i class="dot" style="background:${c}"></i>${t}</span>`;
  const legend = ks => `<div class="legend">${ks.map(k => key(COLOR[k], NAME[k])).join("")}</div>`;
  const tableView = (head, rows) => `<details><summary>Tablo olarak göster</summary><div class="scroll"><table><tr>${head.map((h, i) => `<th class="${i ? "num" : ""}">${h}</th>`).join("")}</tr>${rows.map(r => `<tr>${r.map((c, i) => `<td class="${i ? "num" : ""}">${c}</td>`).join("")}</tr>`).join("")}</table></div></details>`;

  // series: [{k, vals}] with one value per round (vals may be shorter than 4)
  function lines(el, series, ticks, fmt, label) {
    const W = 600, H = 250, L = 48, R = 62, T = 12, B = 34, max = ticks[ticks.length - 1];
    const x = i => L + 14 + i * (W - L - R - 28) / 3, y = v => T + (1 - v / max) * (H - T - B);
    el.innerHTML = legend(series.map(s => s.k)) + "<div></div>" +
      tableView(["", "1. tur", "2. tur", "3. tur", "4. tur"], series.map(s => [NAME[s.k], ...[0, 1, 2, 3].map(i => i < s.vals.length ? fmt(s.vals[i]) : "–")]));
    const f = frame(el.children[1], W, H, label);
    let g = ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" stroke="var(${t ? "--grid" : "--axis"})"/><text x="${L - 8}" y="${y(t) + 5}" text-anchor="end">${fmt(t)}</text>`).join("");
    g += [0, 1, 2, 3].map(i => `<text x="${x(i)}" y="${H - 10}" text-anchor="middle">${i + 1}. tur</text>`).join("");
    // end labels, pushed apart only as far as needed to stay readable
    const ends = series.filter(s => s.vals.length).map(s => ({ s, i: s.vals.length - 1 })).map(o => ({ ...o, y: y(o.s.vals[o.i]) + 5 })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 16) ends[i].y = ends[i - 1].y + 16;
    const over = ends.length ? ends[ends.length - 1].y - (H - B + 4) : 0;
    if (over > 0) ends.forEach(e => { e.y -= over; });
    for (const s of series) {
      g += `<polyline points="${s.vals.map((v, i) => x(i) + "," + y(v)).join(" ")}" fill="none" stroke="${COLOR[s.k]}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      g += s.vals.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="5" fill="${COLOR[s.k]}" stroke="var(--surface)" stroke-width="2"/>`).join("");
    }
    g += ends.map(e => `<text class="v" x="${x(e.i) + 11}" y="${e.y}">${fmt(e.s.vals[e.i])}</text>`).join("");
    f.svg.innerHTML = g + `<line class="x" y1="${T}" y2="${H - B}" stroke="var(--axis)" visibility="hidden"/>`;
    const cross = f.svg.querySelector(".x");
    f.svg.onpointermove = ev => {
      const r = f.svg.getBoundingClientRect(), px = (ev.clientX - r.left) / r.width * W;
      const i = Math.max(0, Math.min(3, Math.round((px - x(0)) / (x(1) - x(0)))));
      const have = series.filter(s => i < s.vals.length);
      if (!have.length) return f.svg.onpointerleave();
      cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); cross.setAttribute("visibility", "visible");
      showTip(f, `${i + 1}. tur` + have.map(s => `<div><i class="dot" style="background:${COLOR[s.k]}"></i>${NAME[s.k]} <b>${fmt(s.vals[i])}</b></div>`).join(""), x(i), T, W, H);
    };
    f.svg.onpointerleave = () => { f.tip.hidden = true; cross.setAttribute("visibility", "hidden"); };
  }

  function bars(el, rows, max, fmt, label) {
    const W = 600, L = 118, R = 70, RH = 58, H = rows.length * RH + 4;
    const w = v => v / max * (W - L - R);
    el.innerHTML = legend(["soar", "actr"]) + "<div></div>" + tableView(["", "Soar", "ACT-R"], rows.map(r => [r.name, fmt(r.soar), fmt(r.actr)]));
    const f = frame(el.children[1], W, H, label);
    let g = "";
    rows.forEach((r, i) => {
      const y0 = i * RH + 8;
      g += `<text x="${L - 12}" y="${y0 + 26}" text-anchor="end">${r.name}</text>`;
      ["soar", "actr"].forEach((k, j) => {
        const y = y0 + j * 22, bw = w(r[k]), c = Math.min(4, bw);
        g += `<path d="M${L},${y}h${bw - c}q${c},0 ${c},${c}v${20 - 2 * c}q0,${c} ${-c},${c}h${-(bw - c)}z" fill="${COLOR[k]}"/>`;
        g += `<text class="v" x="${L + bw + 8}" y="${y + 15}">${fmt(r[k])}</text>`;
        g += `<rect x="${L}" y="${y - 1}" width="${W - L}" height="22" fill="transparent" data-t="${r.name}, ${NAME[k]}: ${fmt(r[k])}" data-y="${y}" data-x="${L + bw}"/>`;
      });
    });
    f.svg.innerHTML = g + `<line x1="${L}" x2="${L}" y1="0" y2="${H}" stroke="var(--axis)"/>`;
    f.svg.onpointermove = ev => {
      const d = ev.target.dataset;
      if (!d.t) { f.tip.hidden = true; return; }
      showTip(f, d.t, +d.x, +d.y + 24, W, H);
    };
    f.svg.onpointerleave = () => { f.tip.hidden = true; };
  }

  // ================= 1. live assistant =================
  const live = {};
  let runId = 0;
  const PRESET = { // made-up earlier answers so the audience can see each rule
    none: [], low: [0, 0, 1, 0, 0, 0], mid: [1, 0, 1, 0, 1, 0], high: [1, 1, 1, 1, 1, 1],
  };
  const PRESET_RT = { low: 9, mid: 7, high: 4 };

  function readLimit() {
    const v = parseFloat($("limit").value);
    return isFinite(v) && v >= 2 ? Math.min(v, 60) : 8;
  }
  function resetLive() {
    runId++;
    const p = $("preset").value;
    live.tutor = new E.Assistant("adaptive", 6, readLimit());
    live.tutor.episodes = PRESET[p].map(c => ({ item: null, correct: !!c, firstRt: PRESET_RT[p], fb: null }));
    live.pool = ITEMS.slice(0, +$("pool").value);
    live.queue = []; live.last = null; live.count = 0; live.phase = "start";
    $("ask").innerHTML = `<p class="question">Hazır mısınız?</p><p>Süre, soru ekrana gelince başlar. Seçenekleri tıklayın ya da 1–4 tuşlarını kullanın.</p><button class="btn main" id="go">Başla</button>`;
    $("go").onclick = nextQuestion;
    brain(null, 0);
  }
  function nextQuestion() {
    runId++;
    if (!live.queue.length) {
      live.queue = shuffled(live.pool);
      if (live.item && live.queue[0] === live.item) live.queue.push(live.queue.shift());
    }
    live.item = live.queue.shift(); live.count++;
    live.k = 0; live.picks = []; live.phase = "answer"; live.firstRt = null;
    live.t0 = performance.now();
    brain(null, 0); options();
  }
  function options() {
    const it = live.item, right = it.steps[live.k];
    const same = shuffled(it.steps.filter(s => s !== right));
    const other = shuffled([...new Set(ITEMS.filter(o => o.device === it.device && o !== it).flatMap(o => o.steps))].filter(s => !it.steps.includes(s)));
    live.opts = shuffled([right, ...same.slice(0, 2), ...other, ...same.slice(2)].slice(0, 4));
    $("ask").innerHTML = `<div class="device">${live.count}. soru, ${it.device}</div><div class="question">${it.question}</div>` +
      `<ol class="picked">${live.picks.map((s, i) => `<li><span class="n">${i + 1}.</span>${s}</li>`).join("")}</ol>` +
      `<p>${live.k + 1}. adım hangisi? <span class="small">(toplam ${it.steps.length} adım)</span></p>` +
      `<div class="opts">${live.opts.map((s, i) => `<button data-i="${i}"><kbd>${i + 1}</kbd>${s}</button>`).join("")}</div>`;
    $("ask").querySelectorAll(".opts button").forEach(b => { b.onclick = () => pick(+b.dataset.i); });
  }
  function pick(i) {
    if (live.phase !== "answer" || !live.opts[i]) return;
    const now = performance.now();
    if (live.k === 0) live.firstRt = (now - live.t0) / 1000;
    live.picks.push(live.opts[i]); live.k++;
    if (live.k < live.item.steps.length) return options();
    const steps = live.item.steps.map((s, k) => ({ ok: s === live.picks[k] }));
    const res = { steps, correct: steps.every(s => s.ok), firstRt: live.firstRt };
    const before = live.tutor.episodes.slice(-6);
    live.tutor.rtLimit = readLimit();
    const act = live.tutor.step(live.item, res);
    live.phase = "feedback"; live.last = { res, act, before };
    feedback();
    const id = ++runId, quick = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (quick) brain(live.last, 6);
    else for (let s = 1; s <= 6; s++) setTimeout(() => { if (id === runId) brain(live.last, s); }, (s - 1) * 450);
  }
  function feedback() {
    const it = live.item, { res, act } = live.last;
    let h = `<div class="device">${live.count}. soru, ${it.device}</div><div class="question">${it.question}</div>`;
    if (act.warn) h += `<div class="alert"><b>Güvenlik uyarısı</b><div>“${it.steps[it.safety]}” adımı kaçırıldı.</div>${it.policies.map(p => `<div class="small">${p}: ${DATA.policies[p]}</div>`).join("")}</div>`;
    h += `<div class="result ${res.correct ? "ok" : "no"}"><b>${res.correct ? "✓ Doğru" : "✗ Yanlış"}</b>`;
    if (act.fb === "hint" && !res.correct) {
      const w = res.steps.findIndex(s => !s.ok);
      h += `İpucu: ${w + 1}. adım “${it.steps[w]}” olmalı.`;
    }
    h += "</div>";
    if (act.fb === "elaborated") h += `<p>Doğru sıra:</p><ol class="steps">${it.steps.map((s, k) => `<li>${s} ${res.steps[k].ok ? '<span class="mark-ok">✓</span>' : `<span class="mark-no">✗ siz: ${live.picks[k]}</span>`}</li>`).join("")}</ol>`;
    else h += `<p class="small">Cevabınız: ${live.picks.join(" → ")}</p>`;
    h += `<p class="gap">Geri bildirim türü: <b>${FB[act.fb].toLocaleLowerCase("tr")}</b></p><button class="btn main" id="go">Sonraki soru</button>`;
    $("ask").innerHTML = h;
    $("go").onclick = nextQuestion; $("go").focus({ preventScroll: true });
  }
  // stage 0 = waiting for an answer; 1..6 = steps of the decision cycle
  function brain(d, stage) {
    const eps = d ? d.before : live.tutor.episodes.slice(-6), shown = stage >= 6 ? live.tutor.episodes.slice(-6) : eps;
    const it = live.item, est = d && d.act.est, act = d && d.act, lim = num(readLimit(), 0);
    const names = ["Gözle", "Geri çağır", "Tahmin et", "Seç", "Uygula", "Kaydet"];
    const mem = (from, title, sub, body) => `<div class="mem ${stage < from ? "wait" : ""}"><header><h3>${title}</h3><span class="small">${sub}</span></header><div class="body">${body}</div></div>`;
    const rule = (on, t) => `<li class="${on ? "fired" : ""}">${t}</li>`;
    const r = stage >= 3 && est ? est.rule : null;
    const why = est && (est.acc === null ? "henüz 3 cevap yok" : `doğruluk ${pct(est.acc)}, medyan ${num(est.rt, 1)} sn`);
    $("brain").innerHTML = `<h2>Asistanın belleği</h2><ol class="cycle">${names.map((n, i) => `<li class="${stage === i + 1 ? "on" : ""}">${n}</li>`).join("")}</ol>` +
      mem(1, "Çalışma belleği", "şu anki karar", `<dl class="kv"><dt>Cevap</dt><dd>${stage >= 1 ? (d.res.correct ? "Doğru" : `Yanlış (${d.res.steps.filter(s => !s.ok).length} adım)`) : "–"}</dd><dt>İlk adım süresi</dt><dd>${stage >= 1 ? num(d.res.firstRt, 1) + " sn" : "–"}</dd><dt>Tahmini seviye</dt><dd>${stage >= 3 ? LEVEL[est.level] : "–"}</dd><dt>Geri bildirim</dt><dd>${stage >= 4 ? FB[act.fb] : "–"}</dd></dl><div class="small">Dayanak: ${stage >= 3 ? why : "–"}</div>`) +
      mem(0, "Epizodik bellek", "son 6 cevap", `<div class="eps">${[0, 1, 2, 3, 4, 5].map(i => shown[i] ? `<div class="ep ${shown[i].correct ? "ok" : "no"}"><b>${shown[i].correct ? "✓" : "✗"}</b>${num(shown[i].firstRt, 1)} sn</div>` : `<div class="ep"></div>`).join("")}</div>`) +
      mem(0, "Prosedürel bellek", "kurallar", `<ul class="rules">${rule(r === "default", "3’ten az cevap → orta kabul et → ipucu")}${rule(r === "low", "Doğruluk %40’ın altında → düşük → tüm adımlar")}${rule(r === "mid", "Arada → orta → ipucu")}${rule(r === "high", `Doğruluk en az %75 ve süre ${lim} sn’den kısa → yüksek → doğru/yanlış`)}${rule(stage >= 4 && act.warn, "Güvenlik adımı kaçtı → uyar ve tüm adımları göster")}</ul>`) +
      mem(4, "Anlamsal bellek", "soru bankası ve laboratuvar kuralları", stage >= 4 && it ? `${it.steps.length} adımlık doğru sıra; ilgili kurallar: ${it.policies.join(", ")}` : "–");
  }
  $("preset").onchange = $("pool").onchange = $("restart").onclick = resetLive;
  $("limit").onchange = () => { $("limit").value = readLimit(); brain(live.last && live.phase === "feedback" ? live.last : null, live.phase === "feedback" ? 6 : 0); };
  document.addEventListener("keydown", ev => {
    if ($("live").hidden || ev.ctrlKey || ev.altKey || ev.metaKey || /^(INPUT|SELECT)$/.test(ev.target.tagName)) return;
    if (/^[1-4]$/.test(ev.key)) pick(+ev.key - 1);
  });

  // ================= 2. Soar and ACT-R =================
  const EXAMPLE = { seed: 285, item: "Q23" }; // set by hand; chosen because it is easy to explain
  const sim = { seed: EXAMPLE.seed, round: 1, example: true };
  const byBlock = (arch, level, policy) => DATA.blocks.filter(r => r.arch === arch && r.level === level && r.policy === policy).sort((a, b) => a.block - b.block);

  function runSim() {
    const level = $("m-level").value, policy = $("m-policy").value, id = $("m-item").value;
    for (const a of ["soar", "actr"]) sim[a] = E.runStudent(a, level, policy, ITEMS, DATA.params, sim.seed).filter(r => r.item === id);
    drawSim();
  }
  function drawSim() {
    const level = $("m-level").value, policy = $("m-policy").value, b = sim.round, it = ITEMS.find(i => i.id === $("m-item").value);
    const isEx = sim.example && level === "low" && policy === "adaptive" && it.id === EXAMPLE.item;
    $("m-status").innerHTML = `<b>${b}. tur / 4</b> <span class="small">${isEx ? "Seçilmiş örnek: anlatması kolay olduğu için bu öğrenciler seçildi." : `Öğrenci no: ${sim.seed}.`} Ortalamalar sağ alttaki grafikte.</span>`;
    $("m-next").disabled = b === 4;
    const act = r => {
      const w = r.act, why = w.est ? ` <span class="small">(seviye tahmini: ${LEVEL[w.est.level]}${w.override ? "; güvenlik adımı kaçtı" : ""})</span>` : "";
      return `<div class="say">Asistanın geri bildirimi: <b>${FB[w.fb]}</b>${why}</div>`;
    };
    const ok = s => s.ok ? '<span class="mark-ok">✓</span>' : '<span class="mark-no">✗</span>';
    const head = (k, sub, r) => `<div class="who"><i class="dot" style="background:${COLOR[k]}"></i><h2 style="margin:0">${NAME[k]} öğrencisi</h2></div><p class="small">${sub}</p><p>${r.res.correct ? '<span class="mark-ok">✓ Tüm adımlar doğru</span>' : '<span class="mark-no">✗ Hata var</span>'}, ilk adım <b>${num(r.res.firstRt, 2)} sn</b></p>`;
    const s = sim.soar[b - 1], a = sim.actr[b - 1];
    $("p-soar").innerHTML = head("soar", "Kural varsa çalışır, yoksa tıkanır ve seçenekleri dener.", s) + `<div class="scroll"><table><tr><th>Adım</th><th>Ne oldu?</th><th class="num">Süre</th></tr>${s.res.steps.map((x, k) => `<tr><td>${ok(x)} ${it.steps[k]}</td><td>${x.how === "chunk" ? "Kural çalıştı" : `Tıkandı → ${x.nEval} deneme → ${x.ok ? "doğru" : "yanlış"} kural`}</td><td class="num">${num(x.rt, 2)} sn</td></tr>`).join("")}</table></div>` + act(s);
    const LO = -6, HI = 0, pos = A => Math.max(0, Math.min(1, (A - LO) / (HI - LO))) * 100;
    $("p-actr").innerHTML = head("actr", "Anı eşiği (siyah çizgi) geçerse hatırlar. Rastgele gürültü sonucu değiştirebilir.", a) + `<div class="scroll"><table><tr><th>Adım</th><th>Anının gücü</th><th>Ne oldu?</th><th class="num">Süre</th></tr>${a.res.steps.map((x, k) => `<tr><td>${ok(x)} ${it.steps[k]}</td><td><div class="act" title="Aktivasyon: ${isFinite(x.A) ? num(x.A, 2) : "yok"}"><i style="width:${pos(x.A)}%"></i><u style="left:${pos(-3)}%"></u></div></td><td>${x.how === "retrieved" ? "Hatırladı" : "Hatırlayamadı, tahmin etti"}</td><td class="num">${num(x.rt, 2)} sn</td></tr>`).join("")}</table></div>` + act(a);
    const sec = v => num(v, 2), T = [0, 1, 2, 3];
    lines($("c-one"), ["soar", "actr"].map(k => ({ k, vals: sim[k].slice(0, b).map(r => r.res.firstRt) })), T, sec, "Seçili öğrencilerin tur başına ilk adım süresi");
    $("c-avg-title").textContent = "150 öğrencinin ortalaması, tüm sorular (sn)";
    lines($("c-avg"), ["soar", "actr"].map(k => ({ k, vals: byBlock(k, level, policy).map(r => +r.mean_first_rt) })), T, sec, "150 öğrencinin tur başına ortalama ilk adım süresi");
  }
  $("m-item").innerHTML = ITEMS.map(i => `<option value="${i.id}">${i.device}: ${i.question}</option>`).join("");
  $("m-item").value = EXAMPLE.item;
  for (const id of ["m-level", "m-policy", "m-item"]) $(id).onchange = () => { sim.round = 1; runSim(); };
  $("m-next").onclick = () => { if (sim.round < 4) { sim.round++; drawSim(); } };
  $("m-reset").onclick = () => { Object.assign(sim, { seed: EXAMPLE.seed, round: 1, example: true }); $("m-level").value = "low"; $("m-policy").value = "adaptive"; $("m-item").value = EXAMPLE.item; runSim(); };
  $("m-random").onclick = () => { Object.assign(sim, { seed: 1 + Math.floor(Math.random() * 99999), round: 1, example: false }); runSim(); };

  // ================= 3. results =================
  const METRIC = {
    acc_block4: ["Son turda tüm adımları doğru yapma oranı", pct, 1],
    gain_per_10min: ["10 dakikalık çalışmadaki doğruluk artışı (yüzde puan)", x => num(x * 100, 0), 1.1],
    session_min: ["Oturum süresi (dakika)", x => num(x, 1), 13],
    safety_missed_b4: ["Son turda kaçırılan güvenlik adımı oranı", x => "%" + num(x * 100, 1), 0.25],
  };
  const NOTE = {
    acc_block4: { low: "Yalnızca doğru/yanlış demek düşük seviyede yetmiyor. Neyin yanlış olduğunu göstermek büyük fark yaratıyor.", mid: "Fark orta seviyede de sürüyor, ama düşük seviyeye göre daha küçük.", high: "Yüksek seviyede tüm yöntemler %90’ı geçiyor." },
    gain_per_10min: { low: "Uyarlanan geri bildirim düşük seviyede iki modelde de en verimli yöntem.", mid: "Uyarlanan geri bildirim ACT-R’da birinci, Soar’da ipucunun hemen arkasında.", high: "Tüm adımları göstermek en az verimli yöntem. Bu sonuç, varsaydığımız okuma sürelerine dayanıyor." },
    session_min: { low: "Tüm adımları göstermek oturumu en çok uzatan yöntem.", mid: "Tüm adımları göstermek oturumu en çok uzatan yöntem.", high: "Tüm adımları göstermek oturumu en çok uzatan yöntem." },
    safety_missed_b4: { low: "Doğru/yanlış geri bildiriminde güvenlik adımları kaçmaya devam ediyor. Uyarlanan yöntemde oran %1’in altında.", mid: "Doğru/yanlış geri bildiriminde güvenlik adımları kaçmaya devam ediyor. Uyarlanan yöntemde oran %1’in altında.", high: "Oranlar yüksek seviyede her yöntemde düşük." },
  };
  function drawResults() {
    const level = $("r-level").value, m = $("r-metric").value, [title, fmt, max] = METRIC[m];
    const get = (a, p) => +DATA.conditions.find(r => r.arch === a && r.level === level && r.policy === p)[m];
    $("c-bars-title").textContent = title;
    bars($("c-bars"), ["verification", "hint", "elaborated", "adaptive"].map(p => ({ name: FB[p], soar: get("soar", p), actr: get("actr", p) })), max, fmt, title);
    $("bars-note").textContent = NOTE[m][level];
    const fit = a => DATA.fit.filter(r => r.arch === a && r.level === level).sort((x, y) => x.block - y.block);
    $("c-fit-title").textContent = "Modeller gerçek öğrencilere uyuyor mu? (doğruluk)";
    lines($("c-fit"), [{ k: "soar", vals: fit("soar").map(r => +r.acc_model) }, { k: "actr", vals: fit("actr").map(r => +r.acc_model) }, { k: "real", vals: fit("soar").map(r => +r.acc_target) }], [0, 0.25, 0.5, 0.75, 1], pct, "Modellerin ve gerçek öğrencilerin tur başına doğruluğu");
    const t = fit("soar"), h = DATA.human;
    $("fit-note").textContent = `Hayır. Gerçek öğrenciler dört denemede ${pct(+t[0].acc_target)} düzeyinden ${pct(+t[3].acc_target)} düzeyine çıkıyor; modeller çok daha hızlı öğreniyor. Gerçek veride yüksek seviye daha yavaş cevap veriyor (ilk cevap medyanı düşük/orta/yüksek: ${["low", "mid", "high"].map(l => num(h[l].rt, 1)).join(" / ")} sn), modeller bunu öngörmüyor. Gerçek veri matematik sorularından geliyor (ASSISTments). Model eğrileri ipucu ile yapılan kalibrasyondan (40 simüle öğrenci).`;
  }
  const CRIT = [
    ["C1", "Son turda ilk adım, ilk turdan hızlı (24 koşul)", "yes", "24/24"],
    ["C2", "Seviyeler ilk turda doğru sıralanıyor", "part", "ACT-R’da evet, Soar’da süreler ayrışmıyor"],
    ["C3", "Geri bildirimin etkisi seviyeye bağlı", "part", "Düşük seviyede evet; yüksek seviyede yöntemler arası fark sınırı aşıyor"],
    ["C4", "Yüksek seviyede kısa, düşük seviyede ayrıntılı geri bildirim daha verimli", "yes", "İki modelde de"],
    ["C5", "Uyarlanan yöntem en iyi sabit yöntemin en az %90’ı kadar verimli ve güvenli", "yes", "Tüm seviyelerde"],
    ["C6", "Soar tek adımda, ACT-R kademeli hızlanıyor", "yes", "En büyük düşüşün payı: Soar 0,99–1,00; ACT-R 0,74–0,80"],
    ["C7", "Gerçek veriye uyum: doğruluk hatası en çok 0,10", "no", "ACT-R 0,18; Soar 0,24"],
  ];
  const MARK = { yes: '<span class="mark-ok">✓ Tuttu</span>', part: "<b>◐ Kısmen</b>", no: '<span class="mark-no">✗ Tutmadı</span>' };
  $("criteria").innerHTML = `<table><tr><th></th><th>Ölçüt</th><th>Sonuç</th><th>Ayrıntı</th></tr>${CRIT.map(c => `<tr><td>${c[0]}</td><td>${c[1]}</td><td style="white-space:nowrap">${MARK[c[2]]}</td><td>${c[3]}</td></tr>`).join("")}</table>`;
  $("r-level").onchange = $("r-metric").onchange = drawResults;

  // ================= tabs =================
  const TABS = ["live", "models", "results"];
  function show(name) {
    for (const t of TABS) {
      $(t).hidden = t !== name;
      $("t-" + t).setAttribute("aria-selected", t === name);
      $("t-" + t).tabIndex = t === name ? 0 : -1;
    }
    // time spent on another tab must not count as thinking time
    if (name === "live" && live.phase === "answer" && live.k === 0) live.t0 = performance.now();
  }
  TABS.forEach((t, i) => {
    $("t-" + t).onclick = () => show(t);
    $("t-" + t).onkeydown = ev => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
      if (d) { const n = TABS[(i + d + 3) % 3]; show(n); $("t-" + n).focus(); }
    };
  });
  resetLive(); runSim(); drawResults(); show("live");
})();
