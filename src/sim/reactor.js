// PVC suspension reactor: agitation (Rushton correlations), jacket heat removal and a
// dynamic batch heat balance with a PI temperature controller on the jacket inlet.

export const RX = {
  T: 4.4, // vessel ID, m
  Hs: 6.5, // straight side, m
  D: 1.6, // impeller diameter, m
  nImp: 2,
  fill: 0.82,
  rho: 960,
  mu: 0.0009, // effective slurry viscosity, Pa s
  k: 0.64,
  cp: 2890, // mass-averaged water/VCM, J/kg K
  Np: { baffled: 5.0, unbaffled: 0.95 },
  Nq: 0.75, // Rushton pumping number
  wallR: 0.0007, // clad wall δ/k, m² K/W
  foul: 0.0002,
  hjDesign: 3000,
  mjDesign: 40, // jacket flow, kg/s
  area: 97, // wetted jacket area, m²
  mass: 92000, // charge, kg
  vcm0: 42000, // VCM charged, kg
  dH: 1.54e6, // J per kg VCM polymerised
  Ea: 80000,
  Tref: 330.15, // 57 °C
}

export function liquidVolume() {
  const { T, Hs, fill } = RX
  const vCyl = (Math.PI * T * T * Hs) / 4
  const vHead = (Math.PI * T * T * T) / 24
  return (vCyl + 2 * vHead) * fill
}

export function agitation({ rpm, baffles }) {
  const N = rpm / 60
  const { D, T, rho, mu, k, cp } = RX
  const Re = (rho * N * D * D) / mu
  const Np = baffles ? RX.Np.baffled : RX.Np.unbaffled
  const P = Np * rho * N ** 3 * D ** 5 * RX.nImp * 0.85 // W (dual-impeller interaction)
  const tip = Math.PI * N * D
  const Qp = RX.Nq * N * D ** 3 // m³/s per impeller
  const Pr = (cp * mu) / k
  const thetaMix = (5.2 / (Math.cbrt(Np) * Math.max(N, 0.05))) * (T / D) ** 2 * (baffles ? 1.6 : 5.0) // dual-impeller, tall vessel
  const hi = ((0.74 * Math.pow(Re, 0.67) * Math.cbrt(Pr)) * k) / T * (baffles ? 1 : 0.6)
  // free-surface vortex (Rankine core, liquid rotation fraction depends on baffles)
  const omega = 2 * Math.PI * N * (baffles ? 0.08 : 0.5)
  const Rc = 0.35 * D
  const R = T / 2
  const vortexDepth = ((omega * omega * Rc * Rc) / 9.81) * (1 - (Rc * Rc) / (2 * R * R))
  return { N, Re, Np, P, tip, Qp, Pr, thetaMix, hi, omega, Rc, vortexDepth, pv: P / liquidVolume() }
}

export function heatRemoval({ hi, mj, Tr, TjIn }) {
  const hj = RX.hjDesign * Math.pow(Math.max(mj, 1) / RX.mjDesign, 0.8)
  const U = 1 / (1 / hi + RX.wallR + RX.foul + 1 / hj)
  const UA = U * RX.area
  const Cj = mj * 4180
  const Q = (UA * (Tr - TjIn)) / (1 + UA / (2 * Cj))
  const TjOut = TjIn + Q / Cj
  return { hj, U, UA, Q, TjOut }
}

// rate shape: auto-acceleration (gel effect) then fall-off as free VCM runs out
export function rateShape(X) {
  return Math.max(0, (1 + 4 * X) * Math.pow(Math.max(0, 1 - X / 0.88), 0.8))
}
// k0 chosen so the peak heat release (X ≈ 0.4) at 57 °C is 2.0 MW — about 70 % of the
// jacket's capacity with 6 °C chilled water: tight but controllable, like a real PVC train.
export const K0 = 2.0e6 / (RX.vcm0 * RX.dH * rateShape(0.4)) // 1/s at Tref

export function qGen(Tr, X, initiator = 1) {
  const T = Tr + 273.15
  const k = K0 * initiator * Math.exp((-RX.Ea / 8.314) * (1 / T - 1 / RX.Tref))
  const dXdt = k * rateShape(X)
  return { dXdt, Q: dXdt * RX.vcm0 * RX.dH }
}

export function initialReactorState() {
  return { Tr: 57, X: 0.05, I: 0, TjIn: 30, t: 0, killed: false, alarm: 0 }
}

// one dynamic step; dt in real (simulated) seconds
export function stepReactor(s, p, dt) {
  const ag = agitation(p)
  const gen = s.killed ? { dXdt: 0, Q: 0 } : qGen(s.Tr, s.X, p.initiator)
  // PI controller: jacket inlet temperature (chilled ↔ hot water mixing), 6–70 °C
  let TjIn = p.TjManual
  let I = s.I
  if (p.auto) {
    const e = s.Tr - p.Tsp
    I = Math.max(-60, Math.min(60, I + e * dt / 240))
    TjIn = 30 - 8 * e - 8 * I
    TjIn = Math.max(6, Math.min(70, TjIn))
    // anti-windup: freeze integral when saturated in the direction of the error
    if ((TjIn <= 6 && e > 0) || (TjIn >= 70 && e < 0)) I = s.I
  }
  const hr = heatRemoval({ hi: ag.hi, mj: p.mj, Tr: s.Tr, TjIn })
  const Qnet = gen.Q - hr.Q + ag.P
  const dT = (Qnet / (RX.mass * RX.cp + 9e6)) * dt // + vessel steel heat capacity
  let X = s.X + gen.dXdt * dt
  let t = s.t + dt
  let killed = s.killed
  let Tr = s.Tr + dT
  if (X >= 0.86) { X = 0.05; t = 0; killed = false; Tr = p.Tsp } // discharge & recharge
  const hrMax = heatRemoval({ hi: ag.hi, mj: p.mj, Tr: s.Tr, TjIn: 6 })
  const alarm = Tr > 72 ? 3 : Tr > 65 ? 2 : Tr > p.Tsp + 3 ? 1 : 0
  return {
    state: { Tr, X, I, TjIn, t, killed, alarm },
    out: { ag, gen, hr, hrMax, Qnet, margin: hrMax.Q / Math.max(gen.Q, 1) },
  }
}
