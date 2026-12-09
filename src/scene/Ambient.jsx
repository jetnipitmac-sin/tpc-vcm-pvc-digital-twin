// Life on the board: cooling-tower fans and vapour plume, flare flame, furnace flicker,
// aviation lamps and tanker trucks circulating on the roads.
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Builder } from './geo.js'
import * as EQ from './equipment.js'
import { UNIT_BY_ID } from '../data/plant.js'
import { useStore } from '../store.js'

// ---------------------------------------------------------------------------------------
// soft particle material (world-size points, per-point alpha)
export function makeSoftPoints(color = '#ffffff', blending = THREE.NormalBlending) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uScale: { value: 800 }, uMax: { value: 160 } },
    vertexShader: /* glsl */ `
      attribute float aSize; attribute float aAlpha; varying float vAlpha;
      uniform float uScale; uniform float uMax;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = min(aSize * uScale / max(-mv.z, 0.1), uMax);
        gl_Position = projectionMatrix * mv;
        vAlpha = aAlpha;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; varying float vAlpha;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.05, d);
        if (a * vAlpha < 0.003) discard;
        gl_FragColor = vec4(uColor, a * vAlpha);
      }`,
    transparent: true,
    depthWrite: false,
    blending,
  })
}

export function usePointScale(mat) {
  const { size, camera, gl } = useThree()
  useFrame(() => {
    const h = size.height * gl.getPixelRatio()
    mat.uniforms.uScale.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))
    mat.uniforms.uMax.value = h * 0.14
  })
}

// ---------------------------------------------------------------------------------------
function Plume({ origins, count = 70, color = '#f7f4ef', rise = 2.6, spread = 1.4, life = 9, size0 = 3, size1 = 9, alpha = 0.32, wind = [1.4, 0, -0.5] }) {
  const mat = useMemo(() => makeSoftPoints(color), [color])
  usePointScale(mat)
  const geo = useMemo(() => {
    const n = origins.length * count
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3))
    g.setAttribute('aSize', new THREE.Float32BufferAttribute(new Float32Array(n), 1))
    g.setAttribute('aAlpha', new THREE.Float32BufferAttribute(new Float32Array(n), 1))
    g.userData.age = Float32Array.from({ length: n }, () => Math.random() * life)
    g.userData.seed = Float32Array.from({ length: n }, () => Math.random())
    return g
  }, [origins, count, life])
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const pos = geo.attributes.position.array, sz = geo.attributes.aSize.array, al = geo.attributes.aAlpha.array
    const age = geo.userData.age, seed = geo.userData.seed
    for (let i = 0; i < age.length; i++) {
      age[i] += dt
      if (age[i] > life) age[i] -= life
      const t = age[i] / life
      const o = origins[i % origins.length]
      const s = seed[i]
      const a = s * 6.283
      const r = spread * (0.3 + t * 1.6)
      pos[i * 3] = o[0] + Math.cos(a) * r * 0.6 + wind[0] * age[i]
      pos[i * 3 + 1] = o[1] + rise * age[i] * (1 - t * 0.35)
      pos[i * 3 + 2] = o[2] + Math.sin(a) * r * 0.6 + wind[2] * age[i]
      sz[i] = size0 + (size1 - size0) * t
      al[i] = alpha * Math.min(1, t * 6) * (1 - t) * (0.6 + 0.4 * s)
    }
    geo.attributes.position.needsUpdate = true
    geo.attributes.aSize.needsUpdate = true
    geo.attributes.aAlpha.needsUpdate = true
  })
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />
}

// ---------------------------------------------------------------------------------------
function Fans({ fans, mats }) {
  const refs = useRef([])
  const blade = useMemo(() => {
    const b = new Builder()
    const R = fans[0]?.[3] ?? 2.5
    for (let k = 0; k < 3; k++) b.box('dark', [0.42, 0.07, 2 * R * 0.95], [0, 0, 0], [0.12, (k * Math.PI) / 3, 0])
    b.cylY('steel', 0, -0.15, 0, 0.32, 0.3, 14)
    return b.build()
  }, [fans])
  useFrame((_, dt) => refs.current.forEach((r, i) => r && (r.rotation.y += Math.min(dt, 0.05) * (5.5 + i * 0.4))))
  return fans.map(([x, y, z], i) => (
    <group key={i} ref={(r) => (refs.current[i] = r)} position={[x, y, z]}>
      {Object.entries(blade).map(([k, g]) => <mesh key={k} geometry={g} material={mats[k]} />)}
    </group>
  ))
}

