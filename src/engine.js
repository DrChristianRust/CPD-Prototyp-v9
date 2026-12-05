/*
 * Simulationskern: Prozesszustand je Schritt und Zeit, Strömungswege,
 * Medienverteilung in den Rohren, Kammerinhalt und Verriegelungen.
 * Reine Logik ohne DOM – im Browser und in Node (Tests) nutzbar.
 */
(function (root) {
  "use strict";
  const CPD = (root.CPD = root.CPD || {});
  const md = CPD.media;

  // ---------------- Hilfsfunktionen ----------------
  /** Wert aus Spezifikation: Zahl, [a, b] linear, {steps:[[s,v]..]} stufig oder [[s,v],..] stückweise linear. */
  function interp(spec, s) {
    if (spec === undefined || spec === null) return undefined;
    if (typeof spec === "number") return spec;
    if (Array.isArray(spec) && spec.length === 2 && typeof spec[0] === "number") {
      return spec[0] + (spec[1] - spec[0]) * s;
    }
    if (spec.steps) {
      let v = spec.steps[0][1];
      for (const [t, val] of spec.steps) if (s >= t) v = val;
      return v;
    }
    if (Array.isArray(spec)) {
      if (s <= spec[0][0]) return spec[0][1];
      for (let i = 1; i < spec.length; i++) {
        const [t1, v1] = spec[i];
        const [t0, v0] = spec[i - 1];
        if (s <= t1) return t1 === t0 ? v1 : v0 + ((v1 - v0) * (s - t0)) / (t1 - t0);
      }
      return spec[spec.length - 1][1];
    }
    return undefined;
  }
  const smooth = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const byId = (list) => Object.fromEntries(list.map((n) => [n.id, n]));

  // ---------------- Strömungslöser ----------------
  /**
   * Gerichteter Graph. Quellen geben Medium (comp) und Menge (q) ab.
   * Ein Rohr ist "gefüllt", wenn es von einer Quelle erreicht wird, und "strömt",
   * wenn es zusätzlich zu einer Senke weiterführt.
   */
  function solve(nodes, pipes, isPassable, sources, sinks) {
    const nmap = byId(nodes);
    const n = pipes.length;
    const out = {}, inc = {};
    pipes.forEach((p, i) => {
      if (p.stub || p.mixIn) return;
      const add = (a, b, slot, rev) => {
        (out[a] = out[a] || []).push({ slot, to: b, rev });
        (inc[b] = inc[b] || []).push({ slot, from: a, rev });
      };
      add(p.from, p.to, i, false);
      if (p.bidir) add(p.to, p.from, i + n, true);
    });
    const passOrSink = (id) => sinks.has(id) || isPassable(nmap[id]);
    const srcIds = new Set(sources.map((s) => s.id));

    // Rückwärts: welche Knoten führen zu einer Senke?
    const canReach = new Set(sinks);
    let changed = true;
    while (changed) {
      changed = false;
      for (const id in out) {
        if (canReach.has(id)) continue;
        if (!srcIds.has(id) && !isPassable(nmap[id])) continue;
        if (out[id].some((e) => canReach.has(e.to))) { canReach.add(id); changed = true; }
      }
    }

    // Vorwärts: Medium ausbreiten (Mischung nach Menge gewichtet). Ein Medium
    // läuft nie in den Knoten zurück, aus dem es gekommen ist (Leitungen mit zwei Richtungen).
    const nodeComp = {}, nodeQ = {}, came = {};
    const pres = new Array(2 * n).fill(null);
    for (const s of sources) { nodeComp[s.id] = s.comp; nodeQ[s.id] = s.q || 1; }
    for (let iter = 0; iter < 80; iter++) {
      let moved = false;
      for (const id in nodeComp) {
        const nd = nmap[id];
        if (!srcIds.has(id) && (sinks.has(id) || !isPassable(nd))) continue;
        let comp = nodeComp[id];
        if (nd && nd.separates && !srcIds.has(id)) {
          const gas = {};
          for (const k in comp) if (!nd.separates.includes(k)) gas[k] = comp[k];
          comp = md.normalize(gas);
        }
        for (const e of out[id] || []) {
          const old = pres[e.slot];
          if (came[id] && came[id].has(e.to)) {
            if (old) { pres[e.slot] = null; moved = true; }
            continue;
          }
          const toSep = nd && nd.separates && nd.gasOut && !nd.gasOut.includes(e.to);
          const c2 = toSep ? nodeComp[id] : comp;
          if (md.isEmpty(c2)) continue;
          const flowing = canReach.has(e.to) && passOrSink(e.to);
          const rec = { comp: c2, q: nodeQ[id], flowing, rev: e.rev };
          if (!old || JSON.stringify(old) !== JSON.stringify(rec)) { pres[e.slot] = rec; moved = true; }
        }
      }
      for (const id in inc) {
        if (srcIds.has(id)) continue;
        const flowingParts = [], stillParts = [], fromF = [], fromS = [];
        let q = 0;
        for (const e of inc[id]) {
          const r = pres[e.slot];
          if (!r) continue;
          if (r.flowing) { flowingParts.push([r.comp, r.q || 1e-6]); q += r.q || 0; fromF.push(e.from); }
          else { stillParts.push([r.comp, 1]); fromS.push(e.from); }
        }
        const parts = flowingParts.length ? flowingParts : stillParts;
        if (!parts.length) {
          if (nodeComp[id]) { delete nodeComp[id]; delete came[id]; moved = true; }
          continue;
        }
        const nd = nmap[id];
        const comp = md.mix(parts);
        let qq = q || parts[0][1];
        if (nd && nd.type === "pump" && nd._q !== undefined) qq = nd._q;
        const cameNew = new Set(flowingParts.length ? fromF : fromS);
        const prev = nodeComp[id];
        const sameCame = came[id] && came[id].size === cameNew.size && [...cameNew].every((x) => came[id].has(x));
        if (!prev || JSON.stringify(prev) !== JSON.stringify(comp) || nodeQ[id] !== qq || !sameCame) {
          nodeComp[id] = comp; nodeQ[id] = qq; came[id] = cameNew; moved = true;
        }
      }
      if (!moved) break;
    }
    const res = pipes.map((p, i) => {
      const f = pres[i], r = pres[i + n];
      if (f && f.flowing) return f;
      if (r && r.flowing) return r;
      return f || r || null;
    });
    return { pipes: res, nodeComp, canReach };
  }

  // ---------------- Durchlässigkeit ----------------
  function makePassable(st) {
    return function (n) {
      if (!n) return false;
      switch (n.type) {
        case "valve":
        case "hvalve":
          return !!st.valves[n.id];
        case "cv":
        case "junction":
        case "hx":
        case "filter":
        case "mixer":
        case "instr":
        case "block":
        case "marker":
        case "sep":
        case "manifold":
        case "plate":
          return !n.deadEnd;
        case "reg":
          return (st.regs[n.id] || (n.fixed ? "regelt" : "zu")) !== "zu";
        case "pump": {
          const p = st.pumps[n.id];
          return !!(p && p.q > 0);
        }
        case "syringe": {
          const p = st.pumps[n.id];
          return !!(p && p.q > 0 && p.mode !== "withdraw");
        }
        default:
          return false;
      }
    };
  }

  // ---------------- Verriegelungen ----------------
  const SF_ND = ["XV203a", "XV203b", "XVBPa", "XVBPb", "XV403a", "XV403b"];
  function interlocks(st) {
    const v = st.valves, p = st.p;
    const L = [];
    const chk = (id, text, ok, rel) => L.push({ id, text, ok, rel: rel !== false });
    const sfOpen = SF_ND.filter((x) => v[x]);
    chk("SF-ND", "SF-ND: Trennstellen zur Niederdruckseite nur bei Kammerdruck ≤ 4 bar offen",
      p <= 4 || sfOpen.length === 0, sfOpen.length > 0 || p > 4);
    chk("N2-p", "Stickstoff zur Kammer (XV-N2 und XV-203a/b offen) nur bei ≤ 0,1 bar",
      !(v.XVN2 && v.XV203a && v.XV203b && p > 0.1), !!(v.XVN2 && v.XV203a && v.XV203b));
    chk("R18", "R18: Stickstoff-Ventile XV-N2 / XV-N2b und Filterumgehung XV-F201 nur im Reinigungsrezept",
      !((v.XVN2 || v.XVN2b || v.XVF201) && !st.flags.cleaning), !!(v.XVN2 || v.XVN2b || v.XVF201));
    // [v9] R20: Wasser ist Prozessmedium, aber ab der Ethanolphase gesperrt (Restwasserbudget)
    chk("R20", "R20: Wasserplätze MV-A4 / MV-B3 ab der reinen Ethanolphase gesperrt (S3 bzw. in der Variante ohne DMSO ab S4)",
      !((v.MVA_DI || v.MVB_W) && st.flags.waterLock && !st.flags.cleaning), !!(v.MVA_DI || v.MVB_W));
    // [v9] Nach dem Trockenblasen ist der Zulauf gasgefüllt: erst über den Bypass vorspülen (FIC-201 Dichte stabil)
    chk("R19", "R19: Zulauf zur Kammer (XV-203a/b) erst nach Vorspülen über den Bypass – Dichte FIC-201 stabil, keine Gasblasen",
      !(v.XV203a && v.XV203b && !st.flags.cleaning && !st.flags.feedPrimed), !!(v.XV203a && v.XV203b && !st.flags.cleaning));
    chk("XV-408", "Ablass-Bypass XV-408 nur bei ≤ 0,1 bar und trockenen Filmen bzw. Reinigung",
      !(v.XV408 && (p > 0.1 || !(st.flags.films === "trocken" || st.flags.cleaning))), !!v.XV408);
    chk("XV-301", "Nachfüllen P-301 (XV-301) nur bei geschlossenem XV-T-ein", !(v.XV301 && v.XVTIN), !!v.XV301);
    chk("XV-409", "Kondensatablass XV-409 nur drucklos und bei geschlossenem XV-406", !(v.XV409 && v.XV406), !!v.XV409);
    chk("XV-V1", "[v9] Sinter-Entlüftung XV-V1 nur bei ≤ 4 bar offen (Fluten, Entlüften, Reinigung)", !(v.XVV1 && p > 4), !!v.XVV1 || p > 4);
    chk("XV-404", "Gasdämpfer XV-404 vor S5 zu (über 4 bar geschlossen)", !(v.XV404 && p > 4), !!v.XV404 || p > 4);
    chk("XV-413", "Medienweiche Ausgang 3 (Reserve) gesperrt", !v.XV413, !!v.XV413);
    const etohToChamber = st.inflowComp && st.inflowComp.EtOH > 0.001;
    chk("R16", "R16: PVA-Flag gesetzt → kein Ethanol, keine Abkühlung", !(st.flags.pva && etohToChamber), !!st.flags.pva);
    const dmso = (st.chamber.top.DMSO || 0) + (st.chamber.bottom.DMSO || 0) > 0.01;
    chk("R2", "R2: DMSO im System → Temperatur ≥ 23 °C", !(dmso && Math.min(st.TM1, st.TM2) < 23 - 1e-6), dmso);
    const co2In = st.inflowComp && st.inflowComp.CO2 > 0.5;
    const ps = md.psatCO2(st.T);
    chk("R7", "R7: flüssiges CO₂ ≥ 3 bar über Sättigungsdruck", !(co2In && ps !== null && p < ps + 3), !!co2In);
    const p301 = st.pumps.P301;
    chk("P-301", "Spritzenpumpe HP1: Förderung nur bis 65 bar (Druckabschaltung PT-301; der Zylinder schafft bis 133 bar)",
      !(p301 && p301.q > 0 && p301.mode !== "withdraw" && p > 65), !!(p301 && p301.q > 0));
    chk("PSH-001", "Druckschalter PSH-001: Kammerdruck ≤ 105 bar", p <= 105, true);
    return L;
  }

  /** Darf ein Ventil im Handbetrieb geöffnet werden? Liefert null oder einen Grund. */
  function openBlocked(id, st) {
    const trial = Object.assign({}, st, { valves: Object.assign({}, st.valves, { [id]: true }) });
    const before = interlocks(st).filter((x) => !x.ok).map((x) => x.id);
    const after = interlocks(trial).filter((x) => !x.ok && !before.includes(x.id));
    return after.length ? after.map((x) => x.text).join("; ") : null;
  }

  // ---------------- Prozesszustand ----------------
  function chamberAt(step, start, s) {
    const c = step.chamber || {};
    const to = c.to ? md.M[c.to] || c.to : null;
    const old = start;
    let bottom = old, top = old, front = 0, outComp = old;
    const fe = c.front || 0.85;
    const bt = c.bt || [0.55, 1.0];
    if (to && c.dir === "up") {
      bottom = to; front = smooth(0, fe, s); top = front > 0.999 ? to : old;
      outComp = md.blend(old, to, smooth(bt[0], bt[1], s));
    } else if (to && c.dir === "down") {
      top = to; front = 1 - smooth(0, fe, s); bottom = front < 0.001 ? to : old;
      outComp = md.blend(old, to, smooth(bt[0], bt[1], s));
    } else if (to) {
      const m = md.blend(old, to, smooth(0, 1, s));
      bottom = top = m; front = 0.5; outComp = m;
    }
    const end = to || old;
    return { bottom, top, front, outComp, end };
  }

  function stepState(recipe, idx, s, memo) {
    const plant = CPD.plant;
    const step = recipe[idx];
    const startComp = memo.chamberStart[idx];
    const st = {
      step, idx, s,
      valves: {}, regs: Object.assign({}, step.regs || {}), pumps: {},
      flags: Object.assign({ pva: false, films: "nass", cleaning: false }, step.flags || {}),
    };
    // Ventile: stromlos-offene zuerst, dann Schrittliste
    for (const n of plant.nodes) if (n.type === "valve" || n.type === "hvalve") st.valves[n.id] = !!n.no && !(step.closeNO || []).includes(n.id);
    for (const id of step.open || []) st.valves[id] = true;
    for (const id of step.close || []) st.valves[id] = false;
    // Pumpen
    for (const id in step.pumps || {}) {
      const ps = step.pumps[id];
      st.pumps[id] = { q: interp(ps.q, s) || 0, mode: ps.mode || "infuse", unit: ps.unit || "L/min" };
    }
    st.co2q = interp(step.co2, s) || 0;
    st.p = interp(step.chamber && step.chamber.p, s) || 0;
    st.T = interp(step.chamber && step.chamber.T, s);
    st.TM2 = st.T + (interp(step.chamber.dTop, s) || 0);
    st.TM1 = st.T + (interp(step.chamber.dBottom, s) || 0);
    st.chamber = chamberAt(step, startComp, s);
    // Temperierung
    const t = step.temper || {};
    st.temper = {
      set: interp(t.set, s), mode: t.mode || "halten", A: t.A || "oben", B: t.B || "oben",
      tv5: interp(t.tv5, s) || 0, x52: t.x52 !== false, on: t.on !== false,
    };
    // Spritzenfüllung
    st.syringe = interp(step.syringe, s);
    st.s401 = interp(step.s401, s);
    return st;
  }

  function flows(st) {
    const plant = CPD.plant;
    const nmap = byId(plant.nodes);
    // Pumpenmenge an Knoten hängen (für Mischungsgewichte)
    for (const n of plant.nodes) delete n._q;
    for (const id in st.pumps) if (nmap[id]) nmap[id]._q = st.pumps[id].q;
    const passable = makePassable(st);
    const sources = [];
    for (const n of plant.nodes) {
      if (n.type === "tank" && n.role === "source") sources.push({ id: n.id, comp: md.M[n.medium], q: 1 });
      if (n.type === "source") {
        const q = n.id === "CO2" ? st.co2q || 0.001 : 0.001;
        sources.push({ id: n.id, comp: md.M[n.medium], q });
      }
    }
    const sinks = new Set(plant.nodes.filter((n) => (n.type === "tank" && n.role === "sink") || n.type === "sink" || (n.type === "port" && n.dir === "in")).map((n) => n.id));
    if (st.s401 > 0.01 && !st.valves.XV406) sources.push({ id: "S401", comp: md.M.etoh, q: 0.01 });
    const p301 = st.pumps.P301;
    if (p301 && p301.q > 0 && p301.mode === "withdraw") sinks.add("P301");
    if (p301 && p301.q > 0 && p301.mode !== "withdraw") sources.push({ id: "P301", comp: md.M.etoh, q: p301.q / 1000 });
    // Pass 1: Zulauf zur Kammer
    let r = solve(plant.nodes, plant.pipes, passable, sources, sinks);
    const inPorts = plant.nodes.filter((n) => n.type === "port" && n.dir === "in");
    const inflow = [];
    plant.pipes.forEach((p, i) => {
      if (inPorts.some((n) => n.id === p.to) && r.pipes[i] && r.pipes[i].flowing) inflow.push([r.pipes[i].comp, r.pipes[i].q]);
    });
    st.inflowComp = inflow.length ? md.mix(inflow) : null;
    st.inflowPorts = inPorts.filter((n) => plant.pipes.some((p, i) => p.to === n.id && r.pipes[i] && r.pipes[i].flowing)).map((n) => n.id);
    // Pass 2: Kammer als Quelle (Ablauf), wenn Zulauf strömt oder entspannt/entlüftet wird
    const outActive = inflow.length > 0 || !!st.step.vent || st.manualVent;
    const portSrc = plant.nodes.filter((n) => n.type === "port" && n.dir === "out").map((n) => ({ id: n.id, comp: st.chamber.outComp, q: 1 }));
    if (outActive) {
      r = solve(plant.nodes, plant.pipes, passable, sources.concat(portSrc), sinks);
    } else {
      // Kammer abgesperrt: Strömung nur aus den übrigen Quellen; die Auslassleitungen
      // der Kammer stehen gefüllt bis zum ersten geschlossenen Ventil.
      r = solve(plant.nodes, plant.pipes, passable, sources, sinks);
      const still = solve(plant.nodes, plant.pipes, passable, portSrc, new Set());
      still.pipes.forEach((rec, i) => {
        if (rec && !r.pipes[i]) r.pipes[i] = Object.assign({}, rec, { flowing: false });
      });
    }
    // Gasphase hinter E-401: Ethanol wird im Abscheider S-401 abgeschieden
    return r;
  }

  function temperFlows(st) {
    const plant = CPD.plant;
    const t = st.temper;
    const valves = {
      t_H51: true, t_H52: true, t_H53: true, t_X52: t.x52,
      t_X41: t.A === "oben", t_X44: t.A === "oben", t_X42: t.A === "unten", t_X43: t.A === "unten",
      t_X45: t.B === "oben", t_X48: t.B === "oben", t_X46: t.B === "unten", t_X47: t.B === "unten",
    };
    const tst = { valves, regs: { t_TV5: "regelt" }, pumps: {} };
    const passable = makePassable(tst);
    if (!t.on) return { pipes: plant.tpipes.map(() => null), valves };
    const r = solve(plant.tnodes, plant.tpipes, passable, [{ id: "t_TH", comp: md.M.glycol, q: 1 }], new Set(["t_TH"]));
    return Object.assign(r, { valves });
  }

  // ---------------- Zeitachse ----------------
  function buildMemo(recipe) {
    const chamberStart = [];
    let c = md.M.air;
    for (let i = 0; i < recipe.length; i++) {
      chamberStart.push(c);
      const ch = recipe[i].chamber || {};
      if (ch.to) c = md.M[ch.to] || ch.to;
    }
    return { chamberStart };
  }

  function totalMinutes(recipe) {
    return recipe.reduce((a, s) => a + s.dur, 0);
  }

  /** Vollständiger Zustand für Schritt idx bei Fortschritt s (0…1). */
  function evaluate(recipe, idx, s, memo, overrides, fault) {
    const st = stepState(recipe, idx, s, memo);
    if (overrides) {
      Object.assign(st.valves, overrides.valves || {});
      for (const id in overrides.pumps || {}) st.pumps[id] = Object.assign({}, st.pumps[id] || {}, overrides.pumps[id]);
      if (overrides.co2q !== undefined) st.co2q = overrides.co2q;
      st.manualVent = !!overrides.vent;
    }
    st.relief = []; st.faulty = []; st.burst = false; st.fault = null;
    if (fault && CPD.faults) {
      const res = CPD.faults.simulate(fault.def, st, fault.tf);
      CPD.faults.apply(fault.def, st, res);
      if (st.burst) st.manualVent = true;
    }
    st.flow = flows(st);
    st.tflow = temperFlows(st);
    st.interlocks = interlocks(st);
    return st;
  }

  /** Sicherer Zustand "Halten": Ventile/Pumpen nach Seite 2 des R&I. */
  const HOLD_CLOSE = ["XVRAUM", "XV102", "XV203a", "XV203b", "XVBPa", "XVBPb", "XV403a", "XV403b", "XVN2", "XVN2b", "XVF201", "XV408"];
  function holdOverrides() {
    const valves = {};
    HOLD_CLOSE.forEach((id) => (valves[id] = false));
    return { valves, pumps: { P201: { q: 0 }, P202: { q: 0 }, P301: { q: 0 } }, co2q: 0 };
  }

  CPD.engine = { interp, solve, evaluate, interlocks, openBlocked, buildMemo, totalMinutes, holdOverrides, SF_ND, HOLD_CLOSE };
})(typeof window !== "undefined" ? window : globalThis);
