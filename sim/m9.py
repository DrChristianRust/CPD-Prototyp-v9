"""M9: Auftriebskonvektion in einem Filmspalt beim Aufheizen (S7), 2D tiefengemittelt.
Wirbelstärke-Stromfunktion, Hele-Shaw-Reibung 12*nu/w^2 plus Trägheit, Boussinesq mit realer rho(T) bei festem Druck.
Wände: Schmalseiten (x=0, x=Lx) und Boden auf T_w(t); Deckel auf T_w(t) - dTlid. Filme (Spaltwände) adiabat."""
import numpy as np, json, os, time, sys
import scipy.sparse as sp, scipy.sparse.linalg as spla

D = json.load(open(os.environ["CS_WORKDIR"] + "/.cache/co2_T.json"))
g = 9.81


def props(p):
    r = np.array(D[str(p)])
    T = r[:, 0]
    return [(lambda x, c=c: np.interp(x, T, r[:, c])) for c in (1, 2, 3, 4)]


def run(p=125, w=8e-3, dTlid=0.0, T0=25.0, T1=42.0, rate=0.3 / 60, hold=600, h=2e-3,
        Lx=0.196, Ly=0.295, log=None, tmax=None):
    rho, mu, kk, cp = props(p)
    nx, ny = int(round(Lx / h)) + 1, int(round(Ly / h)) + 1
    h = Lx / (nx - 1)
    Ni, Nj = nx - 2, ny - 2
    Dx = sp.diags([1.0, -2.0, 1.0], [-1, 0, 1], shape=(Ni, Ni)) / h**2
    Dy = sp.diags([1.0, -2.0, 1.0], [-1, 0, 1], shape=(Nj, Nj)) / h**2
    L = (sp.kron(sp.identity(Nj), Dx) + sp.kron(Dy, sp.identity(Ni))).tocsc()
    solve = spla.factorized(L)
    T = np.full((ny, nx), T0); om = np.zeros((ny, nx)); psi = np.zeros((ny, nx))
    tend = (T1 - T0) / rate + hold if tmax is None else tmax
    t, nextrec, hist, nstep = 0.0, 0.0, [], 0
    tw0 = time.time()
    while t < tend:
        Tw = min(T0 + rate * t, T1)
        T[:, 0] = Tw; T[:, -1] = Tw; T[0, :] = Tw; T[-1, :] = Tw - dTlid
        u = np.zeros_like(psi); v = np.zeros_like(psi)
        u[1:-1, 1:-1] = (psi[2:, 1:-1] - psi[:-2, 1:-1]) / (2 * h)
        v[1:-1, 1:-1] = -(psi[1:-1, 2:] - psi[1:-1, :-2]) / (2 * h)
        om[:, 0] = -2 * psi[:, 1] / h**2; om[:, -1] = -2 * psi[:, -2] / h**2
        om[0, :] = -2 * psi[1, :] / h**2; om[-1, :] = -2 * psi[-2, :] / h**2
        R = rho(T); M = mu(T); nu = M / R; kap = kk(T) / (R * cp(T))
        umax = max(np.abs(u).max(), np.abs(v).max(), 1e-9)
        dt = min(0.4 * h / umax, 0.2 * h * h / nu.max(), 0.2 * h * h / kap.max(), 2.0, tend - t + 1e-9)
        rho0 = R[1:-1, 1:-1].mean()
        c = (slice(1, -1), slice(1, -1))
        uu, vv = u[c], v[c]

        def lap(f):
            return (f[1:-1, 2:] + f[1:-1, :-2] + f[2:, 1:-1] + f[:-2, 1:-1] - 4 * f[c]) / h**2

        def adv(f):
            fxm = (f[c] - f[1:-1, :-2]) / h; fxp = (f[1:-1, 2:] - f[c]) / h
            fym = (f[c] - f[:-2, 1:-1]) / h; fyp = (f[2:, 1:-1] - f[c]) / h
            return np.where(uu > 0, uu * fxm, uu * fxp) + np.where(vv > 0, vv * fym, vv * fyp)

        drdx = (R[1:-1, 2:] - R[1:-1, :-2]) / (2 * h)
        nui = nu[c]
        om[c] = om[c] + dt * (-adv(om) + nui * lap(om) - 12 * nui / w**2 * om[c] - g / rho0 * drdx)
        T[c] = T[c] + dt * (-adv(T) + kap[c] * lap(T))
        psi[c] = solve((-om[c]).ravel()).reshape(Nj, Ni)
        t += dt; nstep += 1
        if t >= nextrec:
            spd = np.hypot(u, v); Ti = T[c]; Ri = R[c]
            tau = 6 * M * spd / w
            hist.append([t, Tw, float(spd.max()), float(tau.max()), float(Ti.max() - Ti.min()),
                         float(Ri.max() - Ri.min()), float(Ti.mean()), dt])
            nextrec += 30
            if log and len(hist) % 20 == 0:
                print(f"  t={t:6.0f}s Tw={Tw:5.1f} umax={spd.max()*1e3:7.3f} mm/s dT={Ti.max()-Ti.min():5.2f} dt={dt:5.2f} steps={nstep} wall={time.time()-tw0:5.0f}s", flush=True)
    return np.array(hist), T, psi


def case(c):
    """Ein Fenster: Druck p, Starttemperatur Ts, 300 s Heizen mit 0,3 K/min ab gleichmäßiger Temperatur."""
    p, Ts, w = c
    H, T, psi = run(p, w, T0=Ts, T1=Ts + 10, tmax=300, h=3e-3)
    return {"p": p, "Ts": Ts, "w_mm": w * 1e3, "umax_mm_s": float(H[:, 2].max() * 1e3), "tau_mPa": float(H[:, 3].max() * 1e3),
            "dT_K": float(H[-1, 4]), "drho": float(H[-1, 5]), "dp_Pa": float(9.81 * H[-1, 5] * 0.25)}
