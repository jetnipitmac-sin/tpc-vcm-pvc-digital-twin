// Clickable units: each gets its own merged meshes + cloned materials so hover can tint it.
import { useMemo, useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Builder } from './geo.js'
import * as EQ from './equipment.js'
import { cloneForUnit } from './materials.js'
import { UNITS } from '../data/plant.js'
import { useStore } from '../store.js'
import { registry } from './registry.js'

export function buildUnitGeometry(u) {
  const b = new Builder()
  let info = { top: 10 }
  const p = u.p
  switch (u.kind) {
    case 'sphere': info = EQ.sphere(b, p); break
    case 'bullets': info = EQ.bullets(b, p); break
    case 'vessel': info = EQ.verticalVessel(b, { ...p, nozzles: 3 }); break
    case 'column': info = EQ.verticalVessel(b, { ...p, nozzles: 4, ladderA: 0.3 * Math.PI }); break
    case 'furnace': info = EQ.furnace(b, p); break
    case 'hx': info = EQ.heatExchanger(b, p); break
    case 'reactor': info = EQ.pvcReactor(b, p); break
    case 'dryer': info = EQ.dryer(b, p); break
    case 'silo': info = EQ.silo(b, p); break
    case 'tank': info = EQ.storageTank(b, p); break
    case 'coolingTower': info = EQ.coolingTower(b, p); break
    case 'flare': info = EQ.flare(b, p); break
    case 'building': info = EQ.building(b, p); break
    default: break
  }
  return { geo: b.build(), info }
}

const HOVER = new THREE.Color('#ff8a3d')

function Unit({ u, built, baseMats }) {
  const isSel = useStore((s) => s.selected === u.id)
  const isHover = useStore((s) => s.hovered === u.id)
  const select = useStore((s) => s.select)
  const setHovered = useStore((s) => s.setHovered)
  const mats = useMemo(() => cloneForUnit(baseMats, Object.keys(built.geo)), [baseMats, built])
  const hidden = isSel && u.cut === 'hx'
  // other cut-aways keep the exterior but slice it on the section plane z = unit z
  const clip = isSel && !!u.cut && u.cut !== 'hx'
  useEffect(() => {
    for (const [k, m] of Object.entries(mats)) {
      if (k === 'ember' || k === 'lamp' || !m.emissive) continue
      if (clip) { m.emissive.setRGB(0, 0, 0); continue }
      if (isHover || isSel) { m.emissive.copy(HOVER); m.emissiveIntensity = isSel ? 0.12 : 0.22 }
      else { m.emissive.setRGB(0, 0, 0); m.emissiveIntensity = 1 }
    }
  }, [isHover, isSel, clip, mats])
  useEffect(() => {
    const planes = clip ? [new THREE.Plane(new THREE.Vector3(0, 0, -1), u.pos[2])] : null
    for (const m of Object.values(mats)) {
      m.clippingPlanes = planes
      m.clipShadows = true
      m.side = clip ? THREE.DoubleSide : THREE.FrontSide
      m.needsUpdate = true
    }
  }, [clip, mats, u.pos])
  // keep cloned glow materials in step with the animated base ones
  useFrame(() => {
    if (mats.ember) mats.ember.emissiveIntensity = baseMats.ember.emissiveIntensity
    if (mats.lamp) mats.lamp.emissiveIntensity = baseMats.lamp.emissiveIntensity
  })
  return (
    <group
      position={u.pos}
      visible={!hidden}
      onPointerOver={(e) => { e.stopPropagation(); setHovered(u.id); document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { setHovered(null); document.body.style.cursor = '' }}
      onClick={(e) => { e.stopPropagation(); if (e.delta < 4) select(u.id) }}
    >
      {Object.entries(built.geo).map(([k, g]) => (
        <mesh key={k} geometry={g} material={mats[k]} castShadow={k !== 'ember' && k !== 'lamp'} receiveShadow />
      ))}
    </group>
  )
}

export function Units({ mats, builtUnits }) {
  return UNITS.map((u) => <Unit key={u.id} u={u} built={builtUnits[u.id]} baseMats={mats} />)
}

export function useBuiltUnits() {
  return useMemo(() => {
    const out = {}
    for (const u of UNITS) out[u.id] = buildUnitGeometry(u)
    registry.built = out
    return out
  }, [])
}

// world-space anchor (label / camera target) for a unit
export function unitAnchor(u, built) {
  const top = built?.info?.top ?? 10
  return [u.pos[0], u.pos[1] + top, u.pos[2]]
}
