// D2Q9 BGK lattice-Boltzmann solver for the shell-side longitudinal section of a
// segmental-baffle exchanger, plus an upwind advection–diffusion temperature field.
// The tube bundle is a porous zone (Brinkman-type momentum sink) that also sinks heat
// toward the local tube-wall temperature Tw(x). The sink strength β self-calibrates so
// the mixed outlet temperature matches the Kern / ε-NTU design calculation.

const ex = [0, 1, 0, -1, 0, 1, -1, -1, 1]
const ey = [0, 0, 1, 0, -1, 1, 1, -1, -1]
const W = [4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36]
const OPP = [0, 3, 4, 1, 2, 7, 8, 5, 6]

let nx, ny, N, f, fn, kind, bundle, ux, uy, rho, T, Tn, Tw
let omega = 1 / 0.56
let uIn = 0.07
let damp = 0.9986
let alpha = 0.012
let beta = 1e-4
let target = 0.5
let geo = null
let running = false
let steps = 0
let stepsWindow = 0
let lastRate = performance.now()
let rate = 0
let lastSend = 0
let outletCells = []
let inletCells = []

// kind: 0 fluid, 1 solid, 2 inlet, 3 outlet
function build(g) {
  geo = g
  nx = g.nx
  ny = g.nyCore + 2 * g.noz + 2
  N = nx * ny
  f = new Float32Array(9 * N)
  fn = new Float32Array(9 * N)
  kind = new Uint8Array(N).fill(1)
  bundle = new Uint8Array(N)
  ux = new Float32Array(N); uy = new Float32Array(N); rho = new Float32Array(N).fill(1)
  T = new Float32Array(N); Tn = new Float32Array(N)
  Tw = new Float32Array(nx).fill(0.3)
  const jb = g.noz + 1, jt = g.noz + g.nyCore
  for (let j = jb; j <= jt; j++) for (let i = 1; i < nx - 1; i++) kind[j * nx + i] = 0
  const stub = (x0, top) => {
    for (let i = x0; i < x0 + g.nozW; i++) {
      for (let k = 1; k <= g.noz; k++) {
        const j = top ? jt + k : jb - k
        kind[j * nx + i] = 0
      }
    }
  }
  stub(g.inX, true)
  stub(g.outX, g.outTop)
  inletCells = []; outletCells = []
  for (let i = g.inX; i < g.inX + g.nozW; i++) { const idx = (jt + g.noz) * nx + i; kind[idx] = 2; inletCells.push(idx) }
  for (let i = g.outX; i < g.outX + g.nozW; i++) {
    const j = g.outTop ? jt + g.noz : jb - g.noz
    const idx = j * nx + i
    kind[idx] = 3
    outletCells.push([idx, g.outTop ? idx - nx : idx + nx])
  }
  // baffles (solid) — window on the side opposite the attachment
  for (const b of g.baffles) {
    for (let i = b.x; i < b.x + g.thick; i++) for (let j = jb; j <= jt; j++) {
      const inWindow = b.window === 'bottom' ? j < jb + g.cut : j > jt - g.cut
      if (!inWindow) kind[j * nx + i] = 1
    }
  }
  // porous tube bundle everywhere in the shell except the impingement zone under the inlet
  for (let j = jb + 1; j <= jt - 1; j++) for (let i = 2; i < nx - 2; i++) {
    const idx = j * nx + i
    if (kind[idx] !== 0) continue
    const underInlet = i >= g.inX - 3 && i < g.inX + g.nozW + 3 && j > jt - Math.round(g.nyCore * 0.12)
    const overOutlet = i >= g.outX - 3 && i < g.outX + g.nozW + 3 && (g.outTop ? j > jt - Math.round(g.nyCore * 0.12) : j < jb + Math.round(g.nyCore * 0.12))
    if (!underInlet && !overOutlet) bundle[idx] = 1
  }
  for (let idx = 0; idx < N; idx++) {
    for (let k = 0; k < 9; k++) f[k * N + idx] = W[k]
    const i = idx % nx
    T[idx] = g.T0 ? g.T0[Math.min(nx - 1, i)] : 0.5
  }
  steps = 0
}

