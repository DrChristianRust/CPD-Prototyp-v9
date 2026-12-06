/*
 * Standardrezept (6 Plätze) nach Planungsstand v7 + v8, berechnet aus
 * einstellbaren Prozessparametern (CPD.PARAMS).
 * v8: S0 = Filme trocken (PVA intakt) einsetzen und Startgemisch von unten einfluten;
 *     S5 = Vorspannen mit Spritzenpumpe P-301 (v9: Chemyx HP1, 100-mL-Zylinder, ein Hub).
 *
 * Mengen: Dosierpumpen in L/min, P-301 in mL/min, CO₂ in kg/min, Dauer in min.
 * Alle Zahlen sind Richtwerte aus der Planung, nicht validiert.
 */
(function (root) {
  "use strict";
  const CPD = (root.CPD = root.CPD || {});

  const VK = 4.4; // [v9] Kammervolumen mit Kassette, L (4 Filmplätze, Schacht 196 × 90 mm)
  const Q_GAP = 0.56 / 0.45; // L/min je mm/s Spaltgeschwindigkeit
  const Q_RISE = 1.06; // L/min je mm/s Steiggeschwindigkeit in der leeren Kammer (196 × 90 mm)
  const RHO_CO2 = 0.86; // kg/L flüssiges CO₂ bei ≈ 12 °C, 52 bar
  const ML_PER_BAR = 0.57; // Nachgiebigkeit der gefüllten Kammer, mL/bar (≈ 29 mL für 2 → 52 bar; 4 Filmplätze)
  const SYR_ML = 100.4; // [v9] Zylinder Chemyx HP1-S100

  /** Einstellbare Parameter. steps = Schritte, in denen der Parameter angezeigt wird. */
  const PARAMS = [
    { id: "fill_v", steps: ["S0b"], label: "Füllrate (Steiggeschwindigkeit des Spiegels)", unit: "mm/s", min: 0.05, max: 1, step: 0.05, def: 0.2, hint: "langsamer = weniger Lufteinschlüsse an Rahmen und Fenstern" },
    { id: "stiff_p", steps: ["S0d"], label: "Prüfdruck Steifigkeitstest", unit: "bar", min: 2.5, max: 4, step: 0.1, def: 3.5, hint: "muss ≤ 4 bar bleiben, sonst sperrt SF-ND die Trennstellen" },
    { id: "v_gap", steps: ["S1a", "S1b", "S1c", "W1a", "W1b", "W1c", "S3", "S4a", "S4c"], label: "Spaltgeschwindigkeit Phase A", unit: "mm/s", min: 0.2, max: 0.8, step: 0.05, def: 0.45, hint: "0,45 mm/s ≈ 0,56 L/min" },
    { id: "vk_s1", steps: ["S1a", "S1b"], label: "Volumen je Stufe", unit: "V_K", min: 0.8, max: 3, step: 0.1, def: 1.3 },
    { id: "vk_s1c", steps: ["S1c"], label: "Volumen des Gradienten 85 → 100 %", unit: "V_K", min: 2, max: 6, step: 0.5, def: 3 },
    { id: "vk_w", steps: ["W1a", "W1b"], label: "Volumen je Stufe (Wasserpfad)", unit: "V_K", min: 0.8, max: 3, step: 0.1, def: 1.3 },
    { id: "vk_wc", steps: ["W1c"], label: "Volumen des Gradienten 20 → 0 % DMSO", unit: "V_K", min: 2, max: 6, step: 0.5, def: 3 },
    { id: "T_pva", steps: ["S2a", "S2b", "S2c", "S2d", "S2e"], label: "Lösetemperatur PVA", unit: "°C", min: 30, max: 45, step: 0.5, def: 38 },
    { id: "heat_pva", steps: ["S2a"], label: "Heizrate", unit: "K/min", min: 0.1, max: 0.5, step: 0.05, def: 0.3 },
    { id: "pva_n", steps: ["S2b"], label: "Anzahl Halte-/Spülzyklen", unit: "", min: 1, max: 6, step: 1, def: 3 },
    { id: "pva_hold", steps: ["S2b"], label: "Haltezeit je Zyklus", unit: "min", min: 10, max: 40, step: 5, def: 20 },
    { id: "pva_vk", steps: ["S2b"], label: "Spülvolumen je Zyklus", unit: "V_K", min: 0.5, max: 2, step: 0.1, def: 1.2 },
    { id: "cool", steps: ["S2e", "S4b"], label: "Kühlrate", unit: "K/min", min: 0.1, max: 0.5, step: 0.05, def: 0.25 },
    { id: "vk_s3", steps: ["S3"], label: "Austauschvolumen DMSO → Ethanol", unit: "V_K", min: 2, max: 8, step: 0.5, def: 4 },
    { id: "vk_s4a", steps: ["S4a"], label: "Spülvolumen Ethanol", unit: "V_K", min: 1, max: 4, step: 0.5, def: 2 },
    { id: "T_co2", steps: ["S4b", "S4c", "S5a", "S6a", "S6b", "S6c"], label: "Temperatur für flüssiges CO₂", unit: "°C", min: 8, max: 15, step: 0.5, def: 12, hint: "R7: Vorspanndruck ≥ Sättigungsdruck + 3 bar" },
    { id: "p301_q", steps: ["S5a"], label: "Förderrate Spritzenpumpe", unit: "mL/min", min: 0.5, max: 5, step: 0.1, def: 1.4 },
    { id: "p_pre", steps: ["S5a", "S6a", "S6b", "S6c"], label: "Vorspanndruck", unit: "bar", min: 48, max: 60, step: 0.5, def: 52 },
    { id: "co2_n", steps: ["S6b"], label: "Anzahl CO₂-Austauschzyklen", unit: "", min: 4, max: 20, step: 1, def: 12, hint: "je Zyklus ≈ 1 Kammervolumen verdrängen, dann halten" },
    { id: "co2_m", steps: ["S6b"], label: "CO₂-Massenstrom beim Verdrängen", unit: "kg/min", min: 0.2, max: 0.6, step: 0.02, def: 0.48 },
    { id: "co2_hold", steps: ["S6b"], label: "Haltezeit je Zyklus", unit: "min", min: 0, max: 15, step: 1, def: 3 },
    { id: "p_sc", steps: ["S7", "S8"], label: "Druck im überkritischen Bereich", unit: "bar", min: 110, max: 130, step: 1, def: 125, hint: "[v9 Variante A] 125 bar: dρ/dT zwischen 35 und 45 °C ≈ 11 kg/m³K (bei 90 bar ≈ 33) – Betrieb bleibt unter PAH 132 / PSH 140 / PSV 150 bar" },
    { id: "T_sc", steps: ["S7", "S8"], label: "Endtemperatur", unit: "°C", min: 40, max: 50, step: 0.5, def: 42 },
    { id: "heat_sc", steps: ["S7"], label: "Heizrate außerhalb des Widom-Bereichs", unit: "K/min", min: 0.1, max: 0.5, step: 0.05, def: 0.3 },
    { id: "heat_w", steps: ["S7"], label: "Heizrate 33–43 °C (vorsichtig: Konvektion im Spalt)", unit: "K/min", min: 0.05, max: 0.3, step: 0.05, def: 0.1 },
    { id: "depr", steps: ["S8"], label: "Entspannrate außerhalb 110–70 bar", unit: "bar/min", min: 0.3, max: 3, step: 0.1, def: 1 },
    { id: "depr_w", steps: ["S8"], label: "Entspannrate im Fenster 110–70 bar (Widom-Querung bei 42 °C ≈ 92 bar)", unit: "bar/min", min: 0.1, max: 1, step: 0.05, def: 0.25, hint: "[v9, M10] Hier braucht die Kammer den größten Teil der Entspannungswärme; mit 0,5 bar/min fiel der Kern im Modell bei 74 bar auf ≈ 31 °C (Kondensationsgrenze)" },
    { id: "depr_l", steps: ["S8"], label: "Entspannrate 70–40 bar", unit: "bar/min", min: 0.1, max: 1, step: 0.05, def: 0.5 },
    { id: "T_depr", steps: ["S8"], label: "Wandsollwert beim Entspannen", unit: "°C", min: 42, max: 55, step: 0.5, def: 50, hint: "[v9, M10] Thermostat zu Beginn von S8 auf 50 °C: deckt den Temperaturabfall über 45 mm Stahl und den Wärmeübergang ins Fluid" },
    { id: "bp_v", steps: ["BP-A", "BP-B1", "BP-A2", "BP-B2"], label: "Vorspülvolumen je Medium", unit: "L", min: 0.2, max: 1.5, step: 0.1, def: 0.4, hint: "Kanal, Mischer, Filter, Bypass und NIR-Zelle bis zur Identitätsprüfung" },
    { id: "cl_q", steps: ["R1", "R2", "R4"], label: "Förderrate Reinigung", unit: "L/min", min: 0.2, max: 1, step: 0.05, def: 0.5 },
    { id: "cl_vk_di", steps: ["R1"], label: "Spülvolumen DI-Wasser", unit: "V_K", min: 1, max: 5, step: 0.5, def: 2 },
    { id: "cl_T", steps: ["R1", "R2"], label: "Temperatur DI-Wasser-Spülung", unit: "°C", min: 25, max: 50, step: 1, def: 40, hint: "unter TSH-001 (55 °C) bleiben" },
    { id: "cl_vk_et", steps: ["R4"], label: "Spülvolumen Ethanol", unit: "V_K", min: 0.5, max: 3, step: 0.5, def: 1.5 },
    { id: "cl_n2", steps: ["R3", "R5"], label: "Dauer Stickstoff-Spülung", unit: "min", min: 10, max: 90, step: 5, def: 30 },
  ];
  const defaults = () => Object.fromEntries(PARAMS.map((p) => [p.id, p.def]));

  const UP_LIQ = ["XVBIN", "XVTAUS", "XV403a", "XV403b"];
  const DOWN_LIQ = ["XVTIN", "XVBAUS", "XV403a", "XV403b"];
  const FEED = ["XV203a", "XV203b"];
  const START_DMSO = 0.6; // [v9] Startgemisch 60 % DMSO / 40 % Wasser
  const LIQ_REGS = { PCV402: "offen", PCV401: "regelt" };
  const r1 = (x) => Math.round(x * 10) / 10;
  const fmt = (x, d) => x.toFixed(d === undefined ? 1 : d).replace(".", ",");

  function buildRecipe(P, opt) {
    P = Object.assign(defaults(), P || {});
    opt = Object.assign({ kind: "standard", bypass: true, water: false }, opt || {});
    if (opt.kind === "clean") return buildClean(P);
    const S = [];
    const step = (o) => S.push(o);
    const qGap = P.v_gap * Q_GAP;
    const durV = (vk, q) => r1((vk * VK) / q);
    const fA = (c) => (1 - c) / (1 - START_DMSO); // Anteil Kanal A (Startgemisch) für c DMSO mit Kanal B = DMSO

    step({
      id: "S0a", group: "S0 Beladen", title: "Filme trocken einsetzen", dur: 10,
      desc: "[v8] Kassette mit den trockenen Filmen (PVA-Schicht intakt) in die leere Kammer setzen, Deckel mit der Hebehilfe schließen, Schlüsseltransfer. Kein Absenken in eine Andockschleuse mehr.",
      open: [], regs: {}, pumps: {},
      chamber: { p: 0, T: 25 },
      temper: { set: 25, mode: "halten", A: "oben", B: "oben" },
      flags: { films: "trocken", pva: true },
      endpoint: "Deckel geschlossen, Schlüssel gesteckt",
    });
    const qFill = P.fill_v * Q_RISE;
    step({
      id: "S0b", group: "S0 Beladen", title: "Startgemisch von unten einfluten", dur: r1((1.1 * VK) / qFill),
      desc: `[v8] Dosierpumpe A fördert Startgemisch (${fmt(qFill, 2)} L/min) über Mischer, Vorlauf-Wärmeübertrager und Filter zur Lanze B1. Der Spiegel steigt mit ${fmt(P.fill_v, 2)} mm/s. Die verdrängte Luft geht drucklos über N1, den Flüssigpfad und den Ablass-Bypass XV-408 in den Abfall F1 [Annahme, prüfen].`,
      open: ["MVA_ST", ...FEED, ...UP_LIQ, "XV408", "XV411"], regs: { PCV402: "offen" },
      pumps: { P201: { q: qFill } },
      chamber: { to: "start", dir: "up", p: [0, 0.1], T: 25, front: 0.92, bt: [0.88, 1] },
      temper: { set: 25, mode: "halten", A: "oben", B: "oben" },
      flags: { films: "trocken", pva: true },
      endpoint: "Kammer voll, Flüssigkeit am Auslass N1",
      expect: { inlet: "PB1", sink: "F1" },
    });
    step({
      id: "S0c", group: "S0 Beladen", title: "Entlüften und Druck auf 2 bar", dur: 15,
      desc: "XV-408 schließt, der Niederdruck-Gegendruckregler PCV-401 hält 2 bar. Mit kleinem Durchfluss weiter entlüften, bis der Blasensensor QS-402 5 min frei meldet. [v9] XV-L2 ist mit offen: Die Lanze N2 sitzt jetzt im Deckel, oberhalb des Spiegels beim Fluten – über ihren Spülausgang wird die Luft aus der Lanze mit verdrängt.",
      open: ["MVA_ST", ...FEED, ...UP_LIQ, "XVL2", "XV411"], regs: LIQ_REGS,
      pumps: { P201: { q: 0.08 } },
      chamber: { to: "start", dir: "none", p: [0.1, 2], T: 25 },
      temper: { set: 25, mode: "halten", A: "oben", B: "oben" },
      flags: { films: "nass", pva: true },
      endpoint: "Blasensensor 5 min frei",
      expect: { inlet: "PB1", sink: "F1" },
    });
    step({
      id: "S0d", group: "S0 Beladen", title: "Steifigkeitstest (Dosierpumpe)", dur: 10,
      desc: `Auslässe zu. Dosierpumpe A drückt wenige mL nach (2 → ${fmt(P.stiff_p)} bar). Aus der Druckantwort (≈ 2,3 bar/mL ohne Gas) folgt das Restgasvolumen. Die Trennstellen bleiben unter 4 bar offen (SF-ND).`,
      open: ["MVA_ST", ...FEED, "XVBIN"], regs: {},
      pumps: { P201: { q: 0.004 } },
      chamber: { to: "start", dir: "none", p: [2, P.stiff_p], T: 25 },
      temper: { set: 25, mode: "halten", A: "oben", B: "oben" },
      flags: { films: "nass", pva: true },
      endpoint: "Gas ≤ 2 mL",
      expect: { inlet: "PB1", sink: null },
    });
    if (!opt.water) {
      step({
        id: "S1a", group: "S1 Startgemisch → DMSO", title: "60 → 70 % DMSO, von unten", dur: durV(P.vk_s1, qGap),
        desc: `Kanal A Startgemisch (${fmt(fA(0.7) * qGap, 2)} L/min) + Kanal B DMSO (${fmt((1 - fA(0.7)) * qGap, 2)} L/min) ergibt 70 % DMSO. Aufwärts, weil das neue Medium schwerer ist (stabile Schichtung).`,
        open: ["MVA_ST", "MVB_DM", ...FEED, ...UP_LIQ, "XV411"], regs: LIQ_REGS,
        pumps: { P201: { q: fA(0.7) * qGap }, P202: { q: (1 - fA(0.7)) * qGap } },
        chamber: { to: { DMSO: 0.7, H2O: 0.3 }, dir: "up", p: [[0, P.stiff_p], [0.1, 2], [1, 2]], T: 25, front: 0.75, bt: [0.6, 1] },
        temper: { set: 25, mode: "halten", A: "oben", B: "oben" },
        flags: { pva: true },
        endpoint: `${fmt(P.vk_s1)} Kammervolumina`,
        expect: { inlet: "PB1", sink: "F1" },
      });
      step({
        id: "S1b", group: "S1 Startgemisch → DMSO", title: "70 → 85 % DMSO, von unten", dur: durV(P.vk_s1, qGap),
        desc: `Kanal A ${fmt(fA(0.85) * qGap, 2)} L/min + Kanal B ${fmt((1 - fA(0.85)) * qGap, 2)} L/min ergibt 85 % DMSO.`,
        open: ["MVA_ST", "MVB_DM", ...FEED, ...UP_LIQ, "XV411"], regs: LIQ_REGS,
        pumps: { P201: { q: fA(0.85) * qGap }, P202: { q: (1 - fA(0.85)) * qGap } },
        chamber: { to: { DMSO: 0.85, H2O: 0.15 }, dir: "up", p: 2, T: 25, front: 0.75, bt: [0.6, 1] },
        temper: { set: 25, mode: "halten", A: "oben", B: "oben" },
        flags: { pva: true },
        endpoint: `${fmt(P.vk_s1)} Kammervolumina`,
        expect: { inlet: "PB1", sink: "F1" },
      });
      step({
        id: "UM", group: "S1 Startgemisch → DMSO", title: "Richtung umschalten ↑ → ↓", dur: 3,
        desc: "Durchfluss mit Rampe auf 0, 60 s Ruhe. Zuerst den neuen Auslass XV-B-aus öffnen, dann den alten XV-T-aus schließen (make before break). Erst dann wieder anfahren.",
        open: ["XVTAUS", "XVBAUS", "XV403a", "XV403b", "XV411"], regs: LIQ_REGS, pumps: {},
        chamber: { to: { DMSO: 0.85, H2O: 0.15 }, dir: "none", p: 2, T: 25 },
        temper: { set: 25, mode: "halten", A: "oben", B: "oben" },
        flags: { pva: true },
        endpoint: "Durchfluss 0, beide Auslässe kurz offen",
      });
      step({
        id: "S1c", group: "S1 Startgemisch → DMSO", title: "85 → 100 % DMSO, von oben (kontinuierlich)", dur: durV(P.vk_s1c, qGap),
        desc: `Geringer Dichteunterschied → kontinuierlicher Gradient über ${fmt(P.vk_s1c)} Kammervolumina, Zulauf oben über N2, Ablauf unten über B2. Zulauf 0,2 K wärmer.`,
        open: ["MVA_ST", "MVB_DM", ...FEED, ...DOWN_LIQ, "XV411"], regs: LIQ_REGS,
        pumps: { P201: { q: [fA(0.85) * qGap, 0] }, P202: { q: [(1 - fA(0.85)) * qGap, qGap] } },
        chamber: { to: "dmso", dir: "down", p: 2, T: 25, front: 0.4, bt: [0.25, 0.75] },
        temper: { set: 25.2, mode: "halten", A: "oben", B: "oben" },
        flags: { pva: true },
        endpoint: "Wasser ≤ 1 % (NIR)",
        expect: { inlet: "PN2", sink: "F1" },
      });
    } else {
      // [v9] Variante ohne DMSO (außer im Startgemisch): Startgemisch → Wasser (von oben, Wasser ist leichter); PVA löst sich danach in Wasser
      const gW = "S1 Startgemisch → Wasser";
      const qW = qGap;
      const um = (id, group, title, to, p) => step({
        id, group, title, dur: 3,
        desc: "Durchfluss mit Rampe auf 0, 60 s Ruhe. Zuerst den neuen Auslass öffnen, dann den alten schließen (make before break). Erst dann wieder anfahren.",
        open: ["XVTAUS", "XVBAUS", "XV403a", "XV403b", "XV411"], regs: LIQ_REGS, pumps: {},
        chamber: { to, dir: "none", p, T: 25 },
        temper: { set: 25, mode: "halten", A: "oben", B: "oben" },
        flags: { pva: true }, endpoint: "Durchfluss 0, beide Auslässe kurz offen",
      });
      const fS = (c) => c / START_DMSO; // Anteil Kanal A (Startgemisch) bei Kanal B = Wasser
      um("UM0", gW, "Richtung umschalten ↑ → ↓", "start", [[0, P.stiff_p], [0.3, 2], [1, 2]]);
      [["W1a", 0.4], ["W1b", 0.2]].forEach(([id, c]) => step({
        id, group: gW, title: `${Math.round((c + 0.2) * 100)} → ${Math.round(c * 100)} % DMSO, von oben`, dur: durV(P.vk_w, qW),
        desc: `Kanal A Startgemisch (${fmt(fS(c) * qW, 2)} L/min) + Kanal B Wasser über MV-B3 (${fmt((1 - fS(c)) * qW, 2)} L/min) ergibt ${Math.round(c * 100)} % DMSO. Abwärts von N2 nach B2, weil das neue Medium leichter ist (stabile Schichtung). Wasser entgast, Tank ohne Gasraum, Zulauf 0,2 K wärmer.`,
        open: ["MVA_ST", "MVB_W", ...FEED, ...DOWN_LIQ, "XV411"], regs: LIQ_REGS,
        pumps: { P201: { q: fS(c) * qW }, P202: { q: (1 - fS(c)) * qW } },
        chamber: { to: { DMSO: c, H2O: 1 - c }, dir: "down", p: 2, T: 25, front: 0.75, bt: [0.6, 1] },
        temper: { set: 25, mode: "halten", A: "oben", B: "oben" },
        flags: { pva: true }, endpoint: `${fmt(P.vk_w)} Kammervolumina`,
        expect: { inlet: "PN2", sink: "F1" },
      }));
      step({
        id: "W1c", group: gW, title: "20 → 0 % DMSO, von oben (kontinuierlich)", dur: durV(P.vk_wc, qW),
        desc: `Kontinuierlicher Gradient über ${fmt(P.vk_wc)} Kammervolumina bis reines Wasser. Prozessfrage: Reines Wasser kann die PVA-Schicht je nach Hydrolysegrad schon bei 25 °C anlösen oder quellen lassen [prüfen].`,
        open: ["MVA_ST", "MVB_W", ...FEED, ...DOWN_LIQ, "XV411"], regs: LIQ_REGS,
        pumps: { P201: { q: [fS(0.2) * qW, 0] }, P202: { q: [(1 - fS(0.2)) * qW, qW] } },
        chamber: { to: "water", dir: "down", p: 2, T: 25, front: 0.4, bt: [0.25, 0.75] },
        temper: { set: 25.2, mode: "halten", A: "oben", B: "oben" },
        flags: { pva: true }, endpoint: "DMSO ≤ 1 % (NIR)",
        expect: { inlet: "PN2", sink: "F1" },
      });
    }
    step({
      id: "S2a", group: "S2 PVA lösen", title: `Aufheizen auf ${fmt(P.T_pva)} °C im Stillstand`, dur: r1((P.T_pva - 25) / P.heat_pva),
      desc: `Von oben heizen (stabile Schichtung) mit ${fmt(P.heat_pva, 2)} K/min. Kein Durchfluss, Druck über PCV-401 gehalten.`,
      open: ["XVBAUS", "XV403a", "XV403b", "XV411"], regs: LIQ_REGS, pumps: {},
      chamber: { to: "dmso", dir: "none", p: 2, T: [25, P.T_pva], dTop: 0.2 },
      temper: { set: [26, P.T_pva + 0.5], mode: "heizen", A: "oben", B: "oben" },
      flags: { pva: true },
      endpoint: "ΔT ≤ 0,3 K",
    });
    const qPva = 0.25 * Q_GAP;
    const tFlush = (P.pva_vk * VK) / qPva;
    const per = P.pva_hold + tFlush;
    const dur2b = r1(P.pva_n * per);
    const pvaSteps = [];
    for (let k = 0; k < P.pva_n; k++) {
      pvaSteps.push([(k * per) / dur2b, 0], [(k * per + P.pva_hold) / dur2b, qPva]);
    }
    step({
      id: "S2b", group: "S2 PVA lösen", title: "Halte- und Spülzyklen ↓ (PVA austragen)", dur: dur2b,
      desc: `${P.pva_n} Zyklen aus ${P.pva_hold} min Stillstand und ${fmt(P.pva_vk)} Kammervolumina DMSO von oben nach unten (0,25 mm/s). Gelöstes PVA ist schwer und wird nach unten in F1 ausgetragen.`,
      open: ["MVA_DM", ...FEED, ...DOWN_LIQ, "XV411"], regs: LIQ_REGS,
      pumps: { P201: { q: { steps: pvaSteps } } },
      cycles: { n: P.pva_n, name: "Halte-/Spülzyklus" },
      chamber: { to: "dmso", dir: "none", p: 2, T: P.T_pva, dTop: 0.2 },
      temper: { set: P.T_pva + 0.5, mode: "halten", A: "oben", B: "oben" },
      flags: { pva: true },
      endpoint: `Zyklenzahl n = ${P.pva_n}`,
      expect: { inlet: "PN2", sink: "F1", s: (P.pva_hold + 0.5 * tFlush) / dur2b },
    });
    step({
      id: "S2c", group: "S2 PVA lösen", title: "Plenum-Kurzschluss B1 → B2 + Lanzenspülung", dur: 15,
      desc: "DMSO nur durch das Bodenplenum (B1 → B2), damit die schwere PVA-Lösung nicht an den Filmen vorbeiströmt. Zusätzlich Spülausgänge der Lanzen über XV-L1/XV-L2.",
      open: ["MVA_DM", ...FEED, "XVBIN", "XVBAUS", "XVL1", "XVL2", "XV403a", "XV403b", "XV411"], regs: LIQ_REGS,
      pumps: { P201: { q: 0.3 } },
      chamber: { to: "dmso", dir: "none", p: 2, T: P.T_pva },
      temper: { set: P.T_pva + 0.5, mode: "halten", A: "oben", B: "oben" },
      flags: { pva: true },
      endpoint: "0,3–0,5 Kammervolumina",
      expect: { inlet: "PB1", sink: "F1" },
    });
    step({
      id: "S2d", group: "S2 PVA lösen", title: "PVA-Endpunkt mit Probenahme", dur: 30,
      desc: "20 min Stillstand, dann Prüfspülung 0,3 Kammervolumina von oben. Probe an SP-401 aus der ersten Teilmenge (HV-401 offen). Bei PVA ≤ 1 mg/L wird das PVA-Flag zurückgesetzt.",
      open: ["MVA_DM", ...FEED, ...DOWN_LIQ, "XV411", "HV401"], regs: LIQ_REGS,
      pumps: { P201: { q: { steps: [[0, 0], [0.66, 0.3]] } } },
      chamber: { to: "dmso", dir: "none", p: 2, T: P.T_pva },
      temper: { set: P.T_pva + 0.5, mode: "halten", A: "oben", B: "oben" },
      flags: { pva: true },
      endpoint: "PVA ≤ 1 mg/L, Wasser ≤ 1 % → PVA-Flag zurück",
      expect: { inlet: "PN2", sink: "F1", s: 0.8 },
    });
    step({
      id: "S2e", group: "S2 PVA lösen", title: "Abkühlen auf 25 °C", dur: r1((P.T_pva - 25) / P.cool),
      desc: `Nach dem PVA-Endpunkt im Stillstand von oben mit ${fmt(P.cool, 2)} K/min auf 25 °C kühlen (DMSO bleibt ≥ 23 °C).`,
      open: ["XVBAUS", "XV403a", "XV403b", "XV411"], regs: LIQ_REGS, pumps: {},
      chamber: { to: "dmso", dir: "none", p: 2, T: [P.T_pva, 25], dTop: -0.2 },
      temper: { set: [P.T_pva - 0.5, 24.8], mode: "kühlen", A: "oben", B: "oben" },
      flags: { pva: false },
      endpoint: "ΔT ≤ 0,3 K",
    });
    step({
      id: "S3", group: "S3/S4 DMSO → Ethanol", title: "DMSO → Ethanol in Stufen 30/60/100 %, von oben", dur: durV(P.vk_s3, qGap),
      desc: "Kanal A DMSO, Kanal B Ethanol. Hoher Dichtekontrast, deshalb Stufen. Leichteres Ethanol kommt von oben. Ablauf brennbar → Medienweiche auf F23. [v9, Gegenprüfung] Beim Mischen von Ethanol mit DMSO bzw. Wasser wird gelöstes Gas übersättigt (Mischungswärme verstärkt das); Abhilfe: Tanks ohne Gasraum (Innenbeutel) und ein Inline-Membranentgaser vor der Kammer; die 2 bar (PCV-401) allein reichen nicht. Nur stabil geschichtet tauschen (leichter von oben): Schon 0,9 mm Spiegel- bzw. 3 mm Frontversatz zwischen zwei Spalten entsprechen 10 Pa über einem Film. Vor dem Ethanol muss das PVA heraus sein (S2d, ≤ 1 mg/L), weil Ethanol PVA ausfällt und Sinter und Mikrobohrungen zusetzt.",
      open: ["MVA_DM", "MVB_ET", ...FEED, ...DOWN_LIQ, "XV412"], regs: LIQ_REGS,
      pumps: { P201: { q: { steps: [[0, 0.7 * qGap], [0.33, 0.4 * qGap], [0.66, 0]] } }, P202: { q: { steps: [[0, 0.3 * qGap], [0.33, 0.6 * qGap], [0.66, qGap]] } } },
      chamber: { to: "etoh", dir: "down", p: 2, T: 25, front: 0.3, bt: [0.2, 0.6] },
      temper: { set: 25, mode: "halten", A: "oben", B: "oben" },
      flags: {},
      endpoint: "DMSO ≤ 1 % + Lanzenspülung → DMSO-Flag zurück",
      expect: { inlet: "PN2", sink: "F23" },
    });
    step({
      id: "S4a", group: "S3/S4 DMSO → Ethanol", title: "Ethanol spülen", dur: durV(P.vk_s4a, qGap),
      desc: `100 % Ethanol über Kanal B, ${fmt(P.vk_s4a)} Kammervolumina, von oben.`,
      open: ["MVB_ET", ...FEED, ...DOWN_LIQ, "XV412"], regs: LIQ_REGS,
      pumps: { P202: { q: qGap } },
      chamber: { to: "etoh", dir: "none", p: 2, T: 25 },
      temper: { set: 25, mode: "halten", A: "oben", B: "oben" },
      endpoint: "Wasser ≤ 0,1 %, DMSO ≤ 0,1 %",
      expect: { inlet: "PN2", sink: "F23" },
    });
    step({
      id: "S4b", group: "S3/S4 DMSO → Ethanol", title: `Abkühlen 25 → ${fmt(P.T_co2)} °C`, dur: r1((25 - P.T_co2) / P.cool),
      desc: `Quasi-Stillstand, „von oben kühlen“ mit ${fmt(P.cool, 2)} K/min (Kreis A: Vorlauf zuerst in den Deckel).`,
      open: ["XVBAUS", "XV403a", "XV403b", "XV412"], regs: LIQ_REGS, pumps: {},
      chamber: { to: "etoh", dir: "none", p: 2, T: [25, P.T_co2], dTop: -0.3 },
      temper: { set: [24, P.T_co2 - 0.5], mode: "kühlen", A: "oben", B: "oben" },
      endpoint: "ΔT ≤ 0,5 K",
    });
    const t4c = (1.5 * VK) / qGap;
    step({
      id: "S4c", group: "S3/S4 DMSO → Ethanol", title: "Ethanol wasserfrei + Stop-Flow", dur: r1(t4c + 20),
      desc: `1,5 Kammervolumina wasserfreies Ethanol bei ${fmt(P.T_co2)} °C, danach 20 min Stop-Flow und Endpunktmessung.`,
      open: ["MVB_ET", ...FEED, ...DOWN_LIQ, "XV412"], regs: LIQ_REGS,
      pumps: { P202: { q: { steps: [[0, qGap], [t4c / (t4c + 20), 0]] } } },
      chamber: { to: "etoh", dir: "none", p: 2, T: P.T_co2 },
      temper: { set: P.T_co2 - 0.2, mode: "halten", A: "oben", B: "oben" },
      endpoint: "Wasser ≤ 0,03 %, DMSO ≤ 0,05 %",
      expect: { inlet: "PN2", sink: "F23" },
    });
    // S5 [v9]: Chemyx HP1 mit 100-mL-Zylinder (HP1-S100) – Vorspannen in einem Hub
    const v5 = (P.p_pre - 2) * ML_PER_BAR;
    const t5 = v5 / P.p301_q;
    const d5 = r1(t5 + 10);
    const f5 = t5 / d5;
    step({
      id: "S5a", group: "S5 Vorspannen", title: `Vorspannen in einem Hub: 2 → ${fmt(P.p_pre, 0)} bar + Dichtheitsprüfung`, dur: d5,
      desc: `[v9] Alle Auslässe zu, XV-404 (Gasdämpfer) zu, PCV-402 zu. Die Spritzenpumpe P-301 (Chemyx HP1, Zylinder 100 mL) drückt ${fmt(P.p301_q)} mL/min wasserfreies Ethanol pulsationsfrei über XV-T-ein in die volle Kammer – ${fmt(v5, 0)} mL in einem Hub, ohne Nachfüllen. Danach 10 min Dichtheitsprüfung und Steifigkeitstest (dp/dV aus der Kolbenstellung). Die Pumpe schaltet über ihren Drucksensor PT-301 bei 65 bar ab; PSH-001 (105 bar) schaltet sie zusätzlich fest verdrahtet stromlos.`,
      open: ["XVTIN"], close: ["XV404"], regs: { PCV402: "zu" },
      pumps: { P301: { q: { steps: [[0, P.p301_q], [f5, 0]] }, unit: "mL/min" } },
      syringe: [[0, 1], [f5, 1 - v5 / SYR_ML], [1, 1 - v5 / SYR_ML]],
      chamber: { to: "etoh", dir: "none", p: [[0, 2], [f5, P.p_pre], [1, P.p_pre]], T: P.T_co2 },
      temper: { set: P.T_co2 - 0.2, mode: "halten", A: "oben", B: "oben" },
      endpoint: `${fmt(P.p_pre)} ± 0,2 bar, Druckabfall ≤ 0,2 bar in 10 min`,
      expect: { inlet: "PN2", sink: null, s: f5 / 2 },
    });
    step({
      id: "S6a", group: "S6 Ethanol → CO₂", title: "CO₂-Leitung vorbereiten", dur: 10,
      desc: "Raumventil und XV-102 öffnen. Die Leitung füllt sich über Filter, Unterkühler und Coriolis-Messer bis XV-B-ein mit unterkühltem flüssigem CO₂. Druckausgleich am Kammerventil ≤ 0,1 bar.",
      open: ["XVRAUM", "XV102"], close: ["XV404"], regs: { PCV402: "zu" }, pumps: {},
      chamber: { to: "etoh", dir: "none", p: P.p_pre, T: P.T_co2 },
      temper: { set: P.T_co2 - 0.2, mode: "halten", A: "oben", B: "oben" },
      endpoint: "Coriolis-Dichte ≥ 0,83 g/cm³ (R15)",
    });
    const tDisp = (VK * RHO_CO2) / P.co2_m;
    const perC = tDisp + P.co2_hold;
    const d6b = r1(P.co2_n * perC);
    const co2Steps = [];
    for (let k = 0; k < P.co2_n; k++) co2Steps.push([(k * perC) / d6b, P.co2_m], [(k * perC + tDisp) / d6b, 0]);
    step({
      id: "S6b", group: "S6 Ethanol → CO₂", title: "CO₂ von unten, Verdrängen in Zyklen", dur: d6b,
      desc: `XV-B-ein öffnet, FIC-101 fährt ${fmt(P.co2_m, 2)} kg/min über ≥ 120 s hoch. ${P.co2_n} Zyklen aus Verdrängen (≈ 1 Kammervolumen, ${fmt(tDisp, 0)} min) und ${P.co2_hold} min Halten. Ablauf über N1, NIR-Zelle, PCV-402 (${fmt(P.p_pre, 0)} bar) und den Gaspfad: Verdampfer E-401, zweite Stufe PCV-403, Abscheider S-401 (Ethanol bleibt dort) und Abluft.`,
      open: ["XVRAUM", "XV102", "XVBIN", "XVTAUS", "XV406"], close: ["XV404"], regs: { PCV402: "regelt" },
      co2: { steps: co2Steps },
      cycles: { n: P.co2_n, name: "CO₂-Austauschzyklus" },
      s401: [0.05, 0.6],
      chamber: { to: "co2", dir: "up", p: P.p_pre, T: P.T_co2, front: Math.min(0.9, 1 / P.co2_n), bt: [0.5 / P.co2_n, Math.min(1, 4 / P.co2_n)] },
      temper: { set: P.T_co2 - 0.2, mode: "halten", A: "oben", B: "oben" },
      endpoint: "Ethanol ≤ 0,1 % (NIR)",
      expect: { inlet: "PB1", sink: "ABL", s: (2 * perC + 0.5 * tDisp) / d6b },
    });
    step({
      id: "S6c", group: "S6 Ethanol → CO₂", title: "Lanze N2 und Ast B2 mit CO₂ spülen", dur: 10,
      desc: "Bei laufendem CO₂-Zulauf über B1 kurz XV-L2 (Lanze N2) und XV-B-aus (Ast B2) öffnen, begrenzt auf ≤ 3 Astvolumina.",
      open: ["XVRAUM", "XV102", "XVBIN", "XVTAUS", "XVL2", "XVBAUS", "XV406"], close: ["XV404"], regs: { PCV402: "regelt" },
      co2: 0.3, s401: 0.6,
      chamber: { to: "co2", dir: "none", p: P.p_pre, T: P.T_co2 },
      temper: { set: P.T_co2 - 0.2, mode: "halten", A: "oben", B: "oben" },
      endpoint: "Astvolumina gespült",
      expect: { inlet: "PB1", sink: "ABL" },
    });
    // S7: Heizprofil aus den Raten
    const T0 = P.T_co2;
    const t1 = Math.max(0, (33 - T0) / P.heat_sc);
    const t2 = t1 + 10 / P.heat_w;
    const t3 = t2 + Math.max(0, P.T_sc - 43) / P.heat_sc;
    const d7 = r1(t3 + 20);
    const tp = Math.max(0.5, (31 - T0) / P.heat_sc);
    step({
      id: "S7", group: "S7 Überkritisch", title: `Aufheizen ${fmt(T0)} → ${fmt(P.T_sc)} °C, ${fmt(P.p_sc, 0)} bar`, dur: d7,
      desc: `CO₂-Zulauf zu. Erst isochor bis ${fmt(P.p_sc, 0)} bar, dann hält PCV-402 den Druck (kleiner Abstrom über den Gaspfad). Wärme über die Schmalseiten, Kreis A „von unten heizen“, Breitseiten über das Mischventil 0,2–0,5 K tiefer. Heizrate ${fmt(P.heat_sc, 2)} K/min, im Widom-Bereich (≈ 33–43 °C) ${fmt(P.heat_w, 2)} K/min, danach 20 min halten. XV-T52 (Abzweig Unterkühler) zu.`,
      open: ["XVTAUS", "XV406"], close: ["XV404"], regs: { PCV402: "regelt" }, vent: true,
      s401: 0.6,
      chamber: { to: "co2", dir: "none", p: [[0, P.p_pre], [tp / d7, P.p_sc], [1, P.p_sc]], T: [[0, T0], [t1 / d7, 33], [t2 / d7, 43], [t3 / d7, P.T_sc], [1, P.T_sc]], dBottom: 0.2 },
      temper: { set: [[0, T0 + 2], [t1 / d7, 34], [t2 / d7, 43.5], [t3 / d7, P.T_sc + 0.3], [1, P.T_sc + 0.3]], mode: "heizen", A: "unten", B: "unten", tv5: 0.3, x52: false },
      flags: { films: "in überkritischem CO₂" },
      endpoint: `alle Fühler ${fmt(P.T_sc)} ± 0,1–0,5 °C`,
    });
    step({
      id: "S8", group: "S8 Entspannen", title: `Isotherm entspannen ${fmt(P.p_sc, 0)} → 0 bar`, dur: r1((Math.max(0, P.p_sc - 110) + 40) / P.depr + 40 / P.depr_w + 30 / P.depr_l),
      desc: `Voraussetzung: überkritische Spülung bei ${fmt(P.p_sc, 0)} bar abgeschlossen, Ethanol im Abgas < 0,2 mol-% (sonst kondensiert unter ≈ 83 bar ethanolreiche Flüssigkeit). PCV-402 baut den Druck mit ${fmt(P.depr)} bar/min über N1 und den Gaspfad ab, im Fenster 110–70 bar (Widom-Querung ≈ 92 bar, größter Wärmebedarf) nur mit ${fmt(P.depr_w)} bar/min, 70–40 bar mit ${fmt(P.depr_l)} bar/min. Thermostat zu Beginn auf ${fmt(P.T_depr)} °C. Kerntemperaturfühler im Fluid: fällt er unter 35 °C, hält PCV-402 den Druck, bis er wieder steigt (M10: kritisch ist der Durchgang bei ≈ 74 bar). Temperatur ${fmt(P.T_sc)} °C, Deckel und Boden +0,5 K. Bis unter 70 bar muss die kälteste Stelle ≥ 36 °C bleiben.`,
      open: ["XVTAUS", "XV406"], close: ["XV404"], regs: { PCV402: "regelt" }, vent: true,
      s401: 0.6,
      chamber: { to: "co2", dir: "none", p: [P.p_sc, 0.05], T: P.T_sc, dTop: 0.5 },
      temper: { set: P.T_depr, mode: "heizen", A: "unten", B: "unten", tv5: 0.2 },
      flags: { films: "trocken (überkritisch getrocknet)" },
      endpoint: "0 bar, Kern ≥ 35 °C bis p < 60 bar",
    });
    step({
      id: "S9", group: "S9 Abschluss", title: "Entlüften, Kondensat ablassen, öffnen", dur: 20,
      desc: "[v7] Ohne Stickstoff: auf 0 bar, Temperatur ≥ Taupunkt + 5 K und ≤ 40 °C prüfen. Entlüftung HV-001 öffnen (gekoppelt mit Schlüsseltransfer). XV-406 zu, Kondensat aus S-401 über XV-409 drucklos nach F23. Deckel unter Absaugung öffnen.",
      open: ["HV001", "XV409"], regs: {}, vent: true,
      s401: [0.6, 0.02],
      chamber: { to: "air", dir: "none", p: 0, T: [P.T_sc, 38] },
      temper: { set: [P.T_sc - 5, 37], mode: "kühlen", A: "oben", B: "oben" },
      flags: { films: "trocken (überkritisch getrocknet)" },
      endpoint: "Freigabe Schlüsseltransfer",
    });
    step({
      id: "S9b", group: "S9 Abschluss", title: "Spritzenpumpe nachfüllen", dur: r1(v5 / 10 + 2),
      desc: `[v9] XV-T-ein ist zu. Die Spritze wird drucklos, XV-301 öffnet, P-301 zieht mit 10 mL/min ${fmt(v5, 0)} mL wasserfreies Ethanol aus der 1-L-Flasche nach (CV-301). Damit ist der Zylinder für den nächsten Lauf voll; die Flasche reicht für ≈ 20 Läufe.`,
      open: ["XV301"], regs: {}, pumps: { P301: { q: 10, mode: "withdraw", unit: "mL/min" } },
      syringe: [1 - v5 / SYR_ML, 1],
      chamber: { to: "air", dir: "none", p: 0, T: 38 },
      temper: { set: 30, mode: "kühlen", A: "oben", B: "oben" },
      flags: { films: "trocken (überkritisch getrocknet)" },
      endpoint: "Zylinder voll (100 mL)",
    });
    if (opt.water) waterize(S, P, qGap);
    insertBypass(S, P, opt.bypass, opt.water);
    // [v9] R19: Bis zum Vorspülen BP-A gilt der Zulauf als gasgefüllt (Trockenblasen im Reinigungsrezept)
    // [v9] R20: ab der Ethanolphase sind die Wasserplätze MV-A4/MV-B3 gesperrt
    let primed = false, wlock = false;
    for (const st of S) {
      if (opt.water ? /^S4/.test(st.id) : st.id === "BP-B2" || /^S3/.test(st.group || "")) wlock = true;
      st.flags = Object.assign({}, st.flags || {}, { feedPrimed: primed, waterLock: wlock });
      if (st.id === "BP-A") primed = true;
    }
    return S;
  }

  /** Vorspülen über den Bypass XV-BPa/b durch die NIR-Zelle (Identitätsprüfung), vor jedem neuen Medium. */
  /**
   * [v9] Variante „ohne DMSO“: PVA in Wasser lösen, danach Wasser → Ethanol.
   * Kanal B führt Wasser (MV-B3), Kanal A ab S3 Ethanol (MV-A3).
   */
  function waterize(S, P, qGap) {
    const swap = (o) => {
      o.open = o.open.map((v) => (v === "MVA_DM" ? "MVB_W" : v));
      if (o.pumps.P201 && o.open.includes("MVB_W") && !o.open.includes("MVA_ET")) { o.pumps = { P202: o.pumps.P201 }; }
      if (o.chamber.to === "dmso") o.chamber.to = "water";
      o.desc = o.desc.replace(" (DMSO bleibt ≥ 23 °C)", "").replace(/DMSO/g, "Wasser");
      o.group = o.group.replace("S2 PVA lösen", "S2 PVA in Wasser lösen");
    };
    for (const o of S) {
      if (/^S2/.test(o.id)) swap(o);
      if (o.id === "S2a") o.desc += " Teilverseiftes PVA (≈ 88 %) löst sich bei 30–45 °C gut in Wasser; vollverseiftes PVA bräuchte deutlich über 80 °C und passt nicht zu TS = 80 °C bzw. TSH-001 [prüfen PVA-Typ].";
      if (o.id === "S2d") o.endpoint = "PVA ≤ 1 mg/L → PVA-Flag zurück";
      if (o.id === "S3") {
        o.group = "S3/S4 Wasser → Ethanol";
        o.title = "Wasser → Ethanol in Stufen 30/60/100 %, von oben";
        o.desc = "Kanal A Ethanol (MV-A3), Kanal B Wasser (MV-B3). Großer Dichteunterschied (1,00 → 0,79 g/mL), deshalb Stufen; leichteres Ethanol kommt von oben. Wasser muss für den CO₂-Schritt fast vollständig raus (in CO₂ kaum löslich) – deshalb mehr Austauschvolumen als bei DMSO einplanen. Ablauf brennbar → Medienweiche auf F23. [v9, Gegenprüfung] Beim Mischen von Ethanol mit DMSO bzw. Wasser wird gelöstes Gas übersättigt (Mischungswärme verstärkt das); Abhilfe: Tanks ohne Gasraum (Innenbeutel) und ein Inline-Membranentgaser vor der Kammer; die 2 bar (PCV-401) allein reichen nicht. Nur stabil geschichtet tauschen (leichter von oben): Schon 0,9 mm Spiegel- bzw. 3 mm Frontversatz zwischen zwei Spalten entsprechen 10 Pa über einem Film. Vor dem Ethanol muss das PVA heraus sein (S2d, ≤ 1 mg/L), weil Ethanol PVA ausfällt und Sinter und Mikrobohrungen zusetzt.";
        o.open = ["MVA_ET", "MVB_W", ...FEED, ...DOWN_LIQ, "XV412"];
        o.pumps = { P201: { q: { steps: [[0, 0.3 * qGap], [0.33, 0.6 * qGap], [0.66, qGap]] } }, P202: { q: { steps: [[0, 0.7 * qGap], [0.33, 0.4 * qGap], [0.66, 0]] } } };
        o.endpoint = "Wasser ≤ 1 % (NIR) + Lanzenspülung";
      }
      if (o.id === "S4a" || o.id === "S4c") {
        o.group = "S3/S4 Wasser → Ethanol";
        o.open = o.open.map((v) => (v === "MVB_ET" ? "MVA_ET" : v));
        o.pumps = { P201: o.pumps.P202 };
        o.desc = o.desc.replace("über Kanal B", "über Kanal A (MV-A3)");
        o.endpoint = o.endpoint.replace(/, DMSO ≤ [0-9,]+ %/, "");
      }
      if (o.id === "S4b") o.group = "S3/S4 Wasser → Ethanol";
    }
  }

  function insertBypass(S, P, all, water) {
    const BP = ["XVBPa", "XVBPb", "XV403a", "XV403b"];
    const mk = (id, before, title, mv, pump, sink, p, T, flags, extra) => {
      const i = S.findIndex((s) => s.id === before);
      const q = 0.3;
      S.splice(i, 0, Object.assign({
        id, group: S[i].group, title, dur: r1(P.bp_v / q + 1.5),
        desc: `Bypass-Option: Kanal und gemeinsamer Pfad werden mit ${fmt(P.bp_v)} L des nächsten Mediums über XV-BPa/b am Kammerzulauf vorbei durch den Sammler und die NIR-Zelle gespült. Die NIR-Messung bestätigt die Identität des Mediums, bevor es die Kammer erreicht. Die Kammer bleibt dabei abgesperrt.`,
        open: [mv, ...BP, sink], regs: { PCV402: "offen", PCV401: "regelt" },
        pumps: { [pump]: { q } },
        chamber: { p, T }, temper: { set: T, mode: "halten", A: "oben", B: "oben" },
        flags, endpoint: "NIR: Medium erkannt, Spülvolumen erreicht",
        expect: { sink: sink === "XV412" ? "F23" : "F1", noInlet: true }, bypass: true,
      }, extra || {}));
    };
    mk("BP-A", "S0b", "Vorspülen Kanal A (Startgemisch) über Bypass", "MVA_ST", "P201", "XV411", 0, 25,
      { films: "trocken", pva: true },
      { open: ["MVA_ST", ...BP, "XV408", "XV411"], regs: { PCV402: "offen" }, mandatory: true,
        title: "Zulauf füllen und Kanal A (Startgemisch) über Bypass vorspülen",
        desc: `[v9] Pflichtschritt (Regel R19): Seit v9 bläst die Reinigung den Zulauf ab M-201 mit Stickstoff trocken. Das Startgemisch füllt deshalb zuerst Wärmeübertrager, Coriolis-Messer, Filter und Bypass und verdrängt das Gas über XV-BPa/b, den Sammler und die NIR-Zelle drucklos nach F1. Erst wenn FIC-201 eine stabile Dichte ohne Gasblasen meldet und die NIR-Zelle das Startgemisch erkennt, gibt R19 den Kammerzulauf XV-203a/b frei – sonst würden Gasblasen an die Filme gelangen.`,
        endpoint: "FIC-201: Dichte stabil (keine Blasen) · NIR: Startgemisch erkannt" });
    if (!all) return;
    if (water) {
      mk("BP-B1", "UM0", "Vorspülen Kanal B (Wasser) über Bypass", "MVB_W", "P202", "XV411", P.stiff_p, 25, { pva: true });
      mk("BP-A2", "S3", "Vorspülen Kanal A (Ethanol) über Bypass", "MVA_ET", "P201", "XV412", 2, 25, {});
      return;
    }
    mk("BP-B1", "S1a", "Vorspülen Kanal B (DMSO) über Bypass", "MVB_DM", "P202", "XV411", P.stiff_p, 25, { pva: true });
    mk("BP-B2", "S3", "Vorspülen Kanal B (Ethanol) über Bypass", "MVB_ET", "P202", "XV412", 2, 25, {});
  }

  /** Monatliches Reinigungsrezept ohne Substrate: DI-Wasser → Ethanol → Stickstoff (R18, XV-408 mit Schlüsselschalter). */
  function buildClean(P) {
    const S = [];
    const step = (o) => S.push(Object.assign({ group: "Reinigung" }, o, { flags: Object.assign({ films: "keine (Reinigung ohne Substrate)", cleaning: true }, o.flags || {}) }));
    const q = P.cl_q;
    const OUT_UP = ["XVTAUS", "XV403a", "XV403b", "XV408"];
    const N2_TOP = ["XVN2", "XVF201", ...FEED, "XVTIN", "XVBAUS", "XV403a", "XV403b", "XV408"];
    step({
      id: "R0", group: "Reinigung · Vorbereitung", title: "Kammer leer schließen, Wassertank prüfen", dur: 10,
      desc: "Kassette ohne Filme (bzw. mit Zeugenplatten) einsetzen, Deckel schließen. Wassertank auf Füllstand prüfen (Waage WI-4). Schlüsselschalter „Reinigung“ setzen: Damit sind XV-408 (drucklos ablassen), die Stickstoff-Ventile XV-N2/XV-N2b und die Filterumgehung XV-F201 freigegeben (Regel R18).",
      open: [], regs: {}, pumps: {},
      chamber: { p: 0, T: 25 }, temper: { set: 25, mode: "halten", A: "oben", B: "oben" },
      endpoint: "Schlüsselschalter Reinigung, Wassertank ≥ 15 L",
    });
    step({
      id: "R1", group: "Reinigung · DI-Wasser", title: "DI-Wasser von unten einfluten und spülen", dur: r1(((1 + P.cl_vk_di) * VK) / q),
      desc: `Dosierpumpe A fördert DI-Wasser (${fmt(q, 2)} L/min) über Mischer, Wärmeübertrager und Filter zur Lanze B1. ${fmt(P.cl_vk_di)} Kammervolumina spülen gelöste Salze, DMSO- und PVA-Reste aus. Ablauf drucklos über N1, NIR-Zelle, PCV-402 offen und XV-408 in den Abfall F1. Kammer auf ${fmt(P.cl_T, 0)} °C (löst PVA).`,
      open: ["MVA_DI", ...FEED, "XVBIN", ...OUT_UP, "XV411"], regs: { PCV402: "offen" },
      pumps: { P201: { q } },
      chamber: { to: "water", dir: "up", p: 0.05, T: [25, P.cl_T], front: 1 / (1 + P.cl_vk_di), bt: [0.9 / (1 + P.cl_vk_di), 1.1 / (1 + P.cl_vk_di)] },
      temper: { set: [26, P.cl_T + 0.5], mode: "heizen", A: "oben", B: "oben" },
      endpoint: "Leitfähigkeit / NIR am Ablauf: nur Wasser",
      expect: { inlet: "PB1", sink: "F1" },
    });
    step({
      id: "R2", group: "Reinigung · DI-Wasser", title: "Lanzen, Äste und Probenahme mit DI-Wasser spülen", dur: 12,
      desc: "Zulauf weiter über B1. Zusätzlich die Spülausgänge der Lanzen (XV-L1/XV-L2), den Ast B2 (XV-B-aus) und die Probenahme HV-401 öffnen, damit keine ruhenden Abschnitte mit Resten bleiben.",
      open: ["MVA_DI", ...FEED, "XVBIN", "XVL1", "XVL2", "XVBAUS", ...OUT_UP, "HV401", "XV411"], regs: { PCV402: "offen" },
      pumps: { P201: { q } },
      chamber: { to: "water", dir: "none", p: 0.05, T: P.cl_T },
      temper: { set: P.cl_T + 0.5, mode: "halten", A: "oben", B: "oben" },
      endpoint: "alle Äste gespült",
      expect: { inlet: "PB1", sink: "F1" },
    });
    step({
      id: "R3", group: "Reinigung · Stickstoff", title: "Mit Stickstoff von oben entleeren", dur: P.cl_n2,
      desc: "[v9] Stickstoff über Druckminderer (≤ 0,5 bar), XV-N2 und CV-N2 direkt hinter M-201 in den Zulauf: Er schiebt das Wasser aus HX-201 und FIC-201 und läuft über die Filterumgehung XV-F201 (die nasse 0,2-µm-Membran lässt bei 0,5 bar kein Gas durch), XV-203a/b und XV-T-ein zur Lanze N2. Der Stickstoff drückt das Wasser nach unten über B2, den Sammler, PCV-402 (offen) und XV-408 drucklos in F1. Kammerdruck bleibt ≤ 0,1 bar.",
      open: N2_TOP.concat(["XV411"]), regs: { PCV402: "offen" }, pumps: {},
      chamber: { to: "n2", dir: "down", p: 0.05, T: [P.cl_T, 30], front: 0.6, bt: [0.55, 0.8] },
      temper: { set: 30, mode: "kühlen", A: "oben", B: "oben" },
      endpoint: "Ablauf nur noch Gas, Waage F1 konstant",
      expect: { inlet: "PN2", sink: "F1" },
    });
    step({
      id: "R4", group: "Reinigung · Ethanol", title: "Ethanol von unten einfluten und spülen", dur: r1(((1 + P.cl_vk_et) * VK) / q),
      desc: `Kanal B fördert wasserfreies Ethanol (${fmt(q, 2)} L/min) über B1 in die mit Stickstoff gefüllte Kammer und verdrängt Restwasser. Ablauf drucklos über XV-408, Medienweiche auf F23 (brennbar).`,
      open: ["MVB_ET", ...FEED, "XVBIN", ...OUT_UP, "XV412"], regs: { PCV402: "offen" },
      pumps: { P202: { q } },
      chamber: { to: "etoh", dir: "up", p: 0.05, T: 30, front: 1 / (1 + P.cl_vk_et), bt: [0.9 / (1 + P.cl_vk_et), 1.1 / (1 + P.cl_vk_et)] },
      temper: { set: 30, mode: "halten", A: "oben", B: "oben" },
      endpoint: "NIR: Wasser ≤ 0,1 %",
      expect: { inlet: "PB1", sink: "F23" },
    });
    step({
      id: "R5", group: "Reinigung · Stickstoff", title: "Mit Stickstoff trocken blasen", dur: P.cl_n2,
      desc: "[v9] Stickstoff ab M-201 bläst den Zulauf (HX-201, FIC-201, Filterumgehung, XV-203a/b) aus und drückt von oben das Ethanol über B2 nach F23. Er trocknet Kammer, Lanzen und Auslass. Thermostat leicht warm (30 °C) für schnelleres Abtrocknen.",
      open: N2_TOP.concat(["XV412"]), regs: { PCV402: "offen" }, pumps: {},
      chamber: { to: "n2", dir: "down", p: 0.05, T: 30, front: 0.5, bt: [0.4, 0.7] },
      temper: { set: 30, mode: "halten", A: "oben", B: "oben" },
      endpoint: "Taupunkt bzw. NIR: kein Ethanol mehr am Ablauf",
      expect: { inlet: "PN2", sink: "F23" },
    });
    step({
      id: "R5b", group: "Reinigung · Stickstoff", title: "Vorspül-Bypass ausblasen", dur: 10,
      desc: "[v9] Kammerzulauf XV-203a/b zu, Bypass XV-BPa/b auf: Stickstoff ab M-201 bläst den Vorspül-Bypass, den Sammler AVB-401 und die NIR-Zelle über XV-403a/b und XV-408 nach F23 aus. Die Filtermembran F-201 bleibt ethanolfeucht – unkritisch, sie wird monatlich gewechselt. Danach ist der ganze Zulauf ab M-201 gasgefüllt: Das nächste Standardrezept muss zuerst über den Bypass füllen (BP-A, Regel R19).",
      open: ["XVN2", "XVF201", "XVBPa", "XVBPb", "XV403a", "XV403b", "XV408", "XV412"], regs: { PCV402: "offen" }, pumps: {},
      chamber: { to: "n2", dir: "none", p: 0, T: 30 },
      temper: { set: 30, mode: "halten", A: "oben", B: "oben" },
      endpoint: "NIR / Taupunkt: kein Ethanol mehr im Bypass",
      expect: { sink: "F23", noInlet: true },
    });
    step({
      id: "R6", group: "Reinigung · Stickstoff", title: "Niederdruckpfad ausblasen (XV-N2b)", dur: 10,
      desc: "Stickstoff über XV-N2b direkt hinter XV-403b: Er bläst den Niederdruck-Flüssigpfad, den Ablass-Bypass XV-408, die Medienweiche und die Leitung nach F23 aus – nie zur Kammer.",
      open: ["XVN2b", "XV408", "XV412"], regs: {}, pumps: {},
      chamber: { to: "n2", dir: "none", p: 0, T: 30 },
      temper: { set: 28, mode: "halten", A: "oben", B: "oben" },
      endpoint: "Niederdruckpfad trocken",
      expect: { sink: "F23", noInlet: true },
    });
    step({
      id: "R7", group: "Reinigung · Abschluss", title: "Abschluss, danach CO₂-Leerlauf mit Zeugenplatten", dur: 10,
      desc: "Stickstoff zu, Entlüftung HV-001 auf, Schlüsselschalter zurück. Anschließend als eigener Lauf: Standardrezept ab S5 ohne Filme mit Zeugenplatten (CO₂-Leerlauf) als Nachweis, dass Kammer und Leitungen partikel- und rückstandsfrei sind.",
      open: ["HV001"], regs: {}, pumps: {}, vent: true,
      chamber: { to: "air", dir: "none", p: 0, T: [30, 25] },
      temper: { set: 25, mode: "kühlen", A: "oben", B: "oben" },
      flags: { cleaning: false },
      endpoint: "Anlage trocken, bereit für den CO₂-Leerlauf",
    });
    return S;
  }

  CPD.PARAMS = PARAMS;
  CPD.paramDefaults = defaults;
  CPD.buildRecipe = buildRecipe;
  CPD.recipe = buildRecipe();
})(typeof window !== "undefined" ? window : globalThis);
