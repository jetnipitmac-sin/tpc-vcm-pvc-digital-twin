// Parametric equipment library. Every builder works in the unit's local frame
// (origin = footprint centre on grade, +y up) and returns anchor info for labels/camera.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { vesselProfile, ladder, ringPlatform, railArc, railLine, deck, stair, nozzle, pipe, prim, V2 } from './geo.js'

const TAU = Math.PI * 2

export function vLadder(b, cx, cz, R, a, y0, y1, cage = true) {
  ladder(b, cx + Math.cos(a) * (R + 0.2), y0, y1, cz + Math.sin(a) * (R + 0.2), Math.PI / 2 - a, { cage })
}

function insulationBands(b, R, y0, y1, step = 2.6, mat = 'shell') {
  for (let y = y0 + step; y < y1 - 0.4; y += step) b.cylY(mat, 0, y, 0, R + 0.025, 0.1, 40, true)
}

// ------------------------------------------------------------------------------------
// vertical vessel / column (skirt + 2:1 heads + platforms + ladder + nozzles)
export function verticalVessel(b, { r, h, skirt = 2.5, platforms, ladderA = 0.35 * Math.PI, mat = 'white', davit = true, bands = true, nozzles = 3 }) {
  const yT = skirt + r / 2 // bottom tangent line
  // skirt runs up to the bottom tangent line (welded to the shell) so the head is enclosed;
  // a flat ring closes the small step between skirt and shell
  b.cylY('concrete', 0, 0, 0, r + 0.05, yT + 0.04, 40, true)
  b.addGeo('concrete', new THREE.RingGeometry(r - 0.08, r + 0.07, 40).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(0, yT + 0.04, 0))
  b.cylY('steel', 0, yT - 0.12, 0, r + 0.08, 0.16, 40, true) // skirt-to-shell weld band
  b.cylY('steel', 0, 0, 0, r + 0.25, 0.25, 40) // base ring
  // access manway in the skirt
  b.box('dark', [0.7, 0.9, 0.16], [Math.cos(ladderA + 2.4) * (r + 0.04), 0.95, Math.sin(ladderA + 2.4) * (r + 0.04)], [0, -(ladderA + 2.4) + Math.PI / 2, 0])
  b.lathe(mat, vesselProfile(r, h), [0, yT, 0], [0, 0, 0], 44)
  if (bands) insulationBands(b, r, yT, yT + h)
  const top = yT + h + r / 2
  const plats = platforms ?? defaultPlatforms(yT, h)
  // platforms span 3/4 turn centred on the ladder side
  plats.forEach((y, i) => {
    const a0 = ladderA - Math.PI * 0.55 + (i % 2) * 0.4
    ringPlatform(b, 0, 0, r + 0.08, 1.15, y, a0, a0 + Math.PI * 1.25)
  })
  vLadder(b, 0, 0, r, ladderA, 0.2, plats.length ? plats[plats.length - 1] + 1.1 : top)
  // top platform & davit
  ringPlatform(b, 0, 0, r * 0.25, Math.min(1.2, r * 0.7), top + 0.12, 0, TAU)
  if (davit) {
    const dx = Math.cos(ladderA + 0.9) * r * 0.6, dz = Math.sin(ladderA + 0.9) * r * 0.6
    b.rod('yellow', [dx, top, dz], [dx, top + 2.4, dz], 0.07, 8)
    b.rod('yellow', [dx, top + 2.4, dz], [dx * 2.2, top + 2.4, dz * 2.2], 0.06, 8)
  }
  // nozzles
  for (let i = 0; i < nozzles; i++) {
    const y = yT + h * (0.2 + 0.6 * (i / Math.max(1, nozzles - 1)))
    nozzle(b, 0, 0, r, y, ladderA + Math.PI * (0.6 + 0.35 * i), 0.13 + r * 0.03)
  }
  b.cylY('grey', 0, top - 0.2, 0, 0.15, 1.1, 12) // vent
  b.cylY('red', 0, top + 0.9, 0, 0.2, 0.25, 12)
  return { top, yT }
}

function defaultPlatforms(yT, h) {
  const out = []
  const n = Math.max(1, Math.floor(h / 6.5))
  for (let i = 1; i <= n; i++) out.push(yT + (h * i) / (n + 0.4))
  return out
}