function step() {
  const om = omega
  const W0 = 4 / 9, W1 = 1 / 9, W2 = 1 / 36
  const N2 = 2 * N, N3 = 3 * N, N4 = 4 * N, N5 = 5 * N, N6 = 6 * N, N7 = 7 * N, N8 = 8 * N
  const outNb = geo.outTop ? -nx : nx
  const fp = step.fp || (step.fp = new Float32Array(9))
  for (let j = 1; j < ny - 1; j++) {
    const row = j * nx
    for (let i = 1; i < nx - 1; i++) {
      const idx = row + i
      const kd = kind[idx]
      if (kd === 1) continue
      const f0 = f[idx], f1 = f[N + idx], f2 = f[N2 + idx], f3 = f[N3 + idx], f4 = f[N4 + idx]
      const f5 = f[N5 + idx], f6 = f[N6 + idx], f7 = f[N7 + idx], f8 = f[N8 + idx]
      let r, u, v
      if (kd === 2) { r = 1.0; u = 0; v = -uIn }
      else if (kd === 3) { r = 1.0; u = ux[idx + outNb]; v = uy[idx + outNb] }
      else {
        r = f0 + f1 + f2 + f3 + f4 + f5 + f6 + f7 + f8
        const ir = 1 / r
        u = (f1 - f3 + f5 - f6 - f7 + f8) * ir
        v = (f2 - f4 + f5 + f6 - f7 - f8) * ir
        if (bundle[idx]) { u *= damp; v *= damp }
      }
      ux[idx] = u; uy[idx] = v; rho[idx] = r
      const usq = 1.5 * (u * u + v * v)
      const a = W1 * r, c = W2 * r
      const e5 = u + v, e6 = v - u
      const q0 = W0 * r * (1 - usq)
      const q1 = a * (1 + 3 * u + 4.5 * u * u - usq)
      const q2 = a * (1 + 3 * v + 4.5 * v * v - usq)
      const q3 = a * (1 - 3 * u + 4.5 * u * u - usq)
      const q4 = a * (1 - 3 * v + 4.5 * v * v - usq)
      const q5 = c * (1 + 3 * e5 + 4.5 * e5 * e5 - usq)
      const q6 = c * (1 + 3 * e6 + 4.5 * e6 * e6 - usq)
      const q7 = c * (1 - 3 * e5 + 4.5 * e5 * e5 - usq)
      const q8 = c * (1 - 3 * e6 + 4.5 * e6 * e6 - usq)
      if (kd === 0) {
        fp[0] = f0 + om * (q0 - f0); fp[1] = f1 + om * (q1 - f1); fp[2] = f2 + om * (q2 - f2)
        fp[3] = f3 + om * (q3 - f3); fp[4] = f4 + om * (q4 - f4); fp[5] = f5 + om * (q5 - f5)
        fp[6] = f6 + om * (q6 - f6); fp[7] = f7 + om * (q7 - f7); fp[8] = f8 + om * (q8 - f8)
      } else {
        fp[0] = q0; fp[1] = q1; fp[2] = q2; fp[3] = q3; fp[4] = q4; fp[5] = q5; fp[6] = q6; fp[7] = q7; fp[8] = q8
      }
      fn[idx] = fp[0]
      let t
      t = idx + 1; if (kind[t] === 1) fn[N3 + idx] = fp[1]; else fn[N + t] = fp[1]
      t = idx + nx; if (kind[t] === 1) fn[N4 + idx] = fp[2]; else fn[N2 + t] = fp[2]
      t = idx - 1; if (kind[t] === 1) fn[N + idx] = fp[3]; else fn[N3 + t] = fp[3]
      t = idx - nx; if (kind[t] === 1) fn[N2 + idx] = fp[4]; else fn[N4 + t] = fp[4]
      t = idx + 1 + nx; if (kind[t] === 1) fn[N7 + idx] = fp[5]; else fn[N5 + t] = fp[5]
      t = idx - 1 + nx; if (kind[t] === 1) fn[N8 + idx] = fp[6]; else fn[N6 + t] = fp[6]
      t = idx - 1 - nx; if (kind[t] === 1) fn[N5 + idx] = fp[7]; else fn[N7 + t] = fp[7]
      t = idx + 1 - nx; if (kind[t] === 1) fn[N6 + idx] = fp[8]; else fn[N8 + t] = fp[8]
    }
  }
  const sw = f; f = fn; fn = sw

  // temperature (normalised θ: 0 = cold-side inlet, 1 = hot-side inlet), every 2nd step with dt = 2
  steps++
  if (steps % 2) return
  const dt = 2
  const invUIn = 1 / Math.max(uIn, 1e-3)
  for (let j = 1; j < ny - 1; j++) {
    for (let i = 1; i < nx - 1; i++) {
      const idx = j * nx + i
      const kd = kind[idx]
      if (kd === 1) continue
      if (kd === 2) { Tn[idx] = 1; continue }
      const c = T[idx]
      const e = kind[idx + 1] === 1 ? c : T[idx + 1]
      const w = kind[idx - 1] === 1 ? c : T[idx - 1]
      const n = kind[idx + nx] === 1 ? c : T[idx + nx]
      const s = kind[idx - nx] === 1 ? c : T[idx - nx]
      const u = ux[idx], v = uy[idx]
      const dx = u > 0 ? c - w : e - c
      const dy = v > 0 ? c - s : n - c
      let val = c + dt * (-u * dx - v * dy + alpha * (e + w + n + s - 4 * c))
      // local film coefficient h ∝ Re^0.55 (Kern), so slow pockets exchange less heat
      if (bundle[idx]) val -= dt * beta * Math.min(3, Math.pow((Math.abs(u) + Math.abs(v)) * invUIn + 0.02, 0.55)) * (c - Tw[i])
      Tn[idx] = val
    }
  }
  const tt = T; T = Tn; Tn = tt
}

