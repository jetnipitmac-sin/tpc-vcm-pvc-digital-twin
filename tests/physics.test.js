import test from 'node:test'
import assert from 'node:assert/strict'
import { solveHX, tubeCount } from '../src/sim/hx.js'
import { solveTrays } from '../src/sim/column.js'
import { agitation, stepReactor, initialReactorState, qGen, K0 } from '../src/sim/reactor.js'
import { solveFurnace, FURN } from '../src/sim/furnace.js'
import { HX_PRESETS, COLUMN_PRESETS, FLUIDS } from '../src/data/plant.js'

test('HX: energy balance closes and profile ends at the cold inlet', () => {
  for (const [name, pr] of Object.entries(HX_PRESETS)) {
    const r = solveHX(pr.defaults, pr)
    const qh = pr.defaults.mShell * FLUIDS[pr.shell].cp * (r.Thi - r.Tho)
    const qc = pr.defaults.mTube * FLUIDS[pr.tube].cp * (r.Tco - r.Tci)
    assert.ok(Math.abs(qh - r.Q) / r.Q < 1e-9, name + ' hot side')
    assert.ok(Math.abs(qc - r.Q) / r.Q < 1e-9, name + ' cold side')
    const tcEnd = r.profile.Tc[r.profile.Tc.length - 1]
    assert.ok(Math.abs(tcEnd - r.Tci) < 0.3, `${name}: Tc(L)=${tcEnd} vs ${r.Tci}`)
    assert.ok(r.eps > 0 && r.eps < 1)
    console.log(name, { Nt: r.Nt, A: r.A.toFixed(0), U: r.U.toFixed(0), Q_MW: (r.Q / 1e6).toFixed(2), Tho: r.Tho.toFixed(1), Tco: r.Tco.toFixed(1), ReS: r.ReS.toFixed(0), ReT: r.ReT.toFixed(0), us: r.us.toFixed(2), ut: r.ut.toFixed(2), dPs_kPa: (r.dPs / 1000).toFixed(1), dPt_kPa: (r.dPt / 1000).toFixed(1), Nb: r.Nb })
  }
})

test('HX: more fouling lowers duty; tighter baffles raise shell dP', () => {
  const pr = HX_PRESETS.edcCooler
  const a = solveHX(pr.defaults, pr), b = solveHX({ ...pr.defaults, fouling: 3 }, pr)
  assert.ok(b.Q < a.Q)
  const c = solveHX({ ...pr.defaults, baffle: 0.2 }, pr)
  assert.ok(c.dPs > a.dPs && c.hs > a.hs)
})

test('Trays: design points sit near 70 % flood and flood rises with throughput', () => {
  for (const [name, pr] of Object.entries(COLUMN_PRESETS)) {
    const r = solveTrays(pr, { throughput: 1, R: pr.R, P: pr.P })
    console.log(name, { flood: r.flood.toFixed(2), how: r.how.toFixed(1), dP: r.dP.toFixed(0), dc: r.dcFrac.toFixed(2), weep: r.weepRatio.toFixed(2), hf: r.hf.toFixed(0), status: r.status })
    assert.ok(r.flood > 0.55 && r.flood < 0.82, name + ' flood ' + r.flood)
    const hi = solveTrays(pr, { throughput: 1.4, R: pr.R, P: pr.P })
    assert.ok(hi.flood > r.flood)
    const lo = solveTrays(pr, { throughput: 0.3, R: pr.R, P: pr.P })
    assert.ok(lo.weepRatio < r.weepRatio)
  }
})

test('Reactor: design heat balance roughly closes under auto control', () => {
  const p = { rpm: 70, baffles: true, mj: 40, Tsp: 57, auto: true, TjManual: 25, initiator: 1 }
  let s = initialReactorState()
  s.X = 0.4
  let out
  for (let i = 0; i < 600; i++) { const r = stepReactor(s, p, 5); s = r.state; out = r.out }
  console.log({ Tr: s.Tr.toFixed(2), TjIn: s.TjIn.toFixed(1), Qgen: (out.gen.Q / 1e6).toFixed(2), Qrem: (out.hr.Q / 1e6).toFixed(2), U: out.hr.U.toFixed(0), P_kW: (out.ag.P / 1000).toFixed(0), margin: out.margin.toFixed(2), mix: out.ag.thetaMix.toFixed(1), vortex: out.ag.vortexDepth.toFixed(3) })
  assert.ok(Math.abs(s.Tr - 57) < 1.5, 'Tr ' + s.Tr)
  const un = agitation({ rpm: 110, baffles: false })
  assert.ok(un.vortexDepth > 0.5)
})

test('Furnace: design point reproduces 55 % conversion at ~490 °C', () => {
  const r = solveFurnace({ fired: FURN.firedDesign, feed: FURN.Fdesign })
  console.log({ COT: r.COT.toFixed(1), X: r.X.toFixed(3), vcm_tph: (r.vcm * 3.6).toFixed(1), run: r.runDays.toFixed(0), TMT: r.TMT.toFixed(0) })
  assert.ok(Math.abs(r.COT - 490) < 3, 'COT ' + r.COT)
  assert.ok(Math.abs(r.X - 0.55) < 0.02)
  const hot = solveFurnace({ fired: 60, feed: FURN.Fdesign })
  assert.ok(hot.COT > r.COT && hot.X > r.X && hot.runDays < r.runDays)
})