// ------------------------------------------------------------------------------------
export function sphere(b, { r }) {
  const cy = r + 1.3
  b.sphere('white', [0, cy, 0], r, 48, 32)
  b.torus('grey', r + 0.02, 0.07, [0, cy, 0], [Math.PI / 2, 0, 0], TAU, 6, 64)
  const n = r > 5 ? 10 : 8
  const legs = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.15
    const x = Math.cos(a) * (r - 0.12), z = Math.sin(a) * (r - 0.12)
    legs.push([x, z])
    b.cylY('grey', x, 0.35, z, 0.26, cy - 0.35, 14)
    b.box('concrete', [0.95, 0.4, 0.95], [x, 0.2, z])
  }
  for (let i = 0; i < n; i++) {
    const [x0, z0] = legs[i], [x1, z1] = legs[(i + 1) % n]
    b.rod('steel', [x0, 0.7, z0], [x1, cy - r * 0.42, z1], 0.045, 5)
    b.rod('steel', [x1, 0.7, z1], [x0, cy - r * 0.42, z0], 0.045, 5)
  }
  // meridian stair from equator to top
  const as = 0.3 * Math.PI
  const ca = Math.cos(as), sa = Math.sin(as)
  const tx = -sa, tz = ca // tangent
  const rr = r + 0.4
  const railPts = (off, lift) => {
    const pts = []
    for (let k = 0; k <= 16; k++) {
      const th = (k / 16) * (Math.PI / 2 - 0.18)
      const rad = rr * Math.cos(th)
      pts.push(new THREE.Vector3(ca * rad + tx * off, cy + rr * Math.sin(th) + lift, sa * rad + tz * off))
    }
    return pts
  }
  for (const off of [-0.45, 0.45]) {
    b.addGeo('rail', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts(off, 0)), 24, 0.05, 5))
    b.addGeo('rail', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts(off, 1.0)), 24, 0.035, 5))
  }
  for (let k = 0; k < 22; k++) {
    const th = (k / 22) * (Math.PI / 2 - 0.18)
    const rad = rr * Math.cos(th)
    b.box('grate', [0.28, 0.04, 0.9], [ca * rad, cy + rr * Math.sin(th), sa * rad], [0, -as, 0])
  }
  vLadder(b, 0, 0, r + 0.25, as, 0.2, cy)
  ringPlatform(b, 0, 0, 0.01, 1.6, cy + r + 0.1, 0, TAU)
  b.cylY('red', 0.5, cy + r + 0.1, 0.2, 0.12, 0.6, 10)
  b.cylY('red', -0.4, cy + r + 0.1, -0.4, 0.12, 0.6, 10)
  // bottom outlet
  b.cylY('grey', 0, 0.4, 0, 0.18, cy - r + 0.2, 12)
  return { top: cy + r + 1.4, cy }
}

// ------------------------------------------------------------------------------------
export function bullets(b, { n = 3, r = 1.5, l = 11, spacing = 4.5 }) {
  const yc = r + 1.0
  const Ls = l - 2 * r * 0.5
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * spacing
    b.push([x, yc, 0])
    b.lathe('white', vesselProfile(r, Ls), [0, 0, -Ls / 2], [Math.PI / 2, 0, 0], 36)
    b.pop()
    for (const zz of [-Ls * 0.32, Ls * 0.32]) {
      b.box('concrete', [r * 1.7, yc - r * 0.55, 0.55], [x, (yc - r * 0.55) / 2, zz])
      b.box('steel', [r * 1.5, 0.12, 0.6], [x, yc - r * 0.62, zz])
    }
    for (const zz of [-Ls * 0.2, 0, Ls * 0.25]) b.cylY('white', x, yc + r - 0.1, zz, 0.12, 0.55, 10)
    b.cylY('red', x + 0.3, yc + r + 0.1, Ls * 0.1, 0.1, 0.5, 10)
  }
  // shared top walkway
  const y = yc + r + 0.35
  const w = (n - 1) * spacing + 1.2
  deck(b, -w / 2, w / 2, -0.6, 0.6, y, { rails: 'ns' })
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * spacing
    b.beam('steel', [x, yc + r - 0.2, 0], [x, y, 0], 0.12)
  }
  stair(b, w / 2 + 3.4, 0, 0, y, 3.4, 0.9, 'rail', Math.PI)
  return { top: y + 1.5 }
}

