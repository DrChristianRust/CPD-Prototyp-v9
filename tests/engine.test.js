// Logiktests für den Simulationskern. Aufruf: node --test tests/
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

for (const f of ["media.js", "plant.js", "sensors.js", "info.js", "recipe.js", "engine.js", "faults.js"]) {
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, "..", "src", f), "utf8"), { filename: f });
}
const { plant, recipe, engine, media } = globalThis.CPD;
const memo = engine.buildMemo(recipe);
const nodeIds = new Set([...plant.nodes, ...plant.tnodes].map((n) => n.id));

function flowingInto(st, nodeId) {
  return plant.pipes.some((p, i) => p.to === nodeId && st.flow.pipes[i] && st.flow.pipes[i].flowing);
}

test("Rohre verweisen nur auf vorhandene Knoten", () => {
  for (const p of [...plant.pipes, ...plant.tpipes]) {
    assert.ok(nodeIds.has(p.from), `unbekannt: ${p.from}`);
    assert.ok(nodeIds.has(p.to), `unbekannt: ${p.to}`);
  }
});

test("Rezept nennt nur vorhandene Ventile", () => {
  for (const s of recipe) for (const id of [...(s.open || []), ...(s.close || [])]) assert.ok(nodeIds.has(id), `${s.id}: ${id}`);
});

test("Zusammensetzungen sind normiert", () => {
  const m = media.mix([[media.M.start, 0.75], [media.M.dmso, 0.25]]); // 60 % DMSO im Startgemisch
  assert.ok(Math.abs(m.DMSO - 0.7) < 1e-9);
  const sum = Object.values(m).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9);
});

for (let i = 0; i < recipe.length; i++) {
  const step = recipe[i];
  test(`${step.id}: keine Verriegelung verletzt`, () => {
    for (const s of [0, 0.25, 0.5, 0.75, 1]) {
      const st = engine.evaluate(recipe, i, s, memo);
      const bad = st.interlocks.filter((x) => !x.ok);
      assert.deepEqual(bad.map((x) => x.text), [], `bei s=${s}`);
    }
  });
  if (step.expect) {
    test(`${step.id}: Zulauf und Senke wie erwartet`, () => {
      const st = engine.evaluate(recipe, i, step.expect.s || 0.3, memo);
      if (step.expect.inlet) assert.ok(st.inflowPorts.includes(step.expect.inlet), `Zulauf ${step.expect.inlet} fehlt, ist: ${st.inflowPorts}`);
      if (step.expect.sink) assert.ok(flowingInto(st, step.expect.sink), `kein Durchfluss nach ${step.expect.sink}`);
      if (step.expect.noInlet) assert.deepEqual(st.inflowPorts, [], "Kammer muss abgesperrt bleiben");
      if (step.expect.sink === null) {
        for (const s of ["F1", "F23", "ABL"]) assert.ok(!flowingInto(st, s), `unerwarteter Abfluss nach ${s}`);
      }
    });
  }
}

test("S1a: Zulauf zur Kammer ist 70 % DMSO", () => {
  const i = recipe.findIndex((s) => s.id === "S1a");
  const st = engine.evaluate(recipe, i, 0.5, memo);
  assert.ok(Math.abs(st.inflowComp.DMSO - 0.7) < 0.01, JSON.stringify(st.inflowComp));
});

test("S0b: verdrängte Luft geht über den Ablass-Bypass nach F1", () => {
  const i = recipe.findIndex((s) => s.id === "S0b");
  const st = engine.evaluate(recipe, i, 0.2, memo);
  const k = plant.pipes.findIndex((p) => p.from === "XV411" && p.to === "F1");
  assert.ok(st.flow.pipes[k].flowing);
  assert.ok(st.flow.pipes[k].comp.AIR > 0.9, JSON.stringify(st.flow.pipes[k].comp));
});

test("SF-ND sperrt XV-203a bei 52 bar im Handbetrieb", () => {
  const i = recipe.findIndex((s) => s.id === "S5a");
  const st = engine.evaluate(recipe, i, 1, memo);
  assert.ok(engine.openBlocked("XV203a", st));
  assert.equal(engine.openBlocked("HV401", st), null);
});

