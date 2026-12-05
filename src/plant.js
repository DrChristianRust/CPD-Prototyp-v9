/*
 * Anlagentopologie (Stand R&I v7 + v8: Spritzenpumpe P-301, Fluten in S0).
 *
 * Knoten: id, type, x, y (Mittelpunkt), tag, short (Kurzname im Bild),
 * name (vollständiger Name), lp (Beschriftung: b/t/l/r), sf (Ventil der SF-ND).
 * Rohre: [von, nach, Stützpunkte] – gerichtet in Strömungsrichtung.
 *
 * Typen und Durchlässigkeit (siehe engine.js):
 *   valve/hvalve  nur wenn offen          cv       immer (Richtung = Rohr)
 *   pump          nur wenn sie fördert     reg      außer im Zustand "zu"
 *   psv           nie (nur Symbol)         junction, hx, filter, mixer, instr, block, marker: immer
 *   tank role=source|sink, source (Druckquelle), sink, port (Kammerstutzen)
 */
(function (root) {
  "use strict";
  const CPD = (root.CPD = root.CPD || {});

  const N = [];
  const add = (o) => N.push(o);

  // ---------------- Lösemittel (Niederdruck) ----------------
  add({ id: "T_ST", type: "tank", role: "source", medium: "start", x: 70, y: 92, w: 78, h: 62, tag: "Tank", short: "Startgemisch 20 L", name: "Vorratstank Startgemisch 60 % DMSO / 40 % Wasser, 20 L" });
  add({ id: "T_DM", type: "tank", role: "source", medium: "dmso", x: 165, y: 92, w: 78, h: 62, tag: "Tank", short: "DMSO 80–100 L", name: "Vorratstank DMSO 80–100 L (Heizmatte 25 °C)" });
  add({ id: "T_ET", type: "tank", role: "source", medium: "etoh", x: 260, y: 92, w: 78, h: 62, tag: "Tank", short: "Ethanol 60 L", name: "Vorratstank Ethanol wasserfrei 60 L" });
  add({ id: "T_DI", type: "tank", role: "source", medium: "water", x: 355, y: 92, w: 78, h: 62, tag: "Tank", short: "Wasser 80–100 L", name: "[v9] Wassertank 80–100 L (entgastes DI-Wasser, N₂-überlagert) für Prozess und Reinigung" });
  // Kanal A: Bodenentnahme, Ventile unter den Tanks, Sammelleitung y = 200
  add({ id: "MVA_ST", type: "valve", x: 70, y: 168, tag: "MV-A1", short: "", name: "Medienwahl-Ventilblock A, Platz Startgemisch (Membranventil, stromlos zu)", lp: "l" });
  add({ id: "MVA_DM", type: "valve", x: 165, y: 168, tag: "MV-A2", short: "", name: "Medienwahl-Ventilblock A, Platz DMSO (Membranventil, stromlos zu)", lp: "l" });
  add({ id: "MVA_ET", type: "valve", x: 260, y: 168, tag: "MV-A3", short: "", name: "Medienwahl-Ventilblock A, Platz Ethanol (Membranventil, stromlos zu)", lp: "l" });
  add({ id: "MVA_DI", type: "valve", x: 355, y: 168, tag: "MV-A4", short: "", name: "Medienwahl-Ventilblock A, Platz Wasser", lp: "l" });
  add({ id: "MVB_W", type: "valve", x: 355, y: 44, tag: "MV-B3", short: "", name: "[v9] Medienwahl-Ventilblock B, Platz Wasser (Tauchrohr)", lp: "l" });
  add({ id: "JB_W", type: "junction", x: 355, y: 18 });
  add({ id: "JA_DI", type: "junction", x: 355, y: 200 });
  add({ id: "JA_ET", type: "junction", x: 260, y: 200 });
  add({ id: "JA_DM", type: "junction", x: 165, y: 200 });
  add({ id: "J_A", type: "junction", x: 110, y: 200 });
  // Kanal B: Tauchrohr von oben, Ventile über den Tanks, Sammelleitung y = 18
  add({ id: "MVB_DM", type: "valve", x: 165, y: 44, tag: "MV-B1", short: "", name: "Medienwahl-Ventilblock B, Platz DMSO (Membranventil, stromlos zu, Tauchrohr)", lp: "l" });
  add({ id: "MVB_ET", type: "valve", x: 260, y: 44, tag: "MV-B2", short: "", name: "Medienwahl-Ventilblock B, Platz Ethanol (Membranventil, stromlos zu, Tauchrohr)", lp: "l" });
  add({ id: "JB_DM", type: "junction", x: 165, y: 18 });
  add({ id: "JB_ET", type: "junction", x: 260, y: 18 });
  add({ id: "J_B", type: "junction", x: 405, y: 18 });
  add({ id: "P201", type: "pump", x: 110, y: 255, tag: "P-201", short: "Dosierpumpe A", name: "Dosierpumpe Kanal A (Mikrozahnringpumpe, Ex) mit Pulsationsdämpfer", lp: "l" });
  add({ id: "P202", type: "pump", x: 405, y: 255, tag: "P-202", short: "Dosierpumpe B", name: "Dosierpumpe Kanal B (Mikrozahnringpumpe, Ex) mit Pulsationsdämpfer", lp: "l" });
  add({ id: "M201", type: "mixer", x: 205, y: 300, tag: "M-201", short: "Statischer Mischer", name: "Statischer Mischer, 24 Elemente", lp: "r" });
  add({ id: "HX201", type: "hx", x: 205, y: 345, tag: "HX-201", short: "Vorlauf-WÜ", name: "Vorlauf-Wärmeübertrager (Gemisch auf Kammertemperatur)", lp: "r" });
  add({ id: "FIC201", type: "instr", x: 205, y: 390, tag: "FIC-201", short: "Coriolis Gemisch", name: "Coriolis-Durchflussmesser Gemisch (Option)", lp: "r" });
  add({ id: "F201", type: "filter", x: 205, y: 435, tag: "F-201", short: "Feinfilter 0,2 µm", name: "Feinfilter Zulauf 0,2 µm PTFE hydrophil", lp: "r" });
  add({ id: "J_N2", type: "junction", x: 205, y: 322 });
  add({ id: "J_F1", type: "junction", x: 205, y: 412 });
  add({ id: "J_F2", type: "junction", x: 205, y: 470 });
  add({ id: "XVF201", type: "valve", x: 172, y: 470, tag: "XV-F201", short: "", name: "[v9] Filterumgehung F-201 (Membranventil, stromlos zu, nur Reinigung R18)", lp: "t" });
  add({ id: "J_P201", type: "junction", x: 232, y: 470 });
  add({ id: "PSV201", type: "psv", x: 232, y: 505, tag: "PSV-201", short: "6 bar", name: "Sicherheitsventil Zulauf 6 bar", lp: "l" });
  add({ id: "J_F", type: "junction", x: 260, y: 470 });
  add({ id: "XV203a", type: "valve", sf: true, x: 310, y: 470, tag: "XV-203a", short: "Zulauf ND", name: "Kugelhahn Zulauf Niederdruckseite (stromlos zu, pneumatisch, Stellungsmeldung, SF-ND)", lp: "t" });
  add({ id: "PSV204", type: "psv", x: 360, y: 428, tag: "PSV-204", short: "4 bar", name: "Zwischenentlastung Zulauf, Sicherheitsventil 4 bar", lp: "t" });
  add({ id: "XV203b", type: "valve", sf: true, x: 410, y: 470, tag: "XV-203b", short: "Zulauf HD", name: "Kugelhahn Zulauf Hochdruckseite (stromlos zu, pneumatisch, Stellungsmeldung, SF-ND)", lp: "t" });
  add({ id: "J_IN", type: "junction", x: 460, y: 470 });
  // Vorspül-Bypass
  add({ id: "XVBPa", type: "valve", sf: true, x: 310, y: 545, tag: "XV-BPa", short: "Bypass ND", name: "Kugelhahn Vorspül-Bypass Niederdruckseite (SF-ND)", lp: "t" });
  add({ id: "PSVBP", type: "psv", x: 360, y: 585, tag: "PSV-BP", short: "4 bar", name: "Zwischenentlastung Bypass, Sicherheitsventil 4 bar", lp: "b" });
  add({ id: "XVBPb", type: "valve", sf: true, x: 410, y: 545, tag: "XV-BPb", short: "Bypass HD", name: "Kugelhahn Vorspül-Bypass Hochdruckseite (SF-ND)", lp: "t" });
  add({ id: "MK_BP", type: "marker", x: 420, y: 612, short: "→ Sammler AVB", name: "Verbinder: Vorspül-Bypass zum Sammlerblock AVB-401" });
  // Stickstoff
  add({ id: "N2SUP", type: "source", medium: "n2", x: 50, y: 640, w: 80, h: 34, tag: "N₂", short: "Stickstoff", name: "Stickstoffversorgung (Hausnetz oder Flasche)" });
  add({ id: "PRN2", type: "reg", x: 150, y: 640, tag: "DM", short: "≤ 0,5 bar", name: "Druckminderer ≤ 0,5 bar + Filter (Stickstoff-Spülung)", lp: "r", fixed: true });
  add({ id: "XVN2", type: "valve", x: 100, y: 545, tag: "XV-N2", short: "N₂-Spülung", name: "[v9] Membranventil Stickstoff-Spülung, Niederdruck (stromlos zu, nur Reinigung R18), Einspeisung hinter M-201", lp: "l" });
  add({ id: "CVN2", type: "cv", x: 100, y: 500, tag: "CV-N2", short: "", name: "Rückschlagventil Stickstoff", lp: "l" });
  add({ id: "XVN2b", type: "valve", x: 150, y: 700, tag: "XV-N2b", short: "N₂ ausblasen", name: "Kugelhahn Stickstoff Ausblasen Niederdruckpfad (nur Reinigung)", lp: "r" });
  add({ id: "MK_N2a", type: "marker", x: 150, y: 750, short: "→ hinter XV-403b", name: "Verbinder: Stickstoff zum Niederdruck-Auslass hinter XV-403b" });
  add({ id: "J_N", type: "junction", x: 460, y: 640 });

  // ---------------- P-301 Spritzenpumpe (v8) ----------------
  add({ id: "B_ET", type: "tank", role: "source", medium: "etoh", x: 440, y: 55, w: 54, h: 44, tag: "1 L", short: "Ethanol", name: "Vorlageflasche Ethanol wasserfrei 1 L (≈ 20 Läufe)" });
  add({ id: "XV301", type: "valve", x: 440, y: 120, tag: "XV-301", short: "Nachfüllen", name: "Nachfüllventil Spritzenpumpe (stromlos zu, nur bei geschlossenem XV-T-ein)", lp: "r" });
  add({ id: "CV301", type: "cv", x: 440, y: 155, tag: "CV-301", short: "", name: "Rückschlagventil Saugseite Spritzenpumpe", lp: "none" });
  add({ id: "P301", type: "syringe", x: 500, y: 155, tag: "P-301", short: "[v9] HP1 100 mL", name: "[v9] Vorspannpumpe: Chemyx HP1 (1 t Schubkraft) mit Edelstahlzylinder HP1-S100, 100,4 mL, bis 133 bar, Druckabschaltung PT-301 bei 65 bar", lp: "b" });
  add({ id: "CV302", type: "cv", x: 545, y: 190, tag: "CV-302", short: "", name: "Rückschlagventil Druckseite Spritzenpumpe", lp: "none" });

  // ---------------- CO2 ----------------
  add({ id: "CO2", type: "source", medium: "co2", x: 50, y: 780, w: 80, h: 40, tag: "CO₂", short: "Bündel/Tank", name: "CO₂-Flaschenbündel bzw. Tank außerhalb des Labors" });
  add({ id: "XVRAUM", type: "valve", x: 135, y: 780, tag: "XV-Raum", short: "Raumeintritt", name: "Absperrventil Raumeintritt CO₂ (stromlos zu, schließt bei Gasalarm)", lp: "b" });
  add({ id: "F101", type: "filter", x: 200, y: 780, tag: "F-101", short: "Filter", name: "CO₂-Feinfilter 2 µm + 0,5 µm", lp: "b" });
  add({ id: "HX101", type: "hx", x: 260, y: 780, tag: "HX-101", short: "Unterkühler", name: "CO₂-Unterkühler (5–12 °C)", lp: "b" });
  add({ id: "FIC101", type: "instr", x: 325, y: 780, tag: "FIC-101", short: "Coriolis CO₂", name: "Coriolis-Massendurchflussregler CO₂ (Dichte → Blasenverriegelung R15)", lp: "b" });
  add({ id: "XV102", type: "valve", x: 390, y: 780, tag: "XV-102", short: "CO₂-Zulauf", name: "Kugelhahn CO₂-Zulauf (stromlos zu, Sicherheitskette)", lp: "b" });
  add({ id: "CV101", type: "cv", x: 440, y: 780, tag: "CV-101", short: "", name: "Rückschlagventil CO₂", lp: "b" });
  add({ id: "GS101", type: "block", x: 500, y: 780, w: 44, h: 26, tag: "GS-101", short: "Gasabscheider", name: "Gasabscheider am Hochpunkt (Option)", lp: "b" });
  add({ id: "J_C", type: "junction", x: 545, y: 690 });

  // ---------------- Kammer ----------------
  add({ id: "J_T", type: "junction", x: 545, y: 230 });
  add({ id: "XVTIN", type: "valve", x: 585, y: 230, tag: "XV-T-ein", short: "Zulauf oben", name: "Kugelhahn Zulauf oben (stromlos zu, pneumatisch, Stellungsmeldung)", lp: "t" });
  add({ id: "XVBIN", type: "valve", x: 585, y: 690, tag: "XV-B-ein", short: "Zulauf unten", name: "Kugelhahn Zulauf unten (stromlos zu, pneumatisch, Stellungsmeldung)", lp: "b" });
  add({ id: "KAM", type: "chamber", x: 720, y: 460, w: 200, h: 380, tag: "D-01", short: "Druckkammer", name: "Druckkammer D-01, Monoblock 1.4404, PS 120 bar, 6 Filmplätze" });
  add({ id: "PN2", type: "port", dir: "in", x: 650, y: 270, tag: "N2", short: "Lanze im Deckel", name: "[v9] Stutzen N2 im Deckel, Sinterlanze bündig in einer Nut der Kegelunterseite (Zulauf von oben)" });
  add({ id: "PB1", type: "port", dir: "in", x: 650, y: 650, tag: "B1", short: "Lanze unten", name: "Stutzen B1 unten mit Sinterlanze (Zulauf von unten)" });
  add({ id: "PN1", type: "port", dir: "out", x: 720, y: 270, tag: "N1", short: "Scheitel", name: "Stutzen N1 Scheitel (Auslass oben, Entlüftung)" });
  add({ id: "PB2", type: "port", dir: "out", x: 720, y: 650, tag: "B2", short: "tiefster Punkt", name: "Stutzen B2 tiefster Punkt (Auslass unten)" });
  add({ id: "PN2S", type: "port", dir: "out", x: 790, y: 270, tag: "N2-Sp", short: "Lanzenspülung", name: "[v9] Spülausgang der Lanze N2 im Deckel" });
  add({ id: "PB1S", type: "port", dir: "out", x: 790, y: 650, tag: "B1-Sp", short: "Lanzenspülung", name: "Spülausgang der Lanze B1" });
  add({ id: "PSE", type: "port", dir: "out", x: 828, y: 622, tag: "SE", short: "", name: "[v9] Stutzen SE: Sinter-Entlüftung (Hochpunkt unter der Sinterplatte, beide Längswände)", lp: "none" });

  // ---------------- Auslass Hochdruck ----------------
  add({ id: "IB1", type: "block", x: 720, y: 200, w: 80, h: 30, tag: "IB-1", short: "Instrumentenblock", name: "Instrumentenblock IB-1: PT-001, PT-003, PSH-001 (105 bar), PSH-002a (5 bar)", lp: "none" });
  add({ id: "PSV001", type: "psv", x: 690, y: 140, tag: "PSV-001", short: "115 bar", name: "Sicherheitsventil Kammer 115 bar", lp: "l" });
  add({ id: "BD001", type: "psv", x: 750, y: 140, tag: "BD-001", short: "125 bar", name: "Berstscheibe Kammer 125 bar", lp: "r" });
  add({ id: "FREI", type: "sink", x: 720, y: 60, w: 120, h: 30, tag: "", short: "Abblaseleitung ins Freie", name: "Abblaseleitung ins Freie" });
  add({ id: "HV001", type: "hvalve", x: 640, y: 200, tag: "HV-001", short: "Entlüftung", name: "Handventil Entlüftung, gekoppelt mit Schlüsseltransfer (→ Abluft)", lp: "t" });
  add({ id: "MK_HV", type: "marker", x: 585, y: 120, short: "→ Abluft", name: "Verbinder: Entlüftung HV-001 zur Abluft" });
  add({ id: "XVTAUS", type: "valve", x: 850, y: 200, tag: "XV-T-aus", short: "Auslass oben", name: "Kugelhahn Auslass oben (stromlos zu, pneumatisch, Stellungsmeldung)", lp: "t" });
  add({ id: "QS402", type: "instr", x: 905, y: 200, tag: "QS-402", short: "Blasensensor", name: "Blasensensor Ultraschall in der Entlüftung", lp: "b" });
  add({ id: "XVL2", type: "valve", x: 875, y: 290, tag: "XV-L2", short: "Lanzensp. oben", name: "Kugelhahn Lanzenspülung oben", lp: "b" });
  add({ id: "XVV1", type: "valve", x: 880, y: 565, tag: "XV-V1", short: "Sinter-Entl.", name: "[v9] Kugelhahn Sinter-Entlüftung (stromlos zu, pneumatisch, Stellungsmeldung) – nur beim Fluten und Entlüften offen", lp: "t" });
  add({ id: "XVL1", type: "valve", x: 875, y: 630, tag: "XV-L1", short: "Lanzensp. unten", name: "Kugelhahn Lanzenspülung unten", lp: "t" });
  add({ id: "XVBAUS", type: "valve", x: 850, y: 720, tag: "XV-B-aus", short: "Auslass unten", name: "Kugelhahn Auslass unten (stromlos zu, pneumatisch, Stellungsmeldung)", lp: "b" });
  add({ id: "MK_BPt", type: "marker", x: 960, y: 760, short: "← Bypass", name: "Verbinder: Vorspül-Bypass aus dem Zulauf" });
  add({ id: "AVB", type: "block", x: 960, y: 460, w: 56, h: 90, tag: "AVB-401", short: "Sammler", name: "Sammlerblock Auslass (≈ 4 mL, temperiert)", lp: "b" });
  add({ id: "TRV401", type: "psv", x: 960, y: 375, tag: "TRV-401", short: "120 bar", name: "Thermisches Entlastungsventil 120 bar", lp: "t" });
  add({ id: "NIR", type: "instr", x: 1045, y: 460, w: 44, tag: "QI-401", short: "NIR-Zelle", name: "NIR-Durchflusszelle Hochdruck (Saphirfenster, an NIR-Spektrometer)", lp: "b", big: true });
  add({ id: "J_NIR", type: "junction", x: 1100, y: 460 });
  add({ id: "HV401", type: "hvalve", x: 1100, y: 400, tag: "HV-401", short: "Probenahme", name: "Handventil Probenahme (Stichleitung)", lp: "r" });
  add({ id: "SP401", type: "sink", x: 1100, y: 350, w: 70, h: 26, tag: "SP-401", short: "Probe", name: "Probenahmestelle mit Probenschleife" });
  add({ id: "XV404", type: "valve", x: 1100, y: 525, tag: "XV-404", short: "Gasdämpfer", name: "Kugelhahn Gasdämpfer (stromlos offen, vor S5 zu)", lp: "r", no: true });
  add({ id: "PD401", type: "block", x: 1100, y: 575, w: 56, h: 30, tag: "PD-401", short: "Gasdämpfer", name: "Gasdämpfer 20–50 mL N₂ mit PT-002 und PSV-405", lp: "r", deadEnd: true });
  add({ id: "PCV402", type: "reg", x: 1165, y: 460, tag: "PCV-402", short: "HD-Gegendruck", name: "Hochdruck-Gegendruckregler (mit Rampe, beheizt)", lp: "b" });
  add({ id: "RO402", type: "instr", x: 1220, y: 460, tag: "RO-402", short: "Blende", name: "Blende (begrenzt den Durchfluss im Fehlerfall)", lp: "b" });
  add({ id: "J_RO", type: "junction", x: 1260, y: 460 });

  // ---------------- Flüssigpfad Niederdruck ----------------
  add({ id: "XV403a", type: "valve", sf: true, x: 1260, y: 330, tag: "XV-403a", short: "Auslass HD", name: "Kugelhahn Auslass Flüssigpfad Hochdruckseite (SF-ND)", lp: "l" });
  add({ id: "PSV403", type: "psv", x: 1225, y: 290, tag: "PSV-403", short: "4 bar", name: "Zwischenentlastung 4 bar", lp: "l" });
  add({ id: "XV403b", type: "valve", sf: true, x: 1260, y: 250, tag: "XV-403b", short: "Auslass ND", name: "Kugelhahn Auslass Flüssigpfad Niederdruckseite (SF-ND)", lp: "l" });
  add({ id: "J_403", type: "junction", x: 1260, y: 210 });
  add({ id: "MK_N2b", type: "marker", x: 1180, y: 210, short: "← N₂ ausblasen", name: "Verbinder: Stickstoff über XV-N2b" });
  add({ id: "PCV401", type: "reg", x: 1310, y: 175, tag: "PCV-401", short: "ND-Gegendruck 2 bar", name: "Niederdruck-Gegendruckregler 2,0 bar (Heberbremse)", lp: "r" });
  add({ id: "PSV402", type: "psv", x: 1365, y: 160, tag: "PSV-402", short: "6 bar", name: "Sicherheitsventil Flüssigpfad 6 bar", lp: "r" });
  add({ id: "XV408", type: "valve", x: 1395, y: 210, tag: "XV-408", short: "Ablass-Bypass", name: "Ablass-Bypass (Membranventil, stromlos zu, Schlüsselschalter, nur ≤ 0,1 bar)", lp: "r" });
  add({ id: "J_401", type: "junction", x: 1310, y: 135 });
  add({ id: "CV410", type: "cv", x: 1310, y: 110, tag: "CV-410", short: "", name: "Rückschlagventil vor der Medienweiche", lp: "r" });
  add({ id: "J_W", type: "junction", x: 1310, y: 80 });
  add({ id: "XV411", type: "valve", x: 1250, y: 80, tag: "XV-411", short: "→ F1", name: "Medienweiche Ausgang F1 wässrig-DMSO (Membranventil)", lp: "t" });
  add({ id: "XV412", type: "valve", x: 1370, y: 80, tag: "XV-412", short: "→ F23", name: "Medienweiche Ausgang F23 brennbar (Membranventil)", lp: "t" });
  add({ id: "XV413", type: "valve", x: 1310, y: 45, tag: "XV-413", short: "", name: "Medienweiche Ausgang 3 Reserve (in der Software gesperrt)", lp: "t", locked: true });
  add({ id: "F1", type: "tank", role: "sink", x: 1175, y: 75, w: 70, h: 56, tag: "F1", short: "Abfall wässrig-DMSO", name: "Abfallbehälter F1 wässrig-DMSO inkl. PVA (HDPE)" });
  add({ id: "F23", type: "tank", role: "sink", x: 1450, y: 75, w: 70, h: 56, tag: "F23", short: "Abfall brennbar", name: "Abfallbehälter F23 DMSO/Ethanol brennbar (Sicherheitsschrank)" });

  // ---------------- Gaspfad ----------------
  add({ id: "XV406", type: "valve", x: 1260, y: 560, tag: "XV-406", short: "Gaspfad", name: "Kugelhahn Gaspfad (stromlos zu, pneumatisch, Stellungsmeldung)", lp: "l" });
  add({ id: "E401", type: "block", x: 1260, y: 640, w: 80, h: 40, tag: "E-401", short: "Verdampfer 3 kW", name: "Verdampfer/Überhitzer 3 kW mit Begrenzer TSH-401 (60 °C)", lp: "l" });
  add({ id: "PCV403", type: "reg", x: 1340, y: 640, tag: "PCV-403", short: "8–10 bar", name: "Zweite Entspannungsstufe, mechanisch 8–10 bar", lp: "b", fixed: true });
  add({ id: "S401", type: "sep", separates: ["EtOH", "DMSO", "H2O"], gasOut: ["SD"], x: 1440, y: 620, w: 64, h: 90, tag: "S-401", short: "Abscheider", name: "Abscheider Zyklon + Demister 12 L (Wägezelle W-402)", lp: "b" });
  add({ id: "SD", type: "block", x: 1440, y: 500, w: 70, h: 26, tag: "", short: "Schalldämpfer", name: "Schalldämpfer" });
  add({ id: "ABL", type: "sink", x: 1430, y: 440, w: 150, h: 34, tag: "", short: "Abluft (nicht absperrbar)", name: "Abluft – nicht absperrbar" });
  add({ id: "MK_HVt", type: "marker", x: 1550, y: 400, short: "← HV-001", name: "Verbinder: Entlüftung HV-001" });
  add({ id: "XV409", type: "valve", x: 1440, y: 730, tag: "XV-409", short: "Kondensat", name: "Kugelhahn Kondensatablass (nur drucklos, XV-406 zu)", lp: "l" });
  add({ id: "MK_F23", type: "marker", x: 1540, y: 730, short: "→ F23", name: "Verbinder: Kondensat zum Abfallbehälter F23" });

  // ---------------- Rohre (gerichtet) ----------------
  const P = [];
  const pipe = (a, b, pts, opt) => P.push(Object.assign({ from: a, to: b, pts: pts || [] }, opt || {}));
  // Kanal A (Bodenentnahme): jeder Abschnitt der Sammelleitung ist ein eigenes Rohr
  const A = { ch: "A" }, B = { ch: "B" };
  pipe("T_ST", "MVA_ST", [], A); pipe("T_DM", "MVA_DM", [], A); pipe("T_ET", "MVA_ET", [], A); pipe("T_DI", "MVA_DI", [], A);
  pipe("MVA_DI", "JA_DI", [], A); pipe("MVA_ET", "JA_ET", [], A); pipe("MVA_DM", "JA_DM", [], A);
  pipe("JA_DI", "JA_ET", [], A); pipe("JA_ET", "JA_DM", [], A); pipe("JA_DM", "J_A", [], A);
  pipe("MVA_ST", "J_A", [[70, 200]], A);
  pipe("J_A", "P201", [], A);
  // Kanal B (Tauchrohr von oben)
  pipe("T_DM", "MVB_DM", [], B); pipe("T_ET", "MVB_ET", [], B);
  pipe("MVB_DM", "JB_DM", [], B); pipe("MVB_ET", "JB_ET", [], B);
  pipe("T_DI", "MVB_W", [], B); pipe("MVB_W", "JB_W", [], B);
  pipe("JB_DM", "JB_ET", [], B); pipe("JB_ET", "JB_W", [], B); pipe("JB_W", "J_B", [], B);
  pipe("J_B", "P202", [], B);
  pipe("P201", "M201", [[110, 300]]); pipe("P202", "M201", [[405, 300]]);
  pipe("M201", "J_N2"); pipe("J_N2", "HX201"); pipe("HX201", "FIC201"); pipe("FIC201", "J_F1"); pipe("J_F1", "F201"); pipe("J_F1", "XVF201", [[140, 412], [140, 470]]); pipe("XVF201", "J_F2");
  pipe("F201", "J_F2"); pipe("J_F2", "J_P201"); pipe("J_P201", "J_F");
  pipe("J_P201", "PSV201", [], { stub: true });
  pipe("J_F", "XV203a"); pipe("XV203a", "XV203b"); pipe("XV203a", "PSV204", [[360, 470]], { stub: true });
  pipe("XV203b", "J_IN");
  pipe("J_F", "XVBPa", [[260, 545]]); pipe("XVBPa", "XVBPb"); pipe("XVBPa", "PSVBP", [[360, 545]], { stub: true });
  pipe("XVBPb", "MK_BP", [[420, 545]]);
  pipe("MK_BP", "MK_BPt", [], { hidden: true });
  pipe("J_IN", "J_T", [[460, 230]]);
  pipe("J_IN", "J_N");
  pipe("J_N", "J_C", [[460, 690]]);
  // Stickstoff
  pipe("N2SUP", "PRN2"); pipe("PRN2", "XVN2", [[150, 610], [100, 610]]); pipe("XVN2", "CVN2"); pipe("CVN2", "J_N2", [[100, 322]]);
  pipe("PRN2", "XVN2b", [[150, 670]]); pipe("XVN2b", "MK_N2a");
  pipe("MK_N2a", "MK_N2b", [], { hidden: true });
  // Spritzenpumpe
  pipe("B_ET", "XV301"); pipe("XV301", "CV301"); pipe("CV301", "P301");
  pipe("P301", "CV302", [[545, 155]]); pipe("CV302", "J_T");
  // CO2
  pipe("CO2", "XVRAUM"); pipe("XVRAUM", "F101"); pipe("F101", "HX101"); pipe("HX101", "FIC101");
  pipe("FIC101", "XV102"); pipe("XV102", "CV101"); pipe("CV101", "GS101"); pipe("GS101", "J_C", [[545, 780]]);
  pipe("J_C", "XVBIN", [[545, 690]]);
  // Kammerzuläufe
  pipe("J_T", "XVTIN"); pipe("XVTIN", "PN2", [[650, 230]]);
  pipe("XVBIN", "PB1", [[650, 690]]);
  // Kammerausläufe
  pipe("PN1", "IB1");
  pipe("IB1", "PSV001", [[690, 200]], { stub: true }); pipe("IB1", "BD001", [[750, 200]], { stub: true });
  pipe("PSV001", "FREI", [[690, 60]], { stub: true }); pipe("BD001", "FREI", [[750, 60]], { stub: true });
  pipe("IB1", "HV001"); pipe("HV001", "MK_HV", [[640, 120]]);
  pipe("MK_HV", "MK_HVt", [], { hidden: true }); pipe("MK_HVt", "ABL", [[1550, 440]]);
  pipe("IB1", "XVTAUS"); pipe("XVTAUS", "QS402"); pipe("QS402", "AVB", [[960, 200]]);
  pipe("PN2S", "XVL2", [[790, 253], [848, 253], [848, 290]]); pipe("XVL2", "AVB", [[930, 290], [930, 440]]);
  pipe("PB1S", "XVL1", [[790, 672], [848, 672], [848, 630]]); pipe("XVL1", "AVB", [[930, 630], [930, 480]]);
  pipe("PSE", "XVV1", [[838, 622], [838, 565]]); pipe("XVV1", "AVB", [[920, 565], [920, 460]]);
  pipe("PB2", "XVBAUS", [[720, 720]]); pipe("XVBAUS", "AVB", [[960, 720]]);
  pipe("MK_BPt", "AVB", [[985, 760], [985, 505]]);
  pipe("AVB", "TRV401", [], { stub: true });
  pipe("AVB", "NIR"); pipe("NIR", "J_NIR");
  pipe("J_NIR", "HV401"); pipe("HV401", "SP401");
  pipe("J_NIR", "XV404"); pipe("XV404", "PD401");
  pipe("J_NIR", "PCV402"); pipe("PCV402", "RO402"); pipe("RO402", "J_RO");
  pipe("J_RO", "XV403a"); pipe("XV403a", "XV403b"); pipe("XV403a", "PSV403", [[1225, 330]], { stub: true });
  pipe("XV403b", "J_403");
  pipe("MK_N2b", "J_403");
  pipe("J_403", "PCV401", [[1310, 210]]);
  pipe("PCV401", "PSV402", [[1365, 175]], { stub: true });
  pipe("J_403", "XV408", [[1260, 232], [1395, 232]]);
  pipe("XV408", "J_401", [[1395, 135]]);
  pipe("PCV401", "J_401"); pipe("J_401", "CV410"); pipe("CV410", "J_W");
  pipe("J_W", "XV411"); pipe("XV411", "F1", [[1210, 80]]);
  pipe("J_W", "XV412"); pipe("XV412", "F23", [[1415, 80]]);
  pipe("J_W", "XV413");
  // Gaspfad
  pipe("J_RO", "XV406"); pipe("XV406", "E401"); pipe("E401", "PCV403"); pipe("PCV403", "S401", [[1408, 640]]);
  pipe("S401", "SD"); pipe("SD", "ABL");
  pipe("S401", "XV409"); pipe("XV409", "MK_F23"); pipe("MK_F23", "F23", [], { hidden: true });

  // ---------------- Temperierkreis (eigene Zeichnung) ----------------
  const TN = [];
  const tadd = (o) => TN.push(o);
  tadd({ id: "t_TH", type: "thermostat", x: 110, y: 150, w: 150, h: 90, tag: "T-01", short: "Umwälzthermostat", name: "Umwälzthermostat −10…+80 °C, Kühlen ≥ 2 kW, Heizen ≥ 3 kW" });
  tadd({ id: "t_OV", type: "reg", x: 110, y: 270, tag: "PCV-T01", short: "Überström ≤ 0,5 bar", name: "Überströmventil Temperierkreis ≤ 0,5 bar", lp: "r", fixed: true });
  tadd({ id: "t_VV", type: "manifold", x: 260, y: 60, tag: "", short: "Vorlauf-Verteiler", name: "Vorlauf-Verteiler" });
  tadd({ id: "t_RS", type: "manifold", x: 260, y: 300, tag: "", short: "Rücklauf-Sammler", name: "Rücklauf-Sammler" });
  // Abzweige
  tadd({ id: "t_H51", type: "hvalve", x: 300, y: 120, tag: "HV-T51", short: "→ HX-201", name: "Einregulierventil Abzweig Vorlauf-Wärmeübertrager HX-201", lp: "r" });
  tadd({ id: "t_H52", type: "hvalve", x: 300, y: 180, tag: "HV-T52", short: "→ HX-101", name: "Einregulierventil Abzweig CO₂-Unterkühler HX-101", lp: "r" });
  tadd({ id: "t_X52", type: "valve", x: 380, y: 180, tag: "XV-T52", short: "Option", name: "Option: Absperrventil Abzweig HX-101 (in S7 zu)", lp: "b" });
  tadd({ id: "t_H53", type: "hvalve", x: 300, y: 240, tag: "HV-T53", short: "→ AVB + NIR", name: "Einregulierventil Abzweig Sammlerblock + NIR-Zelle", lp: "r" });
  tadd({ id: "t_U51", type: "hx", x: 460, y: 120, tag: "HX-201", short: "", name: "Vorlauf-Wärmeübertrager", lp: "r" });
  tadd({ id: "t_U52", type: "hx", x: 460, y: 180, tag: "HX-101", short: "", name: "CO₂-Unterkühler", lp: "r" });
  tadd({ id: "t_U53", type: "hx", x: 460, y: 240, tag: "AVB/NIR", short: "", name: "Sammlerblock und NIR-Zelle", lp: "r" });
  // Kreis A
  tadd({ id: "t_X41", type: "valve", x: 620, y: 100, tag: "XV-T41", short: "", name: "Umschaltventil Kreis A (Vorlauf → Deckel)", lp: "l" });
  tadd({ id: "t_X42", type: "valve", x: 620, y: 260, tag: "XV-T42", short: "", name: "Umschaltventil Kreis A (Vorlauf → Boden)", lp: "l" });
  tadd({ id: "t_X43", type: "valve", x: 900, y: 100, tag: "XV-T43", short: "", name: "Umschaltventil Kreis A (Deckel → Rücklauf)", lp: "r" });
  tadd({ id: "t_X44", type: "valve", x: 900, y: 260, tag: "XV-T44", short: "", name: "Umschaltventil Kreis A (Boden → Rücklauf)", lp: "r" });
  tadd({ id: "t_PD", type: "plate", x: 760, y: 100, w: 170, h: 24, short: "Platte Deckel", name: "Temperierplatte Deckel (+ Trimmheizung)" });
  tadd({ id: "t_PS", type: "plate", x: 760, y: 180, w: 170, h: 70, short: "Platten Schmalseiten", name: "Temperierplatten Schmalseiten oben/unten" });
  tadd({ id: "t_PB", type: "plate", x: 760, y: 260, w: 170, h: 24, short: "Platte Boden", name: "Temperierplatte Boden" });
  // Kreis B
  tadd({ id: "t_TV5", type: "reg", x: 1030, y: 100, tag: "TV-T05", short: "Mischventil", name: "3-Wege-Mischventil Breitseitenkreis (stetig)", lp: "r" });
  tadd({ id: "t_X45", type: "valve", x: 1120, y: 140, tag: "XV-T45", short: "", name: "Umschaltventil Kreis B (oben ein)", lp: "l" });
  tadd({ id: "t_X46", type: "valve", x: 1120, y: 260, tag: "XV-T46", short: "", name: "Umschaltventil Kreis B (unten ein)", lp: "l" });
  tadd({ id: "t_X47", type: "valve", x: 1400, y: 140, tag: "XV-T47", short: "", name: "Umschaltventil Kreis B (oben aus)", lp: "r" });
  tadd({ id: "t_X48", type: "valve", x: 1400, y: 260, tag: "XV-T48", short: "", name: "Umschaltventil Kreis B (unten aus)", lp: "r" });
  tadd({ id: "t_PBR", type: "plate", x: 1260, y: 200, w: 170, h: 110, short: "Platten Breitseiten", name: "Temperierplatten Breitseiten (2 × oben, 2 × unten)" });
  tadd({ id: "t_JA1", type: "junction", x: 560, y: 60 });
  tadd({ id: "t_JA2", type: "junction", x: 960, y: 300 });
  tadd({ id: "t_JA3", type: "junction", x: 560, y: 180 });
  tadd({ id: "t_JB1", type: "junction", x: 1060, y: 200 });
  tadd({ id: "t_JB2", type: "junction", x: 1460, y: 300 });

  const TP = [];
  const tpipe = (a, b, pts, opt) => TP.push(Object.assign({ from: a, to: b, pts: pts || [] }, opt || {}));
  tpipe("t_TH", "t_VV", [[110, 60]]);
  tpipe("t_RS", "t_TH", [[185, 300], [185, 150]]);
  tpipe("t_TH", "t_OV"); tpipe("t_OV", "t_RS", [[110, 300]]);
  tpipe("t_VV", "t_H51", [[230, 60], [230, 120]]); tpipe("t_H51", "t_U51");
  tpipe("t_VV", "t_H52", [[230, 60], [230, 180]]); tpipe("t_H52", "t_X52"); tpipe("t_X52", "t_U52");
  tpipe("t_VV", "t_H53", [[230, 60], [230, 240]]); tpipe("t_H53", "t_U53");
  tpipe("t_U51", "t_RS", [[510, 120], [510, 300]]); tpipe("t_U52", "t_RS", [[510, 180], [510, 300]]); tpipe("t_U53", "t_RS", [[510, 240], [510, 300]]);
  // Kreis A: Verteiler → T41 (oben) oder T42 (unten)
  tpipe("t_VV", "t_JA1"); tpipe("t_JA1", "t_X41", [[560, 100]]); tpipe("t_JA1", "t_JA3"); tpipe("t_JA3", "t_X42", [[560, 260]]);
  tpipe("t_X41", "t_PD", [[675, 100]]); tpipe("t_PD", "t_X43", [[845, 100]]);
  tpipe("t_X42", "t_PB", [[675, 260]]); tpipe("t_PB", "t_X44", [[845, 260]]);
  // Platten in Reihe: Deckel ↔ Schmalseiten ↔ Boden (Richtung je nach Brücke)
  tpipe("t_PD", "t_PS", [[760, 145]], { bidir: "A" });
  tpipe("t_PS", "t_PB", [[760, 235]], { bidir: "A" });
  tpipe("t_X43", "t_JA2", [[960, 100]]); tpipe("t_X44", "t_JA2", [[960, 260]]); tpipe("t_JA2", "t_RS");
  // Kreis B
  tpipe("t_VV", "t_TV5", [[1030, 60]]); tpipe("t_RS", "t_TV5", [[1000, 300], [1000, 100]], { mixIn: true });
  tpipe("t_TV5", "t_JB1", [[1060, 100]]); tpipe("t_JB1", "t_X45", [[1060, 140]]); tpipe("t_JB1", "t_X46", [[1060, 260]]);
  tpipe("t_X45", "t_PBR", [[1220, 140], [1220, 200]]); tpipe("t_X46", "t_PBR", [[1220, 260], [1220, 200]]);
  tpipe("t_PBR", "t_X47", [[1300, 200], [1300, 140]]); tpipe("t_PBR", "t_X48", [[1300, 200], [1300, 260]]);
  tpipe("t_X47", "t_JB2", [[1460, 140]]); tpipe("t_X48", "t_JB2", [[1460, 260]]); tpipe("t_JB2", "t_RS", [[1460, 330], [260, 330]]);

  const LABELS = [
    [232, 214, "Kanal A · Bodenentnahme"],
    [95, 22, "Kanal B · Tauchrohr"],
  ];

  CPD.plant = { labels: LABELS, nodes: N, pipes: P, tnodes: TN, tpipes: TP, width: 1600, height: 820 };
})(typeof window !== "undefined" ? window : globalThis);
