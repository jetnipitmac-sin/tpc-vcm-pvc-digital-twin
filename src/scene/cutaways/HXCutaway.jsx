// Shell-and-tube exchanger cut-away with a live 2D lattice-Boltzmann shell-side flow.
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { Builder, prim } from '../geo.js'
import { heat } from '../materials.js'
import { makeBeads, setBead, hideBead, commit } from '../Beads.js'
import { cutMaterials, halfCylX, bafflePlate, toLin } from './common.js'
import { solveHX, HX_GEOM } from '../../sim/hx.js'
import { HX_PRESETS, FLUIDS } from '../../data/plant.js'
import { useStore, tr } from '../../store.js'

const NX = 320

export function lbmGeometry(B) {
  const g = HX_GEOM
  const cell = g.L / NX
  const nyCore = Math.round(g.Ds / cell)
  const noz = 10
  const nozW = Math.round(0.254 / cell)
  const Nb = Math.max(1, Math.floor(g.L / B) - 1)
  const x1 = (g.L - (Nb - 1) * B) / 2
  const baffles = []
  for (let k = 0; k < Nb; k++) {
    baffles.push({ x: Math.round((x1 + k * B) / cell) - 1, window: k % 2 === 0 ? 'bottom' : 'top', xm: x1 + k * B })
  }
  const outTop = Nb % 2 === 1
  return {
    nx: NX, nyCore, noz, nozW, cell, Nb, baffles, outTop,
    inX: Math.round(0.7 / cell - nozW / 2),
    outX: Math.round((g.L - 0.7) / cell - nozW / 2),
    thick: 2,
    cut: Math.round(g.cut * nyCore),
    ny: nyCore + 2 * noz + 2,
  }
}

