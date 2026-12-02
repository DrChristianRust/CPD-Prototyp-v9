/*
 * Medien: Zusammensetzung, Farben, Bezeichnungen und CO2-Phasenlage.
 * Eine Zusammensetzung ist ein Objekt {Komponente: Anteil}, Summe = 1.
 */
(function (root) {
  "use strict";
  const CPD = (root.CPD = root.CPD || {});

  const COMPONENTS = {
    H2O: { name: "Wasser", color: [79, 195, 247] },
    DMSO: { name: "DMSO", color: [142, 68, 173] },
    EtOH: { name: "Ethanol", color: [245, 166, 35] },
    CO2: { name: "CO₂", color: [46, 160, 67] },
    N2: { name: "Stickstoff", color: [0, 150, 136] },
    AIR: { name: "Luft", color: [244, 246, 248] },
    GLY: { name: "Wasser/Glykol", color: [229, 57, 53] },
  };

  /** Reine Medien und häufige Gemische als Vorlagen. */
  const M = {
    air: { AIR: 1 },
    water: { H2O: 1 },
    dmso: { DMSO: 1 },
    etoh: { EtOH: 1 },
    co2: { CO2: 1 },
    n2: { N2: 1 },
    start: { H2O: 0.5, DMSO: 0.5 },
    glycol: { GLY: 1 },
  };

  function normalize(c) {
    const out = {};
    let sum = 0;
    for (const k in c) if (c[k] > 1e-9) sum += c[k];
    if (sum <= 0) return {};
    for (const k in c) if (c[k] > 1e-9) out[k] = c[k] / sum;
    return out;
  }

  /** Gewichtete Mischung: parts = [[comp, gewicht], ...] */
  function mix(parts) {
    const acc = {};
    for (const [c, w] of parts) {
      if (!c || !(w > 0)) continue;
      for (const k in c) acc[k] = (acc[k] || 0) + c[k] * w;
    }
    return normalize(acc);
  }

  /** Lineare Überblendung a → b, s in [0, 1]. */
  function blend(a, b, s) {
    s = Math.max(0, Math.min(1, s));
    return mix([[a, 1 - s], [b, s]]);
  }

  function isEmpty(c) {
    return !c || Object.keys(c).length === 0;
  }

  function color(c, alpha) {
    if (isEmpty(c)) return "rgba(0,0,0,0)";
    let r = 0, g = 0, b = 0;
    for (const k in c) {
      const col = COMPONENTS[k].color;
      r += col[0] * c[k];
      g += col[1] * c[k];
      b += col[2] * c[k];
    }
    const a = alpha === undefined ? 1 : alpha;
    return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`;
  }

  /** Deckende Pastellfarbe (Mischung mit Weiß), f = Anteil Weiß. */
  function pastel(c, f) {
    const m = color(c, 1).match(/\d+/g).map(Number);
    const w = (v) => Math.round(v + (255 - v) * f);
    return `rgb(${w(m[0])},${w(m[1])},${w(m[2])})`;
  }

  /** Sättigungsdruck CO2 in bar (Stützstellen, linear interpoliert). */
  const PSAT = [
    [-10, 26.5], [0, 34.9], [5, 39.7], [10, 45.0], [12, 47.2], [15, 50.9],
    [20, 57.3], [25, 64.3], [28, 68.9], [31.0, 73.8],
  ];
  function psatCO2(T) {
    if (T <= PSAT[0][0]) return PSAT[0][1];
    for (let i = 1; i < PSAT.length; i++) {
      const [t1, p1] = PSAT[i];
      const [t0, p0] = PSAT[i - 1];
      if (T <= t1) return p0 + ((p1 - p0) * (T - t0)) / (t1 - t0);
    }
    return null; // oberhalb des kritischen Punkts
  }

  /** Phase von CO2 bei p (bar Überdruck ≈ absolut für die Anzeige) und T (°C). */
  function co2Phase(p, T) {
    if (T >= 31.0 && p >= 73.8) return "überkritisch";
    const ps = psatCO2(T);
    if (ps !== null && p >= ps) return "flüssig";
    return "gasförmig";
  }

  function pct(x) {
    const v = Math.round(x * 100);
    return `${v} %`;
  }

  /** Klartext-Bezeichnung, z. B. "DMSO 70 % · Wasser 30 %". */
  function label(c, p, T) {
    if (isEmpty(c)) return "leer";
    const keys = Object.keys(c).sort((a, b) => c[b] - c[a]);
    const name = (k) => {
      if (k === "CO2" && p !== undefined && T !== undefined) return `CO₂ (${co2Phase(p, T)})`;
      return COMPONENTS[k].name;
    };
    if (keys.length === 1) return name(keys[0]);
    return keys
      .filter((k) => c[k] >= 0.005)
      .map((k) => `${name(k)} ${pct(c[k])}`)
      .join(" · ");
  }

  CPD.media = { COMPONENTS, M, normalize, mix, blend, color, pastel, label, psatCO2, co2Phase, isEmpty };
})(typeof window !== "undefined" ? window : globalThis);