// ------------------------------------------------------------------------------------
export function furnace(b, { w = 16, d = 7, h = 9 }) {
  const yF = 2.3
  // legs and floor
  for (let x = -w / 2 + 0.3; x <= w / 2 - 0.29; x += (w - 0.6) / 4)
    for (const z of [-d / 2 + 0.3, d / 2 - 0.3]) b.box('steel', [0.4, yF, 0.4], [x, yF / 2, z])
  b.box('steel', [w + 0.2, 0.35, d + 0.2], [0, yF, 0])
  // burners under the floor (floor-fired)
  for (let i = 0; i < 6; i++) for (const z of [-1.2, 1.2]) {
    const x = -w / 2 + 1.6 + (i * (w - 3.2)) / 5
    b.cylY('dark', x, yF - 0.95, z, 0.28, 0.8, 12)
    b.cylY('ember', x, yF - 1.05, z, 0.16, 0.12, 10)
  }
  // radiant box
  b.addGeo('shell', new RoundedBoxGeometry(w, h, d, 2, 0.12), new THREE.Matrix4().makeTranslation(0, yF + h / 2 + 0.17, 0))
  const yR = yF + 0.17
  // stiffeners & buckstays
  for (let x = -w / 2 + 0.8; x < w / 2; x += 1.6) for (const s of [-1, 1]) b.box('steel', [0.14, h, 0.16], [x, yR + h / 2, s * (d / 2 + 0.07)])
  for (const y of [yR + h * 0.34, yR + h * 0.68]) for (const s of [-1, 1]) b.box('steel', [w + 0.1, 0.22, 0.2], [0, y, s * (d / 2 + 0.1)])
  for (const s of [-1, 1]) for (const z of [-d / 4, d / 4]) b.box('steel', [0.16, h, 0.14], [s * (w / 2 + 0.07), yR + h / 2, z])
  // peep doors (glow)
  for (let x = -w / 2 + 1.6; x < w / 2 - 0.5; x += 3.2) for (const y of [yR + 1.4, yR + h * 0.52]) for (const s of [-1, 1]) {
    b.box('dark', [0.42, 0.42, 0.08], [x, y, s * (d / 2 + 0.05)])
    b.box('ember', [0.2, 0.2, 0.06], [x, y, s * (d / 2 + 0.1)])
  }
  // convection section + hood
  const yC = yR + h
  const cw = w * 0.86, cd = d * 0.52, ch = 3.4
  b.addGeo('grey', new RoundedBoxGeometry(cw, ch, cd, 2, 0.08), new THREE.Matrix4().makeTranslation(0, yC + ch / 2, 0))
  for (let x = -cw / 2 + 0.6; x < cw / 2; x += 1.2) for (const s of [-1, 1]) b.box('steel', [0.1, ch, 0.12], [x, yC + ch / 2, s * (cd / 2 + 0.05)])
  // header boxes / crossovers
  for (const s of [-1, 1]) b.box('alu', [cw * 0.95, 0.6, 0.5], [0, yC + ch * 0.55, s * (cd / 2 + 0.45)])
  for (let i = 0; i < 4; i++) {
    const x = -cw / 2 + 1.5 + (i * (cw - 3)) / 3
    pipe(b, 'alu', [[x, yC + ch * 0.55, cd / 2 + 0.45], [x, yC + 0.5, cd / 2 + 0.45], [x, yC + 0.5, d / 2 + 0.6], [x, yC - 1.6, d / 2 + 0.6]], 0.13, { flangeEnds: false })
  }
  // hood -> breeching duct -> stack (stack sits north at z = -(d/2 + 3.5))
  const zs = -(d / 2 + 3.6)
  b.coneY('grey', 0, yC + ch, 0, cd * 0.5, 1.1, 1.6, 20)
  b.box('grey', [2.1, 1.8, -zs + 0.4], [0, yC + ch + 2.3, zs / 2])
  // stack
  const sh = 36
  b.coneY('grey', 0, 0, zs, 1.35, 1.0, sh, 28)
  b.box('concrete', [3.6, 0.5, 3.6], [0, 0.25, zs])
  b.cylY('red', 0, sh - 4.2, zs, 1.06, 1.3, 28)
  b.cylY('white', 0, sh - 2.9, zs, 1.04, 1.3, 28)
  b.cylY('red', 0, sh - 1.6, zs, 1.03, 1.3, 28)
  ringPlatform(b, 0, zs, 1.05, 1.0, sh - 5, 0, TAU)
  ladder(b, 0, 0.3, sh - 4.9, zs - 1.35, Math.PI, { cage: true })
  for (const a of [0, 2.1, 4.2]) b.box('lamp', [0.22, 0.22, 0.22], [Math.cos(a) * 1.1, sh + 0.1, zs + Math.sin(a) * 1.1])
  // access platforms
  const yP = yR + h * 0.5
  deck(b, -w / 2 - 0.2, w / 2 + 0.2, d / 2 + 0.2, d / 2 + 1.4, yP, { rails: 'sew' })
  deck(b, -w / 2 - 0.2, w / 2 + 0.2, -d / 2 - 1.4, -d / 2 - 0.2, yP, { rails: 'new' })
  deck(b, -w / 2 - 0.2, w / 2 + 0.2, d / 2 + 0.2, d / 2 + 1.4, yC + 0.3, { rails: 'sew' })
  for (const x of [-w / 2, 0, w / 2]) for (const s of [-1, 1]) b.beam('steel', [x, yP - 0.1, s * (d / 2 + 0.2)], [x, yP - 1.1, s * (d / 2 + 0.2)], 0.1)
  stair(b, -w / 2 - 2.6, d / 2 + 0.8, 0, yP, 3.4, 0.9, 'rail', 0)
  ladder(b, w / 2 + 0.6, yP, yC + 0.3, d / 2 + 0.8, Math.PI / 2, { cage: false })
  return { top: yC + ch + 3, yF, yR, yC, stackZ: zs, stackH: sh }
}

