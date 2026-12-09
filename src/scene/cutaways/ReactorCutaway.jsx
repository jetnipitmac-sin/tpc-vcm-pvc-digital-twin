// PVC suspension reactor cut-away: twin Rushton turbines, baffles, free-surface vortex,
// jacket cooling water and VCM/PVC beads riding an analytic circulation-loop flow field.
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { Builder, vesselProfile, prim } from '../geo.js'
import { heat } from '../materials.js'
import { makeBeads, setBead, hideBead, commit } from '../Beads.js'
import { cutMaterials, halfLathe, cutFace, toLin } from './common.js'
import { agitation, stepReactor, initialReactorState, RX } from '../../sim/reactor.js'
import { useStore, tr } from '../../store.js'

const SLOW = 0.32 // visual slow motion for liquid motion

export default function ReactorCutaway({ u, built }) {
  const stored = useStore((s) => s.params[u.id])
  const params = useMemo(() => stored ?? useStore.getState().getParams(u.id), [stored, u.id])
  const lang = useStore((s) => s.lang)
  const setLive = useStore((s) => s.setLive)
  const mats = useMemo(cutMaterials, [])
  const r = u.p.r, h = u.p.h
  const yB = built.info.yB
  const Ri = r - 0.03
  const ag = useMemo(() => agitation(params), [params])
  const D = RX.D
  const z1 = yB + h * 0.2, z2 = yB + h * 0.58
  const yFlat = yB + h * 0.84
  const yBot = yB - Ri / 2

  // ---------------- surface profile (Rankine vortex, volume-preserving) ----------------
  const surf = useMemo(() => {
    const w = ag.omega, Rc = ag.Rc, g = 9.81
    const dh = (rr) => (rr < Rc ? (w * w * rr * rr) / (2 * g) : ((w * w * Rc * Rc) / (2 * g)) * (2 - (Rc * Rc) / (rr * rr)))
    let num = 0, den = 0
    for (let i = 0; i < 100; i++) { const rr = ((i + 0.5) / 100) * Ri; num += dh(rr) * rr; den += rr }
    const s0 = yFlat - num / den
    return (rr) => s0 + dh(Math.min(rr, Ri))
  }, [ag, Ri, yFlat])

  // ---------------- static parts --------------------------------------------------------
  const parts = useMemo(() => {
    const b = new Builder()
    const prof = vesselProfile(r, h)
    const [c1, c2] = cutFace(prof, 0.07)
    b.addGeo('cut', c1, new THREE.Matrix4().makeTranslation(0, yB, 0.002))
    b.addGeo('cut', c2, new THREE.Matrix4().makeTranslation(0, yB, 0.002))
    // jacket wall cut strips
    for (const s of [-1, 1]) b.box('cut', [0.03, h * 0.82, 0.004], [s * (r + 0.155), yB + 0.25 + h * 0.41, 0.002])
    // shaft + impellers are animated separately; baffles
    return b.build()
  }, [r, h, yB])

  const baffles = useMemo(() => {
    const b = new Builder()
    const W = RX.T / 12
    for (const a of [Math.PI * 1.25, Math.PI * 1.75]) {
      const rc = Ri - 0.06 - W / 2
      b.box('alu', [W, h * 0.9, 0.035], [Math.cos(a) * rc, yB + h * 0.47, Math.sin(a) * rc], [0, -a, 0])
      for (const y of [yB + 0.6, yB + h * 0.5, yB + h * 0.88]) b.box('steel', [0.08, 0.06, 0.06], [Math.cos(a) * (Ri - 0.03), y, Math.sin(a) * (Ri - 0.03)], [0, -a, 0])
    }
    return b.build()
  }, [Ri, h, yB])

  const impeller = useMemo(() => {
    const b = new Builder()
    b.cylY('grey', 0, -0.015, 0, D * 0.36, 0.03, 32)
    b.cylY('grey', 0, -0.12, 0, 0.12, 0.24, 16)
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2
      b.box('grey', [D / 4, D / 5, 0.03], [Math.cos(a) * (D / 2 - D / 8), 0, Math.sin(a) * (D / 2 - D / 8)], [0, -a, 0])
    }
    return b.build().grey
  }, [D])
  const rotor = useRef()

  // liquid: translucent half volume + section face + animated free surface
  const liquidMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#cfe5e8', roughness: 0.15, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }), [])
  const sectionMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#bfe0e8', transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }), [])
  const surfMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#a9d3dc', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }), [])
  const liquid = useMemo(() => {
    const pts = []
    for (let i = 0; i <= 12; i++) {
      const t = -Math.PI / 2 + (i / 12) * (Math.PI / 2)
      pts.push(new THREE.Vector2(Math.max(1e-3, Ri * Math.cos(t)), yB + (Ri / 2) * Math.sin(t)))
    }
    pts.push(new THREE.Vector2(Ri, surf(Ri)))
    const vol = halfLathe(pts, 48)
    // section face polygon (z = 0): bottom head + surface profile
    const poly = []
    for (let i = 0; i <= 24; i++) {
      const t = Math.PI + (i / 24) * Math.PI
      poly.push(new THREE.Vector2(Ri * Math.cos(t), yB + (Ri / 2) * Math.sin(t)))
    }
    for (let i = 0; i <= 40; i++) {
      const x = Ri - (i / 40) * 2 * Ri
      poly.push(new THREE.Vector2(x, surf(Math.abs(x))))
    }
    const sec = new THREE.ShapeGeometry(new THREE.Shape(poly), 1)
    return { vol, sec }
  }, [Ri, yB, surf])
  const NR = 22, NA = 40
  const surfGeo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array((NR + 1) * (NA + 1) * 3)
    const idx = []
    for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) {
      const a = i * (NA + 1) + j, b2 = a + 1, c = a + NA + 1, d = c + 1
      idx.push(a, c, b2, b2, c, d)
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setIndex(idx)
    return g
  }, [])

  // ---------------- particles -----------------------------------------------------------------
  const NP = 1300, NJ = 260
  const beads = useMemo(() => makeBeads(NP, 0.028, { emissive: 0.3 }), [])
  const jbeads = useMemo(() => makeBeads(NJ, 0.03, { emissive: 0.4 }), [])
  const P = useRef(null)
  useEffect(() => {
    const p = { r: new Float32Array(NP), a: new Float32Array(NP), y: new Float32Array(NP), kind: new Uint8Array(NP), ja: new Float32Array(NJ), jy: new Float32Array(NJ), jr: new Float32Array(NJ) }
    for (let i = 0; i < NP; i++) {
      p.r[i] = Math.sqrt(Math.random()) * (Ri - 0.1) + 0.05
      p.a[i] = Math.random() * Math.PI * 2
      p.y[i] = yBot + 0.3 + Math.random() * (yFlat - yBot - 0.4)
      p.kind[i] = Math.random() < 0.45 ? 1 : 0
    }
    for (let i = 0; i < NJ; i++) { p.ja[i] = Math.random() * Math.PI * 2; p.jy[i] = yB + 0.3 + Math.random() * h * 0.8; p.jr[i] = r + 0.05 + Math.random() * 0.06 }
    P.current = p
  }, [Ri, yBot, yFlat, yB, h, r])

  // ---------------- dynamics ------------------------------------------------------------------
  const sim = useRef(initialReactorState())
  const lastLive = useRef(0)
  useEffect(() => { if (params.kill) sim.current = { ...sim.current, killed: true } }, [params.kill])
  useEffect(() => { if (params.restart) sim.current = initialReactorState() }, [params.restart])
  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const t = state.clock.elapsedTime
    // batch heat balance (accelerated)
    const steps = 4
    let out
    for (let k = 0; k < steps; k++) {
      const res = stepReactor(sim.current, params, (dt * params.speed) / steps)
      sim.current = res.state
      out = res.out
    }
    if (t - lastLive.current > 0.2 && out) {
      lastLive.current = t
      setLive(u.id, { state: { ...sim.current }, out })
    }
    if (rotor.current) rotor.current.rotation.y += ag.N * Math.PI * 2 * dt * SLOW

    // free surface
    const pos = surfGeo.attributes.position.array
    for (let i = 0; i <= NR; i++) {
      const rr = (i / NR) * Ri
      for (let j = 0; j <= NA; j++) {
        const a = Math.PI + (j / NA) * Math.PI
        const k = (i * (NA + 1) + j) * 3
        const rip = 0.012 * Math.sin(rr * 7 - t * 2.6 + a * 3) * (params.rpm / 70)
        pos[k] = Math.cos(a) * rr; pos[k + 1] = surf(rr) + rip; pos[k + 2] = Math.sin(a) * rr
      }
    }
    surfGeo.attributes.position.needsUpdate = true
    surfGeo.computeVertexNormals()

    // circulation field
    const p = P.current
    if (!p) return
    const Rw = Ri - 0.05
    const A = ag.Qp / (2 * Math.PI * (4 / 27))
    const loops = [[yBot, z1, 1], [z1, (z1 + z2) / 2, -1], [(z1 + z2) / 2, z2, 1], [z2, yFlat, -1]]
    const Dt = 0.004 * ag.N * D * D
    const jit = Math.sqrt(2 * Dt * dt * SLOW)
    const c = [0, 0, 0]
    const tip = Math.max(ag.tip, 0.1)
    for (let i = 0; i < NP; i++) {
      const rr = Math.max(0.06, p.r[i]), y = p.y[i]
      let ur = 0, uz = 0
      for (const [za, zb, sgn] of loops) {
        if (y < za || y > zb) continue
        const L = zb - za
        const ph = (Math.PI * (y - za)) / L
        const fr_r = (rr / (Rw * Rw)) * (1 - rr / Rw)
        const fp_r = 2 / (Rw * Rw) - (3 * rr) / (Rw * Rw * Rw)
        ur = -sgn * A * fr_r * (Math.PI / L) * Math.cos(ph)
        uz = sgn * A * fp_r * Math.sin(ph)
        break
      }
      const Rc = ag.Rc
      let ut = rr < Rc ? ag.omega * rr : (ag.omega * Rc * Rc) / rr
      ut *= 1 - Math.pow(rr / Rw, 6)
      // integrate (cylindrical)
      const s = dt * SLOW
      let nr = rr + ur * s + (Math.random() - 0.5) * jit * 2
      let na = p.a[i] + (ut / rr) * s
      let ny = y + uz * s + (Math.random() - 0.5) * jit * 2
      if (nr > Rw) nr = Rw - (nr - Rw)
      if (nr < 0.12) nr = 0.12 + (0.12 - nr)
      const top = surf(nr) - 0.04
      if (ny > top) ny = top - (ny - top) * 0.5
      const bot = yB - (Ri / 2) * Math.sqrt(Math.max(0, 1 - (nr / Ri) ** 2)) + 0.05
      if (ny < bot) ny = bot + (bot - ny)
      p.r[i] = nr; p.a[i] = na; p.y[i] = ny
      const x = Math.cos(na) * nr, z = Math.sin(na) * nr
      if (z > -0.01) { hideBead(beads, i); continue }
      const vx = ur * Math.cos(na) - ut * Math.sin(na)
      const vz = ur * Math.sin(na) + ut * Math.cos(na)
      const sp = Math.hypot(ur, uz, ut) / tip
      if (p.kind[i] === 1) { c[0] = 0.96; c[1] = 0.84; c[2] = 0.45 } // VCM droplet
      else { heat(0.5 + Math.min(0.5, sp * 1.6), c) } // PVC grain coloured by local speed
      setBead(beads, i, x, ny, z, vx * SLOW, uz * SLOW, vz * SLOW, 0.9, p.kind[i] === 1 ? 0.75 : 1, toLin(c[0]), toLin(c[1]), toLin(c[2]))
    }
    commit(beads)
    // jacket coolant: spirals upward
    const st = sim.current
    const TjOut = out ? out.hr.TjOut : st.TjIn + 4
    const vj = (0.25 + (params.mj / 40) * 0.5) * SLOW * 3
    for (let i = 0; i < NJ; i++) {
      p.ja[i] += (vj / r) * dt * 1.6
      p.jy[i] += vj * dt * 0.35
      if (p.jy[i] > yB + 0.25 + h * 0.8) { p.jy[i] = yB + 0.3; p.ja[i] = Math.random() * Math.PI * 2 }
      const a = p.ja[i]
      const z = Math.sin(a) * p.jr[i]
      if (z > -0.01) { hideBead(jbeads, i); continue }
      const f = (p.jy[i] - yB) / (h * 0.82)
      const T = st.TjIn + (TjOut - st.TjIn) * f
      heat(Math.min(1, Math.max(0, (T - 5) / 75)), c)
      setBead(jbeads, i, Math.cos(a) * p.jr[i], p.jy[i], z, -Math.sin(a), 0.2, Math.cos(a), 0.6, 1, toLin(c[0]), toLin(c[1]), toLin(c[2]))
    }
    commit(jbeads)
  })

  const tag = (pos, text, cls = '') => (
    <Html position={pos} center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
      <div className={`ntag ${cls}`}>{text}</div>
    </Html>
  )
  return (
    <group position={u.pos}>
      {Object.entries(parts).map(([k, g]) => <mesh key={k} geometry={g} material={mats[k]} />)}
      {params.baffles && Object.entries(baffles).map(([k, g]) => <mesh key={k} geometry={g} material={mats[k]} castShadow />)}
      <group ref={rotor}>
        <mesh geometry={impeller} material={mats.grey} position={[0, z1, 0]} castShadow />
        <mesh geometry={impeller} material={mats.grey} position={[0, z2, 0]} castShadow />
        <mesh position={[0, (z1 + yB + h + r / 2) / 2, 0]} material={mats.grey}>
          <cylinderGeometry args={[0.07, 0.07, yB + h + r / 2 - z1 + 0.2, 16]} />
        </mesh>
      </group>
      <primitive object={beads} />
      <primitive object={jbeads} />
      <mesh geometry={liquid.vol} material={liquidMat} renderOrder={3} />
      <mesh geometry={liquid.sec} material={sectionMat} position={[0, 0, 0.001]} renderOrder={3} />
      <mesh geometry={surfGeo} material={surfMat} renderOrder={4} />
      {tag([r + 1.0, z1, 0.1], lang === 'th' ? 'ใบกวน Rushton' : 'Rushton turbine')}
      {tag([-(r + 0.9), yB + 0.4, 0.1], `${lang === 'th' ? 'น้ำหล่อเย็นเข้า' : 'Coolant in'} ▲`, 'cold')}
      {tag([-(r + 0.9), yB + h * 0.85, 0.1], `${lang === 'th' ? 'น้ำหล่อเย็นออก' : 'Coolant out'} ▲`, 'cool')}
      {tag([0, yFlat + 0.9, 0.1], lang === 'th' ? 'ผิวของเหลว' : 'Free surface')}
    </group>
  )
}
