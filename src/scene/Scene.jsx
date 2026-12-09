import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { CameraControls, Bvh, PerformanceMonitor } from '@react-three/drei'
import { EffectComposer, N8AO, Bloom, ToneMapping, SMAA, Vignette, BrightnessContrast } from '@react-three/postprocessing'
import { ToneMappingMode, SMAAPreset } from 'postprocessing'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { makeMaterials, PALETTE, flowUniforms, cloneForUnit } from './materials.js'
import { buildStatic, buildReactorStructure } from './layout.js'
import { Units, useBuiltUnits } from './Units.jsx'
import { Ambient } from './Ambient.jsx'
import { Labels } from './Labels.jsx'
import { Cutaway } from './cutaways/Cutaway.jsx'
import { Snapshot } from './Snapshot.jsx'
import { UNIT_BY_ID } from '../data/plant.js'
import { useStore } from '../store.js'
import { registry } from './registry.js'
import { isMobileNow } from '../ui/useMobile.js'

export const HOME = { pos: [86, 92, 128], target: [3, 0, 1] }

function Env() {
  const { gl, scene } = useThree()
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl)
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    scene.environmentIntensity = 0.55
    return () => { env.dispose(); pm.dispose() }
  }, [gl, scene])
  return null
}

const SUN_DIR = new THREE.Vector3(-70, 120, 55).normalize()

function Lights() {
  const ref = useRef()
  const selected = useStore((s) => s.selected)
  useEffect(() => {
    const l = ref.current
    if (!l) return
    const c = l.shadow.camera
    const u = selected ? UNIT_BY_ID[selected] : null
    if (u) {
      // close-up: squeeze the 4k shadow map onto ~30 m around the unit → ~1 cm texels, crisp edges
      const top = registry.built?.[u.id]?.info?.top ?? 12
      const half = u.kind === 'furnace' ? 24 : u.kind === 'column' ? Math.max(15, top * 0.7) : 15
      const t = new THREE.Vector3(u.pos[0], Math.min(top * 0.4, 10), u.pos[2])
      l.position.copy(t).addScaledVector(SUN_DIR, 140)
      l.target.position.copy(t)
      c.left = -half; c.right = half; c.top = half; c.bottom = -half; c.near = 50; c.far = 260
      l.shadow.normalBias = 0.012
      l.shadow.bias = -0.0001
    } else {
      l.position.set(-70, 120, 55)
      l.target.position.set(0, 0, 0)
      c.left = -88; c.right = 88; c.top = 70; c.bottom = -70; c.near = 10; c.far = 360
      l.shadow.normalBias = 0.035
      l.shadow.bias = -0.00025
    }
    l.target.updateMatrixWorld()
    c.updateProjectionMatrix()
  }, [selected])
  return (
    <>
      <hemisphereLight args={['#fff7ec', '#9c9488', 0.98]} />
      <directionalLight
        ref={ref}
        position={[-70, 120, 55]}
        intensity={2.85}
        color="#fff1df"
        castShadow
        shadow-mapSize={isMobileNow() ? [2048, 2048] : [4096, 4096]}
        shadow-bias={-0.00025}
        shadow-normalBias={0.035}
      />
      <directionalLight position={[80, 40, -60]} intensity={0.35} color="#dfe8f2" />
    </>
  )
}