// ------------------------------------------------------------------------------------
export function heatExchanger(b, { L = 6, D = 1.0, color = 'shell' }) {
  const R = D / 2
  const yc = R + 0.95
  const rotZ = [0, 0, Math.PI / 2]
  b.add(color, prim.cyl(40), [0, yc, 0], rotZ, [R, L, R])
  // body flanges
  for (const x of [-L / 2, L / 2]) b.add('grey', prim.cyl(40), [x, yc, 0], rotZ, [R * 1.13, 0.16, R * 1.13])
  // channel heads + bonnets
  const chL = 0.75
  for (const s of [-1, 1]) {
    b.add('grey', prim.cyl(40), [s * (L / 2 + chL / 2), yc, 0], rotZ, [R * 1.02, chL, R * 1.02])
    b.add('grey', prim.cyl(40), [s * (L / 2 + chL), yc, 0], rotZ, [R * 1.13, 0.14, R * 1.13])
    b.lathe('grey', vesselProfile(R * 1.02, 0.001, { bottom: 'none', top: 'ellip' }), [s * (L / 2 + chL + 0.05), yc, 0], [0, 0, -s * Math.PI / 2], 36)
    // channel nozzle (up)
    b.cylY('white', s * (L / 2 + chL / 2), yc + R * 0.7, 0, 0.15, R * 0.3 + 0.42, 14)
    b.cylY('dark', s * (L / 2 + chL / 2), yc + R + 0.4, 0, 0.24, 0.1, 16)
  }
  // shell nozzles: inlet top-front, outlet bottom-rear
  b.cylY('white', -L / 2 + 0.7, yc + R * 0.7, 0, 0.17, R * 0.3 + 0.42, 14)
  b.cylY('dark', -L / 2 + 0.7, yc + R + 0.4, 0, 0.27, 0.1, 16)
  b.add('white', prim.cyl(14), [L / 2 - 0.7, yc - R * 0.9, 0.0], [0, 0, 0], [0.17, 0.45, 0.17])
  // saddles
  for (const x of [-L * 0.3, L * 0.3]) {
    b.box('concrete', [0.6, yc - R * 0.55, D * 1.05], [x, (yc - R * 0.55) / 2, 0])
    b.box('steel', [0.5, 0.12, D * 0.95], [x, yc - R * 0.6, 0])
    b.box('steel', [0.08, R * 0.6, D * 0.85], [x, yc - R * 0.35, 0])
  }
  // name plate
  b.box('alu', [0.5, 0.3, 0.02], [0, yc, R + 0.01])
  return { top: yc + R + 1.2, yc, R, L, chL }
}

// ------------------------------------------------------------------------------------
// PVC suspension reactor (the structure around it is built separately)
export const REACTOR_YB = 4.0
export function pvcReactor(b, { r = 2.2, h = 6.5 }) {
  const yB = REACTOR_YB
  b.lathe('white', vesselProfile(r, h), [0, yB, 0], [0, 0, 0], 48)
  // jacket (insulated, aluminium cladding)
  b.cylY('alu', 0, yB + 0.25, 0, r + 0.14, h * 0.82, 48, true)
  for (let y = yB + 0.9; y < yB + h * 0.82; y += 1.0) b.cylY('grey', 0, y, 0, r + 0.16, 0.05, 48, true)
  // support lugs
  const yL = yB + h * 0.55
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4
    b.box('steel', [0.5, 0.5, 0.5], [Math.cos(a) * (r + 0.35), yL, Math.sin(a) * (r + 0.35)], [0, -a, 0])
  }
  // drive: flange, gearbox, motor
  const top = yB + h + r / 2
  b.cylY('steel', 0, top - 0.1, 0, 0.55, 0.35, 24)
  b.box('steel', [1.0, 0.8, 1.0], [0, top + 0.65, 0])
  b.cylY('blue', 0, top + 1.05, 0, 0.42, 1.25, 24)
  b.cylY('dark', 0, top + 2.3, 0, 0.3, 0.12, 20)
  // top nozzles, manway, relief line
  b.cylY('white', r * 0.55, top - r * 0.18, 0.4, 0.32, 0.6, 18)
  b.cylY('dark', r * 0.55, top + 0.36, 0.4, 0.38, 0.08, 18)
  b.cylY('white', -r * 0.5, top - r * 0.2, -0.5, 0.14, 0.7, 12)
  b.cylY('red', -r * 0.5, top + 0.45, -0.5, 0.18, 0.25, 12)
  b.cylY('white', 0.2, top - r * 0.2, -r * 0.55, 0.12, 0.6, 12)
  // bottom discharge
  b.cylY('grey', 0, yB - r / 2 - 0.9, 0, 0.16, 0.95, 12)
  b.box('red', [0.3, 0.3, 0.3], [0, yB - r / 2 - 0.9, 0])
  return { top: top + 2.6, yB, yL }
}

