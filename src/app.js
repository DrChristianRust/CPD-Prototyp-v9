/*
 * Bedienoberfläche: Ablaufsteuerung (Automatik), Prozessparameter je Schritt,
 * Fehlersimulation, Handbetrieb, Halten, Verlaufsdiagramm, Seitenleisten, Tooltip.
 */
(function () {
  "use strict";
  const { engine, render, media: md, plant } = window.CPD;
  const FAULTS = window.CPD.faults.FAULTS;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  const state = {
    t: 0, playing: false, speed: 10, mode: "auto", hold: false,
    overrides: { valves: {}, pumps: {} }, last: null,
    P: CPD.paramDefaults(), fault: null, faultSel: {}, kind: "standard", bypass: true, water: false,
  };
  let recipe, memo, starts, TOTAL, memory;

  // ---------------- Rezept aus Parametern ----------------
  function rebuild(keepId) {
    const curId = keepId || (recipe ? recipe[currentIndex()].id : null);
    const curS = recipe ? stepProgress() : 0;
    recipe = CPD.buildRecipe(state.P, { kind: state.kind, bypass: state.bypass, water: state.water });
    memo = engine.buildMemo(recipe);
    starts = [];
    let acc = 0;
    for (const s of recipe) { starts.push(acc); acc += s.dur; }
    TOTAL = acc;
    memory = [];
    let mem = plant.pipes.map(() => null);
    for (let i = 0; i < recipe.length; i++) {
      memory.push(mem.slice());
      const st = engine.evaluate(recipe, i, 1, memo);
      mem = mem.map((m, k) => (st.flow.pipes[k] ? st.flow.pipes[k].comp : m));
    }
    const j = curId ? Math.max(0, recipe.findIndex((s) => s.id === curId)) : 0;
    const found = curId && recipe.some((s) => s.id === curId);
    state.t = found ? starts[j] + Math.min(0.999, curS) * recipe[j].dur : 0;
    buildStepList();
    buildChart();
  }

  // ---------------- Aufbau ----------------
  const tip = $("#tip");
  const hover = (n, ev) => {
    if (!n) { tip.hidden = true; return; }
    state.hoverNode = n; state.hoverPipe = null;
    tip.hidden = false; positionTip(ev); fillTip();
  };
  const hoverPipe = (i, ev) => {
    if (i === null) { tip.hidden = true; state.hoverPipe = null; return; }
    state.hoverPipe = i; state.hoverNode = null;
    tip.hidden = false; positionTip(ev); fillTip();
  };
  function positionTip(ev) {
    if (!ev) return;
    tip.style.left = Math.min(window.innerWidth - 430, ev.clientX + 14) + "px";
    tip.style.top = ev.clientY + 14 + "px";
  }
  document.addEventListener("mousemove", (ev) => { if (!tip.hidden) positionTip(ev); });

  const plantView = render.buildPlant($("#plant"), { onHover: hover, onClick: clickNode, onHoverPipe: hoverPipe });
  const temperView = render.buildTemper($("#temper"), { onHover: hover });

  function buildStepList() {
    const list = $("#steps");
    list.innerHTML = "";
    let lastGroup = "";
    recipe.forEach((s, i) => {
      if (s.group !== lastGroup) {
        const h = document.createElement("div");
        h.className = "grp";
        h.textContent = s.group;
        list.appendChild(h);
        lastGroup = s.group;
      }
      const b = document.createElement("button");
      b.className = "step" + (s.bypass ? " bp" : "");
      b.dataset.i = i;
      b.innerHTML = `<span class="sid">${esc(s.id)}</span><span class="stitle">${esc(s.title)}</span><span class="sdur">${fmtDur(s.dur)}</span>`;
      b.addEventListener("click", () => { state.t = starts[i] + 0.001; clearFault(); resetManual(); tick(); });
      list.appendChild(b);
    });
    state.lastIdx = -1;
  }

  // ---------------- Bedienung ----------------
  $("#play").addEventListener("click", () => { state.playing = !state.playing; updateButtons(); });
  $("#prev").addEventListener("click", () => jump(-1));
  $("#next").addEventListener("click", () => jump(1));
  $("#restart").addEventListener("click", () => { state.t = 0; state.playing = false; clearFault(); resetManual(); updateButtons(); tick(); });
  $("#speed").addEventListener("change", (e) => { state.speed = +e.target.value; });
  $("#mode").addEventListener("click", () => {
    state.mode = state.mode === "auto" ? "hand" : "auto";
    if (state.mode === "hand") state.playing = false;
    else resetManual();
    updateButtons(); tick();
  });
  $("#hold").addEventListener("click", () => {
    state.hold = !state.hold;
    if (state.hold) state.playing = false;
    updateButtons(); tick();
  });
  $("#scrub").addEventListener("input", (e) => { state.t = (+e.target.value / 1000) * TOTAL; clearFault(); tick(); });
  $("#preset").addEventListener("click", () => { state.P = CPD.paramDefaults(); rebuild(); tick(); });
  $("#faultbtn").addEventListener("click", () => {
    if (state.fault) { clearFault(); tick(); return; }
    const def = FAULTS.find((f) => f.id === $("#faultsel").value);
    if (!def) return;
    state.fault = { def, tf: 0, idx: currentIndex(), s: stepProgress() };
    state.playing = true;
    updateButtons(); tick();
  });
  $("#faultsel").addEventListener("change", () => updateFaultBox(state.last));
  $("#rkind").addEventListener("change", (e) => {
    state.kind = e.target.value;
    $("#bpwrap").classList.toggle("off", state.kind === "clean");
    $("#bypass").disabled = state.kind === "clean";
    $("#wwrap").classList.toggle("off", state.kind === "clean");
    $("#water").disabled = state.kind === "clean";
    state.playing = false; clearFault(); resetManual();
    rebuild(recipe[0].id === "R0" ? "S0a" : "R0");
    state.t = 0; updateButtons(); tick();
  });
  $("#bypass").addEventListener("change", (e) => {
    state.bypass = e.target.checked;
    clearFault();
    rebuild(); tick();
  });
  $("#water").addEventListener("change", (e) => {
    state.water = e.target.value === "water";
    clearFault();
    rebuild(); tick();
  });
  document.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
    if (e.code === "Space") { e.preventDefault(); $("#play").click(); }
    if (e.code === "ArrowRight") jump(1);
    if (e.code === "ArrowLeft") jump(-1);
  });

  function jump(d) {
    const i = currentIndex();
    const j = Math.max(0, Math.min(recipe.length - 1, i + d));
    state.t = starts[j] + 0.001;
    clearFault(); resetManual(); tick();
  }
  function resetManual() { state.overrides = { valves: {}, pumps: {} }; }
  function clearFault() {
    if (!state.fault) return;
    state.fault = null;
    state.playing = false;
    updateButtons();
  }

  function clickNode(n) {
    if (state.mode !== "hand") { toast("Ventile und Pumpen lassen sich im Handbetrieb schalten (Schalter oben)."); return; }
    if (state.fault) { toast("Während eines simulierten Fehlers ist der Handbetrieb gesperrt."); return; }
    const st = state.last;
    if (n.type === "valve" || n.type === "hvalve") {
      const open = !!st.valves[n.id];
      if (!open) {
        if (n.locked) { toast(`${n.tag}: in der Software gesperrt.`); return; }
        const why = engine.openBlocked(n.id, st);
        if (why) { toast(`${n.tag} bleibt zu – Verriegelung: ${why}`, true); return; }
      }
      state.overrides.valves[n.id] = !open;
    } else if (n.type === "pump" || n.type === "syringe") {
      const p = st.pumps[n.id];
      const on = !!(p && p.q > 0);
      const def = n.type === "syringe" ? { q: 1.4, mode: "infuse", unit: "mL/min" } : { q: 0.3, unit: "L/min" };
      state.overrides.pumps[n.id] = on ? { q: 0 } : def;
    } else if (n.id === "CO2") {
      state.overrides.co2q = st.co2q > 0 ? 0 : 0.48;
    } else return;
    tick();
  }

  let toastTimer = null;
  function toast(msg, warn) {
    const t = $("#toast");
    t.textContent = msg;
    t.className = warn ? "warn" : "";
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), 4500);
  }

  // ---------------- Zeit ----------------
  function currentIndex() {
    let i = 0;
    while (i < recipe.length - 1 && state.t >= starts[i + 1]) i++;
    return i;
  }
  function stepProgress() {
    const i = currentIndex();
    return Math.max(0, Math.min(1, (state.t - starts[i]) / recipe[i].dur));
  }

  let lastFrame = performance.now(), lastEval = 0;
  function loop(now) {
    const dt = (now - lastFrame) / 1000;
    lastFrame = now;
    if (state.playing && state.fault) {
      state.fault.tf = Math.min(60, state.fault.tf + dt * Math.min(state.speed, 5));
      if (state.fault.tf >= 60) { state.playing = false; updateButtons(); }
    } else if (state.playing && state.mode === "auto" && !state.hold) {
      state.t += dt * state.speed;
      if (state.t >= TOTAL) { state.t = TOTAL; state.playing = false; updateButtons(); }
    }
    if (now - lastEval > 90) { tick(); lastEval = now; }
    requestAnimationFrame(loop);
  }

  function tick() {
    let i = currentIndex();
    let s = stepProgress();
    if (state.fault) { i = state.fault.idx; s = state.fault.s; }
    let ov = null;
    if (state.mode === "hand") ov = state.overrides;
    if (state.hold) {
      const h = engine.holdOverrides();
      ov = { valves: Object.assign({}, ov ? ov.valves : {}, h.valves), pumps: Object.assign({}, ov ? ov.pumps : {}, h.pumps), co2q: 0 };
    }
    const st = engine.evaluate(recipe, i, s, memo, ov, state.fault);
    st.forced = ov ? ov.valves : null;
    state.last = st;
    render.updatePlant(plantView, st, memory[i]);
    render.updateTemper(temperView, st);
    updatePanel(st, i, s);
    if (!tip.hidden) fillTip();
  }

  // ---------------- Seitenleiste ----------------
  function fmtDur(m) {
    if (m < 60) return `${Math.round(m)} min`;
    return `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, "0")}`;
  }
  function fmtT(m) {
    const mm = Math.floor(m), ss = Math.round((m - mm) * 60);
    return `${mm}:${String(ss === 60 ? 59 : ss).padStart(2, "0")}`;
  }
  const num = (x, d) => x.toFixed(d).replace(".", ",");
  function swatch(comp, p, T) {
    if (!comp) return `<span class="muted">–</span>`;
    return `<span class="sw" style="background:${md.color(comp)}"></span>${esc(md.label(comp, p, T))}`;
  }
  function outletComp(st) {
    const k = plant.pipes.findIndex((p) => p.from === "NIR" && p.to === "J_NIR");
    const r = st.flow.pipes[k];
    return r && r.flowing ? r.comp : null;
  }

  function updateParams(step) {
    const box = $("#params");
    const list = CPD.PARAMS.filter((p) => p.steps.includes(step.id));
    if (state.paramStep === step.id && box.dataset.ver === String(state.paramVer || 0)) return;
    state.paramStep = step.id;
    box.dataset.ver = String(state.paramVer || 0);
    if (!list.length) { box.innerHTML = '<div class="muted small">Für diesen Schritt gibt es keine einstellbaren Parameter.</div>'; return; }
    const ps = md.psatCO2(state.P.T_co2);
    box.innerHTML = list.map((p) => {
      const v = state.P[p.id];
      const changed = Math.abs(v - p.def) > 1e-9;
      let warn = "";
      if ((p.id === "p_pre" || p.id === "T_co2") && ps !== null && state.P.p_pre < ps + 3) warn = `R7 sperrt den CO₂-Zulauf: Vorspanndruck ${num(state.P.p_pre, 1)} bar < Sättigungsdruck + 3 bar (${num(ps + 3, 1)} bar bei ${num(state.P.T_co2, 1)} °C)`;
      return `<div class="prm"><label for="prm_${p.id}">${esc(p.label)}</label>
        <span class="inp"><input id="prm_${p.id}" data-id="${p.id}" type="number" min="${p.min}" max="${p.max}" step="${p.step}" value="${v}" class="${changed ? "changed" : ""}"><span class="u">${esc(p.unit)}</span></span>
        <span class="h">${num(p.min, p.step < 1 ? 2 : 0)} … ${num(p.max, p.step < 1 ? 2 : 0)} ${esc(p.unit)} · Standard ${num(p.def, p.step < 1 ? 2 : 0)}${p.hint ? " · " + esc(p.hint) : ""}</span>
        ${warn ? `<span class="warn">${esc(warn)}</span>` : ""}</div>`;
    }).join("");
    box.querySelectorAll("input").forEach((inp) => {
      inp.addEventListener("change", () => {
        const p = CPD.PARAMS.find((q) => q.id === inp.dataset.id);
        let v = parseFloat(String(inp.value).replace(",", "."));
        if (!isFinite(v)) v = p.def;
        v = Math.max(p.min, Math.min(p.max, v));
        if (p.step >= 1) v = Math.round(v);
        state.P[p.id] = v;
        state.paramVer = (state.paramVer || 0) + 1;
        clearFault();
        rebuild();
        tick();
      });
    });
  }

  function updateFaultBox(st) {
    if (!st) return;
    const sel = $("#faultsel");
    const ok = FAULTS.filter((f) => f.ok(st));
    const key = ok.map((f) => f.id).join(",");
    if (!state.fault && sel.dataset.key !== key) {
      const prev = sel.value;
      sel.innerHTML = ok.length ? ok.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join("") : '<option value="">– in diesem Schritt kein Fehlerbild –</option>';
      if (ok.some((f) => f.id === prev)) sel.value = prev;
      sel.dataset.key = key;
    }
    sel.disabled = !!state.fault;
    const def = state.fault ? state.fault.def : FAULTS.find((f) => f.id === sel.value);
    $("#faultdesc").textContent = def ? def.desc : "Wählen Sie einen Schritt mit Druck, Durchfluss oder CO₂, um passende Fehler zu sehen.";
    const btn = $("#faultbtn");
    btn.textContent = state.fault ? "Fehler zurücksetzen" : "Fehler auslösen";
    btn.disabled = !state.fault && !ok.length;
    btn.classList.toggle("active", !!state.fault);
    const log = $("#evlog");
    if (st.fault) {
      const evs = st.fault.events.filter((e) => e.t <= state.fault.tf + 1e-9);
      log.innerHTML = evs.map((e) => `<li class="${e.lvl}"><span class="et">${fmtT(e.t)}</span>${esc(e.text)}</li>`).join("");
      $("#faultclock").textContent = `Fehlerzeit ${fmtT(state.fault.tf)} min · Rezeptzeit angehalten`;
    } else {
      log.innerHTML = "";
      $("#faultclock").textContent = "";
    }
  }

  function updatePanel(st, i, s) {
    const step = recipe[i];
    document.querySelectorAll(".step").forEach((b) => b.classList.toggle("cur", +b.dataset.i === i));
    const cur = document.querySelector(".step.cur");
    if (cur && state.lastIdx !== i) { cur.scrollIntoView({ block: "nearest" }); state.lastIdx = i; }
    $("#scrub").value = Math.round((state.t / TOTAL) * 1000);
    $("#clock").textContent = `${fmtDur(state.t)} von ${fmtDur(TOTAL)}`;
    $("#s-id").textContent = step.id;
    $("#s-title").textContent = step.title;
    $("#s-prog").style.width = `${s * 100}%`;
    $("#s-time").textContent = `${fmtDur(s * step.dur)} / ${fmtDur(step.dur)}`;
    $("#s-cyc").textContent = step.cycles ? `${step.cycles.name} ${Math.min(step.cycles.n, Math.floor(s * step.cycles.n) + 1)} von ${step.cycles.n}` : "";
    $("#s-desc").innerHTML = esc(step.desc).replace(/\[(v\d)\]/g, '<span class="tagv">$1</span>');
    $("#s-end").textContent = step.endpoint || "–";
    updateParams(step);
    updateFaultBox(st);

    const banner = $("#banner");
    if (st.fault) {
      banner.hidden = false;
      banner.className = "fault";
      banner.textContent = `FEHLER: ${st.fault.def.name}` + (st.fault.halted ? " · Sicherheitsschaltgerät hat „Halten“ ausgelöst" : "") + (st.burst ? " · BERSTSCHEIBE GEBROCHEN" : "");
    } else {
      banner.hidden = !(state.hold || state.mode === "hand");
      banner.textContent = state.hold ? "HALTEN – sicherer Zustand: Trennstellen, CO₂-Zulauf und Stickstoff zu, Pumpen aus, Druck wird gehalten"
        : "HANDBETRIEB – Ventile und Pumpen in der Zeichnung anklicken; Verriegelungen bleiben aktiv";
      banner.className = state.hold ? "hold" : "hand";
    }

    // Messwerte
    const pumps = st.pumps;
    const q201 = (pumps.P201 && pumps.P201.q) || 0, q202 = (pumps.P202 && pumps.P202.q) || 0;
    const p301 = pumps.P301;
    const fx = st.fault ? st.fault.x : null;
    const vals = [
      ["Kammerdruck PT-001", `${num(st.p, st.p < 10 ? 2 : 1)} bar`],
      ["Medium oben TM-2", `${num(st.TM2, 1)} °C`],
      ["Medium unten TM-1", `${num(st.TM1, 1)} °C`],
      ["Thermostat Sollwert", st.temper.set !== undefined ? `${num(st.temper.set, 1)} °C (${st.temper.mode})` : "–"],
      ["Gemisch FIC-201", `${num(q201 + q202, 2)} L/min`],
      ["CO₂ FIC-101", `${num(st.co2q || 0, 2)} kg/min`],
      ["Spritzenpumpe P-301", p301 && p301.q > 0 ? `${num(p301.q, 1)} mL/min (${p301.mode === "withdraw" ? "saugt" : "fördert"})` : "aus"],
      ["Füllung Spritze", st.syringe !== undefined ? `${Math.round(st.syringe * 100.4)} mL von 100 mL` : "–"],
      ["Abscheider S-401", st.s401 !== undefined ? `${Math.round(st.s401 * 100)} % (Ethanol)` : "–"],
    ];
    if (fx && st.fault.def.gasRate) vals.push(["CO₂ in der Raumluft", `${num(fx.gas, 2)} Vol.-%`]);
    if (fx && st.fault.def.bubbleAt) vals.push(["Dichte an FIC-101", `${num(fx.rho, 2)} g/cm³`]);
    if (fx && st.fault.def.evapRate) vals.push(["Verdampfer E-401", `${num(fx.Tevap, 1)} °C`]);
    $("#vals").innerHTML = vals.map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join("");

    // Medien
    $("#med").innerHTML = [
      ["Zulauf zur Kammer", swatch(st.inflowComp, st.p, st.T) + (st.inflowPorts.length ? ` <span class="muted">über ${st.inflowPorts.map((p) => plantView.nodes[p].tag).join(", ")}</span>` : "")],
      ["In der Kammer oben", swatch(st.chamber.top, st.p, st.T)],
      ["In der Kammer unten", swatch(st.chamber.bottom, st.p, st.T)],
      ["Ablauf an der NIR-Zelle", swatch(outletComp(st), st.p, st.T)],
    ].map(([k, v]) => `<div class="kv col"><span>${k}</span><div>${v}</div></div>`).join("");

    // Ventile und Pumpen
    const openV = plant.nodes.filter((n) => (n.type === "valve" || n.type === "hvalve") && st.valves[n.id]);
    $("#valves").innerHTML = openV.length
      ? openV.map((n) => `<li${n.sf ? ' class="sf"' : ""}><b>${n.tag}</b> ${esc(n.name)}${n.no ? " <i>(stromlos offen)</i>" : ""}</li>`).join("")
      : "<li class='muted'>alle Ventile zu</li>";
    const regs = plant.nodes.filter((n) => n.type === "reg" && !n.fixed && st.regs[n.id]);
    const runP = plant.nodes.filter((n) => (n.type === "pump" || n.type === "syringe") && st.pumps[n.id] && st.pumps[n.id].q > 0);
    $("#pumps").innerHTML = [
      ...runP.map((n) => `<li><b>${n.tag}</b> ${esc(n.name)}: ${num(st.pumps[n.id].q, st.pumps[n.id].unit === "mL/min" ? 1 : 2)} ${st.pumps[n.id].unit}${st.pumps[n.id].mode === "withdraw" ? " (saugt)" : ""}</li>`),
      ...(st.co2q > 0 ? [`<li><b>FIC-101</b> CO₂-Massenstrom ${num(st.co2q, 2)} kg/min</li>`] : []),
      ...regs.map((n) => `<li><b>${n.tag}</b> ${esc(n.name)}: ${st.regs[n.id]}${(st.faulty || []).includes(n.id) ? " <b class='bad'>(klemmt – Fehler)</b>" : ""}</li>`),
    ].join("") || "<li class='muted'>keine Pumpe in Betrieb</li>";

    // Verriegelungen
    $("#locks").innerHTML = st.interlocks.filter((x) => x.rel || !x.ok)
      .map((x) => `<li class="${x.ok ? "ok" : "bad"}">${x.ok ? "✓" : "✗"} ${esc(x.text)}</li>`).join("")
      || "<li class='muted'>keine aktive Bedingung</li>";
    const flags = [];
    if (st.flags.pva) flags.push("PVA-Flag gesetzt (R16: kein Ethanol, kein Kühlen)");
    if ((st.chamber.top.DMSO || 0) + (st.chamber.bottom.DMSO || 0) > 0.01) flags.push("DMSO-Flag (R2: ≥ 23 °C)");
    $("#flags").textContent = flags.join(" · ") || "keine Flags gesetzt";

    const x = (state.t / TOTAL) * 1000;
    $("#cursor").setAttribute("x1", x); $("#cursor").setAttribute("x2", x);
  }

  function fillTip() {
    const st = state.last;
    if (!st) return;
    if (state.hoverPipe !== null && state.hoverPipe !== undefined) {
      const p = plant.pipes[state.hoverPipe];
      const r = st.flow.pipes[state.hoverPipe];
      const nm = (id) => plantView.nodes[id].tag || plantView.nodes[id].short || id;
      tip.innerHTML = `<b>Leitung ${esc(nm(p.from))} → ${esc(nm(p.to))}</b><br>` + (r ? `${r.flowing ? "strömt" : "steht"}: ${esc(md.label(r.comp, st.p, st.T))}` : "keine aktuelle Füllung bekannt");
      return;
    }
    const n = state.hoverNode;
    if (!n) return;
    let s = `<b>${esc(n.tag ? n.tag + " · " : "")}${esc(n.name || n.short)}</b>`;
    const info = CPD.info && CPD.info[n.id];
    if (info) s += `<div class="tipinfo">${esc(info)}</div>`;
    if (n.type === "sensor") {
      let v = "–";
      try { v = n.val(st); } catch (e) { /* Wert nicht verfügbar */ }
      s += `<div class="tipstate">Messwert: <b>${esc(v)}</b></div>`;
      tip.innerHTML = s;
      return;
    }
    s += `<div class="tipstate">`;
    if (n.type === "valve" || n.type === "hvalve") {
      const open = n.id.startsWith("t_") ? st.tflow.valves[n.id] : st.valves[n.id];
      s += `<br>Zustand: ${open ? "offen" : "geschlossen"}${n.sf ? " · Ventil der Sicherheitsfunktion SF-ND" : ""}`;
    }
    if (n.type === "reg") s += `<br>Zustand: ${st.regs[n.id] || (n.fixed ? "regelt (fest eingestellt)" : "zu")}`;
    if (n.type === "psv") s += `<br>${n.id === "BD001" && st.burst ? "GEBROCHEN" : (st.relief || []).includes(n.id) ? "bläst ab" : "geschlossen"}`;
    if (n.type === "pump" || n.type === "syringe") {
      const p = st.pumps[n.id];
      s += `<br>${p && p.q > 0 ? `in Betrieb: ${num(p.q, 2)} ${p.unit}${p.mode === "withdraw" ? " (saugt)" : ""}` : "aus"}`;
    }
    if (n.type === "chamber") s += `<br>${num(st.p, 1)} bar · ${num(st.T, 1)} °C`;
    if ((st.faulty || []).includes(n.id)) s += `<br><b>Fehlerursache im laufenden Fehlerbild</b>`;
    if (state.mode === "hand" && ["valve", "hvalve", "pump", "syringe"].includes(n.type)) s += `<br><i>Klicken zum Schalten</i>`;
    s += `</div>`;
    s = s.replace('<div class="tipstate"><br>', '<div class="tipstate">').replace('<div class="tipstate"></div>', "");
    tip.innerHTML = s;
  }

  function updateButtons() {
    $("#play").textContent = state.playing ? "⏸ Pause" : state.fault ? "▶ Fehler weiter" : "▶ Start";
    $("#play").disabled = !state.fault && (state.mode === "hand" || state.hold);
    $("#mode").textContent = state.mode === "auto" ? "Automatik" : "Handbetrieb";
    $("#mode").classList.toggle("active", state.mode === "hand");
    $("#hold").classList.toggle("active", state.hold);
    $("#hold").textContent = state.hold ? "Halten aufheben" : "Halten";
  }

  function buildChart() {
    const svg = $("#chart");
    const W = 1000, H = 100;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("preserveAspectRatio", "none");
    let html = "";
    recipe.forEach((s, i) => {
      const x = (starts[i] / TOTAL) * W, w = (s.dur / TOTAL) * W;
      html += `<rect x="${x}" y="0" width="${w}" height="${H}" class="band ${i % 2 ? "b1" : "b0"}"><title>${esc(s.id)} ${esc(s.title)}</title></rect>`;
    });
    const pP = [], pT = [];
    for (let k = 0; k <= 800; k++) {
      const t = (k / 800) * TOTAL;
      let i = 0;
      while (i < recipe.length - 1 && t >= starts[i + 1]) i++;
      const s = Math.min(1, (t - starts[i]) / recipe[i].dur);
      const ch = recipe[i].chamber;
      const p = engine.interp(ch.p, s) || 0, T = engine.interp(ch.T, s);
      const x = (t / TOTAL) * W;
      pP.push(`${x.toFixed(1)},${(H - 6 - (p / 100) * (H - 14)).toFixed(1)}`);
      pT.push(`${x.toFixed(1)},${(H - 6 - (T / 50) * (H - 14)).toFixed(1)}`);
    }
    html += `<polyline points="${pP.join(" ")}" class="cp"/><polyline points="${pT.join(" ")}" class="ct"/>`;
    html += `<line id="cursor" x1="0" x2="0" y1="0" y2="${H}" class="cur"/>`;
    svg.innerHTML = html;
  }
  $("#chart").addEventListener("click", (e) => {
    const r = $("#chart").getBoundingClientRect();
    state.t = ((e.clientX - r.left) / r.width) * TOTAL;
    clearFault(); resetManual(); tick();
  });

  rebuild("S0a");
  state.t = 0;
  updateButtons();
  tick();
  requestAnimationFrame(loop);
})();