// Shift the projection centre so the orbit target sits in the middle of the screen area
// NOT covered by UI panels (right card on desktop, bottom sheet on phones). Orbiting
// still pivots around the unit because only the projection window moves.
function ViewOffset() {
  const { camera, size } = useThree()
  const controls = useThree((s) => s.controls)
  const cur = useRef({ x: 0, y: 0 })
  useFrame((_, dt) => {
    // Adaptive near plane (2 % of the orbit distance). With a fixed 0.15 m near plane the
    // overview camera (~280 m out) had ~3 cm of depth precision, so the board's drop shadow,
    // roads, pads and markings (1–6 cm apart) z-fought and flickered whenever the view moved.
    const dist = controls?.distance ?? camera.position.length()
    const near = THREE.MathUtils.clamp(dist * 0.02, 0.12, 8)
    if (Math.abs(camera.near - near) > near * 0.04) { camera.near = near; camera.updateProjectionMatrix() }
    const sel = useStore.getState().selected
    // stills have no UI panel, so a snapshot renders the unit centred (snap, no easing)
    const snap = registry.snapshotting
    const tx = sel && !snap ? registry.inset.right / 2 : 0
    const ty = sel && !snap ? registry.inset.bottom / 2 : 0
    const k = snap ? 1 : Math.min(1, dt * 5)
    cur.current.x += (tx - cur.current.x) * k
    cur.current.y += (ty - cur.current.y) * k
    const { x, y } = cur.current
    if (Math.abs(x) < 0.3 && Math.abs(y) < 0.3 && tx === 0 && ty === 0) {
      if (camera.view?.enabled) camera.clearViewOffset()
      return
    }
    camera.setViewOffset(size.width, size.height, x, y, size.width, size.height)
  })
  return null
}

// The plant is static, so the 4k shadow map is re-rendered on demand: a burst after any
// selection change, every 30 frames while a cut-away is open, every frame during a 4K still.
function ShadowControl() {
  const gl = useThree((s) => s.gl)
  const selected = useStore((s) => s.selected)
  const burst = useRef(0)
  const tick = useRef(0)
  useEffect(() => { gl.shadowMap.autoUpdate = false; burst.current = 30 }, [gl, selected])
  useFrame(() => {
    tick.current++
    if (burst.current > 0 || registry.snapshotting) { burst.current = Math.max(0, burst.current - 1); gl.shadowMap.needsUpdate = true }
    else if (selected && tick.current % 30 === 0) gl.shadowMap.needsUpdate = true
  })
  return null
}

function ReactorStructure({ mats }) {
  const geo = useMemo(buildReactorStructure, [])
  const own = useMemo(() => cloneForUnit(mats, Object.keys(geo)), [mats, geo])
  const cut = useStore((s) => !!s.selected && UNIT_BY_ID[s.selected]?.cut === 'reactor')
  useEffect(() => {
    const planes = cut ? [new THREE.Plane(new THREE.Vector3(0, 0, -1), -15.2)] : null
    for (const m of Object.values(own)) { m.clippingPlanes = planes; m.clipShadows = true; m.needsUpdate = true }
  }, [cut, own])
  return Object.entries(geo).map(([k, g]) => <mesh key={k} geometry={g} material={own[k]} castShadow receiveShadow />)
}

// soft drop shadow under the diorama board (the backdrop itself receives no shadows)
function BoardShadow() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 256; c.height = 192
    const g = c.getContext('2d')
    g.filter = 'blur(14px)'
    g.fillStyle = '#000'
    g.fillRect(34, 30, 188, 132)
    const t = new THREE.CanvasTexture(c)
    return t
  }, [])
  return (
    <mesh rotation-x={-Math.PI / 2} position={[3, -2.71, 4]} renderOrder={-1}>
      <planeGeometry args={[178, 128]} />
      <meshBasicMaterial map={tex} color="#2a241c" transparent opacity={0.42} depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
    </mesh>
  )
}

function Plant() {
  const mats = useMemo(makeMaterials, [])
  const staticGeo = useMemo(buildStatic, [])
  const builtUnits = useBuiltUnits()
  useFrame((_, dt) => {
    flowUniforms.uTime.value += Math.min(dt, 0.05)
  })
  const flowOn = useStore((s) => s.flowOn)
  useEffect(() => { flowUniforms.uFlow.value = flowOn ? 1 : 0 }, [flowOn])
  return (
    <>
      {Object.entries(staticGeo).map(([k, g]) => (
        <mesh key={k} geometry={g} material={mats[k]} castShadow={k !== 'pad' && k !== 'pad2' && k !== 'asphalt' && k !== 'marking'} receiveShadow />
      ))}
      <ReactorStructure mats={mats} />
      <Bvh firstHitOnly>
        <Units mats={mats} builtUnits={builtUnits} />
      </Bvh>
      <Ambient mats={mats} builtUnits={builtUnits} />
      <Labels builtUnits={builtUnits} />
      <Cutaway builtUnits={builtUnits} />
    </>
  )
}