function outletTemp() {
  let sw = 0, st = 0
  for (const [idx, nb] of outletCells) {
    const w = Math.abs(uy[nb]) + 1e-6
    sw += w; st += w * T[nb]
  }
  return st / sw
}

function loop() {
  if (!running) return
  const t0 = performance.now()
  do {
    step()
    if (steps % 120 === 0 && steps > 400) {
      // slow integral calibration of the heat-sink strength
      const err = outletTemp() - target
      beta *= Math.exp(Math.max(-0.06, Math.min(0.06, 0.8 * err)))
      beta = Math.max(2e-6, Math.min(0.05, beta))
    }
  } while (performance.now() - t0 < 11)
  stepsWindow++
  const now = performance.now()
  if (now - lastRate > 500) {
    rate = (steps - (loop.prevSteps || 0)) / ((now - lastRate) / 1000)
    loop.prevSteps = steps
    lastRate = now
  }
  if (now - lastSend > 45) {
    lastSend = now
    let bad = false
    for (let i = 0; i < N; i += 97) if (!Number.isFinite(ux[i])) { bad = true; break }
    if (bad) { build(geo); }
    const a = ux.slice(), b = uy.slice(), c = T.slice()
    postMessage({ type: 'field', ux: a, uy: b, T: c, rate, steps, beta, outlet: outletTemp() }, [a.buffer, b.buffer, c.buffer])
  }
  setTimeout(loop, 2)
}

onmessage = (e) => {
  const m = e.data
  if (m.type === 'init') {
    build(m.geo)
    postMessage({ type: 'geo', kind: kind.slice(), bundle: bundle.slice(), nx, ny })
    if (m.beta0) beta = m.beta0
    if (!running) { running = true; loop() }
  } else if (m.type === 'params') {
    if (m.uIn != null) uIn = m.uIn
    if (m.Tw) Tw.set(m.Tw)
    if (m.target != null) target = m.target
    if (m.damp != null) damp = m.damp
  } else if (m.type === 'stop') {
    running = false
  }
}
