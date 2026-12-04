/*
 * Messstellen (Sensoren) mit Lage in der Zeichnung, Abgriffpunkt (tap) und
 * simuliertem Messwert. code = Kennbuchstaben im Messkreis, tag = Kennzeichen.
 */
(function (root) {
  "use strict";
  const CPD = (root.CPD = root.CPD || {});
  const num = (x, d) => (x === undefined || x === null || !isFinite(x) ? "–" : x.toFixed(d).replace(".", ","));
  const flowing = (st, from, to) => {
    const i = CPD.plant.pipes.findIndex((p) => p.from === from && p.to === to);
    return i >= 0 && st.flow && st.flow.pipes[i] && st.flow.pipes[i].flowing;
  };
  const tankDraw = (st, mv) => mv.some((v) => st.valves[v]) && ((st.pumps.P201 && st.pumps.P201.q > 0) || (st.pumps.P202 && st.pumps.P202.q > 0));
  const lidOpen = (st) => (st.step.id === "S0a" && st.s < 0.5) || ((st.step.id === "S9" || st.step.id === "R7") && st.s > 0.85) || (st.step.id === "R0" && st.s < 0.5);
  const plateT = (st, d) => {
    const t = st.temper;
    const sgn = t.mode === "heizen" ? 1 : t.mode === "kühlen" ? -1 : 0;
    return st.T + sgn * d;
  };

  // Anlage
  const S = [
    { id: "S_PT001", code: "PT", tag: "PT-001", x: 673, y: 238, tap: [690, 215], name: "Drucktransmitter Kammer 0–160 bar (Instrumentenblock IB-1)", val: (st) => `${num(st.p, st.p < 10 ? 2 : 1)} bar` },
    { id: "S_PT003", code: "PT", tag: "PT-003", x: 701, y: 238, tap: [706, 215], name: "Zweiter Drucktransmitter Kammer (anderes Messprinzip, sicherheitsgerichtet)", val: (st) => `${num(st.p, st.p < 10 ? 2 : 1)} bar` },
    { id: "S_PSH001", code: "PSH", tag: "PSH-001", x: 748, y: 238, tap: [735, 215], name: "Druckschalter Kammer 105 bar (Sicherheitskette)", val: (st) => (st.p >= 105 ? "AUSGELÖST (≥ 105 bar)" : "in Ordnung (< 105 bar)") },
    { id: "S_PSH002a", code: "PSH", tag: "PSH-002a", x: 776, y: 238, tap: [750, 215], name: "Druckschalter Kammer 5 bar (Kanal 1 der SF-ND)", val: (st) => (st.p > 5 ? "über 5 bar → Niederdruckseite gesperrt" : "unter 5 bar") },
    { id: "S_TM2", code: "TM", tag: "TM-2", x: 595, y: 320, tap: [620, 320], name: "Mediumfühler oben (Stutzen N4, Pt100)", val: (st) => `${num(st.TM2, 1)} °C` },
    { id: "S_TM1", code: "TM", tag: "TM-1", x: 595, y: 600, tap: [620, 600], name: "Mediumfühler unten (Stutzen B3, Pt100)", val: (st) => `${num(st.TM1, 1)} °C` },
    { id: "S_ZS", code: "ZS", tag: "ZS-D", x: 578, y: 252, tap: [609, 262], name: "Endschalter Deckel und Schlüsseltransfer", val: (st) => (lidOpen(st) ? "Deckel offen – kein Start, keine Förderung" : "Deckel zu und verriegelt") },
    { id: "S_TT201", code: "TT", tag: "TT-201", x: 160, y: 368, tap: [205, 368], name: "Temperaturfühler Gemisch nach dem Vorlauf-Wärmeübertrager", val: (st) => (flowing(st, "HX201", "FIC201") ? `${num(st.T + 0.2, 1)} °C` : "kein Durchfluss") },
    { id: "S_PT301", code: "PT", tag: "PT-301", x: 528, y: 118, tap: [500, 140], name: "[v9] Drucksensor der Spritzenpumpe HP1 (Option), Abschaltung 65 bar", val: (st) => (st.pumps.P301 && st.pumps.P301.q > 0 && st.pumps.P301.mode !== "withdraw" ? `${st.p.toFixed(1).replace(".", ",")} bar (fördert)` : "drucklos bzw. Ruhe") },
    { id: "S_PT101", code: "PT", tag: "PT-101", x: 293, y: 748, tap: [293, 780], name: "Drucktransmitter CO₂-Zulauf", val: (st) => (st.valves.XVRAUM ? "≈ 57 bar (Flaschendruck)" : "0 bar (Raumventil zu)") },
    { id: "S_QA", code: "QA", tag: "QA-CO₂", x: 52, y: 700, tap: null, name: "CO₂-Gaswarnanlage, 3 Messköpfe im Raum (0,5 / 1,0 Vol.-%)", val: (st) => `${num(st.fault && st.fault.x && st.fault.def.gasRate ? st.fault.x.gas : 0.04, 2)} Vol.-% CO₂` },
    { id: "S_PT002", code: "PT", tag: "PT-002", x: 1100, y: 618, tap: [1100, 590], name: "Drucktransmitter Gasdämpfer 0–10 bar, ≥ 100 Hz", val: (st) => (st.valves.XV404 ? `${num(Math.min(st.p, 10), 2)} bar` : "abgesperrt (XV-404 zu)") },
    { id: "S_TSH401", code: "TSH", tag: "TSH-401", x: 1212, y: 604, tap: [1225, 625], name: "Übertemperaturbegrenzer Verdampfer 60 °C", val: (st) => {
      const x = st.fault && st.fault.x && st.fault.def.evapRate ? st.fault.x.Tevap : st.valves.XV406 ? 28 : 20;
      return `${num(x, 1)} °C${x >= 60 ? " – AUSGELÖST" : ""}`;
    } },
    { id: "S_W402", code: "W", tag: "W-402", x: 1490, y: 676, tap: [1472, 660], name: "Wägezelle Abscheider (Füllstand)", val: (st) => (st.s401 !== undefined ? `${Math.round(st.s401 * 100)} %${st.s401 > 0.8 ? " – Halten" : ""}` : "leer") },
    { id: "S_FS", code: "FS", tag: "FS-ABL", x: 1336, y: 440, tap: [1355, 440], name: "Abluftwächter (Strömungswächter in der Abluft)", val: () => "Abluft in Betrieb" },
    { id: "S_WI1", code: "WI", tag: "WI-1", x: 96, y: 156, tap: null, name: "Tankwaage Startgemisch", val: (st) => (tankDraw(st, ["MVA_ST"]) ? "Entnahme läuft" : "Ruhe") },
    { id: "S_WI2", code: "WI", tag: "WI-2", x: 191, y: 156, tap: null, name: "Tankwaage DMSO", val: (st) => (tankDraw(st, ["MVA_DM", "MVB_DM"]) ? "Entnahme läuft" : "Ruhe") },
    { id: "S_WI3", code: "WI", tag: "WI-3", x: 286, y: 156, tap: null, name: "Tankwaage Ethanol (eigensicher, Ex-i)", val: (st) => (tankDraw(st, ["MVA_ET", "MVB_ET"]) ? "Entnahme läuft" : "Ruhe") },
    { id: "S_WI4", code: "WI", tag: "WI-4", x: 381, y: 156, tap: null, name: "[v9] Tankwaage Wasser", val: (st) => (tankDraw(st, ["MVA_DI", "MVB_W"]) ? "Entnahme läuft" : "Ruhe") },
    { id: "S_WF1", code: "WI", tag: "WI-F1", x: 1150, y: 120, tap: [1160, 103], name: "Plattformwaage Abfall F1", val: (st) => (flowing(st, "XV411", "F1") ? "Zulauf – Gewicht steigt" : "Ruhe") },
    { id: "S_LS1", code: "LS", tag: "LS-F1", x: 1200, y: 120, tap: [1190, 103], name: "Leckagesensor Auffangwanne F1", val: () => "trocken" },
    { id: "S_WF23", code: "WI", tag: "WI-F23", x: 1425, y: 120, tap: [1435, 103], name: "Plattformwaage Abfall F23 (eigensicher)", val: (st) => (flowing(st, "XV412", "F23") || flowing(st, "MK_F23", "F23") ? "Zulauf – Gewicht steigt" : "Ruhe") },
    { id: "S_LS2", code: "LS", tag: "LS-F23", x: 1475, y: 120, tap: [1465, 103], name: "Leckagesensor Auffangwanne F23", val: () => "trocken" },
  ];

  // Temperierkreis
  const T = [
    { id: "s_TTV", code: "TT", tag: "TT-V", x: 180, y: 36, tap: [180, 60], name: "Vorlauffühler Temperierkreis (Pt100)", val: (st) => (st.temper.set !== undefined ? `${num(st.temper.set, 1)} °C` : "–") },
    { id: "s_PIV", code: "PI", tag: "PI-V", x: 214, y: 36, tap: [214, 60], name: "Druckanzeige Vorlauf", val: () => "≈ 0,3 bar" },
    { id: "s_TTR", code: "TT", tag: "TT-R", x: 210, y: 250, tap: [185, 250], name: "Rücklauffühler Temperierkreis (Pt100)", val: (st) => {
      const t = st.temper; const d = t.mode === "heizen" ? -0.6 : t.mode === "kühlen" ? 0.6 : 0;
      return t.set !== undefined ? `${num(t.set + d, 1)} °C` : "–";
    } },
    { id: "s_TW4", code: "TW", tag: "TW-4", x: 820, y: 128, tap: [820, 112], name: "Wandfühler Deckel", val: (st) => `${num(plateT(st, 0.4), 1)} °C` },
    { id: "s_TSHT06", code: "TSH", tag: "TSH-T06", x: 700, y: 128, tap: [700, 112], name: "Temperaturbegrenzer Trimmheizung Deckel", val: () => "in Ordnung" },
    { id: "s_TW3", code: "TW", tag: "TW-3", x: 868, y: 168, tap: [845, 168], name: "Wandfühler Schmalseite oben", val: (st) => `${num(plateT(st, 0.5), 1)} °C` },
    { id: "s_TW5", code: "TW", tag: "TW-5", x: 820, y: 232, tap: [820, 248], name: "Wandfühler Boden", val: (st) => `${num(plateT(st, 0.4), 1)} °C` },
    { id: "s_TW1", code: "TW", tag: "TW-1", x: 1365, y: 172, tap: [1345, 172], name: "Wandfühler Breitseite oben", val: (st) => `${num(plateT(st, 0.3) - (st.temper.tv5 > 0 ? 0.3 : 0), 1)} °C` },
    { id: "s_TW2", code: "TW", tag: "TW-2", x: 1365, y: 226, tap: [1345, 226], name: "Wandfühler Breitseite unten", val: (st) => `${num(plateT(st, 0.3) - (st.temper.tv5 > 0 ? 0.3 : 0), 1)} °C` },
    { id: "s_TSH001", code: "TSH", tag: "TSH-001", x: 1260, y: 277, tap: [1260, 255], name: "Übertemperaturbegrenzer Kammer 55 °C (an der Breitseite)", val: (st) => `${num(Math.max(st.TM1, st.TM2), 1)} °C${Math.max(st.TM1, st.TM2) >= 55 ? " – AUSGELÖST" : " (Grenze 55 °C)"}` },
  ];
  for (const s of S.concat(T)) s.type = "sensor";

  CPD.sensors = { plant: S, temper: T };
})(typeof window !== "undefined" ? window : globalThis);