// ------------------------------------------------------------------------------------
export function dryer(b, { r = 1.5, l = 11 }) {
  const yc = r + 1.4
  b.add('white', prim.cyl(36), [0, yc, 0], [0, 0, Math.PI / 2], [r, l, r])
  for (const x of [-l / 2, l / 2]) b.add('grey', prim.cyl(36), [x, yc, 0], [0, 0, Math.PI / 2], [r * 1.02, 0.25, r * 1.02])
  for (const x of [-l * 0.3, l * 0.3]) {
    b.add('dark', prim.cyl(36), [x, yc, 0], [0, 0, Math.PI / 2], [r * 1.08, 0.35, r * 1.08])
    b.box('concrete', [0.9, yc - r, r * 1.6], [x, (yc - r) / 2, 0])
  }
  // cyclone
  const cx = l / 2 + 2.6
  for (const [x, z] of [[cx - 0.8, -0.8], [cx + 0.8, -0.8], [cx - 0.8, 0.8], [cx + 0.8, 0.8]]) b.box('steel', [0.18, 4.2, 0.18], [x, 2.1, z])
  b.lathe('white', vesselProfile(1.0, 3.2, { bottom: 'cone', top: 'ellip', coneH: 2.0 }), [cx, 4.2, 0], [0, 0, 0], 28)
  pipe(b, 'grey', [[l / 2, yc + r * 0.4, 0], [l / 2 + 1.0, yc + r * 0.4, 0], [l / 2 + 1.0, 7.0, 0], [cx, 7.0, 0], [cx, 7.0, 0.0]], 0.35, { flangeEnds: false })
  // fan + stack
  b.box('blue', [1.2, 1.0, 1.0], [cx + 2.2, 0.5, 0])
  b.cylY('grey', cx + 2.2, 1.0, 0, 0.35, 8.5, 16)
  return { top: 9 }
}

// ------------------------------------------------------------------------------------
export function silo(b, { r = 2.3, h = 14 }) {
  const coneH = r * 1.15
  const yL = 3.4 + coneH
  const nLeg = 4
  for (let i = 0; i < nLeg; i++) {
    const a = (i / nLeg) * TAU + Math.PI / 4
    b.box('steel', [0.3, yL + 0.5, 0.3], [Math.cos(a) * r * 0.92, (yL + 0.5) / 2, Math.sin(a) * r * 0.92])
  }
  b.lathe('white', vesselProfile(r, h, { bottom: 'cone', top: 'cone', coneH }), [0, yL, 0], [0, 0, 0], 40)
  // fix roof cone height (cone profile uses coneH for both; flatter roof overlay)
  b.cylY('grey', 0, yL + h * 0.33, 0, r + 0.02, 0.12, 40)
  b.cylY('grey', 0, yL + h * 0.66, 0, r + 0.02, 0.12, 40)
  b.cylY('dark', 0, 3.4 - 0.6, 0, 0.32, 0.6, 14)
  ringPlatform(b, 0, 0, 0.3, r * 0.6, yL + h + coneH * 0.55, 0, TAU)
  vLadder(b, 0, 0, r, Math.PI * 0.75, yL, yL + h + coneH * 0.5)
  return { top: yL + h + coneH + 1 }
}

// ------------------------------------------------------------------------------------
export function storageTank(b, { r = 4, h = 8, mat = 'white' }) {
  b.cylY(mat, 0, 0, 0, r, h, 56)
  b.cylY('grey', 0, 0, 0, r + 0.05, 0.35, 56)
  b.lathe('shell', [V2(r, 0), V2(r * 0.7, r * 0.12), V2(r * 0.35, r * 0.17), V2(0.001, r * 0.19)], [0, h, 0], [0, 0, 0], 56)
  b.torus('grey', r + 0.06, 0.07, [0, h - 0.25, 0], [Math.PI / 2, 0, 0], TAU, 5, 64)
  // spiral stair (1/3 turn)
  const a0 = Math.PI * 0.15, turn = Math.PI * 0.75
  const steps = Math.round(h / 0.22)
  const helix = (rad, lift) => {
    const pts = []
    for (let k = 0; k <= 24; k++) {
      const t = k / 24
      const a = a0 + turn * t
      pts.push(new THREE.Vector3(Math.cos(a) * rad, t * h + lift, Math.sin(a) * rad))
    }
    return new THREE.CatmullRomCurve3(pts)
  }
  b.addGeo('rail', new THREE.TubeGeometry(helix(r + 0.95, 0.0), 40, 0.06, 5))
  b.addGeo('rail', new THREE.TubeGeometry(helix(r + 0.95, 1.0), 40, 0.04, 5))
  for (let k = 0; k < steps; k++) {
    const t = (k + 0.5) / steps
    const a = a0 + turn * t
    b.box('grate', [0.85, 0.05, 0.3], [Math.cos(a) * (r + 0.5), t * h, Math.sin(a) * (r + 0.5)], [0, -a, 0])
  }
  railArc(b, 0, 0, r - 0.15, a0 + turn - 0.5, a0 + turn + 0.6, h + r * 0.06)
  b.cylY('grey', r * 0.4, h + r * 0.12, -r * 0.2, 0.2, 0.5, 10)
  b.cylY('grey', -r * 0.3, h + r * 0.14, r * 0.3, 0.15, 0.4, 10)
  for (let i = 0; i < 3; i++) {
    const a = Math.PI * 1.2 + i * 0.7
    b.box('red', [0.35, 0.5, 0.35], [Math.cos(a) * (r + 0.2), h - 0.6, Math.sin(a) * (r + 0.2)])
  }
  return { top: h + r * 0.2 + 1 }
}

