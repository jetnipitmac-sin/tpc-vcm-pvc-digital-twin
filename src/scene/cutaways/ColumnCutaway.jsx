// Sieve-tray column cut-away driven by the tray-hydraulics model: froth height, clear
// liquid, downcomer back-up, liquid crossing each tray and bubbles rising through it.
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { Builder, vesselProfile } from '../geo.js'
import { makeBeads, setBead, hideBead, commit } from '../Beads.js'
import { cutMaterials, cutFace, toLin } from './common.js'
import { solveTrays } from '../../sim/column.js'
import { COLUMN_PRESETS } from '../../data/plant.js'
import { useStore } from '../../store.js'

const ALPHA = 0.87 // downcomer chord half-angle for Ad = 12 % A

// prism over a circular segment region in the z ≤ 0 half, extruded upward 0..1
function segPrism(R, xw, dir, region) {
  const pts = []
  const a = Math.acos(xw / R)
  if (region === 'deck') {
    pts.push([xw, 0])
    for (let i = 0; i <= 24; i++) { const t = a + (Math.PI - a) * (i / 24); pts.push([R * Math.cos(t), R * Math.sin(t)]) }
  } else {
    pts.push([xw, 0])
    for (let i = 0; i <= 12; i++) { const t = (a * i) / 12; pts.push([R * Math.cos(t), R * Math.sin(t)]) }
  }
  const shape = new THREE.Shape(pts.map(([x, w]) => new THREE.Vector2(x * dir, w)))
  const g = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 4 })
  g.rotateX(-Math.PI / 2) // shape w -> world -z, extrude -> +y
  return g
}

