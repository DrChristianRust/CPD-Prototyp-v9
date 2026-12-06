/*
 * SVG-Darstellung: baut die Anlagen- und Temperierzeichnung einmal auf und
 * aktualisiert danach nur Farben, Zustände und Texte.
 */
(function (root) {
  "use strict";
  const CPD = (root.CPD = root.CPD || {});
  const md = CPD.media;
  const NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, s, cls, anchor) {
    const t = el("text", { x, y, class: cls || "lbl", "text-anchor": anchor || "middle" }, parent);
    t.textContent = s;
    return t;
  }

  function pipePoints(nodes, p) {
    const a = nodes[p.from], b = nodes[p.to];
    const pts = [[a.x, a.y], ...p.pts, [b.x, b.y]];
    return pts.map((q) => q.join(",")).join(" ");
  }

  // ---------------- Symbole ----------------
  function bowtie(g, w, h) {
    el("path", { d: `M${-w / 2},${-h / 2} L${w / 2},${h / 2} L${w / 2},${-h / 2} L${-w / 2},${h / 2} Z`, class: "body" }, g);
  }
  function drawNode(layer, n, opts) {
    const g = el("g", { class: `node t-${n.type}`, transform: `translate(${n.x},${n.y})`, "data-id": n.id }, layer);
    const w = n.w || 0, h = n.h || 0;
    switch (n.type) {
      case "tank":
        el("rect", { x: -w / 2, y: -h / 2, width: w, height: h, rx: 6, class: "body" + (n.dashed ? " dashed" : "") }, g);
        el("rect", { x: -w / 2 + 3, y: -h / 2 + 10, width: w - 6, height: h - 13, rx: 4, class: "fill" }, g);
        txt(g, 0, n.role === "sink" ? -h / 2 - 5 : h / 2 + 12, n.short, "lbl strong");
        break;
      case "source":
      case "sink":
        el("rect", { x: -w / 2, y: -h / 2, width: w, height: h, rx: 4, class: "body" }, g);
        txt(g, 0, 4, n.short, "lbl strong");
        break;
      case "valve":
      case "hvalve":
        bowtie(g, 20, 13);
        if (n.type === "hvalve") el("path", { d: "M0,0 L0,-11 M-5,-11 L5,-11", class: "stem" }, g);
        else el("path", { d: "M0,0 L0,-9 M-6,-9 L6,-9 L6,-14 L-6,-14 Z", class: "stem act" }, g);
        if (n.sf) el("rect", { x: -13, y: -17, width: 26, height: 26, rx: 3, class: "sfbox" }, g);
        break;
      case "cv":
        el("path", { d: "M-7,-6 L5,0 L-7,6 Z M6,-7 L6,7", class: "body" }, g);
        break;
      case "psv":
        el("path", { d: "M-8,6 L8,6 L0,-6 Z M0,-6 L0,-13 M-4,-10 L4,-14 M-4,-14 L4,-18", class: "body psv" }, g);
        el("path", { d: "M-9,-9 L9,9 M9,-9 L-9,9", class: "burstx" }, g);
        break;
      case "reg":
        bowtie(g, 22, 14);
        el("path", { d: "M-8,-8 Q0,-18 8,-8 Z M0,0 L0,-8", class: "stem" }, g);
        break;
      case "pump":
        el("circle", { r: 14, class: "body" }, g);
        el("path", { d: "M-6,-8 L9,0 L-6,8 Z", class: "rotor" }, g);
        break;
      case "syringe":
        el("rect", { x: -30, y: -10, width: 56, height: 20, rx: 3, class: "body" }, g);
        el("rect", { x: -28, y: -7, width: 52, height: 14, class: "fill" }, g);
        el("rect", { x: -40, y: -3, width: 12, height: 6, class: "plunger" }, g);
        break;
      case "hx":
        el("rect", { x: -16, y: -10, width: 32, height: 20, rx: 3, class: "body" }, g);
        el("path", { d: "M-12,4 L-6,-4 L0,4 L6,-4 L12,4", class: "zig" }, g);
        break;
      case "filter":
        el("path", { d: "M0,-11 L11,0 L0,11 L-11,0 Z M-8,0 L8,0", class: "body" }, g);
        break;
      case "mixer":
        el("rect", { x: -18, y: -9, width: 36, height: 18, rx: 3, class: "body" }, g);
        el("path", { d: "M-14,-6 L-6,6 M-6,-6 L2,6 M2,-6 L10,6", class: "zig" }, g);
        break;
      case "instr":
        el("circle", { r: n.big ? 18 : 11, class: "body" }, g);
        break;
      case "block":
      case "manifold":
        el("rect", { x: -(w || 30) / 2, y: -(h || 20) / 2, width: w || 30, height: h || 20, rx: 3, class: "body" }, g);
        if (n.type === "block" && (w || 30) > 60) txt(g, 0, 4, n.tag, "lbl strong");
        break;
      case "sep":
        el("rect", { x: -w / 2, y: -h / 2, width: w, height: h, rx: 10, class: "body" }, g);
        el("rect", { x: -w / 2 + 3, y: h / 2 - 3, width: w - 6, height: 0, class: "level" }, g);
        break;
      case "marker":
        el("path", { d: "M-34,-9 L26,-9 L36,0 L26,9 L-34,9 Z", class: "body marker" }, g);
        txt(g, 0, 3, n.short, "lbl small");
        break;
      case "port":
        el("rect", { x: -7, y: -5, width: 14, height: 10, class: "body port" }, g);
        break;
      case "thermostat":
        el("rect", { x: -w / 2, y: -h / 2, width: w, height: h, rx: 8, class: "body" }, g);
        txt(g, 0, -h / 2 + 18, "Umwälzthermostat T-01", "lbl strong");
        txt(g, 0, -2, "", "lbl big th-set");
        txt(g, 0, 20, "", "lbl th-mode");
        break;
      case "plate":
        el("rect", { x: -w / 2, y: -h / 2, width: w, height: h, rx: 2, class: "body plate" }, g);
        txt(g, 0, 4, n.short, "lbl small");
        break;
      case "junction":
        el("circle", { r: 2.2, class: "junc" }, g);
        break;
      default:
        break;
    }
    // Beschriftung
    const lp = n.lp || "b";
    if (lp !== "none" && ["valve", "hvalve", "cv", "psv", "reg", "pump", "syringe", "hx", "filter", "mixer", "instr", "block", "sep"].includes(n.type) && n.tag) {
      const off = { b: [0, 24], t: [0, -20], l: [-16, 4], r: [16, 4] }[lp];
      const anchor = lp === "l" ? "end" : lp === "r" ? "start" : "middle";
      const big = n.type === "sep" || n.type === "block" ? (n.h || 20) / 2 : n.type === "instr" && n.big ? 10 : 0;
      const dy = lp === "b" ? big + (n.sf ? 4 : 0) : lp === "t" ? -big - (n.type === "valve" ? 4 : 0) - (n.sf ? 9 : 0) - (n.type === "psv" ? 8 : 0) : 0;
      const dx = lp === "l" ? -(n.w || 0) / 2 : lp === "r" ? (n.w || 0) / 2 : 0;
      txt(g, off[0] + dx, off[1] + dy, n.tag, "lbl strong", anchor);
      if (n.short) txt(g, off[0] + dx, off[1] + dy + 11, n.short, "lbl small", anchor);
    }
    if (opts && opts.onHover) {
      g.addEventListener("mouseenter", (ev) => opts.onHover(n, ev));
      g.addEventListener("mouseleave", () => opts.onHover(null));
    }
    if (opts && opts.onClick) g.addEventListener("click", () => opts.onClick(n));
    return g;
  }

  // ---------------- Aufbau ----------------
  // ---------------- Messstellen ----------------
  function drawSensors(svg, list, opts) {
    const g = el("g", { class: "sensors" }, svg);
    const els = {};
    for (const sn of list) {
      if (sn.tap) el("line", { x1: sn.x, y1: sn.y, x2: sn.tap[0], y2: sn.tap[1], class: "sig" }, g);
      const sg = el("g", { class: "sensor", transform: `translate(${sn.x},${sn.y})`, "data-id": sn.id }, g);
      // Messstellenkreis nach DIN EN ISO 10628: oben Kennbuchstaben, unten Zählnummer
      el("circle", { r: 12, class: "bubble" }, sg);
      el("line", { x1: -12, y1: 0, x2: 12, y2: 0, class: "bline" }, sg);
      txt(sg, 0, -2.5, sn.code, "scode");
      txt(sg, 0, 8, sn.tag.slice(sn.tag.indexOf("-") + 1), "snum");
      if (opts && opts.onHover) {
        sg.addEventListener("mouseenter", (ev) => opts.onHover(sn, ev));
        sg.addEventListener("mouseleave", () => opts.onHover(null));
      }
      els[sn.id] = sg;
    }
    return els;
  }

  function buildPlant(svg, opts) {
    const P = CPD.plant;
    const nodes = Object.fromEntries(P.nodes.map((n) => [n.id, n]));
    svg.setAttribute("viewBox", `0 0 ${P.width} ${P.height}`);
    svg.innerHTML = "";
    const defs = el("defs", {}, svg);
    const grad = el("linearGradient", { id: "kamgrad", x1: 0, y1: 1, x2: 0, y2: 0 }, defs);
    el("stop", { offset: "0", id: "kg0" }, grad); el("stop", { offset: "0.5", id: "kg1" }, grad);
    el("stop", { offset: "0.5", id: "kg2" }, grad); el("stop", { offset: "1", id: "kg3" }, grad);
    // Zonen
    const zones = el("g", { class: "zones" }, svg);
    el("rect", { x: 10, y: 8, width: 470, height: 610, class: "zone nd" }, zones);
    txt(zones, 112, 600, "Niederdruck · Lösemittel", "zone-lbl", "start");
    el("rect", { x: 1150, y: 20, width: 290, height: 250, class: "zone nd" }, zones);
    txt(zones, 1432, 262, "Niederdruck · Flüssigpfad", "zone-lbl", "end");
    el("rect", { x: 1370, y: 420, width: 220, height: 360, class: "zone nd" }, zones);
    txt(zones, 1380, 772, "Niederdruck · Gaspfad", "zone-lbl", "start");
    el("line", { x1: 385, y1: 452, x2: 385, y2: 488, class: "border" }, zones);
    el("line", { x1: 385, y1: 527, x2: 385, y2: 563, class: "border" }, zones);
    el("line", { x1: 1240, y1: 290, x2: 1300, y2: 290, class: "border" }, zones);
    el("line", { x1: 1305, y1: 610, x2: 1305, y2: 670, class: "border" }, zones);
    txt(zones, 600, 812, "rote Doppellinie = Grenze Hochdruck / Niederdruck · Kästen = Niederdruckbereiche", "zone-lbl", "start");

    for (const [x, y, t] of P.labels || []) txt(zones, x, y, t, "lbl small", "middle");
    const pipesG = el("g", { class: "pipes" }, svg);
    const pipeEls = P.pipes.map((p, i) => {
      if (p.hidden) return null;
      const pts = pipePoints(nodes, p);
      const g = el("g", { class: "pipe" + (p.stub ? " stub" : "") + (p.ch ? " ch" + p.ch : "") }, pipesG);
      el("polyline", { points: pts, class: "casing" }, g);
      const m = el("polyline", { points: pts, class: "medium" }, g);
      const f = el("polyline", { points: pts, class: "flowline" }, g);
      if (opts && opts.onHoverPipe) {
        g.addEventListener("mouseenter", (ev) => opts.onHoverPipe(i, ev));
        g.addEventListener("mouseleave", () => opts.onHoverPipe(null));
      }
      return { g, m, f };
    });

    // Kammer
    const k = nodes.KAM;
    const kg = el("g", { class: "chamber", "data-id": "KAM" }, svg);
    el("rect", { x: k.x - k.w / 2 - 8, y: k.y - k.h / 2 - 8, width: k.w + 16, height: k.h + 16, rx: 6, class: "kam-wall" }, kg);
    el("rect", { x: k.x - k.w / 2, y: k.y - k.h / 2, width: k.w, height: k.h, class: "kam-fill", fill: "url(#kamgrad)" }, kg);
    for (let i = 0; i < 6; i++) {
      const x = k.x - k.w / 2 + 30 + i * 28;
      el("line", { x1: x, y1: k.y - k.h / 2 + 40, x2: x, y2: k.y + k.h / 2 - 60, class: "film" }, kg);
    }
    el("line", { x1: k.x - k.w / 2, y1: k.y + k.h / 2 - 40, x2: k.x + k.w / 2, y2: k.y + k.h / 2 - 40, class: "sinter" }, kg);
    txt(kg, k.x, k.y + k.h / 2 - 46, "Sinterplatte", "lbl small dim");
    const kp = txt(kg, k.x, k.y - 40, "", "kam-p");
    const kt = txt(kg, k.x, k.y - 18, "", "kam-t");
    const km = txt(kg, k.x, k.y + 20, "", "kam-m");
    const km2 = txt(kg, k.x, k.y + 36, "", "kam-m");
    const kf = txt(kg, k.x, k.y + k.h / 2 - 18, "", "lbl small");
    txt(kg, k.x, k.y - k.h / 2 + 30, "Druckkammer D-01 · 4 Filme", "lbl strong");
    if (opts && opts.onHover) {
      kg.addEventListener("mouseenter", (ev) => opts.onHover(k, ev));
      kg.addEventListener("mouseleave", () => opts.onHover(null));
    }

    const nodesG = el("g", { class: "nodes" }, svg);
    const nodeEls = {};
    for (const n of P.nodes) {
      if (n.type === "chamber") continue;
      nodeEls[n.id] = drawNode(nodesG, n, opts);
    }
    const sensorEls = CPD.sensors ? drawSensors(svg, CPD.sensors.plant, opts) : {};
    return { pipeEls, nodeEls, sensorEls, kam: { kp, kt, km, km2, kf }, nodes };
  }

  function buildTemper(svg, opts) {
    const P = CPD.plant;
    const nodes = Object.fromEntries(P.tnodes.map((n) => [n.id, n]));
    svg.setAttribute("viewBox", "0 0 1600 350");
    svg.innerHTML = "";
    const pipesG = el("g", { class: "pipes" }, svg);
    const pipeEls = P.tpipes.map((p) => {
      const pts = pipePoints(nodes, p);
      const g = el("g", { class: "pipe" }, pipesG);
      el("polyline", { points: pts, class: "casing" }, g);
      const m = el("polyline", { points: pts, class: "medium" }, g);
      const f = el("polyline", { points: pts, class: "flowline" }, g);
      return { g, m, f };
    });
    const nodesG = el("g", { class: "nodes" }, svg);
    const nodeEls = {};
    for (const n of P.tnodes) {
      if (n.type === "manifold") {
        const g = el("g", { class: "node t-manifold", "data-id": n.id }, nodesG);
        el("rect", { x: 240, y: n.y - 6, width: 1240, height: 12, rx: 3, class: "body" }, g);
        txt(g, 250, n.y - 10, n.short, "lbl strong", "start");
        nodeEls[n.id] = g;
        continue;
      }
      nodeEls[n.id] = drawNode(nodesG, n, opts);
    }
    const info = txt(svg, 560, 347, "", "lbl", "start");
    txt(svg, 640, 30, "Kreis A · Schmalseiten, Deckel, Boden", "lbl strong", "start");
    txt(svg, 1120, 30, "Kreis B · Breitseiten (Mischventil)", "lbl strong", "start");
    const aInfo = txt(svg, 640, 46, "", "lbl", "start");
    const bInfo = txt(svg, 1120, 46, "", "lbl", "start");
    const sensorEls = CPD.sensors ? drawSensors(svg, CPD.sensors.temper, opts) : {};
    return { pipeEls, nodeEls, sensorEls, info, aInfo, bInfo, nodes };
  }

  // ---------------- Aktualisierung ----------------
  function setPipe(pe, rec, mem, colorFn) {
    if (!pe) return;
    if (rec) {
      pe.m.setAttribute("stroke", colorFn(rec.comp, 1));
      pe.m.classList.remove("memory");
      pe.f.classList.toggle("on", !!rec.flowing);
      pe.f.classList.toggle("rev", !!rec.rev);
    } else if (mem) {
      pe.m.setAttribute("stroke", colorFn(mem, 0.35));
      pe.m.classList.add("memory");
      pe.f.classList.remove("on");
    } else {
      pe.m.setAttribute("stroke", "transparent");
      pe.f.classList.remove("on");
    }
  }

  function updatePlant(view, st, memory) {
    const P = CPD.plant;
    const relief = new Set(st.relief || []);
    P.pipes.forEach((p, i) => {
      const pe = view.pipeEls[i];
      if (p.stub && pe) {
        const on = relief.has(p.to) || relief.has(p.from);
        pe.g.classList.toggle("relief", on);
        if (on) {
          pe.m.setAttribute("stroke", md.color(st.chamber.top, 1));
          pe.f.classList.add("on");
        } else pe.f.classList.remove("on");
        return;
      }
      setPipe(pe, st.flow.pipes[i], memory && memory[i], md.color);
    });
    const faulty = new Set(st.faulty || []);
    for (const n of P.nodes) {
      const g = view.nodeEls[n.id];
      if (!g) continue;
      g.classList.toggle("faulty", faulty.has(n.id));
      if (n.type === "psv") {
        g.classList.toggle("lift", relief.has(n.id));
        g.classList.toggle("burst", n.id === "BD001" && !!st.burst);
      }
      if (n.type === "valve" || n.type === "hvalve") {
        g.classList.toggle("open", !!st.valves[n.id]);
        g.classList.toggle("forced", !!(st.forced && st.forced[n.id] !== undefined));
      }
      if (n.type === "reg") {
        const s = st.regs[n.id] || (n.fixed ? "regelt" : "zu");
        g.classList.toggle("open", s !== "zu");
        g.classList.toggle("ctl", s === "regelt");
      }
      if (n.type === "pump" || n.type === "syringe") {
        const p = st.pumps[n.id];
        g.classList.toggle("run", !!(p && p.q > 0));
        g.classList.toggle("withdraw", !!(p && p.mode === "withdraw" && p.q > 0));
      }
      if (n.type === "syringe") {
        const fill = st.syringe === undefined ? 0.6 : st.syringe;
        const f = g.querySelector(".fill");
        f.setAttribute("width", 52 * fill);
        f.setAttribute("x", -28 + 52 * (1 - fill));
        f.setAttribute("fill", md.color(md.M.etoh, 0.85));
        g.querySelector(".plunger").setAttribute("x", -40 + 52 * (1 - fill));
      }
      if (n.type === "tank") {
        const f = g.querySelector(".fill");
        if (n.role === "source") f.setAttribute("fill", md.color(md.M[n.medium], 0.8));
        else {
          const inc = P.pipes.findIndex((pp) => pp.to === n.id && !pp.hidden && st.flow.pipes[P.pipes.indexOf(pp)]);
          const rec = inc >= 0 ? st.flow.pipes[inc] : null;
          f.setAttribute("fill", rec ? md.color(rec.comp, 0.7) : "#eef1f4");
        }
      }
      if (n.type === "source") g.querySelector(".body").style.fill = md.pastel(md.M[n.medium], 0.6);
      if (n.type === "sep") {
        const lv = st.s401 || 0;
        const lvEl = g.querySelector(".level");
        lvEl.setAttribute("height", (n.h - 6) * lv);
        lvEl.setAttribute("y", n.h / 2 - 3 - (n.h - 6) * lv);
        lvEl.setAttribute("fill", md.color(md.M.etoh, 0.7));
      }
    }
    // Kammer
    const k = view.nodes.KAM;
    const c = st.chamber;
    const f = Math.max(0, Math.min(1, c.front));
    const set = (id, off, comp) => {
      const s = document.getElementById(id);
      s.setAttribute("offset", off);
      s.setAttribute("stop-color", md.color(comp, 1));
    };
    set("kg0", 0, c.bottom); set("kg1", f, c.bottom); set("kg2", f, c.top); set("kg3", 1, c.top);
    view.kam.kp.textContent = `${st.p.toFixed(st.p < 10 ? 1 : 0)} bar`;
    view.kam.kt.textContent = `oben ${st.TM2.toFixed(1)} °C · unten ${st.TM1.toFixed(1)} °C`;
    const lab = (comp) => md.label(comp, st.p, st.T);
    if (JSON.stringify(c.top) === JSON.stringify(c.bottom)) {
      view.kam.km.textContent = lab(c.top);
      view.kam.km2.textContent = "";
    } else {
      view.kam.km.textContent = `oben: ${lab(c.top)}`;
      view.kam.km2.textContent = `unten: ${lab(c.bottom)}`;
    }
    view.kam.kf.textContent = `Filme: ${st.flags.films}${st.flags.pva ? " · PVA-Schicht vorhanden" : ""}`;
  }

  function tempColor(mode, alpha) {
    const c = mode === "heizen" ? [211, 47, 47] : mode === "kühlen" ? [30, 136, 229] : mode === "aus" ? [120, 130, 140] : [239, 108, 0];
    return `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
  }

  function updateTemper(view, st) {
    const P = CPD.plant;
    const t = st.temper;
    P.tpipes.forEach((p, i) => {
      let rec = st.tflow.pipes[i];
      const pe = view.pipeEls[i];
      if (p.mixIn && t.tv5 > 0 && t.on) rec = { flowing: true };
      if (rec) {
        const ret = p.from === "t_RS" || p.to === "t_RS" || p.to === "t_TH" || p.mixIn;
        pe.m.setAttribute("stroke", tempColor(t.mode, ret ? 0.45 : 0.95));
        pe.f.classList.toggle("on", !!rec.flowing);
        pe.f.classList.toggle("rev", !!rec.rev);
      } else {
        pe.m.setAttribute("stroke", "transparent");
        pe.f.classList.remove("on");
      }
    });
    for (const n of P.tnodes) {
      const g = view.nodeEls[n.id];
      if (!g) continue;
      if (n.type === "valve" || n.type === "hvalve") g.classList.toggle("open", !!st.tflow.valves[n.id]);
      if (n.type === "reg") g.classList.toggle("open", true);
      if (n.type === "plate") {
        const T = n.id === "t_PBR" ? st.T - 0.3 * (t.tv5 > 0 ? 1 : 0) : st.T;
        const x = Math.max(0, Math.min(1, (T - 10) / 40));
        g.querySelector(".body").style.fill = `hsl(${Math.round(215 - 215 * x)}, 75%, ${Math.round(80 - 8 * Math.abs(x - 0.5))}%)`;
      }
      g.classList.toggle("faulty", (st.faulty || []).includes(n.id));
      if (n.type === "thermostat") {
        g.querySelector(".th-set").textContent = t.set !== undefined ? `Soll ${t.set.toFixed(1)} °C` : "aus";
        g.querySelector(".th-mode").textContent = { heizen: "heizt", kühlen: "kühlt", halten: "hält", aus: "Heizung aus" }[t.mode] || t.mode;
        g.querySelector(".body").style.fill = { heizen: "#ffebee", kühlen: "#e3f2fd" }[t.mode] || "#fff3e0";
      }
    }
    const dirTxt = (d, circ) => (circ === "A"
      ? d === "oben" ? "XV-T41 + XV-T44 offen → Vorlauf zuerst in den Deckel („von oben“)" : "XV-T42 + XV-T43 offen → Vorlauf zuerst in den Boden („von unten“)"
      : d === "oben" ? "XV-T45 + XV-T48 offen → oben ein, unten aus" : "XV-T46 + XV-T47 offen → unten ein, oben aus");
    view.aInfo.textContent = dirTxt(t.A, "A");
    view.bInfo.textContent = `${dirTxt(t.B, "B")} · Mischventil TV-T05: ${Math.round(t.tv5 * 100)} % Rücklauf beigemischt`;
    view.info.textContent = `Abzweig HX-101 (XV-T52): ${t.x52 ? "offen" : "zu (S7)"} · Plattenfarbe = Kammertemperatur`;
  }

  CPD.render = { buildPlant, buildTemper, updatePlant, updateTemper, tempColor };
})(typeof window !== "undefined" ? window : globalThis);