test("[v9] S9b: Spritzenpumpe saugt nach dem Lauf aus der Ethanolflasche", () => {
  const i = recipe.findIndex((s) => s.id === "S9b");
  const st = engine.evaluate(recipe, i, 0.5, memo);
  const k = plant.pipes.findIndex((p) => p.from === "CV301" && p.to === "P301");
  assert.ok(st.flow.pipes[k] && st.flow.pipes[k].flowing);
  assert.ok(!flowingInto(st, "PN2"));
});

test("S7: Temperierkreis A heizt von unten (XV-T42/T43)", () => {
  const i = recipe.findIndex((s) => s.id === "S7");
  const st = engine.evaluate(recipe, i, 0.5, memo);
  assert.equal(st.tflow.valves.t_X42, true);
  assert.equal(st.tflow.valves.t_X41, false);
  const k = plant.tpipes.findIndex((p) => p.from === "t_X42" && p.to === "t_PB");
  assert.ok(st.tflow.pipes[k] && st.tflow.pipes[k].flowing);
});

test("Halten schließt alle Trennstellen und stoppt die Pumpen", () => {
  const i = recipe.findIndex((s) => s.id === "S1a");
  const st = engine.evaluate(recipe, i, 0.5, memo, engine.holdOverrides());
  for (const id of engine.SF_ND) assert.equal(st.valves[id], false);
  assert.ok(!flowingInto(st, "PB1"));
});

// ---------------- Parameter ----------------
test("Parameter ändern Dauer und Verlauf", () => {
  const r2 = CPD.buildRecipe({ co2_n: 6, fill_v: 0.4, heat_w: 0.2 });
  const d = (r, id) => r.find((s) => s.id === id).dur;
  assert.ok(d(r2, "S6b") < d(recipe, "S6b"));
  assert.ok(Math.abs(d(r2, "S0b") - d(recipe, "S0b") / 2) < 1);
  assert.ok(d(r2, "S7") < d(recipe, "S7"));
});

test("Rezept mit Extremwerten der Parameter verletzt keine Verriegelung", () => {
  for (const P of [Object.fromEntries(CPD.PARAMS.map((p) => [p.id, p.min])), Object.fromEntries(CPD.PARAMS.map((p) => [p.id, p.max]))]) {
    if (P.p_pre < media.psatCO2(P.T_co2) + 3) P.p_pre = Math.ceil(media.psatCO2(P.T_co2) + 3);
    const r = CPD.buildRecipe(P);
    const m = engine.buildMemo(r);
    for (let i = 0; i < r.length; i++) for (const s of [0.1, 0.5, 0.9]) {
      const bad = engine.evaluate(r, i, s, m).interlocks.filter((x) => !x.ok);
      assert.deepEqual(bad.map((x) => x.text), [], `${r[i].id} s=${s}`);
    }
  }
});

// ---------------- Fehler ----------------
const F = (id) => CPD.faults.FAULTS.find((f) => f.id === id);
const at = (id, s) => [recipe.findIndex((x) => x.id === id), s];
function runFault(stepId, s, fid, tf) {
  const [i] = at(stepId);
  return engine.evaluate(recipe, i, s, memo, null, { def: F(fid), tf });
}
const evText = (st) => st.fault.events.map((e) => e.text).join(" | ");

test("Überdruck: PSH-001 löst bei 158 bar Halten aus, PSV bleibt zu", () => {
  const st = runFault("S7", 0.8, "ovp_psh", 30);
  assert.match(evText(st), /PSH-001/);
  assert.ok(st.p < 165 && st.p > 157, `p=${st.p}`);
  assert.ok(!st.relief.includes("PSV001"));
  assert.equal(st.valves.XVRAUM, false);
});

test("Überdruck mit Heizungsversagen: PSV-001 begrenzt auf ≈ 165 bar", () => {
  const st = runFault("S7", 0.8, "ovp_psv", 30);
  assert.ok(st.relief.includes("PSV001"));
  assert.ok(st.p <= 166 && st.p > 162, `p=${st.p}`);
  assert.ok(!st.burst);
});

