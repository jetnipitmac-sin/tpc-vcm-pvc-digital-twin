// Shell-and-tube exchanger rating: Kern method (shell side) + Gnielinski / Dittus–Boelter
// (tube side) + ε-NTU for a 1-1 counter-current BEM exchanger.
import { FLUIDS } from '../data/plant.js'

export const HX_GEOM = {
  Ds: 0.8, // shell ID, m
  L: 4.8, // tube length, m
  do: 0.0254, // 1" OD
  di: 0.02118, // BWG 14
  pt: 0.03175, // 1.25 × do triangular
  kw: 45, // carbon steel, W/m K
  cut: 0.25, // baffle cut fraction of Ds
  RfShell: 0.0002, // m² K/W
  RfTube: 0.00035,
}

export function tubeCount(g = HX_GEOM) {
  const Db = g.Ds - 0.025 // bundle diameter (fixed tubesheet clearance)
  return Math.round(0.319 * Math.pow(Db / g.do, 2.142)) // triangular pitch, 1 pass
}

export function baffleCount(B, g = HX_GEOM) {
  return Math.max(1, Math.floor(g.L / B) - 1)
}

export function effectivenessCounter(NTU, Cr) {
  if (Math.abs(1 - Cr) < 1e-6) return NTU / (1 + NTU)
  const e = Math.exp(-NTU * (1 - Cr))
  return (1 - e) / (1 - Cr * e)
}

function tubeNu(Re, Pr) {
  if (Re < 2300) return 3.66
  const f = Math.pow(0.79 * Math.log(Re) - 1.64, -2)
  const nuG = ((f / 8) * (Re - 1000) * Pr) / (1 + 12.7 * Math.sqrt(f / 8) * (Math.pow(Pr, 2 / 3) - 1))
  return Math.max(3.66, nuG)
}

export function solveHX(params, preset, g = HX_GEOM) {
  const fs = FLUIDS[preset.shell]
  const ft = FLUIDS[preset.tube]
  const { mShell, mTube, tShellIn, tTubeIn, baffle: B, fouling = 1 } = params
  const Nt = tubeCount(g)
  const Nb = baffleCount(B, g)
  const A = Nt * Math.PI * g.do * g.L

  // --- shell side (Kern) ---
  const As = ((g.pt - g.do) * g.Ds * B) / g.pt
  const Gs = mShell / As
  const us = Gs / fs.rho
  const de = (1.1 / g.do) * (g.pt * g.pt - 0.917 * g.do * g.do)
  const ReS = (Gs * de) / fs.mu
  const PrS = (fs.cp * fs.mu) / fs.k
  const NuS = ReS >= 2000 ? 0.36 * Math.pow(ReS, 0.55) * Math.cbrt(PrS) : 0.36 * Math.pow(2000, 0.55) * Math.pow(ReS / 2000, 0.33) * Math.cbrt(PrS)
  const hs = (NuS * fs.k) / de
  const jf = 0.25 * Math.pow(Math.max(ReS, 50), -0.19)
  const dPs = 8 * jf * (g.Ds / de) * (g.L / B) * (fs.rho * us * us) / 2

  // --- tube side ---
  const At = Nt * Math.PI * g.di * g.di / 4
  const ut = mTube / (ft.rho * At)
  const ReT = (ft.rho * ut * g.di) / ft.mu
  const PrT = (ft.cp * ft.mu) / ft.k
  const NuT = tubeNu(ReT, PrT)
  const ht = (NuT * ft.k) / g.di
  const fD = ReT < 2300 ? 64 / Math.max(ReT, 1) : Math.pow(0.79 * Math.log(ReT) - 1.64, -2)
  const dPt = (fD * (g.L / g.di) + 1.5) * (ft.rho * ut * ut) / 2

  // --- overall U (based on outside area) ---
  const r = g.do / g.di
  const Rw = (g.do * Math.log(r)) / (2 * g.kw)
  const invU = 1 / hs + g.RfShell * fouling + Rw + r * g.RfTube * fouling + r / ht
  const U = 1 / invU

  // --- ε-NTU (shell = hot for all presets) ---
  const Cs = mShell * fs.cp
  const Ct = mTube * ft.cp
  const hotShell = tShellIn >= tTubeIn
  const Ch = hotShell ? Cs : Ct
  const Cc = hotShell ? Ct : Cs
  const Thi = hotShell ? tShellIn : tTubeIn
  const Tci = hotShell ? tTubeIn : tShellIn
  const Cmin = Math.min(Ch, Cc), Cmax = Math.max(Ch, Cc)
  const Cr = Cmin / Cmax
  const NTU = (U * A) / Cmin
  const eps = effectivenessCounter(NTU, Cr)
  const Q = eps * Cmin * (Thi - Tci)
  const Tho = Thi - Q / Ch
  const Tco = Tci + Q / Cc
  const dT1 = Thi - Tco, dT2 = Tho - Tci
  const LMTD = Math.abs(dT1 - dT2) < 1e-6 ? dT1 : (dT1 - dT2) / Math.log(dT1 / dT2)

  // --- axial temperature profile (x = 0 at the shell-inlet / tube-outlet end) ---
  // hot (shell) flows +x, cold (tube) flows −x; march from x = 0 with known Th(0), Tc(0)
  const n = 64
  const xs = [], Th = [], Tc = []
  let th = Thi, tc = Tco
  const ua = (U * A) / g.L
  const dx = g.L / n
  for (let i = 0; i <= n; i++) {
    xs.push(i * dx); Th.push(th); Tc.push(tc)
    const f = (a, c) => [-(ua * (a - c)) / Ch, -(ua * (a - c)) / Cc]
    const [k1h, k1c] = f(th, tc)
    const [k2h, k2c] = f(th + k1h * dx, tc + k1c * dx)
    th += 0.5 * (k1h + k2h) * dx
    tc += 0.5 * (k1c + k2c) * dx
  }

  const warnings = []
  if (us < 0.3) warnings.push('lowShellVel')
  if (ut < 0.9 && preset.tube === 'cw') warnings.push('lowTubeVel')
  if (dPs > 70000) warnings.push('highShellDP')
  if (Tco > 45 && preset.tube === 'cw') warnings.push('cwHot')
  if (B / g.Ds < 0.25) warnings.push('tightBaffle')

  return {
    Nt, Nb, A, As, us, de, ReS, PrS, hs, dPs, ut, ReT, PrT, ht, dPt, U, Cs, Ct, Cr, NTU, eps, Q,
    Thi, Tci, Tho, Tco, LMTD, hotShell,
    tShellOut: hotShell ? Tho : Tco, tTubeOut: hotShell ? Tco : Tho,
    profile: { xs, Th, Tc }, warnings,
  }
}