// camera framing per unit
export function framing(u, built) {
  const [x, , z] = u.pos
  const top = built?.info?.top ?? 10
  switch (u.cut) {
    case 'hx': { const yc = built.info.yc; return { pos: [x + 1.2, yc + 2.0, z + 7.6], target: [x, yc - 0.05, z] } }
    case 'column': { const ym = top * 0.45; return { pos: [x - 1.4, ym + 1.8, z + 10.2], target: [x, ym, z] } }
    case 'reactor': { const yb = built.info.yB; return { pos: [x + 3.4, yb + 6.6, z + 14.2], target: [x, yb + 2.9, z] } }
    case 'furnace': return { pos: [x + 3, 13, z + 27], target: [x, 7.5, z] }
    default: {
      // units with tall neighbours to the south (stripper/dryer behind the PVC silos) are viewed from the north
      const d = Math.max(16, top * 1.9)
      const sz = u.viewFrom === 'north' ? -1 : 1
      return { pos: [x + d * 0.55, top * 0.6 + d * 0.5, z + sz * d * 0.85], target: [x, top * 0.42, z] }
    }
  }
}

function CameraRig() {
  const ref = useRef()
  const selected = useStore((s) => s.selected)
  const view = useStore((s) => s.view)
  const { camera, size } = useThree()
  const aspect = size.width / Math.max(1, size.height)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    if (import.meta.env.DEV) window.__controls = c
    // pull the camera back on narrow / portrait viewports so the subject still fits
    // free screen area once the panel is up (side card ≈ 380 px wide, phone sheet ≈ 220 px tall)
    const mobile = isMobileNow()
    const freeW = selected && !mobile ? size.width - 380 : size.width
    const freeH = selected && mobile ? size.height - 220 : size.height
    // portrait phones get a wider lens; pulling back also raises the camera so it looks
    // over buildings instead of skimming their roofs
    const fov = aspect < 0.85 ? 40 : 30
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix() }
    const lens = Math.tan(THREE.MathUtils.degToRad(15)) / Math.tan(THREE.MathUtils.degToRad(fov / 2))
    // base = the aspect ratio the framing was composed for (wide units ≈ 1.5, tall ≈ 0.6)
    const widen = (f, base) => {
      const kw = base / (freeW / size.height) // horizontal fit
      const kh = size.height / freeH // vertical room lost to a bottom sheet
      const k = Math.max(1, kw, kh) * lens
      const v = f.pos.map((p, i) => (p - f.target[i]) * k)
      const len = Math.hypot(...f.pos.map((p, i) => p - f.target[i]))
      if (k > 1) v[1] += (k - 1) * len * 0.4
      return v.map((d, i) => f.target[i] + d)
    }
    if (!selected) {
      c.setLookAt(...widen(HOME, 1.5), ...HOME.target, view > 0)
      c.minDistance = 20
      return
    }
    const u = UNIT_BY_ID[selected]
    const built = registry.built?.[selected]
    const f = framing(u, built)
    c.minDistance = u.cut ? 1.5 : 6
    const pos = widen(f, { hx: 1.5, furnace: 1.45, reactor: 0.75, column: 0.6 }[u.cut] ?? 1.2)
    const tgt = f.target
    c.setLookAt(...pos, ...tgt, true)
  }, [selected, view, selected ? 0 : Math.round(aspect * 4)]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { camera.far = 1500; camera.updateProjectionMatrix() }, [camera])
  return (
    <CameraControls
      ref={ref}
      makeDefault
      smoothTime={0.55}
      draggingSmoothTime={0.12}
      maxDistance={330}
      minDistance={20}
      maxPolarAngle={Math.PI * 0.47}
      dollySpeed={0.6}
      truckSpeed={1.4}
    />
  )
}

