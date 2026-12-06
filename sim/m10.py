"""M10: Wärmebedarf beim isothermen Entspannen (S8), 1D quer zur Schmalseite.
Stahlwand 45 mm (außen Thermostat auf T_set) + CO2-Schicht bis zur Spaltmitte (98 mm, Symmetrie).
CO2 ruhend: rho*cp*dT/dt = alphaP*T*dp/dt + d/dx(k_eff dT/dx), k_eff = Nu_f * k (Nu_f = 1: nur Leitung, ungünstigster Fall).
Stoffwerte aus CoolProp-Tabelle (p 5–130 bar, T 20–46 °C)."""
import numpy as np, json, os
from scipy.interpolate import RegularGridInterpolator
from scipy.linalg import solve_banded

G = json.load(open(os.environ["CS_WORKDIR"] + "/.cache/co2_pT.json"))
P = np.array(G["p"]); TT = np.array(G["T"])
def _I(k):
    a = np.array(G[k]).reshape(len(TT), len(P))
    return RegularGridInterpolator((TT, P), a, bounds_error=False, fill_value=None)
RHO, CPI, KI, AT = _I("rho"), _I("cp"), _I("k"), _I("aT")

def schedule(r_out=1.0, r_win=0.5, p0=125.0, r_low=None):
    r_low = r_out if r_low is None else r_low
    """Druck über der Zeit: außerhalb 110–70 bar r_out, im Fenster r_win (bar/min)."""
    seg = [(p0, 110, r_out), (110, 70, r_win), (70, 40, r_low), (40, 5, r_out)]
    ts, ps, t = [0.0], [p0], 0.0
    for a, b, r in seg:
        t += (a - b) / r * 60; ts.append(t); ps.append(b)
    return np.array(ts), np.array(ps)

def run(r_out=1.0, r_win=0.5, r_low=None, Nu=1.0, Tset=42.5, T0=42.0, Lw=0.045, Lf=0.098, nw=15, nf=60, dt=1.0):
    ts, ps = schedule(r_out, r_win, r_low=r_low)
    xw = np.linspace(0, Lw, nw + 1); xf = np.linspace(Lw, Lw + Lf, nf + 1)[1:]
    x = np.concatenate([xw, xf]); n = len(x); dx = np.diff(x)
    isf = np.zeros(n, bool); isf[nw + 1:] = True
    T = np.full(n, T0); T[0] = Tset
    ks, rcs = 15.0, 7900 * 500.0   # 1.4404
    t, out = 0.0, []
    tsat = json.load(open(os.environ["CS_WORKDIR"] + "/.cache/phase_data.json"))["sat"]
    Ts_T = np.array([r[0] for r in tsat]); Ts_p = np.array([r[1] for r in tsat])
    while t < ts[-1]:
        p = np.interp(t, ts, ps); dpdt = (np.interp(t + dt, ts, ps) - p) / dt * 1e5   # Pa/s
        pts = np.column_stack([np.clip(T[isf], -40, 46), np.full(isf.sum(), max(p, 1))])
        rho, cp, k, aT = RHO(pts), CPI(pts), KI(pts) * Nu, AT(pts)
        kk = np.full(n, ks); kk[isf] = k
        C = np.full(n, rcs); C[isf] = rho * cp
        src = np.zeros(n); src[isf] = aT * dpdt      # W/m3 (dp<0 -> Kühlung)
        # implizit: C*(Tn-T)/dt = d/dx(k dTn/dx) + src
        kf = 2 * kk[:-1] * kk[1:] / (kk[:-1] + kk[1:])
        cv = np.zeros(n); cv[1:-1] = (dx[:-1] + dx[1:]) / 2; cv[-1] = dx[-1] / 2; cv[0] = dx[0] / 2
        ab = np.zeros((3, n)); rhs = C * cv / dt * T + src * cv
        ab[1] = C * cv / dt
        a = kf / dx
        ab[1, :-1] += a; ab[1, 1:] += a
        ab[0, 1:] = -a; ab[2, :-1] = -a
        ab[1, 0] = 1; ab[0, 1] = 0; rhs[0] = Tset    # Thermostat außen
        T = solve_banded((1, 1), ab, rhs)
        t += dt
        if int(t) % 30 == 0:
            Tc = T[-1]; Tmin = T[isf].min()
            tsatp = np.interp(p, Ts_p, Ts_T) if p < 73.77 else None
            out.append([t, p, Tc, Tmin, T[nw], tsatp if tsatp is not None else np.nan])
    return np.array(out)