// ------------------------------------------------------------------------------------
export function coolingTower(b, { cells = 3, cw = 8, d = 9, h = 8.5 }) {
  const W = cells * cw
  b.box('concrete', [W + 1.2, 1.0, d + 1.2], [0, 0.5, 0])
  b.addGeo('tan', new RoundedBoxGeometry(W, h, d, 2, 0.1), new THREE.Matrix4().makeTranslation(0, 1 + h / 2, 0))
  // louvres on both long faces
  for (let c = 0; c < cells; c++) {
    const x0 = -W / 2 + c * cw
    for (const s of [-1, 1]) for (let y = 1.4; y < 1 + h * 0.48; y += 0.32) b.box('grey', [cw - 0.7, 0.08, 0.22], [x0 + cw / 2, y, s * (d / 2 + 0.06)], [s * 0.5, 0, 0])
    for (const s of [-1, 1]) b.box('concrete', [0.45, h, 0.3], [x0, 1 + h / 2, s * (d / 2 + 0.1)])
  }
  for (const s of [-1, 1]) b.box('concrete', [0.45, h, 0.3], [W / 2, 1 + h / 2, s * (d / 2 + 0.1)])
  // fan deck + stacks
  const yD = 1 + h
  const fans = []
  for (let c = 0; c < cells; c++) {
    const x = -W / 2 + cw / 2 + c * cw
    b.coneY('grey', x, yD, 0, cw * 0.36, cw * 0.41, 2.3, 40)
    b.cylY('steel', x, yD + 1.0, 0, 0.35, 0.4, 14)
    fans.push([x, yD + 1.35, 0, cw * 0.34])
  }
  railLine(b, [-W / 2 + 0.2, -d / 2 + 0.2], [W / 2 - 0.2, -d / 2 + 0.2], yD)
  railLine(b, [-W / 2 + 0.2, d / 2 - 0.2], [W / 2 - 0.2, d / 2 - 0.2], yD)
  railLine(b, [-W / 2 + 0.2, -d / 2 + 0.2], [-W / 2 + 0.2, d / 2 - 0.2], yD)
  stair(b, W / 2 + 0.7, -d / 2 + 1.5, 0, yD, 5.5, 0.9, 'rail', -Math.PI / 2)
  // risers
  for (const x of [-W / 2 + cw, W / 2 - cw]) pipe(b, 'blue', [[x, 0.4, d / 2 + 2.6], [x, yD - 1.2, d / 2 + 2.6], [x, yD - 1.2, d / 2 + 0.2]], 0.32, { flangeEnds: false })
  return { top: yD + 3, fans, deckY: yD }
}

// ------------------------------------------------------------------------------------
export function flare(b, { h = 42 }) {
  b.box('concrete', [3, 0.6, 3], [0, 0.3, 0])
  b.coneY('grey', 0, 0.6, 0, 0.75, 0.45, h - 2, 18)
  b.cylY('dark', 0, h - 1.4, 0, 0.62, 1.6, 18)
  b.cylY('red', 0, h - 6, 0, 0.5, 1.4, 18)
  b.cylY('white', 0, h - 4.6, 0, 0.49, 1.4, 18)
  ringPlatform(b, 0, 0, 0.5, 0.9, h * 0.5, 0, TAU)
  ringPlatform(b, 0, 0, 0.5, 0.9, h - 6.5, 0, TAU)
  ladder(b, 0, 0.6, h - 6.4, 0.75, 0, { cage: true })
  // knock-out drum
  b.push([-5, 1.5, 3])
  b.lathe('white', vesselProfile(1.1, 4), [-2.0, 0, 0], [0, 0, -Math.PI / 2], 28)
  b.pop()
  b.box('concrete', [0.5, 0.9, 1.8], [-6, 0.45, 3])
  b.box('concrete', [0.5, 0.9, 1.8], [-3, 0.45, 3])
  for (const a of [0, 2.1, 4.2]) b.box('lamp', [0.2, 0.2, 0.2], [Math.cos(a) * 0.7, h * 0.5 + 0.2, Math.sin(a) * 0.7])
  return { top: h + 3, tip: [0, h + 0.2, 0] }
}