function Effects() {
  const selected = useStore((s) => s.selected)
  const close = !!(selected && UNIT_BY_ID[selected]?.cut)
  const mobile = isMobileNow()
  const hq = useStore((s) => s.hq) // true while a 4K still renders → full-res, high-quality AO
  const fx = useStore((s) => s.fx) // dev switches, e.g. useStore.setState({ fx: { ao: false } })
  // @react-three/postprocessing only resizes its buffers when the CSS size changes. When the
  // pixel ratio changes (adaptive quality, 4K snapshot) the effect buffers kept the old
  // resolution and stale, misaligned frames bled through as "ghost" copies → resize on dpr too.
  const composer = useRef()
  const size = useThree((s) => s.size)
  const dpr = useThree((s) => s.viewport.dpr)
  useEffect(() => { composer.current?.setSize(size.width, size.height) }, [dpr, size])
  return (
    <EffectComposer ref={composer} multisampling={0} disableNormalPass>
      {fx?.ao !== false && <N8AO halfRes={!hq} quality={hq ? 'high' : mobile ? 'performance' : 'medium'} aoRadius={close ? 0.7 : 3.2} distanceFalloff={close ? 0.4 : 0.8} intensity={close ? 1.7 : 2.5} color="#2b2620" />}
      {fx?.bloom !== false && <Bloom mipmapBlur luminanceThreshold={1.0} luminanceSmoothing={0.2} intensity={0.6} radius={0.5} />}
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      <BrightnessContrast brightness={-0.01} contrast={0.08} />
      <SMAA preset={SMAAPreset.HIGH} />
      <Vignette offset={0.3} darkness={0.34} />
    </EffectComposer>
  )
}

export default function Scene() {
  const clear = useStore((s) => s.clear)
  // Render at the screen's real pixel density (retina = 2) so edges stay crisp; the adaptive
  // monitor may trade resolution for frame rate but never drops below 1.25× (sub-native = blurry).
  const DPR_MAX = Math.min(window.devicePixelRatio || 1, 2)
  const DPR_MIN = Math.min(DPR_MAX, 1.25)
  const [dpr, setDpr] = useState(DPR_MAX)
  return (
    <Canvas
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={dpr}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      camera={{ fov: 30, position: HOME.pos, near: 0.15, far: 1200 }}
      onCreated={({ gl, scene, camera }) => { gl.localClippingEnabled = true; if (import.meta.env.DEV) window.__three = { gl, scene, camera } }}
      onPointerMissed={(e) => { if (e.button === 0 && e.detail === 2) clear() }}
    >
      <color attach="background" args={[PALETTE.bg]} />
      <fog attach="fog" args={[PALETTE.bg, 260, 620]} />
      <Env />
      <Lights />
      <mesh rotation-x={-Math.PI / 2} position={[0, -2.76, 0]}>
        <planeGeometry args={[2000, 2000]} />
        <meshStandardMaterial color={PALETTE.table} roughness={1} />
      </mesh>
      <BoardShadow />
      <Suspense fallback={null}>
        <Plant />
      </Suspense>
      <CameraRig />
      <ViewOffset />
      <ShadowControl />
      <Snapshot setDpr={setDpr} />
      <PerformanceMonitor
        factor={1}
        ms={500}
        iterations={8}
        // fixed targets: drei estimates 'refresh rate' from observed frames, so a slow GPU
        // looked like a 20 Hz screen and never triggered a decline
        bounds={() => [42, 57]}
        flipflops={3}
        onChange={({ factor }) => {
          // ignore start-up shader compiles and hidden/background tabs (their rAF is throttled)
          if (document.hidden || registry.snapshotting || performance.now() < 8000) return
          setDpr(+(DPR_MIN + (DPR_MAX - DPR_MIN) * factor).toFixed(2))
        }}
        onFallback={() => setDpr(DPR_MIN)}
      />
      <Effects />
    </Canvas>
  )
}