export default function ColumnCutaway({ u, built }) {
  const stored = useStore((s) => s.params[u.id])
  const params = useMemo(() => stored ?? useStore.getState().getParams(u.id), [stored, u.id])
  const lang = useStore((s) => s.lang)
  const setLive = useStore((s) => s.setLive)
  const preset = COLUMN_PRESETS[u.preset]
  const res = useMemo(() => solveTrays(preset, params), [preset, params])
  useEffect(() => { setLive(u.id, { res }) }, [res, u.id, setLive])
  const mats = useMemo(cutMaterials, [])
  const { r, h } = u.p
  const yT = built.info.yT
  const Ri = r - 0.04
  const TS = preset.TS
  const xw = Ri * Math.cos(ALPHA)
  const n = Math.floor((h - 2.0) / TS)
  const trayY = useMemo(() => Array.from({ length: n }, (_, k) => yT + 1.0 + k * TS), [n, yT, TS])
  const dirOf = (k) => (((n - 1 - k) % 2) === 0 ? 1 : -1)
  const hw = preset.hw
  const hap = hw - 0.01

  // ---------------- static internals ------------------------------------------------------
  const parts = useMemo(() => {
    const b = new Builder()
    const [c1, c2] = cutFace(vesselProfile(r, h), 0.05)
    b.addGeo('cut', c1, new THREE.Matrix4().makeTranslation(0, yT, 0.002))
    b.addGeo('cut', c2, new THREE.Matrix4().makeTranslation(0, yT, 0.002))
    // skirt wall cut faces (the clipped exterior skirt is double-sided, so its inside shows)
    for (const sx of [-1, 1]) b.box('cut', [0.08, yT + 0.04, 0.004], [sx * (r + 0.01), (yT + 0.04) / 2, 0.002])
    const deckP = segPrism(Ri, xw, 1, 'deck'), deckM = segPrism(Ri, xw, -1, 'deck')
    const chord = Ri * Math.sin(ALPHA)
    trayY.forEach((y, k) => {
      const dir = dirOf(k)
      b.addGeo('alu', dir > 0 ? deckP : deckM, new THREE.Matrix4().makeTranslation(0, y - 0.012, 0).multiply(new THREE.Matrix4().makeScale(1, 0.012, 1)))
      b.box('alu', [0.012, hw, chord], [dir * xw, y + hw / 2, -chord / 2])
      const yb = k > 0 ? trayY[k - 1] + hap : y - TS + hap
      b.box('alu', [0.012, y - yb, chord], [dir * xw, (y + yb) / 2, -chord / 2])
    })
    // support ring cut faces
    trayY.forEach((y) => { for (const s of [-1, 1]) b.box('cut', [0.06, 0.03, 0.004], [s * (Ri - 0.03), y - 0.02, 0.002]) })
    return b.build()
  }, [r, h, yT, Ri, xw, trayY]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---------------- liquid volumes (instanced, scaled per tray) ------------------------------
  const liq = useMemo(() => {
    const froth = new THREE.MeshStandardMaterial({ color: '#e4eff4', roughness: 0.35, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide })
    const clear = new THREE.MeshStandardMaterial({ color: '#7fb2d6', roughness: 0.15, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide })
    const dc = new THREE.MeshStandardMaterial({ color: '#5e97c8', roughness: 0.15, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide })
    const mk = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, n); m.renderOrder = 3; m.frustumCulled = false; return m }
    const gd = [segPrism(Ri, xw, 1, 'deck'), segPrism(Ri, xw, -1, 'deck')]
    const gc = [segPrism(Ri, xw, 1, 'dc'), segPrism(Ri, xw, -1, 'dc')]
    return {
      froth: [mk(gd[0], froth), mk(gd[1], froth)],
      clear: [mk(gd[0], clear), mk(gd[1], clear)],
      dc: [mk(gc[0], dc), mk(gc[1], dc)],
    }
  }, [n, Ri, xw])
  const frothH = useRef(0)
  useEffect(() => {
    const hf = Math.min(TS - 0.02, (res.hf / 1000) * (1 + 2.8 * Math.max(0, res.flood - 0.85)))
    const hcl = Math.min(hf, (hw + res.how / 1000) * 0.75)
    const hb = Math.min(TS - 0.01, (res.hb / 1000) * (1 + 1.5 * Math.max(0, res.flood - 0.9)))
    frothH.current = hf
    const m = new THREE.Matrix4()
    const cnt = { froth: [0, 0], clear: [0, 0], dc: [0, 0] }
    const put = (key, dir, y, hh) => {
      const s = dir > 0 ? 0 : 1
      const mesh = liq[key][s]
      m.makeTranslation(0, y, 0).multiply(new THREE.Matrix4().makeScale(1, Math.max(0.001, hh), 1))
      mesh.setMatrixAt(cnt[key][s]++, m)
    }
    trayY.forEach((y, k) => {
      const dir = dirOf(k)
      put('froth', dir, y + 0.002, hf)
      put('clear', dir, y + 0.002, hcl)
      // downcomer of tray k (outlet side) backs up on tray k-1
      const ybase = k > 0 ? trayY[k - 1] : y - TS
      put('dc', dir, ybase + 0.002, k > 0 ? hb : 0.15)
    })
    for (const key of ['froth', 'clear', 'dc']) for (let s = 0; s < 2; s++) { liq[key][s].count = cnt[key][s]; liq[key][s].instanceMatrix.needsUpdate = true }
  }, [res, liq, trayY, TS, hw]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---------------- particles -------------------------------------------------------------------
  const NL = 1100, NB = 1700
  const lbeads = useMemo(() => makeBeads(NL, 0.018, { emissive: 0.35 }), [])
  const bbeads = useMemo(() => makeBeads(NB, 0.016, { emissive: 0.5 }), [])
  const S = useRef(null)
  useEffect(() => {
    const s = {
      lk: new Int16Array(NL), lph: new Uint8Array(NL), lx: new Float32Array(NL), ly: new Float32Array(NL), lz: new Float32Array(NL), lv: new Float32Array(NL),
      bk: new Int16Array(NB), by: new Float32Array(NB), bx: new Float32Array(NB), bz: new Float32Array(NB), bph: new Uint8Array(NB), bv: new Float32Array(NB),
    }
    for (let i = 0; i < NL; i++) { s.lk[i] = Math.floor(Math.random() * n); s.lph[i] = 0; s.lx[i] = Math.random(); s.lz[i] = Math.random(); s.ly[i] = Math.random() }
    for (let i = 0; i < NB; i++) { s.bk[i] = Math.floor(Math.random() * n); s.by[i] = Math.random(); s.bx[i] = (Math.random() * 2 - 1) * xw * 0.95; s.bz[i] = Math.random(); s.bph[i] = Math.random() < 0.7 ? 0 : 1; s.bv[i] = 0.7 + Math.random() * 0.6 }
    S.current = s
  }, [n, xw])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const s = S.current
    if (!s) return
    const hf = frothH.current
    const hcl = Math.min(hf, (hw + res.how / 1000) * 0.75)
    const uL = Math.min(1.4, 0.25 + 4.0 * (res.Lm / (res.rhoL * Math.max(hcl, 0.02) * res.geom.lw)))
    const vB = 0.35 + Math.min(2.2, res.uh * 0.12)
    const vV = 0.8 + Math.min(4, res.un * 2.5)
    const weep = res.weepRatio < 1 ? (1 - res.weepRatio) * 2.5 : 0
    const entrain = Math.max(0, res.flood - 0.78) * 4
    const chordZ = (x) => Math.sqrt(Math.max(0, Ri * Ri - x * x)) - 0.03
    // liquid
    for (let i = 0; i < NL; i++) {
      let k = s.lk[i]
      const dir = dirOf(k)
      const y = trayY[k]
      if (s.lph[i] === 0) {
        // across the tray: progress lx 0 (inlet wall) -> 1 (weir)
        s.lx[i] += (uL / (xw + Ri * 0.85)) * dt
        if (weep > 0 && Math.random() < weep * dt * 0.25) { s.lph[i] = 2; s.ly[i] = y - 0.02 }
        if (s.lx[i] >= 1) { s.lph[i] = 1; s.ly[i] = y + hw + 0.01; s.lv[i] = 0.2; s.lx[i] = Math.random() }
        const x = dir * (-Ri * 0.85 + s.lx[i] * (xw + Ri * 0.85))
        const zz = -0.03 - s.lz[i] * chordZ(x) * 0.95
        const yy = y + 0.01 + s.ly[i] * hcl * 0.9
        setBead(lbeads, i, x, yy, zz, dir * uL, 0, 0, 0.4, 1, toLin(0.33), toLin(0.58), toLin(0.82))
      } else {
        // falling in the downcomer (1) or weeping through the deck (2)
        s.lv[i] = Math.min(s.lv[i] + 9.81 * dt, s.lph[i] === 1 ? 1.6 : 2.2)
        s.ly[i] -= s.lv[i] * dt
        const yNext = k > 0 ? trayY[k - 1] + 0.02 : y - TS
        const x = s.lph[i] === 1 ? dir * (xw + 0.04 + s.lx[i] * (Ri - xw - 0.1)) : dir * (-xw + s.lx[i] * 2 * xw) * 0.9
        const zz = -0.04 - s.lz[i] * Math.min(chordZ(x), Ri * Math.sin(ALPHA)) * 0.9
        if (s.ly[i] <= yNext) {
          if (k === 0) { k = n - 1 } else { k -= 1 }
          s.lk[i] = k; s.lph[i] = 0; s.lx[i] = 0; s.ly[i] = Math.random()
        }
        setBead(lbeads, i, x, s.ly[i], zz, 0, -s.lv[i], 0, 0.15, s.lph[i] === 2 ? 0.8 : 1, toLin(0.3), toLin(0.55), toLin(0.8))
      }
    }
    commit(lbeads)
    // vapour
    for (let i = 0; i < NB; i++) {
      const k = s.bk[i]
      const y = trayY[k]
      if (s.bph[i] === 0) {
        s.by[i] += (vB * s.bv[i] * dt) / Math.max(hf, 0.03)
        if (s.by[i] >= 1) { s.bph[i] = Math.random() < entrain * 0.25 ? 2 : 1; s.by[i] = 0 }
        const x = s.bx[i]
        const zz = -0.04 - s.bz[i] * chordZ(x) * 0.92
        const wob = 0.012 * Math.sin(s.by[i] * 20 + i)
        setBead(bbeads, i, x + wob, y + 0.01 + s.by[i] * hf, zz, 0, vB, 0, 0.2, 0.7 + 0.5 * s.by[i], 0.95, 0.95, 0.93)
      } else {
        // free vapour (1) or entrained droplet (2) rising to the next tray
        const gap = TS - hf - 0.02
        s.by[i] += (vV * dt) / Math.max(gap, 0.02)
        const x = s.bx[i]
        const zz = -0.04 - s.bz[i] * chordZ(x) * 0.92
        const yy = y + hf + s.by[i] * gap
        if (s.by[i] >= 1) {
          s.bk[i] = k + 1 >= n ? 0 : k + 1
          s.bph[i] = 0; s.by[i] = 0
          s.bx[i] = (Math.random() * 2 - 1) * xw * 0.95
        }
        if (s.bph[i] === 2) setBead(bbeads, i, x, yy, zz, 0, vV, 0, 0.3, 0.9, toLin(0.95), toLin(0.45), toLin(0.2))
        else setBead(bbeads, i, x, yy, zz, 0, vV, 0, 0.6, 0.45, 0.85, 0.88, 0.9)
      }
    }
    commit(bbeads)
  })

  const mid = trayY[Math.floor(n * 0.42)] ?? yT + 6
  const tag = (pos, text, cls = '') => (
    <Html position={pos} center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
      <div className={`ntag ${cls}`}>{text}</div>
    </Html>
  )
  const statusText = { normal: lang === 'th' ? 'ปกติ' : 'Normal', weeping: lang === 'th' ? 'ของเหลวรั่วผ่านรู (weeping)' : 'Weeping', entrainment: lang === 'th' ? 'มีละอองถูกพาขึ้น (entrainment)' : 'Entrainment', flooding: lang === 'th' ? 'ท่วม (flooding)!' : 'Flooding!' }[res.status]
  return (
    <group position={u.pos}>
      {Object.entries(parts).map(([k, g]) => <mesh key={k} geometry={g} material={mats[k]} receiveShadow />)}
      {['froth', 'clear', 'dc'].flatMap((key) => liq[key].map((m, i) => <primitive key={key + i} object={m} />))}
      <primitive object={lbeads} />
      <primitive object={bbeads} />
      {tag([dirOf(Math.floor(n * 0.42)) * (Ri + 1.0), mid + hw, 0.1], lang === 'th' ? 'ฝาย (weir) → ท่อลง' : 'Weir → downcomer')}
      {tag([0, mid + TS * 0.55, 0.1], lang === 'th' ? 'ฟองบนถาดตะแกรง' : 'Froth on sieve tray')}
      {tag([0, mid - TS * 1.6, 0.1], statusText, `status ${res.status}`)}
    </group>
  )
}