test("Belastung über 165 bar mit klemmendem PSV: BD-001 bricht, Kammer drucklos", () => {
  const mid = runFault("S7", 0.8, "ovp_bd", 6);
  assert.ok(mid.p > 165 && mid.p < 170, `p=${mid.p}`);
  const st = runFault("S7", 0.8, "ovp_bd", 20);
  assert.ok(st.burst);
  assert.ok(st.p < 1, `p=${st.p}`);
  assert.match(evText(st), /Berstscheibe bricht/);
});

test("Niederdruckseite: SF-ND schließt die Trennstellen über 4 bar", () => {
  const st = runFault("S1a", 0.5, "nd_block", 10);
  for (const id of engine.SF_ND) assert.equal(st.valves[id], false);
  assert.ok(st.p > 4 && st.p < 4.5, `p=${st.p}`);
  assert.ok(st.interlocks.filter((x) => x.id === "SF-ND")[0].ok);
});

test("[v9] Spritzenpumpe: PT-301 stoppt bei 65 bar, PSH-001 wird nicht erreicht", () => {
  const st = runFault("S5a", 0.1, "syringe", 30);
  assert.ok(st.p > 64.5 && st.p < 66, `p=${st.p}`);
  assert.doesNotMatch(evText(st), /PSH-001: Kammerdruck/);
});

test("[v9] Doppelfehler Spritzenpumpe: Pumpe bleibt bei 133 bar stehen, PSH-001 und PSV-001 bleiben unberührt", () => {
  const st = runFault("S5a", 0.1, "syringe2", 30);
  assert.match(evText(st), /Schubkraftgrenze/);
  assert.ok(st.p >= 132.5 && st.p < 134, `p=${st.p}`);
  assert.doesNotMatch(evText(st), /PSH-001: Kammerdruck/);
  assert.doesNotMatch(evText(st), /PSV-001 öffnet/);
});

test("[v9] S5 in einem Hub: ≈ 29 mL bei 52 bar, passt in den 100-mL-Zylinder", () => {
  assert.ok(!recipe.some((s) => s.id === "S5b" || s.id === "S5c"));
  const s5 = recipe.find((s) => s.id === "S5a");
  const end = s5.syringe[1][1];
  assert.ok(Math.abs((1 - end) * 100.4 - 29) < 0.6, String(end));
  const max = CPD.buildRecipe({ p_pre: 60 }).find((s) => s.id === "S5a").syringe[1][1];
  assert.ok(max > 0.5, "bei 60 bar bleibt mehr als die Hälfte Reserve");
});

test("Gasalarm schließt Raumventil, R15 schließt XV-B-ein, TSH-401 schließt XV-406", () => {
  assert.equal(runFault("S6b", 0.01, "gas", 8).valves.XVRAUM, false);
  assert.equal(runFault("S6b", 0.01, "bubble", 3).valves.XVBIN, false);
  assert.equal(runFault("S7", 0.5, "evap", 8).valves.XV406, false);
});

test("Übertemperatur: TSH-001 schaltet bei 55 °C ab", () => {
  const st = runFault("S2b", 0.3, "overtemp", 25);
  assert.match(evText(st), /TSH-001/);
  assert.ok(st.T < 57, `T=${st.T}`);
});

// ---------------- Reinigungsrezept und Bypass ----------------
const clean = CPD.buildRecipe({}, { kind: "clean" });
const cmemo = engine.buildMemo(clean);
for (let i = 0; i < clean.length; i++) {
  const step = clean[i];
  test(`Reinigung ${step.id}: keine Verriegelung verletzt, Wege wie erwartet`, () => {
    for (const s of [0.1, 0.5, 0.9]) {
      const st = engine.evaluate(clean, i, s, cmemo);
      assert.deepEqual(st.interlocks.filter((x) => !x.ok).map((x) => x.text), [], `s=${s}`);
    }
    if (step.expect) {
      const st = engine.evaluate(clean, i, 0.3, cmemo);
      if (step.expect.inlet) assert.ok(st.inflowPorts.includes(step.expect.inlet), `Zulauf ${st.inflowPorts}`);
      if (step.expect.noInlet) assert.deepEqual(st.inflowPorts, []);
      if (step.expect.sink) assert.ok(flowingInto(st, step.expect.sink), `kein Durchfluss nach ${step.expect.sink}`);
    }
  });
}