// ------------------------------------------------------------------------------------
export function building(b, { w, d, h, kind = 'control' }) {
  b.addGeo('tan', new RoundedBoxGeometry(w, h, d, 2, 0.15), new THREE.Matrix4().makeTranslation(0, h / 2, 0))
  // parapet
  b.box('roof', [w + 0.1, 0.12, d + 0.1], [0, h + 0.06, 0])
  b.box('roof', [w - 0.6, 0.06, d - 0.6], [0, h + 0.14, 0])
  if (kind === 'control') {
    for (let x = -w / 2 + 1.6; x < w / 2 - 1; x += 2.6) b.box('glass', [1.4, 0.6, 0.06], [x, h * 0.62, d / 2 + 0.02])
    b.box('steel', [1.5, 2.3, 0.08], [w * 0.3, 1.15, d / 2 + 0.03])
    b.box('grey', [2.2, 1.1, 1.6], [-w * 0.25, h + 0.6, -d * 0.1])
    b.box('grey', [1.4, 0.8, 1.2], [w * 0.2, h + 0.45, -d * 0.2])
    b.rod('dark', [w * 0.38, h, -d * 0.3], [w * 0.38, h + 3.5, -d * 0.3], 0.05, 6)
  } else {
    for (const y of [h * 0.28, h * 0.72]) b.box('glass', [w - 0.8, h * 0.26, 0.06], [0, y, d / 2 + 0.02])
    for (const y of [h * 0.28, h * 0.72]) b.box('glass', [0.06, h * 0.26, d - 0.8], [w / 2 + 0.02, y, 0])
    b.box('roof', [3.4, 0.2, 2.0], [-w * 0.2, 3.2, d / 2 + 1.0])
    b.box('grey', [1.8, 1.0, 1.4], [w * 0.2, h + 0.5, 0])
  }
  return { top: h + 2 }
}

export function warehouse(b, { w, d, h }) {
  b.box('tan', [w, h, d], [0, h / 2, 0])
  const shape = new THREE.Shape([V2(-d / 2 - 0.3, 0), V2(d / 2 + 0.3, 0), V2(0, 2.0)])
  const g = new THREE.ExtrudeGeometry(shape, { depth: w + 0.6, bevelEnabled: false })
  b.addGeo('roof', g, new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(-w / 2 - 0.3, h, 0))
  for (let x = -w / 2 + 2.5; x < w / 2 - 1; x += 4.2) b.box('grey', [3, 3.6, 0.08], [x, 1.8, d / 2 + 0.03])
  return { top: h + 3 }
}

// ------------------------------------------------------------------------------------
export function tree(b, x, z, s = 1, seed = 0) {
  const rnd = (k) => { const v = Math.sin((seed + 1) * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v) }
  b.cylY('trunk', x, 0, z, 0.16 * s, 1.6 * s, 6)
  const m = rnd(1) > 0.5 ? 'leaf' : 'green'
  b.add(m, prim.ico(1), [x, 2.4 * s, z], [rnd(2), rnd(3), 0], [1.25 * s, 1.15 * s, 1.25 * s])
  b.add(m, prim.ico(1), [x + 0.5 * s * (rnd(4) - 0.5), 3.3 * s, z + 0.5 * s * (rnd(5) - 0.5)], [rnd(6), 0, rnd(7)], [0.85 * s, 0.85 * s, 0.85 * s])
}

export function pumpSkid(b, x, z, rotY = 0) {
  b.push([x, 0, z], rotY)
  b.box('concrete', [1.9, 0.25, 0.8], [0, 0.125, 0])
  b.box('steel', [1.7, 0.12, 0.6], [0, 0.31, 0])
  b.add('grey', prim.cyl(16), [0.45, 0.65, 0], [Math.PI / 2, 0, 0], [0.32, 0.3, 0.32])
  b.add('blue', prim.cyl(16), [-0.35, 0.62, 0], [0, 0, Math.PI / 2], [0.25, 0.8, 0.25])
  b.cylY('grey', 0.45, 0.9, 0, 0.09, 0.6, 10)
  b.pop()
}

export function lampPost(b, x, z, rotY = 0) {
  b.push([x, 0, z], rotY)
  b.cylY('steel', 0, 0, 0, 0.08, 6, 8)
  b.box('steel', [0.08, 0.08, 1.2], [0, 6, 0.55])
  b.box('marking', [0.3, 0.12, 0.5], [0, 5.92, 1.1])
  b.pop()
}

// steel frame: columns on a grid, beams per level, X-bracing on chosen faces
export function frame(b, { xs, zs, levels, brace = 'nwe', col = 0.32 }) {
  const top = levels[levels.length - 1]
  for (const x of xs) for (const z of zs) {
    b.box('steel', [col, top + 0.2, col], [x, (top + 0.2) / 2, z])
    b.box('concrete', [col + 0.5, 0.3, col + 0.5], [x, 0.15, z])
  }
  for (const y of levels) {
    for (const z of zs) b.beam('steel', [xs[0], y, z], [xs[xs.length - 1], y, z], 0.26, 0.34)
    for (const x of xs) b.beam('steel', [x, y, zs[0]], [x, y, zs[zs.length - 1]], 0.26, 0.34)
  }
  const ys = [0, ...levels]
  const braceBay = (a, c, y0, y1) => {
    b.beam('steel', [a[0], y0, a[1]], [c[0], y1, c[1]], 0.12)
    b.beam('steel', [c[0], y0, c[1]], [a[0], y1, a[1]], 0.12)
  }
  for (let i = 0; i < ys.length - 1; i++) {
    const y0 = ys[i] + 0.1, y1 = ys[i + 1] - 0.1
    if (brace.includes('n')) braceBay([xs[0], zs[0]], [xs[1], zs[0]], y0, y1)
    if (brace.includes('n')) braceBay([xs[xs.length - 2], zs[0]], [xs[xs.length - 1], zs[0]], y0, y1)
    if (brace.includes('w')) braceBay([xs[0], zs[0]], [xs[0], zs[zs.length - 1]], y0, y1)
    if (brace.includes('e')) braceBay([xs[xs.length - 1], zs[0]], [xs[xs.length - 1], zs[zs.length - 1]], y0, y1)
  }
}

