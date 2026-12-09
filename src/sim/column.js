// Sieve-tray hydraulics (Sinnott/Coulson & Richardson Vol. 6 method):
// Fair flooding (Lygeros–Magoulas fit), Francis weir crest, weep point, tray ΔP,
// downcomer back-up and froth height (Bennett froth density).

export function solveTrays(preset, { throughput = 1, R, P }) {
  const D = preset.D
  const TSmm = preset.TS * 1000
  const hw = preset.hw * 1000 // mm
  const dh = 5 // hole diameter, mm
  const Rg = 8.314
  const rhoV = (P * 1e5 * (preset.MW / 1000)) / (Rg * preset.Ttop)
  const rhoL = preset.rhoL

  const Dist = preset.dDesign * throughput // kg/s overhead product
  const Lm = R * Dist
  const Vm = (R + 1) * Dist

  const A = (Math.PI * D * D) / 4
  const Ad = 0.12 * A
  const An = A - Ad
  const Aa = A - 2 * Ad
  const Ah = 0.1 * Aa
  const lw = 0.77 * D

  const Qv = Vm / rhoV
  const un = Qv / An
  const FLV = (Lm / Vm) * Math.sqrt(rhoV / rhoL)
  const Csb = 0.0105 + 8.127e-4 * Math.pow(TSmm, 0.755) * Math.exp(-1.463 * Math.pow(FLV, 0.842))
  const uf = Csb * Math.pow(preset.sigma / 20, 0.2) * Math.sqrt((rhoL - rhoV) / rhoV)
  const flood = un / uf

  const how = 750 * Math.pow(Lm / (rhoL * lw), 2 / 3) // mm
  const uh = Qv / Ah
  const uhMin = (30 - 0.9 * (25.4 - dh)) / Math.sqrt(rhoV)
  const weepRatio = uh / uhMin

  const C0 = 0.84
  const hd = 51 * Math.pow(uh / C0, 2) * (rhoV / rhoL)
  const hr = 12.5e3 / rhoL
  const ht = hd + hw + how + hr
  const dP = 9.81e-3 * ht * rhoL // Pa per tray

  const Aap = ((hw - 10) / 1000) * lw
  const hdc = 166 * Math.pow(Lm / (rhoL * Aap), 2)
  const hb = hw + how + ht + hdc
  const dcFrac = hb / (TSmm + hw)

  const ua = Qv / Aa
  const Ks = ua * Math.sqrt(rhoV / (rhoL - rhoV))
  const phi = Math.exp(-12.55 * Math.pow(Math.max(Ks, 1e-4), 0.91))
  const hf = (hw + how) / phi // froth height, mm
  const entr = Math.min(0.5, 0.0005 * Math.exp(7 * (flood - 0.3)))

  let status = 'normal'
  if (flood > 0.92 || dcFrac > 0.5) status = 'flooding'
  else if (flood > 0.82) status = 'entrainment'
  else if (weepRatio < 1) status = 'weeping'

  return {
    rhoV, rhoL, Dist, Lm, Vm, Qv, un, uf, FLV, Csb, flood, how, uh, uhMin, weepRatio,
    hd, hr, ht, dP, hdc, hb, dcFrac, ua, Ks, phi, hf, entr, status,
    geom: { D, A, Ad, An, Aa, Ah, lw, TS: preset.TS, hw: preset.hw },
  }
}