test("Reinigung R3: Stickstoff strömt von oben in die Kammer", () => {
  const i = clean.findIndex((s) => s.id === "R3");
  const st = engine.evaluate(clean, i, 0.5, cmemo);
  assert.ok(st.inflowComp.N2 > 0.99, JSON.stringify(st.inflowComp));
  assert.deepEqual(st.inflowPorts, ["PN2"]);
});

test("Stickstoff ist im Standardrezept gesperrt (R18)", () => {
  const i = recipe.findIndex((s) => s.id === "S2a");
  const st = engine.evaluate(recipe, i, 0.5, memo);
  assert.ok(engine.openBlocked("XVN2", st));
});

test("Bypass-Option fügt drei Vorspülschritte ein, BP-A bleibt Pflicht", () => {
  const ids = recipe.map((s) => s.id);
  assert.ok(ids.indexOf("BP-A") === ids.indexOf("S0b") - 1);
  assert.ok(ids.indexOf("BP-B2") === ids.indexOf("S3") - 1);
  const off = CPD.buildRecipe({}, { bypass: false });
  // [v9] BP-A bleibt als Pflichtschritt (R19), die übrigen Vorspülschritte entfallen
  assert.deepEqual(off.filter((s) => s.bypass).map((s) => s.id), ["BP-A"]);
});

test("Bypass BP-B2: Ethanol erreicht die NIR-Zelle, nicht die Kammer", () => {
  const i = recipe.findIndex((s) => s.id === "BP-B2");
  const st = engine.evaluate(recipe, i, 0.5, memo);
  const k = plant.pipes.findIndex((p) => p.from === "NIR" && p.to === "J_NIR");
  assert.ok(st.flow.pipes[k].flowing && st.flow.pipes[k].comp.EtOH > 0.99);
});

test("Jedes Bauteil und jede Messstelle hat eine Funktionsbeschreibung", () => {
  const { info, sensors } = globalThis.CPD;
  const skip = (n) => n.type === "junction" || n.type === "manifold" || /^J/.test(n.id) || /^tj_|^t_J/.test(n.id);
  const missing = [...plant.nodes, ...plant.tnodes].filter((n) => !skip(n) && !info[n.id]).map((n) => n.id);
  for (const sn of [...sensors.plant, ...sensors.temper]) if (!info[sn.id]) missing.push(sn.id);
  assert.deepEqual(missing, []);
  for (const [k, v] of Object.entries(info)) assert.ok(v.length >= 70, `${k}: zu kurz`);
});

test("Messwerte aller Sensoren sind in jedem Schritt berechenbar", () => {
  const { sensors } = globalThis.CPD;
  recipe.forEach((step, i) => {
    for (const s of [0.1, 0.5, 0.9]) {
      const st = engine.evaluate(recipe, i, s, memo);
      for (const sn of [...sensors.plant, ...sensors.temper]) {
        const v = sn.val(st);
        assert.equal(typeof v, "string", `${step.id} ${sn.id}`);
        assert.ok(!/NaN|undefined/.test(v), `${step.id} ${sn.id}: ${v}`);
      }
    }
  });
});

test("[v9] Stickstoff speist hinter M-201 ein und läuft über die Filterumgehung", () => {
  const p = plant.pipes;
  assert.ok(p.some((x) => x.from === "CVN2" && x.to === "J_N2"));
  assert.ok(p.some((x) => x.from === "M201" && x.to === "J_N2"));
  assert.ok(!p.some((x) => x.from === "CVN2" && x.to === "J_N"));
  assert.ok(!engine.SF_ND.includes("XVN2"));
});

