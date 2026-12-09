// Shared helpers for cut-away models: the section plane is z = 0 and the front half
// (z > 0) is removed. Cut faces are painted in the classic engineering-cutaway orange.
import * as THREE from 'three'
import { PALETTE } from '../materials.js'

export function cutMaterials() {
  const ds = THREE.DoubleSide
  return {
    shell: new THREE.MeshStandardMaterial({ color: PALETTE.shell, roughness: 0.55, metalness: 0.05, side: ds }),
    inner: new THREE.MeshStandardMaterial({ color: '#d8d0c2', roughness: 0.7, metalness: 0.1, side: ds }),
    cut: new THREE.MeshStandardMaterial({ color: PALETTE.cut, roughness: 0.5, side: ds }),
    grey: new THREE.MeshStandardMaterial({ color: PALETTE.grey, roughness: 0.45, metalness: 0.35, side: ds }),
    steel: new THREE.MeshStandardMaterial({ color: PALETTE.steel, roughness: 0.55, metalness: 0.25 }),
    dark: new THREE.MeshStandardMaterial({ color: PALETTE.dark, roughness: 0.6, metalness: 0.2, side: ds }),
    concrete: new THREE.MeshStandardMaterial({ color: PALETTE.concrete, roughness: 0.95 }),
    alu: new THREE.MeshStandardMaterial({ color: PALETTE.alu, roughness: 0.32, metalness: 0.55, side: ds }),
    white: new THREE.MeshStandardMaterial({ color: PALETTE.white, roughness: 0.48, side: ds }),
    blue: new THREE.MeshStandardMaterial({ color: PALETTE.blue, roughness: 0.45, side: ds }),
    rail: new THREE.MeshStandardMaterial({ color: PALETTE.rail, roughness: 0.6 }),
    grate: new THREE.MeshStandardMaterial({ color: PALETTE.grate, roughness: 0.85 }),
    copper: new THREE.MeshStandardMaterial({ color: '#c58d63', roughness: 0.35, metalness: 0.6, side: ds }),
    refractory: new THREE.MeshStandardMaterial({ color: '#e2b48e', roughness: 0.92, side: ds }),
  }
}

// half cylinder (z ≤ 0) with its axis along x
export function halfCylX(R, L, seg = 40, open = true) {
  const g = new THREE.CylinderGeometry(R, R, L, seg, 1, open, Math.PI / 2, Math.PI)
  g.rotateZ(Math.PI / 2)
  return g
}
// half cylinder (z ≤ 0), axis along y, base at y = 0
export function halfCylY(R, H, seg = 40, open = true) {
  const g = new THREE.CylinderGeometry(R, R, H, seg, 1, open, Math.PI / 2, Math.PI)
  g.translate(0, H / 2, 0)
  return g
}
export function halfLathe(profile, seg = 40) {
  return new THREE.LatheGeometry(profile, seg, Math.PI / 2, Math.PI)
}

// flat cut face for a revolved wall: outer profile (r,y) with wall thickness t,
// mirrored to both sides of the axis on the plane z = 0
export function cutFace(profile, t) {
  const outer = profile.map((p) => new THREE.Vector2(p.x, p.y))
  const inner = profile.map((p) => new THREE.Vector2(Math.max(0, p.x - t), p.y)).reverse()
  const shape = new THREE.Shape([...outer, ...inner])
  const g1 = new THREE.ShapeGeometry(shape, 1)
  const g2 = g1.clone()
  g2.scale(-1, 1, 1)
  return [g1, g2]
}

// section of a segmental baffle in the y–z plane (z ≤ 0 half), as an extruded plate
export function bafflePlate(R, cutFrac, windowAtBottom, thickness = 0.012) {
  // shape coords: u = world z (≤ 0 half), v = world y. Window = removed circular segment.
  const h = R - cutFrac * 2 * R // |v| of the chord
  const a = Math.asin(h / R)
  const pts = []
  if (windowAtBottom) {
    // chord at v = -h; keep v ≥ -h. Arc from (−√, −h) round the left side up to the top.
    pts.push(new THREE.Vector2(0, -h))
    const start = Math.PI + a, end = Math.PI / 2
    for (let i = 0; i <= 28; i++) {
      const t = start + (end - start) * (i / 28)
      pts.push(new THREE.Vector2(R * Math.cos(t), R * Math.sin(t)))
    }
  } else {
    // chord at v = +h; keep v ≤ h. Arc from the bottom round the left side up to (−√, h).
    pts.push(new THREE.Vector2(0, h))
    const start = Math.PI - a, end = 1.5 * Math.PI
    for (let i = 0; i <= 28; i++) {
      const t = start + (end - start) * (i / 28)
      pts.push(new THREE.Vector2(R * Math.cos(t), R * Math.sin(t)))
    }
  }
  const shape = new THREE.Shape(pts)
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 4 })
  g.rotateY(-Math.PI / 2) // shape x -> world z, extrude z -> world -x
  g.translate(thickness / 2, 0, 0)
  return g
}

export const toLin = (c) => Math.pow(c, 2.2)