export default function HXCutaway({ u, built }) {
  const stored = useStore((s) => s.params[u.id])
  const params = useMemo(() => stored ?? useStore.getState().getParams(u.id), [stored, u.id])
  const contour = useStore((s) => s.contour)
  const lang = useStore((s) => s.lang)
  const setLive = useStore((s) => s.setLive)
  const preset = HX_PRESETS[u.preset]
  const res = useMemo(() => solveHX(params, preset), [params, preset])
  const g = HX_GEOM
  const R = g.Ds / 2
  const yc = built.info.yc
  const L = g.L
  const chL = 0.75
  const mats = useMemo(cutMaterials, [])
  const geo = useMemo(() => lbmGeometry(params.baffle), [params.baffle])

  // ---------------- static cut geometry ------------------------------------------------
  const parts = useMemo(() => {
    const b = new Builder()
    const t = 0.03
    b.addGeo('shell', halfCylX(R, L, 56), new THREE.Matrix4().makeTranslation(0, yc, 0))
    b.addGeo('inner', halfCylX(R - t, L, 56), new THREE.Matrix4().makeTranslation(0, yc, 0))
    for (const s of [1, -1]) b.box('cut', [L, t, 0.004], [0, yc + s * (R - t / 2), 0.001])
    // body flanges (half rings) + channel heads
    for (const s of [-1, 1]) {
      b.addGeo('grey', halfCylX(R * 1.13, 0.16, 48, false), new THREE.Matrix4().makeTranslation(s * L / 2, yc, 0))
      b.addGeo('grey', halfCylX(R * 1.02, chL, 48), new THREE.Matrix4().makeTranslation(s * (L / 2 + chL / 2), yc, 0))
      b.addGeo('grey', halfCylX(R * 1.13, 0.14, 48, false), new THREE.Matrix4().makeTranslation(s * (L / 2 + chL), yc, 0))
      for (const v of [1, -1]) b.box('cut', [chL, 0.03, 0.004], [s * (L / 2 + chL / 2), yc + v * (R * 1.02 - 0.015), 0.001])
      // tubesheet (half disc)
      const ts = new THREE.CylinderGeometry(R * 1.1, R * 1.1, 0.06, 48, 1, false, Math.PI / 2, Math.PI)
      ts.rotateZ(Math.PI / 2)
      b.addGeo('dark', ts, new THREE.Matrix4().makeTranslation(s * (L / 2 + 0.03), yc, 0))
      // bonnet end plate (half disc)
      const ep = new THREE.CylinderGeometry(R * 1.13, R * 1.13, 0.05, 48, 1, false, Math.PI / 2, Math.PI)
      ep.rotateZ(Math.PI / 2)
      b.addGeo('grey', ep, new THREE.Matrix4().makeTranslation(s * (L / 2 + chL + 0.09), yc, 0))
      // pass partition? (1 pass: none) — channel nozzle (half pipe, up)
      const nz = new THREE.CylinderGeometry(0.15, 0.15, 0.5, 24, 1, true, Math.PI / 2, Math.PI)
      b.addGeo('grey', nz, new THREE.Matrix4().makeTranslation(s * (L / 2 + chL / 2), yc + R + 0.2, 0))
      b.addGeo('dark', new THREE.CylinderGeometry(0.24, 0.24, 0.08, 24, 1, false, Math.PI / 2, Math.PI), new THREE.Matrix4().makeTranslation(s * (L / 2 + chL / 2), yc + R + 0.45, 0))
    }
    // shell nozzles (inlet top-front, outlet depends on baffle parity)
    const nozzle = (x, up) => {
      const nz = new THREE.CylinderGeometry(0.135, 0.135, 0.5, 24, 1, true, Math.PI / 2, Math.PI)
      b.addGeo('shell', nz, new THREE.Matrix4().makeTranslation(x, yc + (up ? R + 0.18 : -R - 0.18), 0))
      b.addGeo('dark', new THREE.CylinderGeometry(0.22, 0.22, 0.08, 24, 1, false, Math.PI / 2, Math.PI), new THREE.Matrix4().makeTranslation(x, yc + (up ? R + 0.43 : -R - 0.43), 0))
    }
    nozzle(-L / 2 + 0.7, true)
    nozzle(L / 2 - 0.7, geo.outTop)
    // saddles
    for (const x of [-L * 0.3, L * 0.3]) {
      b.box('concrete', [0.6, yc - R * 0.55, g.Ds * 1.05], [x, (yc - R * 0.55) / 2, 0])
      b.box('steel', [0.5, 0.12, g.Ds * 0.95], [x, yc - R * 0.6, 0])
    }
    // baffles (segmental, alternating windows) + tie rods
    for (const bf of geo.baffles) {
      const plate = bafflePlate(R - 0.032, g.cut, bf.window === 'bottom', 0.014)
      b.addGeo('alu', plate, new THREE.Matrix4().makeTranslation(-L / 2 + bf.xm, yc, 0))
    }
    for (const [yy, zz] of [[0.3, -0.12], [-0.3, -0.12], [0.05, -0.33]]) b.add('steel', prim.cyl(8), [0, yc + yy * R * 2 * 0.5, zz], [0, 0, Math.PI / 2], [0.008, L, 0.008])
    return b.build()
  }, [R, L, yc, geo, g])

  // ---------------- tube bundle (triangular pitch, rows parallel to the cut plane) -------
  const tubes = useMemo(() => {
    const full = [], half = []
    const Rb = g.Ds / 2 - 0.0125 - g.do / 2
    const dzRow = g.pt * Math.sqrt(3) / 2
    for (let j = 0; j * dzRow <= Rb; j++) {
      const z = -j * dzRow
      const off = (j % 2) * g.pt / 2
      for (let y = -Rb + off; y <= Rb; y += g.pt) {
        if (y * y + z * z > Rb * Rb) continue
        ;(j === 0 ? half : full).push([y, z])
      }
    }
    return { full, half }
  }, [g])
  const tubeTex = useMemo(() => {
    const data = new Uint8Array(64 * 4)
    const t = new THREE.DataTexture(data, 64, 1, THREE.RGBAFormat)
    t.colorSpace = THREE.SRGBColorSpace
    t.magFilter = THREE.LinearFilter
    t.needsUpdate = true
    return t
  }, [])
  const tubeMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35, metalness: 0.35, side: THREE.DoubleSide })
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTubeTex = { value: tubeTex }
      sh.uniforms.uL = { value: L }
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vTX;\nuniform float uL;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTX = position.x / uL + 0.5;')
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vTX;\nuniform sampler2D uTubeTex;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= texture2D(uTubeTex, vec2(clamp(vTX,0.0,1.0), 0.5)).rgb;')
    }
    return m
  }, [tubeTex, L])
  const tubeMeshes = useMemo(() => {
    const gFull = new THREE.CylinderGeometry(g.do / 2, g.do / 2, L, 10, 1, true)
    gFull.rotateZ(Math.PI / 2)
    const gHalf = new THREE.CylinderGeometry(g.do / 2, g.do / 2, L, 10, 1, true, Math.PI / 2, Math.PI)
    gHalf.rotateZ(Math.PI / 2)
    const mk = (geom, list) => {
      const m = new THREE.InstancedMesh(geom, tubeMat, list.length)
      const mm = new THREE.Matrix4()
      list.forEach(([y, z], i) => { mm.makeTranslation(0, yc + y, z < -0.001 ? z - 0.007 : z); m.setMatrixAt(i, mm) })
      m.castShadow = false
      return m
    }
    return [mk(gFull, tubes.full), mk(gHalf, tubes.half)]
  }, [tubes, tubeMat, yc, L, g])

  // update tube colour ramp from the 1D tube-side profile
  useEffect(() => {
    const { Tc } = res.profile
    const lo = Math.min(res.Tci, res.Tco), hi = res.Thi
    const d = tubeTex.image.data
    for (let i = 0; i < 64; i++) {
      const k = Math.round((i / 63) * (Tc.length - 1))
      const c = heat((Tc[k] - lo) / (hi - lo + 1e-6) * 0.92)
      d[i * 4] = c[0] * 255; d[i * 4 + 1] = c[1] * 255; d[i * 4 + 2] = c[2] * 255; d[i * 4 + 3] = 255
    }
    tubeTex.needsUpdate = true
  }, [res, tubeTex])

  // ---------------- LBM worker -----------------------------------------------------------
  const field = useRef(null)
  const solid = useRef(null)
  const workerRef = useRef(null)
  const [stats, setStats] = useState({ rate: 0, steps: 0 })
  const lastStats = useRef(0)
  useEffect(() => {
    const w = new Worker(new URL('../../sim/lbm.worker.js', import.meta.url), { type: 'module' })
    workerRef.current = w
    w.onmessage = (e) => {
      const m = e.data
      if (m.type === 'geo') solid.current = m.kind
      else if (m.type === 'field') {
        field.current = m
        const now = performance.now()
        if (now - lastStats.current > 500) { lastStats.current = now; setStats({ rate: m.rate, steps: m.steps, outlet: m.outlet, beta: m.beta }) }
      }
    }
    return () => { w.postMessage({ type: 'stop' }); w.terminate() }
  }, [])
  useEffect(() => {
    const w = workerRef.current
    if (!w) return
    const fluidCells = geo.nx * geo.nyCore
    const uIn = Math.min(0.11, Math.max(0.025, 0.04 + 0.045 * (params.mShell / preset.defaults.mShell - 1) + 0.03))
    const NTUh = (res.U * res.A) / (res.hotShell ? res.Cs : res.Ct)
    const tau = fluidCells / (uIn * geo.nozW)
    field.current = null
    // seed θ(x) with the 1D shell-side design profile so the field looks right from frame one
    const span = res.Thi - res.Tci
    const T0 = new Float32Array(geo.nx)
    const n = res.profile.Th.length - 1
    for (let i = 0; i < geo.nx; i++) {
      const x = ((i + 0.5) / geo.nx) * n
      const k = Math.min(n - 1, Math.floor(x)), fr = x - k
      T0[i] = ((res.profile.Th[k] * (1 - fr) + res.profile.Th[k + 1] * fr) - res.Tci) / span
    }
    w.postMessage({ type: 'init', geo: { ...geo, T0 }, beta0: NTUh / tau })
  }, [geo]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const w = workerRef.current
    if (!w) return
    const span = res.Thi - res.Tci
    const Tw = new Float32Array(geo.nx)
    for (let i = 0; i < geo.nx; i++) {
      const x = ((i + 0.5) / geo.nx) * (res.profile.Tc.length - 1)
      const k = Math.floor(x), f = x - k
      const tc = res.profile.Tc[k] * (1 - f) + (res.profile.Tc[Math.min(k + 1, res.profile.Tc.length - 1)] ?? 0) * f
      Tw[i] = (tc - res.Tci) / span
    }
    const uIn = Math.min(0.11, Math.max(0.025, 0.07 + 0.045 * (params.mShell / preset.defaults.mShell - 1)))
    w.postMessage({ type: 'params', uIn, Tw, target: (res.Tho - res.Tci) / span })
  }, [res, geo, params.mShell, preset])
  useEffect(() => { setLive(u.id, { cfd: stats }) }, [stats, u.id, setLive])

  // ---------------- section-plane contour texture ------------------------------------------
  const tex = useMemo(() => {
    const t = new THREE.DataTexture(new Uint8Array(geo.nx * geo.ny * 4), geo.nx, geo.ny, THREE.RGBAFormat)
    t.colorSpace = THREE.SRGBColorSpace
    t.magFilter = THREE.LinearFilter
    t.minFilter = THREE.LinearFilter
    t.needsUpdate = true
    return t
  }, [geo])
  const planeMat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), [tex])
  const lastTex = useRef(0)

  // ---------------- particles ----------------------------------------------------------------
  const NS = 1500, NT = 360
  const shellBeads = useMemo(() => makeBeads(NS, 0.0115, { emissive: 0.22 }), [])
  const tubeBeads = useMemo(() => makeBeads(NT, 0.0064, { emissive: 0.3 }), [])
  const ps = useRef(null)
  useEffect(() => {
    ps.current = {
      x: new Float32Array(NS), y: new Float32Array(NS), z: new Float32Array(NS), age: new Float32Array(NS), life: new Float32Array(NS),
      tx: new Float32Array(NT), ti: new Uint16Array(NT), tz: new Float32Array(NT),
      seeded: false,
    }
    const p = ps.current
    for (let i = 0; i < NT; i++) { p.tx[i] = Math.random(); p.ti[i] = Math.floor(Math.random() * tubes.half.length); p.tz[i] = (Math.random() - 0.5) * 0.008 }
  }, [geo, tubes])

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const p = ps.current
    const F = field.current
    const kind = solid.current
    const { nx, ny, cell, inX, nozW } = geo
    const x0 = -L / 2, y0 = yc - (ny * cell) / 2
    const span = res.Thi - res.Tci
    const c = [0, 0, 0]
    // CFD-style auto range for the shell field: shell outlet (−2 K) … shell inlet
    const sLo = res.hotShell ? (res.tShellOut - 2 - res.Tci) / span : 0
    const sHi = res.hotShell ? 1 : (res.tShellOut + 2 - res.Tci) / span
    const sMap = (th) => Math.min(1, Math.max(0, (th - sLo) / (sHi - sLo)))
    if (p && kind) {
      const spawn = (i, anywhere) => {
        for (let tries = 0; tries < 30; tries++) {
          let px, py
          if (anywhere) { px = 1 + Math.random() * (nx - 2); py = 1 + Math.random() * (ny - 2) }
          else { px = inX + 0.5 + Math.random() * (nozW - 1); py = ny - 2.5 - Math.random() * 3 }
          const k = kind[Math.floor(py) * nx + Math.floor(px)]
          if (k === 0 || k === 2) { p.x[i] = px; p.y[i] = py; p.z[i] = 0.004 + Math.random() * 0.02; p.age[i] = 0; p.life[i] = 18 + Math.random() * 22; return }
        }
      }
      if (!p.seeded) { for (let i = 0; i < NS; i++) spawn(i, true); p.seeded = true }
      const rate = F ? Math.min(F.rate || 600, 2400) : 0
      const sample = (arr, px, py) => {
        const i0 = Math.floor(px - 0.5), j0 = Math.floor(py - 0.5)
        const fx = px - 0.5 - i0, fy = py - 0.5 - j0
        const a = arr[j0 * nx + i0], b = arr[j0 * nx + i0 + 1], cc = arr[(j0 + 1) * nx + i0], d = arr[(j0 + 1) * nx + i0 + 1]
        return (a * (1 - fx) + b * fx) * (1 - fy) + (cc * (1 - fx) + d * fx) * fy
      }
      for (let i = 0; i < NS; i++) {
        let vx = 0, vy = 0, th = 0.5
        if (F) {
          vx = sample(F.ux, p.x[i], p.y[i]); vy = sample(F.uy, p.x[i], p.y[i]); th = sample(F.T, p.x[i], p.y[i])
          p.x[i] += vx * rate * dt
          p.y[i] += vy * rate * dt
        }
        p.age[i] += dt
        const ci = Math.floor(p.x[i]), cj = Math.floor(p.y[i])
        const k = ci > 0 && ci < nx - 1 && cj > 0 && cj < ny - 1 ? kind[cj * nx + ci] : 1
        if (k === 1 || k === 3 || p.age[i] > p.life[i] || (F && Math.abs(vx) + Math.abs(vy) < 1e-5 && p.age[i] > 3)) { spawn(i, false); continue }
        const wx = x0 + p.x[i] * cell, wy = y0 + p.y[i] * cell
        heat(sMap(th) * 0.94 + 0.03, c)
        setBead(shellBeads, i, wx, wy, p.z[i], vx, vy, 0, 14, 1, toLin(c[0]), toLin(c[1]), toLin(c[2]))
      }
      commit(shellBeads)
      // tube-side beads: cold side enters at +L/2, leaves at −L/2
      const vt = Math.min(2.2, 0.35 + res.ut * 1.4)
      const { Tc } = res.profile
      for (let i = 0; i < NT; i++) {
        p.tx[i] -= (vt / L) * dt
        if (p.tx[i] < 0) { p.tx[i] += 1; p.ti[i] = Math.floor(Math.random() * tubes.half.length) }
        const [ty] = tubes.half[p.ti[i]] ?? [0]
        const xw = -L / 2 + p.tx[i] * L
        const k = Math.round(p.tx[i] * (Tc.length - 1))
        heat(((Tc[k] - res.Tci) / span) * 0.92, c)
        setBead(tubeBeads, i, xw, yc + ty, -0.003 + p.tz[i] * 0.3, -vt, 0, 0, 0.05, 1, toLin(c[0]), toLin(c[1]), toLin(c[2]))
      }
      commit(tubeBeads)
    }
    // contour texture (~15 Hz)
    if (F && kind && contour !== 'off' && state.clock.elapsedTime - lastTex.current > 0.066) {
      lastTex.current = state.clock.elapsedTime
      const d = tex.image.data
      const umax = 0.11
      for (let idx = 0; idx < nx * ny; idx++) {
        const k = kind[idx]
        if (k === 1) { d[idx * 4 + 3] = 0; continue }
        if (contour === 'temp') {
          heat(sMap(F.T[idx]) * 0.94 + 0.03, c)
        } else {
          const s = Math.min(1, Math.hypot(F.ux[idx], F.uy[idx]) / umax)
          // speed: cream -> teal -> deep blue
          c[0] = 0.96 - 0.78 * s; c[1] = 0.93 - 0.45 * s; c[2] = 0.86 - 0.2 * s
        }
        d[idx * 4] = c[0] * 255; d[idx * 4 + 1] = c[1] * 255; d[idx * 4 + 2] = c[2] * 255; d[idx * 4 + 3] = 255
      }
      tex.needsUpdate = true
    }
  })

  const hot = FLUIDS[preset.shell], cold = FLUIDS[preset.tube]
  const tag = (pos, text, cls) => (
    <Html position={pos} center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
      <div className={`ntag ${cls}`}>{text}</div>
    </Html>
  )
  return (
    <group position={u.pos}>
      {Object.entries(parts).map(([k, gg]) => <mesh key={k} geometry={gg} material={mats[k]} receiveShadow castShadow={k !== 'cut'} />)}
      <primitive object={tubeMeshes[0]} />
      <primitive object={tubeMeshes[1]} />
      <primitive object={shellBeads} />
      <primitive object={tubeBeads} />
      {contour !== 'off' && (
        <mesh position={[0, yc, 0.003]} material={planeMat} renderOrder={4}>
          <planeGeometry args={[L, geo.ny * geo.cell]} />
        </mesh>
      )}
      {tag([-L / 2 + 0.95, yc + R + 0.62, 0.05], `${tr(hot.name, lang)} ▼ ${res.Thi.toFixed(1)} °C`, 'hot')}
      {tag([L / 2 - 0.7, yc + (geo.outTop ? R + 0.75 : -R - 0.75), 0.05], `${tr(hot.name, lang)} ${geo.outTop ? '▲' : '▼'} ${res.Tho.toFixed(1)} °C`, 'warm')}
      {tag([L / 2 + chL / 2, yc + R + 1.15, 0.05], `${tr(cold.name, lang)} ▼ ${res.Tci.toFixed(1)} °C`, 'cold')}
      {tag([-L / 2 - chL / 2, yc + R + 1.15, 0.05], `${tr(cold.name, lang)} ▲ ${res.Tco.toFixed(1)} °C`, 'cool')}
    </group>
  )
}