// ---------------------------------------------------------------------------------------
function FlareFlame({ pos }) {
  const g = useRef()
  const light = useRef()
  const geo = useMemo(() => {
    const pts = []
    for (let i = 0; i <= 16; i++) {
      const t = i / 16
      const r = Math.sin(Math.PI * Math.pow(t, 0.7)) * (1 - t * 0.55)
      pts.push(new THREE.Vector2(Math.max(0.001, r), t * 3.2))
    }
    return new THREE.LatheGeometry(pts, 20)
  }, [])
  const outer = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff6a1c').multiplyScalar(2.6), transparent: true, opacity: 0.85, depthWrite: false, toneMapped: true }), [])
  const inner = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd27a').multiplyScalar(3.2), transparent: true, opacity: 0.95, depthWrite: false }), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const f = 1 + 0.12 * Math.sin(t * 13.1) + 0.08 * Math.sin(t * 7.7 + 1.3) + 0.05 * Math.sin(t * 23.0)
    if (g.current) {
      g.current.scale.set(0.9 + 0.05 * Math.sin(t * 9), f, 0.9 + 0.05 * Math.cos(t * 8))
      g.current.rotation.z = -0.35 + 0.06 * Math.sin(t * 2.1)
      g.current.rotation.x = 0.12 + 0.04 * Math.sin(t * 1.7)
    }
    if (light.current) light.current.intensity = 60 * f
  })
  return (
    <group position={pos}>
      <group ref={g}>
        <mesh geometry={geo} material={outer} renderOrder={6} />
        <mesh geometry={geo} material={inner} scale={[0.5, 0.62, 0.5]} renderOrder={7} />
      </group>
      <pointLight ref={light} color="#ff8a3a" intensity={60} distance={28} decay={2} position={[0, 1.5, 0]} />
    </group>
  )
}

// ---------------------------------------------------------------------------------------
function Trucks({ mats }) {
  // trucks drive past the exchanger bay — hide them while a cut-away is open
  const cut = useStore((s) => !!s.selected && !!UNIT_BY_ID[s.selected]?.cut)
  const parts = useMemo(() => {
    const b = new Builder()
    EQ.truck(b, 'tanker')
    return b.build()
  }, [])
  const curve = useMemo(() => {
    const c = (x, z) => new THREE.Vector3(x, 0.08, z)
    // keep-left loop (Thailand): south road westbound lane, west road, internal road, east road
    const pts = [c(58, 42.4), c(0, 42.4), c(-58, 42.4), c(-60.4, 40.5), c(-60.4, 16), c(-58, 12.6), c(0, 12.6), c(58, 12.6), c(60.4, 15), c(60.4, 40.4)]
    return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.15)
  }, [])
  const refs = useRef([])
  const len = useMemo(() => curve.getLength(), [curve])
  useFrame(({ clock }) => {
    refs.current.forEach((r, i) => {
      if (!r) return
      const u = ((clock.elapsedTime * 7.5) / len + i * 0.5) % 1
      const p = curve.getPointAt(u)
      const tng = curve.getTangentAt(u)
      r.position.copy(p)
      r.rotation.y = Math.atan2(-tng.z, tng.x)
    })
  })
  return [0, 1].map((i) => (
    <group key={i} ref={(r) => (refs.current[i] = r)} visible={!cut}>
      {Object.entries(parts).map(([k, g]) => (
        <mesh key={k} geometry={g} material={mats[k]} />
      ))}
    </group>
  ))
}

// ---------------------------------------------------------------------------------------
export function Ambient({ mats, builtUnits }) {
  const ct = UNIT_BY_ID['CT-901']
  const fl = UNIT_BY_ID['FL-901']
  const fu = UNIT_BY_ID['F-201']
  const fans = useMemo(() => builtUnits['CT-901'].info.fans.map(([x, y, z, r]) => [x + ct.pos[0], y + ct.pos[1], z + ct.pos[2], r]), [builtUnits, ct])
  const plumeOrigins = useMemo(() => fans.map(([x, y, z]) => [x, y + 1.2, z]), [fans])
  const fi = builtUnits['F-201'].info
  const stackTop = useMemo(() => [[fu.pos[0], fi.stackH + 0.5, fu.pos[2] + fi.stackZ]], [fu, fi])
  const tip = builtUnits['FL-901'].info.tip
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    mats.lamp.emissiveIntensity = (t % 1.6) < 0.5 ? 3.2 : 0.25
    mats.ember.emissiveIntensity = 2.4 + 0.35 * Math.sin(t * 9.3) + 0.25 * Math.sin(t * 15.1 + 2)
  })
  return (
    <>
      <Fans fans={fans} mats={mats} />
      <Plume origins={plumeOrigins} count={46} rise={2.4} spread={2.6} life={9} size0={4} size1={11} alpha={0.36} wind={[0.9, 0, -0.35]} />
      <Plume origins={stackTop} count={36} color="#b9b3aa" rise={1.8} spread={0.9} life={10} size0={2} size1={7} alpha={0.22} wind={[1.1, 0, -0.4]} />
      <FlareFlame pos={[fl.pos[0] + tip[0], tip[1], fl.pos[2] + tip[2]]} />
      <Trucks mats={mats} />
    </>
  )
}
