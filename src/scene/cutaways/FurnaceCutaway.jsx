// EDC cracking furnace cut-away: serpentine radiant coil (sliced open, process beads
// inside travelling at the real residence time), floor burners, flue gas, convection bank.
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { Builder } from '../geo.js'
import { heat } from '../materials.js'
import { makeBeads, setBead, commit } from '../Beads.js'
import { cutMaterials, toLin } from './common.js'
import { solveFurnace, FURN } from '../../sim/furnace.js'
import { useStore } from '../../store.js'

function flueMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 800 }, uMax: { value: 120 } },
    vertexShader: /* glsl */ `
      attribute float aSize; attribute vec4 aColor; varying vec4 vC;
      uniform float uScale; uniform float uMax;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0);
        gl_PointSize = min(aSize * uScale / max(-mv.z, 0.1), uMax);
        gl_Position = projectionMatrix * mv; vC = aColor; }`,
    fragmentShader: /* glsl */ `
      varying vec4 vC;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vC.rgb * a * vC.a, a * vC.a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })
}

export default function FurnaceCutaway({ u, built }) {
  const stored = useStore((s) => s.params[u.id])
  const params = useMemo(() => stored ?? useStore.getState().getParams(u.id), [stored, u.id])
  const lang = useStore((s) => s.lang)
  const setLive = useStore((s) => s.setLive)
  const res = useMemo(() => solveFurnace(params), [params])
  useEffect(() => { setLive(u.id, { res }) }, [res, u.id, setLive])
  const mats = useMemo(cutMaterials, [])
  const { w, d, h } = u.p
  const { yR, yC } = built.info
  const cw = w * 0.86, cd = d * 0.52
  const clipPlane = useMemo(() => [new THREE.Plane(new THREE.Vector3(0, 0, -1), u.pos[2])], [u.pos])
  const { gl, size, camera } = useThree()
  useEffect(() => { gl.localClippingEnabled = true }, [gl])

  // ---------------- refractory + cut faces --------------------------------------------------
  const lining = useMemo(() => {
    const b = new Builder()
    const t = 0.28
    b.box('refractory', [w - 0.3, h - 0.3, t], [0, yR + h / 2, -d / 2 + t / 2 + 0.06])
    for (const s of [-1, 1]) b.box('refractory', [t, h - 0.3, d / 2], [s * (w / 2 - t / 2 - 0.06), yR + h / 2, -d / 4])
    b.box('refractory', [w - 0.3, 0.24, d / 2], [0, yR + 0.12, -d / 4])
    b.box('refractory', [w - 0.3, 0.22, d / 2 - cd / 2], [0, yR + h - 0.11, -d / 4 - cd / 4])
    // cut faces of casing + lining on the section plane
    for (const s of [-1, 1]) b.box('cut', [0.4, h, 0.004], [s * (w / 2 - 0.18), yR + h / 2, 0.003])
    b.box('cut', [w, 0.42, 0.004], [0, yR + 0.12, 0.003])
    b.box('cut', [w * 0.86, 0.12, 0.004], [0, yC + 3.4 - 0.1, 0.003])
    // convection tube bank (horizontal, staggered)
    for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) {
      const z = -cd / 2 + 0.28 + i * 0.42 + (j % 2) * 0.21
      if (z > -0.08) continue
      b.add('grey', new THREE.CylinderGeometry(0.075, 0.075, cw - 0.5, 10, 1, true), [0, yC + 0.45 + j * 0.36, z], [0, 0, Math.PI / 2])
    }
    // burner tiles on the floor (visible row)
    for (let i = 0; i < 6; i++) {
      const x = -w / 2 + 1.6 + (i * (w - 3.2)) / 5
      b.cylY('dark', x, yR + 0.2, -1.2, 0.3, 0.1, 16)
    }
    return b.build()
  }, [w, d, h, yR, yC, cw, cd])
  const glowMat = useMemo(() => {
    const m = mats.refractory.clone()
    m.emissive = new THREE.Color('#ff7a35')
    m.emissiveIntensity = 0.35
    return m
  }, [mats])
  useEffect(() => { glowMat.emissiveIntensity = 0.04 + 0.16 * res.qRatio }, [res, glowMat])

  // ---------------- radiant coil ---------------------------------------------------------------
  const nP = 10
  const coil = useMemo(() => {
    const pts = []
    const x0 = -w / 2 + 1.7, x1 = w / 2 - 1.7
    const dx = (x1 - x0) / (nP - 1)
    const yTop = yR + h - 1.1, yBot = yR + 1.0
    const rb = dx / 2
    pts.push(new THREE.Vector3(x0, yR + h + 0.4, 0))
    for (let i = 0; i < nP; i++) {
      const x = x0 + i * dx
      const down = i % 2 === 0
      const ya = down ? yTop : yBot, yb = down ? yBot : yTop
      for (let k = 0; k <= 6; k++) pts.push(new THREE.Vector3(x, ya + (yb - ya) * (k / 6), 0))
      if (i < nP - 1) {
        const cx = x + rb, cy = yb
        for (let k = 1; k < 12; k++) {
          const t = Math.PI * (k / 12)
          pts.push(new THREE.Vector3(cx - rb * Math.cos(t), cy + (down ? -1 : 1) * rb * Math.sin(t), 0))
        }
      }
    }
    pts.push(new THREE.Vector3(x0 + (nP - 1) * dx, yR + h + 0.4, 0))
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
    const geo = new THREE.TubeGeometry(curve, 1400, 0.12, 14, false)
    return { curve, geo }
  }, [w, h, yR])
  const coilMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: '#6b6560', roughness: 0.5, metalness: 0.45, side: THREE.DoubleSide })
    m.clippingPlanes = clipPlane
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uGlow = { value: 1 }
      m.userData.shader = sh
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vS;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvS = uv.x;')
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vS;\nuniform float uGlow;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float gl = smoothstep(0.35, 1.0, vS) * uGlow;
          totalEmissiveRadiance += vec3(1.0, 0.28, 0.06) * gl * 1.6;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45, 0.16, 0.08), gl * 0.7);`)
    }
    return m
  }, [clipPlane])
  useEffect(() => {
    const sh = coilMat.userData.shader
    const g = Math.max(0, Math.min(1.6, (res.TMT - 470) / 140))
    if (sh) sh.uniforms.uGlow.value = g
    coilMat.userData.glow = g
  }, [res, coilMat])

  // ---------------- flames ------------------------------------------------------------------------
  const flameGeo = useMemo(() => {
    const pts = []
    for (let i = 0; i <= 18; i++) {
      const t = i / 18
      pts.push(new THREE.Vector2(Math.max(0.001, Math.sin(Math.PI * Math.pow(t, 0.6)) * (1 - t * 0.5) * 0.42), t))
    }
    return new THREE.LatheGeometry(pts, 18)
  }, [])
  const flameOuter = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff4a0c').multiplyScalar(1.8), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }), [])
  const flameInner = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb347').multiplyScalar(2.2), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }), [])
  const flames = useRef([])
  const burnerX = useMemo(() => Array.from({ length: 6 }, (_, i) => -w / 2 + 1.6 + (i * (w - 3.2)) / 5), [w])

  // ---------------- process beads + flue gas -------------------------------------------------------
  const NPB = 520
  const pbeads = useMemo(() => makeBeads(NPB, 0.045, { emissive: 0.5 }), [])
  const pb = useRef(null)
  useEffect(() => {
    pb.current = { s: Float32Array.from({ length: NPB }, () => Math.random()), o: Float32Array.from({ length: NPB * 2 }, () => Math.random() - 0.5) }
  }, [])
  const NF = 650
  const flue = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(NF * 3), 3))
    g.setAttribute('aSize', new THREE.Float32BufferAttribute(new Float32Array(NF), 1))
    g.setAttribute('aColor', new THREE.Float32BufferAttribute(new Float32Array(NF * 4), 4))
    const st = { x: new Float32Array(NF), y: new Float32Array(NF), z: new Float32Array(NF), age: new Float32Array(NF) }
    for (let i = 0; i < NF; i++) { st.x[i] = (Math.random() - 0.5) * (w - 1); st.y[i] = yR + Math.random() * (h + 3); st.z[i] = -0.3 - Math.random() * (d / 2 - 0.6); st.age[i] = Math.random() * 6 }
    g.userData = st
    return g
  }, [w, h, d, yR])
  const flueMat = useMemo(flueMaterial, [])

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const t = state.clock.elapsedTime
    const hgt = size.height * gl.getPixelRatio()
    flueMat.uniforms.uScale.value = hgt / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))
    flueMat.uniforms.uMax.value = hgt * 0.12
    const fr = params.fired / FURN.firedDesign
    // flames
    const fh = 2.4 * Math.pow(Math.max(fr, 0.1), 0.6)
    flames.current.forEach((g, i) => {
      if (!g) return
      const f = 1 + 0.1 * Math.sin(t * 11 + i * 1.7) + 0.06 * Math.sin(t * 23 + i)
      g.scale.set(1 + 0.05 * Math.sin(t * 7 + i), fh * f, 1 + 0.05 * Math.cos(t * 6 + i))
    })
    // process beads ride the coil in τ seconds
    const p = pb.current
    if (p) {
      const c = [0, 0, 0]
      for (let i = 0; i < NPB; i++) {
        p.s[i] += dt / res.tau
        if (p.s[i] > 1) p.s[i] -= 1
        const s = p.s[i]
        const pt = coil.curve.getPointAt(s)
        const T = FURN.Tin + (res.COT - FURN.Tin) * Math.min(1, Math.max(0, (s - 0.02) / 0.96))
        heat((T - 240) / 320, c)
        setBead(pbeads, i, pt.x + p.o[i * 2] * 0.1, pt.y + p.o[i * 2 + 1] * 0.08, -0.025 - Math.abs(p.o[i * 2]) * 0.08, 0, 0, 0, 0, 1, toLin(c[0]), toLin(c[1]), toLin(c[2]))
      }
      commit(pbeads)
    }
    // flue gas
    const st = flue.userData
    const pos = flue.attributes.position.array, sz = flue.attributes.aSize.array, col = flue.attributes.aColor.array
    const v0 = 1.2 + 1.6 * fr
    for (let i = 0; i < NF; i++) {
      st.age[i] += dt
      const y = st.y[i]
      const inConv = y > yC
      const vy = inConv ? v0 * 2.2 : v0 * (0.6 + 0.4 * ((y - yR) / h))
      st.y[i] += vy * dt
      // converge toward the convection throat near the roof
      if (y > yR + h * 0.6) {
        const lim = cw / 2 - 0.3
        st.x[i] += (Math.max(-lim, Math.min(lim, st.x[i])) - st.x[i]) * dt * 1.6
        st.z[i] += (Math.max(-cd / 2 + 0.2, st.z[i]) - st.z[i]) * dt * 1.6
      }
      if (st.y[i] > yC + 3.6 || st.age[i] > 9) {
        const bx = burnerX[Math.floor(Math.random() * 6)]
        st.x[i] = bx + (Math.random() - 0.5) * 0.6; st.y[i] = yR + 0.3 + Math.random() * fh * 0.6; st.z[i] = -0.6 - Math.random() * 1.2; st.age[i] = 0
      }
      pos[i * 3] = st.x[i]; pos[i * 3 + 1] = st.y[i]; pos[i * 3 + 2] = st.z[i]
      const hgtF = (st.y[i] - yR) / (h + 3.4)
      const hot = Math.max(0, 1 - hgtF * 1.3)
      sz[i] = 0.35 + hgtF * 0.6
      col[i * 4] = 1.0; col[i * 4 + 1] = 0.35 + 0.35 * hot; col[i * 4 + 2] = 0.12 + 0.1 * hot
      col[i * 4 + 3] = (0.05 + 0.32 * hot) * (0.5 + 0.5 * fr) * Math.min(1, st.age[i] * 2)
    }
    flue.attributes.position.needsUpdate = true
    flue.attributes.aSize.needsUpdate = true
    flue.attributes.aColor.needsUpdate = true
  })

  const tag = (pos, text, cls = '') => (
    <Html position={pos} center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
      <div className={`ntag ${cls}`}>{text}</div>
    </Html>
  )
  const xOut = -w / 2 + 1.7 + (w - 3.4)
  return (
    <group position={u.pos}>
      {Object.entries(lining).map(([k, g]) => <mesh key={k} geometry={g} material={k === 'refractory' ? glowMat : mats[k]} receiveShadow />)}
      <mesh geometry={coil.geo} material={coilMat} />
      <primitive object={pbeads} />
      {burnerX.map((x, i) => (
        <group key={i} ref={(g) => (flames.current[i] = g)} position={[x, yR + 0.25, -1.2]}>
          <mesh geometry={flameGeo} material={flameOuter} renderOrder={6} />
          <mesh geometry={flameGeo} material={flameInner} scale={[0.5, 0.65, 0.5]} renderOrder={7} />
        </group>
      ))}
      <points geometry={flue} material={flueMat} frustumCulled={false} renderOrder={8} />
      <pointLight color="#ff7a30" intensity={45 * (params.fired / FURN.firedDesign)} distance={16} decay={2} position={[0, yR + 2.5, -1.4]} />
      {tag([-w / 2 + 1.7, yR + h + 1.3, 0.2], `EDC ${lang === 'th' ? 'เข้า' : 'in'} ${FURN.Tin} °C`, 'warm')}
      {tag([xOut, yR + h + 1.3, 0.2], `COT ${res.COT.toFixed(0)} °C`, 'hot')}
      {tag([0, yR + 0.9, 0.3], lang === 'th' ? 'หัวเผาพื้น' : 'Floor burners')}
      {tag([0, yC + 1.7, 0.3], lang === 'th' ? 'ส่วนพาความร้อน (convection)' : 'Convection bank')}
    </group>
  )
}
