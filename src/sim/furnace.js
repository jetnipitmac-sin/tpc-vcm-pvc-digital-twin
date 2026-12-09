// EDC cracking furnace: plug-flow first-order kinetics along the radiant coil
// (linear temperature ramp), coupled to a radiant-section energy balance.
//   C2H4Cl2 -> C2H3Cl + HCl   ΔH ≈ +71 kJ/mol (+717 kJ/kg EDC)

export const FURN = {
  Fdesign: 40, // kg/s EDC
  firedDesign: 51.7, // MW
  eta: 0.5, // radiant efficiency
  Tin: 250, // °C coil inlet (from convection section)
  cp: 1050, // J/kg K vapour
  dHr: 717e3, // J/kg EDC
  tauDesign: 14, // s residence time at design feed
  Ea: 230e3, // J/mol (typical literature range 220–240)
  COTdesign: 490,
  Xdesign: 0.55,
  Ecoke: 160e3,
  runDesign: 75, // days between decokes at design
  MW: { edc: 98.96, vcm: 62.5, hcl: 36.46 },
}

const R = 8.314
// ∫0^1 exp(-Ea/RT(s)) ds for a linear ramp Tin -> COT
function kIntegral(COT, A = 1) {
  const n = 60
  let s = 0
  for (let i = 0; i < n; i++) {
    const T = FURN.Tin + (COT - FURN.Tin) * ((i + 0.5) / n) + 273.15
    s += Math.exp(-FURN.Ea / (R * T)) / n
  }
  return A * s
}
export const A_PRE = -Math.log(1 - FURN.Xdesign) / (FURN.tauDesign * kIntegral(FURN.COTdesign))

export function conversion(COT, tau) {
  return 1 - Math.exp(-tau * kIntegral(COT, A_PRE))
}

export function solveFurnace({ fired, feed }) {
  const tau = FURN.tauDesign * (FURN.Fdesign / Math.max(feed, 1))
  const Qabs = fired * 1e6 * FURN.eta
  const f = (COT) => feed * (FURN.cp * (COT - FURN.Tin) + FURN.dHr * conversion(COT, tau)) - Qabs
  let lo = FURN.Tin + 1, hi = 700
  if (f(lo) > 0) hi = lo
  for (let i = 0; i < 60; i++) {
    const mid = 0.5 * (lo + hi)
    if (f(mid) > 0) hi = mid; else lo = mid
  }
  const COT = 0.5 * (lo + hi)
  const X = conversion(COT, tau)
  const S = Math.max(0.9, 0.995 - 0.35 * Math.max(0, X - 0.5) ** 2 - 0.0004 * Math.max(0, COT - 500))
  const vcm = feed * X * S * (FURN.MW.vcm / FURN.MW.edc) // kg/s
  const hcl = feed * X * S * (FURN.MW.hcl / FURN.MW.edc)
  const qRatio = Qabs / (FURN.firedDesign * 1e6 * FURN.eta)
  const TMT = COT + 95 * Math.pow(Math.max(qRatio, 0.05), 0.8)
  const TMTd = FURN.COTdesign + 95
  const cokeIdx = Math.exp((-FURN.Ecoke / R) * (1 / (TMT + 273.15) - 1 / (TMTd + 273.15))) * Math.pow(X / FURN.Xdesign, 1.5)
  const runDays = FURN.runDesign / Math.max(cokeIdx, 0.05)
  // curve for the panel chart: X vs COT at current τ
  const curve = []
  for (let T = 420; T <= 560; T += 5) curve.push([T, conversion(T, tau)])
  return { tau, Qabs, COT, X, S, vcm, hcl, TMT, cokeIdx, runDays, curve, qRatio }
}