export function pipeRack(b, { x0, x1, z, w = 5, tiers = [5.5, 7.5], bay = 6 }) {
  const n = Math.round((x1 - x0) / bay)
  const top = tiers[tiers.length - 1]
  for (let i = 0; i <= n; i++) {
    const x = x0 + (i * (x1 - x0)) / n
    for (const s of [-1, 1]) {
      b.box('steel', [0.36, top + 0.2, 0.36], [x, (top + 0.2) / 2, z + (s * w) / 2])
      b.box('concrete', [0.8, 0.3, 0.8], [x, 0.15, z + (s * w) / 2])
    }
    for (const y of tiers) b.box('steel', [0.3, 0.4, w + 0.4], [x, y - 0.2, z])
    b.beam('steel', [x, tiers[0] - 1.6, z - w / 2], [x, tiers[0] - 0.4, z - w / 2 + 1.2], 0.12)
    b.beam('steel', [x, tiers[0] - 1.6, z + w / 2], [x, tiers[0] - 0.4, z + w / 2 - 1.2], 0.12)
  }
  for (const y of tiers) for (const s of [-1, 1]) b.box('steel', [x1 - x0, 0.28, 0.22], [(x0 + x1) / 2, y - 0.25, z + (s * w) / 2])
}

// ------------------------------------------------------------------------------------
// moving vehicles (each returns its own small builder output)
export function truck(b, kind = 'tanker') {
  const body = kind === 'fire' ? 'red' : kind === 'silo' ? 'white' : 'white'
  // chassis
  b.box('dark', [8.6, 0.35, 1.9], [0, 0.85, 0])
  const wheel = (x, z) => b.add('dark', prim.cyl(14), [x, 0.5, z], [Math.PI / 2, 0, 0], [0.5, 0.36, 0.5])
  for (const x of [3.0, -1.4, -2.6, -3.6]) for (const z of [-0.95, 0.95]) wheel(x, z)
  // cab
  b.addGeo(kind === 'fire' ? 'red' : 'orange', new RoundedBoxGeometry(1.9, 2.1, 2.3, 2, 0.22), new THREE.Matrix4().makeTranslation(3.35, 2.0, 0))
  b.box('glass', [0.06, 0.8, 2.0], [4.31, 2.4, 0])
  b.box('glass', [1.0, 0.7, 0.06], [3.5, 2.4, 1.16])
  b.box('glass', [1.0, 0.7, 0.06], [3.5, 2.4, -1.16])
  if (kind === 'fire') {
    b.addGeo('red', new RoundedBoxGeometry(5.8, 2.0, 2.3, 2, 0.15), new THREE.Matrix4().makeTranslation(-0.9, 2.0, 0))
    b.box('marking', [5.8, 0.18, 2.32], [-0.9, 1.5, 0])
    for (let x = -3.4; x < 1.6; x += 1.25) b.box('grey', [1.0, 1.0, 0.04], [x, 2.15, 1.17])
    b.box('alu', [5.2, 0.12, 0.9], [-1.0, 3.12, 0])
    for (let x = -3.4; x <= 1.4; x += 0.4) b.box('alu', [0.05, 0.1, 0.9], [x, 3.2, 0])
    b.cylY('alu', 1.4, 3.0, 0.0, 0.18, 0.5, 10)
    b.box('lamp', [0.9, 0.16, 0.25], [3.35, 3.12, 0])
  } else {
    b.lathe(body === 'white' ? 'alu' : body, vesselProfile(1.05, 5.4, { top: 'hemi', bottom: 'hemi', seg: 8 }), [-3.6, 2.15, 0], [0, 0, -Math.PI / 2], 24)
    if (kind === 'silo') b.box('grey', [0.6, 0.3, 0.6], [-1, 3.25, 0])
  }
  return {}
}

export function car(b, color = 'white') {
  b.addGeo(color, new RoundedBoxGeometry(4.0, 0.8, 1.8, 2, 0.25), new THREE.Matrix4().makeTranslation(0, 0.65, 0))
  b.addGeo('glass', new RoundedBoxGeometry(2.1, 0.6, 1.6, 2, 0.2), new THREE.Matrix4().makeTranslation(-0.2, 1.25, 0))
  for (const x of [1.3, -1.3]) for (const z of [-0.85, 0.85]) b.add('dark', prim.cyl(10), [x, 0.33, z], [Math.PI / 2, 0, 0], [0.33, 0.25, 0.33])
}