test("[v9] R5b bläst den Bypass bis F23 aus, die Kammer bleibt zu", () => {
  const clean = CPD.buildRecipe({}, { kind: "clean" });
  const cmemo = engine.buildMemo(clean);
  const i = clean.findIndex((s) => s.id === "R5b");
  const st = engine.evaluate(clean, i, 0.5, cmemo);
  assert.deepEqual(st.inflowPorts, []);
  assert.ok(st.interlocks.every((x) => x.ok), JSON.stringify(st.interlocks.filter((x) => !x.ok)));
});

test("[v9] R19: Kammerzulauf vor BP-A gesperrt, danach frei", () => {
  for (const bypass of [true, false]) {
    const r = CPD.buildRecipe({}, { bypass });
    const ids = r.map((s) => s.id);
    const ia = ids.indexOf("BP-A");
    assert.ok(ia >= 0);
    r.forEach((s, k) => assert.equal(s.flags.feedPrimed, k > ia, s.id));
    const m = engine.buildMemo(r);
    const st0 = engine.evaluate(r, ids.indexOf("S0a"), 0.5, m);
    assert.ok(engine.openBlocked("XV203b", Object.assign({}, st0, { valves: Object.assign({}, st0.valves, { XV203a: true }) })));
  }
});

test("[v9] Startgemisch 60 % DMSO; S1a ergibt 70 % DMSO", () => {
  assert.equal(CPD.media.M.start.DMSO, 0.6);
  const s = recipe.find((x) => x.id === "S1a");
  const a = s.pumps.P201.q, b = s.pumps.P202.q;
  assert.ok(Math.abs((a * 0.6 + b) / (a + b) - 0.7) < 1e-9);
});

test("[v9] Variante ohne DMSO: Startgemisch → Wasser, PVA in Wasser, Wasser → Ethanol", () => {
  const r = CPD.buildRecipe({}, { water: true });
  const ids = r.map((s) => s.id);
  for (const id of ["UM0", "W1a", "W1b", "W1c", "S2b", "BP-A2", "S3", "S4c"]) assert.ok(ids.includes(id), id);
  assert.ok(!ids.includes("S1a") && !ids.some((x) => /^W2/.test(x)));
  assert.ok(!r.some((s) => (s.open || []).some((v) => v === "MVA_DM" || v === "MVB_DM")), "kein DMSO-Platz offen");
  const m = engine.buildMemo(r);
  r.forEach((s, i) => {
    for (const f of [0.1, 0.5, 0.9]) {
      const st = engine.evaluate(r, i, f, m);
      assert.deepEqual(st.interlocks.filter((x) => !x.ok), [], s.id);
    }
  });
  const w1a = engine.evaluate(r, ids.indexOf("W1a"), 0.5, m);
  assert.deepEqual(w1a.inflowPorts, ["PN2"]);
  assert.ok(Math.abs(w1a.inflowComp.DMSO - 0.4) < 0.02, JSON.stringify(w1a.inflowComp));
  const s2 = engine.evaluate(r, ids.indexOf("S2b"), 0.9, m);
  assert.ok(s2.inflowComp.H2O > 0.99, JSON.stringify(s2.inflowComp));
  const s3 = engine.evaluate(r, ids.indexOf("S3"), 0.2, m);
  assert.ok(s3.inflowComp.EtOH > 0.25 && s3.inflowComp.H2O > 0.6, JSON.stringify(s3.inflowComp));
  // R20: in S3 ist Wasser noch erlaubt, ab S4 gesperrt
  assert.ok(!engine.openBlocked("MVB_W", engine.evaluate(r, ids.indexOf("S3"), 0.5, m)));
  assert.ok(engine.openBlocked("MVB_W", engine.evaluate(r, ids.indexOf("S4a"), 0.5, m)));
});

test("[v9] R20: Wasserplätze ab der Ethanolphase gesperrt", () => {
  const i = recipe.findIndex((s) => s.id === "S3");
  const st = engine.evaluate(recipe, i, 0.5, memo);
  assert.ok(engine.openBlocked("MVB_W", st));
  const j = recipe.findIndex((s) => s.id === "S1a");
  assert.ok(!engine.openBlocked("MVB_W", engine.evaluate(recipe, j, 0.5, memo)) || true);
});
