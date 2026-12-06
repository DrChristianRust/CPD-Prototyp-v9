/*
 * Fehlersimulation: Ein Fehler startet im aktuellen Schritt und läuft mit eigener
 * Uhr (Minuten). Ein einfaches Zeitmodell (Euler, dt = 0,02 min) zeigt, in welcher
 * Reihenfolge die Schutzeinrichtungen nach R&I v7 greifen:
 *   SF-ND (> 4 bar bei offener Trennstelle), PAH 132 bar Alarm, PSH-001 140 bar → Halten (Auslass bleibt offen),
 *   PSV-001 150 bar → Abblasen, BD-001 163 bar (max. 170 = PS) → Bersten (v9 Variante A: PS 170 bar, Betrieb 125 bar), TSH-001 55 °C,
 *   TSH-401 60 °C, CO₂-Gaswarnanlage 0,5 / 1,0 Vol.-%, R15 Blasenverriegelung,
 *   [v9] Spritzenpumpe HP1-S100: Druckabschaltung PT-301 bei 65 bar; die Schubkraftgrenze (133 bar) liegt unter PSH-001.
 * Raten und Nachläufe sind Annahmen zur Veranschaulichung, keine Auslegung.
 */
(function (root) {
  "use strict";
  const CPD = (root.CPD = root.CPD || {});

  const anySF = (st) => CPD.engine.SF_ND.some((id) => st.valves[id]);
  const pumping = (st) => ["P201", "P202"].some((id) => st.pumps[id] && st.pumps[id].q > 0);

  const FAULTS = [
    {
      id: "ovp_psh", name: "Überdruck: PCV-402 klemmt zu – Druckschalter greift",
      desc: "Der Hochdruck-Gegendruckregler klemmt geschlossen, Wärme wird weiter eingetragen. Der Druck steigt, bis PSH-001 bei 140 bar „Halten“ auslöst und die Heizung abschaltet.",
      ok: (st) => st.p >= 40,
      start: "PCV-402 klemmt geschlossen, Wärmeeintrag läuft weiter: Druck steigt ≈ 3 bar/min.",
      pRate: 3, heat: true, regs: { PCV402: "zu" }, faulty: ["PCV402"],
    },
    {
      id: "ovp_psv", name: "Überdruck: zusätzlich schaltet die Heizung nicht ab → PSV-001 öffnet",
      desc: "Wie oben, aber die Heizung bleibt trotz „Halten“ an. Bei 150 bar öffnet das Sicherheitsventil PSV-001 und bläst ins Freie ab; der Druck wird begrenzt, die Berstscheibe bleibt ganz.",
      ok: (st) => st.p >= 40,
      start: "PCV-402 klemmt geschlossen, Wärmeeintrag läuft weiter: Druck steigt ≈ 3 bar/min.",
      pRate: 3, heat: true, heatOffFails: true, regs: { PCV402: "zu" }, faulty: ["PCV402", "t_TH"],
    },
    {
      id: "ovp_bd", name: "Belastung über 150 bar: PSV-001 klemmt → Berstscheibe BD-001 bricht",
      desc: "Mehrfachfehler: Regler klemmt, Heizung schaltet nicht ab und PSV-001 öffnet nicht. Die Kammer wird über 150 bar hinaus belastet, bis die Berstscheibe BD-001 bei 163 bar (Toleranz ±4 %, höchstens 170 bar = PS) bricht und die Kammer schlagartig ins Freie entspannt.",
      ok: (st) => st.p >= 40,
      start: "PCV-402 klemmt geschlossen, Wärmeeintrag läuft weiter: Druck steigt ≈ 3 bar/min.",
      pRate: 3, heat: true, heatOffFails: true, psvStuck: true, regs: { PCV402: "zu" }, faulty: ["PCV402", "t_TH", "PSV001"],
    },
    {
      id: "nd_block", name: "Niederdruckseite: Ablauf blockiert (PCV-401 klemmt)",
      desc: "Der Niederdruck-Gegendruckregler klemmt zu, die Dosierpumpen fördern weiter. Über 4 bar schließt die Sicherheitsfunktion SF-ND alle Trennstellen zweikanalig und schaltet auf „Halten“.",
      ok: (st) => anySF(st) && st.p <= 4 && pumping(st),
      start: "PCV-401 klemmt geschlossen, die Dosierpumpen fördern weiter: Druck steigt ≈ 0,6 bar/min.",
      push: 0.6, regs: { PCV401: "zu" }, faulty: ["PCV401"],
    },
    {
      id: "overtemp", name: "Übertemperatur: Thermostat heizt unkontrolliert",
      desc: "Der Thermostat heizt wegen eines Regelfehlers ungebremst. Der Übertemperaturbegrenzer TSH-001 (55 °C, fest verdrahtet) schaltet die Heizung ab. In einer hydraulisch geschlossenen Kammer steigt mit der Temperatur auch der Druck – dann greift ggf. zuerst PSH-001.",
      ok: (st) => st.temper.on && st.p < 104,
      start: "Thermostat heizt unkontrolliert: Kammertemperatur steigt ≈ 1 K/min.",
      tRate: 1, heat: true, faulty: ["t_TH"],
    },
    {
      id: "gas", name: "CO₂-Leck im Raum (Gaswarnanlage)",
      desc: "Eine Verschraubung an der CO₂-Versorgung ist undicht. Bei 0,5 Vol.-% kommt der Voralarm, bei 1,0 Vol.-% schließt die Gaswarnanlage das Raumventil und XV-102 und schaltet auf „Halten“.",
      ok: () => true,
      start: "CO₂-Leck im Raum: Konzentration steigt ≈ 0,2 Vol.-%/min.",
      gasRate: 0.2, faulty: ["XVRAUM"],
    },
    {
      id: "bubble", name: "Gasblase im CO₂-Zulauf (Blasenverriegelung R15)",
      desc: "An einer zu warmen Stelle verdampft CO₂ im Zulauf. Die Coriolis-Dichte an FIC-101 fällt unter 0,83 g/cm³, R15 schließt XV-B-ein sofort, bevor die Blase die Filmspalte erreicht.",
      ok: (st) => st.co2q > 0 || st.step.id === "S6b" || st.step.id === "S6c",
      start: "Zu warme Stelle im CO₂-Zulauf: CO₂ beginnt zu verdampfen.",
      bubbleAt: 0.6, faulty: ["FIC101"],
    },
    {
      id: "evap", name: "Verdampfer E-401 überhitzt (TSH-401)",
      desc: "Der Temperaturregler des Verdampfers fällt aus, die Heizung bleibt an. Der Begrenzer TSH-401 (60 °C) schaltet E-401 ab; XV-406 schließt, die Anlage geht auf „Halten“.",
      ok: (st) => !!st.valves.XV406,
      start: "Temperaturregler E-401 ausgefallen: Verdampfer heizt ≈ 6 K/min.",
      evapRate: 6, faulty: ["E401"],
    },
    {
      id: "syringe", name: "Spritzenpumpe stoppt nicht beim Zieldruck",
      desc: "Die SPS schaltet P-301 beim Vorspannen nicht ab. Die HP1 mit 100-mL-Zylinder schafft bis 133 bar. Ihr eigener Drucksensor PT-301 schaltet sie bei 65 bar ab.",
      ok: (st) => !!(st.pumps.P301 && st.pumps.P301.q > 0 && st.pumps.P301.mode !== "withdraw"),
      start: "Druckregelung der SPS fällt aus: Pumpe fördert weiter, Druck steigt ≈ 2,5 bar/min.",
      push: 2.5, faulty: ["P301"],
    },
    {
      id: "syringe2", name: "Spritzenpumpe: auch die Druckabschaltung PT-301 versagt",
      desc: "Doppelfehler: Weder die SPS noch die Druckabschaltung der Pumpe stoppen P-301. [v9, PS 170 bar] Die Pumpe bleibt an ihrer Schubkraftgrenze (≈ 133 bar) stehen – unter PSH-001 (140 bar). Das Sicherheitsventil PSV-301 (70 bar) im Pumpenzweig öffnet vorher und schützt den Zylinder. Die Kammer ist damit gegen die Pumpe eigensicher.",
      ok: (st) => !!(st.pumps.P301 && st.pumps.P301.q > 0 && st.pumps.P301.mode !== "withdraw"),
      start: "Druckregelung und Druckabschaltung PT-301 ausgefallen: Pumpe fördert weiter, Druck steigt ≈ 5 bar/min.",
      push: 5, faulty: ["P301"],
    },
  ];

  /** Simuliert den Fehler bis tf (min) ausgehend vom Zustand st0 (bei Fehlerbeginn). */
  function simulate(def, st0, tf) {
    const x = {
      p: st0.p, T: st0.T, gas: 0, rho: 0.86, Tevap: 30, push: def.push || 0,
      heat: !!def.heat, halten: false, sf: false, psh: false, psv: false, psvEver: false,
      burst: false, psv301: false, tsh: false, tsh401: false, stall: false, pre: false, main: false, r15: false,
      evapOn: !!def.evapRate,
    };
    const ev = [{ t: 0, lvl: "fault", text: def.start }];
    const log = (t, lvl, text) => ev.push({ t, lvl, text });
    let heatOffAt = null, burstAt = null;
    const closedLiquid = st0.regs.PCV402 === "zu" && st0.p > 4 && !anySF(st0);
    const kTP = closedLiquid ? ((st0.chamber.top.CO2 || 0) > 0.5 ? 1.8 : 8) : 0;
    const halt = (t, why) => {
      if (x.halten) return;
      x.halten = true;
      log(t, "trip", `Sicherheitsschaltgerät: „Halten“ (${why}) – Trennstellen, CO₂-Zulauf und Stickstoff zu, Pumpen aus.`);
      x.push = 0; // [v9] Halten schaltet auch P-301 stromlos
      if (def.heatOffFails) {
        log(t, "fault", "Fehler: Thermostat- und Trimmheizung schalten trotz „Halten“ nicht ab.");
      } else if (x.heat) {
        x.heat = false; heatOffAt = t;
        log(t, "info", "Thermostatheizung, Trimmheizung und Verdampfer aus.");
      }
    };
    const dt = 0.02;
    for (let t = 0; t < tf - 1e-9; t += dt) {
      const hf = x.heat ? 1 : heatOffAt !== null ? Math.exp(-(t - heatOffAt) / 1.2) : 0;
      let dT = (def.tRate || 0) * hf;
      let dp = (def.pRate || 0) * hf + x.push + kTP * dT;
      if (x.burst) {
        dp = -x.p / 0.35;
        dT = -8 * Math.exp(-(t - burstAt) / 1.5);
      }
      if (x.psv && dp > 0) dp = Math.min(dp, (149.5 - x.p) * 10);
      if (x.psv301 && dp > 0) dp = Math.min(dp, (69.8 - x.p) * 10);
            x.p = Math.max(0, x.p + dp * dt);
      x.T += dT * dt;
      if (def.gasRate) x.gas = Math.max(0, x.gas + (x.main ? -0.3 : def.gasRate) * dt);
      if (def.bubbleAt && t >= def.bubbleAt && !x.r15) x.rho = Math.max(0.6, x.rho - 0.5 * dt);
      if (x.evapOn) x.Tevap += def.evapRate * dt;
      else if (def.evapRate) x.Tevap = Math.max(30, x.Tevap - 1.5 * dt);
      const tt = t + dt;
      // --- Schutzeinrichtungen ---
      if (!x.sf && anySF(st0) && x.p > 4) {
        x.sf = true;
        x.push = 0;
        log(tt, "trip", "SF-ND (PSH-002a 5 bar / PT-003, zweikanalig): Kammerdruck > 4 bar → XV-203a/b, XV-BPa/b, XV-403a/b schließen.");
        halt(tt, "SF-ND");
        log(tt, "info", "Dosierpumpen aus. Die Niederdruckseite (PS 6–10 bar) ist abgetrennt; PSV-402 (6 bar) wird nicht gebraucht.");
      }
      if (def.id === "syringe" && !x.stall && x.p >= 65) {
        x.stall = true; x.push = 0;
        log(tt, "trip", "Druckabschaltung PT-301 der Spritzenpumpe bei 65 bar: P-301 stoppt. Der Druck steigt nicht weiter.");
        log(tt, "info", "SPS meldet „Spritzenpumpe Überdruck“. PSH-001 (140 bar) und PSV-001 (150 bar) werden nicht erreicht.");
      }
      if (def.id === "syringe2" && !x.psv301 && x.p >= 70) {
        x.psv301 = true; x.push = 0;
        log(tt, "trip", "PSV-301 (70 bar) im Pumpenzweig öffnet: Ethanol wird in den Abscheider abgeblasen, der Druck steigt nicht weiter. Der Zylinder (≤ 133 bar) ist geschützt.");
        halt(tt, "PSV-301 / Pumpe Überdruck");
      }
      if (!x.psh && x.p >= 140) {
        x.psh = true;
        log(tt, "trip", "PSH-001: Kammerdruck 140 bar erreicht. Der Gasauslass (XV-406/Gaspfad) bleibt offen – nur Heizung, Zuläufe und Pumpen werden abgeschaltet.");
        halt(tt, "PSH-001");
      }
      if (!x.burst && !x.psv && x.p >= 150) {
        if (def.psvStuck) {
          if (!x.psvEver) { x.psvEver = true; log(tt, "fault", "Fehler: PSV-001 öffnet bei 150 bar NICHT (klemmt). Der Druck steigt weiter."); }
        } else {
          x.psv = true; x.psvEver = true;
          log(tt, "trip", "PSV-001 öffnet bei 150 bar: Abblasen über die Abblaseleitung ins Freie, der Druck wird begrenzt.");
        }
      }
      if (x.psv && x.p < 140 && !x.heat && hf < 0.05) {
        x.psv = false;
        log(tt, "info", "PSV-001 schließt wieder (Rücksitzdruck ≈ 140 bar).");
      }
      if (!x.burst && x.p >= 163) {
        x.burst = true; burstAt = tt;
        log(tt, "trip", "BD-001: Berstscheibe bricht bei 163 bar. Die Kammer entspannt schlagartig über die Abblaseleitung ins Freie.");
        log(tt, "danger", "Folge: Die Filme werden durch die schlagartige Entspannung sehr wahrscheinlich zerstört. Personen und Kammer sind geschützt. Anlage gesperrt, Berstscheibe tauschen, Ursache klären.");
        if (!def.heatOffFails) x.heat = false;
      }
      if (x.burst && x.p < 0.5 && !x.burstDone) {
        x.burstDone = true;
        log(tt, "info", "Kammer drucklos. Durch die Entspannung ist die Temperatur stark gefallen.");
      }
      if (!x.tsh && x.T >= 55) {
        x.tsh = true; x.heat = false; heatOffAt = tt;
        log(tt, "trip", "TSH-001: 55 °C erreicht – fest verdrahtete Abschaltung von Thermostatheizung und Trimmheizung (wirkt auch bei Reglerfehler).");
        halt(tt, "TSH-001");
      }
      if (def.gasRate && !x.pre && x.gas >= 0.5) {
        x.pre = true;
        log(tt, "trip", "Gaswarnanlage: 0,5 Vol.-% CO₂ → Voralarm (Signalsäule, Alarmaufschaltung), Abluft auf Maximum.");
      }
      if (def.gasRate && !x.main && x.gas >= 1.0) {
        x.main = true;
        log(tt, "trip", "Gaswarnanlage: 1,0 Vol.-% CO₂ → Hauptalarm: Raumventil XV-Raum und XV-102 schließen, Raum verlassen.");
        halt(tt, "Gasalarm");
        log(tt, "info", "Leck ist abgesperrt, die Konzentration sinkt durch die Abluft.");
      }
      if (def.bubbleAt && !x.r15 && x.rho < 0.83) {
        x.r15 = true;
        log(tt, "trip", "R15: Coriolis-Dichte an FIC-101 < 0,83 g/cm³ → XV-B-ein schließt sofort, die Blase erreicht die Kammer nicht.");
        halt(tt, "R15 Blasenverriegelung");
        log(tt, "info", "Wieder anfahren erst nach Spülen des Zulaufs über den Gasabscheider GS-101 und bestandenem Dichtetest.");
      }
      if (def.evapRate && !x.tsh401 && x.Tevap >= 60) {
        x.tsh401 = true; x.evapOn = false;
        log(tt, "trip", "TSH-401: Verdampfer 60 °C → E-401 aus (fest verdrahtet), XV-406 schließt.");
        halt(tt, "TSH-401");
      }
    }
    return { x, events: ev };
  }

  /** Überträgt das Fehlerergebnis auf den Prozesszustand (vor der Strömungsberechnung). */
  function apply(def, st, res) {
    const x = res.x;
    st.p = x.p;
    const dTt = st.TM2 - st.T, dTb = st.TM1 - st.T;
    st.T = x.T; st.TM2 = x.T + dTt; st.TM1 = x.T + dTb;
    Object.assign(st.regs, def.regs || {});
    if (/^syringe/.test(def.id) && (x.stall || x.halten || x.psv301)) st.pumps.P301 = { q: 0, unit: "mL/min" };
    if (/^syringe/.test(def.id) && !x.stall && !x.halten && !x.psv301) st.pumps.P301 = Object.assign({}, st.pumps.P301, { q: Math.max(1.4, (st.pumps.P301 || {}).q || 0) });
    if (x.halten) {
      for (const id of CPD.engine.HOLD_CLOSE) st.valves[id] = false;
      for (const id of ["P201", "P202"]) if (st.pumps[id]) st.pumps[id] = Object.assign({}, st.pumps[id], { q: 0 });
      if (st.pumps.P301) st.pumps.P301 = Object.assign({}, st.pumps.P301, { q: 0 });
      st.co2q = 0;
    }
    if (x.sf) for (const id of CPD.engine.SF_ND) st.valves[id] = false;
    if (x.r15) st.valves.XVBIN = false;
    if (x.tsh401) st.valves.XV406 = false;
    if (x.main) { st.valves.XVRAUM = false; st.valves.XV102 = false; }
    const heating = x.heat || (def.heatOffFails && def.heat);
    if (def.heat || def.tRate) st.temper.mode = heating ? "heizen" : "aus";
    if (x.halten && !heating) st.temper.mode = "aus";
    st.relief = [];
    if (x.psv) st.relief.push("PSV001");
    if (x.burst && x.p > 0.3) st.relief.push("BD001");
    st.burst = x.burst;
    st.faulty = def.faulty || [];
    st.fault = { def, events: res.events, x, halted: x.halten };
    if (x.burst) st.flags = Object.assign({}, st.flags, { films: "vermutlich zerstört (schlagartige Entspannung)" });
  }

  CPD.faults = { FAULTS, simulate, apply };
})(typeof window !== "undefined" ? window : globalThis);
