// Geometry toolkit: a matrix-stack "Builder" that collects primitives per material and
// merges them into a handful of BufferGeometries (few draw calls, lots of detail).
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const V2 = (x, y) => new THREE.Vector2(x, y)
const V3 = THREE.Vector3
const UP = new V3(0, 1, 0)

const cache = new Map()
const cached = (key, make) => {
  let g = cache.get(key)
  if (!g) { g = make(); cache.set(key, g) }
  return g
}

export const prim = {
  box: () => cached('box', () => new THREE.BoxGeometry(1, 1, 1)),
  cyl: (seg = 16, open = false) => cached(`cyl${seg}${open}`, () => new THREE.CylinderGeometry(1, 1, 1, seg, 1, open)),
  cone: (seg = 16, rTop = 0) => cached(`cone${seg}_${rTop}`, () => new THREE.CylinderGeometry(rTop, 1, 1, seg, 1, false)),
  sphere: (w = 24, h = 16) => cached(`sph${w}_${h}`, () => new THREE.SphereGeometry(1, w, h)),
  ico: (d = 1) => cached(`ico${d}`, () => new THREE.IcosahedronGeometry(1, d)),
}

const _e = new THREE.Euler()
const _q = new THREE.Quaternion()
export function mat4(pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
  _e.set(rot[0], rot[1], rot[2])
  _q.setFromEuler(_e)
  const s = typeof scl === 'number' ? [scl, scl, scl] : scl
  return new THREE.Matrix4().compose(new V3(...pos), _q.clone(), new V3(...s))
}

function normalizeAttrs(g) {
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name)
  }
  g.morphAttributes = {}
  const n = g.attributes.position.count
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2))
  if (!g.attributes.normal) g.computeVertexNormals()
  if (!g.index) {
    const idx = new (n > 65535 ? Uint32Array : Uint16Array)(n)
    for (let i = 0; i < n; i++) idx[i] = i
    g.setIndex(new THREE.BufferAttribute(idx, 1))
  }
  return g
}

export class Builder {
  constructor() {
    this.parts = new Map()
    this.stack = [new THREE.Matrix4()]
  }
  get top() { return this.stack[this.stack.length - 1] }
  push(pos = [0, 0, 0], rotY = 0, scale = 1) {
    this.stack.push(this.top.clone().multiply(mat4(pos, [0, rotY, 0], scale)))
    return this
  }
  pushM(m) { this.stack.push(this.top.clone().multiply(m)); return this }
  pop() { this.stack.pop(); return this }

  addGeo(mat, geo, m) {
    const g = geo.clone()
    g.applyMatrix4(m ? this.top.clone().multiply(m) : this.top)
    normalizeAttrs(g)
    if (!this.parts.has(mat)) this.parts.set(mat, [])
    this.parts.get(mat).push(g)
    return this
  }
  add(mat, geo, pos, rot, scl) { return this.addGeo(mat, geo, mat4(pos, rot, scl)) }

  // ---- convenience primitives -------------------------------------------------------
  box(mat, size, pos = [0, 0, 0], rot = [0, 0, 0]) { return this.add(mat, prim.box(), pos, rot, size) }
  // vertical cylinder with its base at pos[1]
  cylY(mat, x, y0, z, r, h, seg = 20, open = false) {
    return this.add(mat, prim.cyl(seg, open), [x, y0 + h / 2, z], [0, 0, 0], [r, h, r])
  }
  coneY(mat, x, y0, z, r0, r1, h, seg = 20) {
    const g = cached(`frus${seg}_${(r1 / r0).toFixed(3)}`, () => new THREE.CylinderGeometry(r1 / r0, 1, 1, seg, 1, false))
    return this.add(mat, g, [x, y0 + h / 2, z], [0, 0, 0], [r0, h, r0])
  }
  // cylinder between two points
  rod(mat, a, b, r, seg = 6) {
    const A = new V3(...a), B = new V3(...b)
    const d = B.clone().sub(A)
    const len = d.length()
    if (len < 1e-5) return this
    const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())
    const m = new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new V3(r, len, r))
    return this.addGeo(mat, prim.cyl(seg, true), m)
  }
  // square-section member between two points (steel beams)
  beam(mat, a, b, w = 0.25, h) {
    const A = new V3(...a), B = new V3(...b)
    const d = B.clone().sub(A)
    const len = d.length()
    if (len < 1e-5) return this
    const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())
    const m = new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new V3(w, len, h ?? w))
    return this.addGeo(mat, prim.box(), m)
  }
  sphere(mat, pos, r, w = 24, h = 16) { return this.add(mat, prim.sphere(w, h), pos, [0, 0, 0], [r, r, r]) }
  lathe(mat, profile, pos = [0, 0, 0], rot = [0, 0, 0], seg = 40, phiStart = 0, phiLength = Math.PI * 2) {
    const g = new THREE.LatheGeometry(profile, seg, phiStart, phiLength)
    return this.add(mat, g, pos, rot)
  }
  torus(mat, R, r, pos, rot = [0, 0, 0], arc = Math.PI * 2, radial = 6, tubular = 24) {
    const g = cached(`tor${R}_${r}_${arc.toFixed(3)}_${radial}_${tubular}`, () => new THREE.TorusGeometry(R, r, radial, tubular, arc))
    return this.add(mat, g, pos, rot)
  }

  build() {
    const out = {}
    for (const [k, list] of this.parts) {
      out[k] = mergeGeometries(list, false)
      out[k].computeBoundingSphere()
      out[k].computeBoundingBox()
      list.forEach((g) => g.dispose())
    }
    this.parts.clear()
    return out
  }
}

// ---- profiles -------------------------------------------------------------------------
// 2:1 ellipsoidal heads; origin at the bottom tangent line, straight shell height H.
export function vesselProfile(R, H, { top = 'ellip', bottom = 'ellip', seg = 10, coneH = R } = {}) {
  const pts = []
  if (bottom === 'ellip') {
    for (let i = 0; i <= seg; i++) {
      const t = -Math.PI / 2 + (i / seg) * (Math.PI / 2)
      pts.push(V2(Math.max(1e-3, R * Math.cos(t)), (R / 2) * Math.sin(t)))
    }
  } else if (bottom === 'cone') {
    pts.push(V2(R * 0.12, -coneH))
    pts.push(V2(R * 0.12 + 1e-3, -coneH + 0.001))
    pts.push(V2(R, 0))
  } else if (bottom === 'hemi') {
    for (let i = 0; i <= seg; i++) {
      const t = -Math.PI / 2 + (i / seg) * (Math.PI / 2)
      pts.push(V2(Math.max(1e-3, R * Math.cos(t)), R * Math.sin(t)))
    }
  }
  pts.push(V2(R, H))
  if (top === 'ellip' || top === 'hemi') {
    const k = top === 'hemi' ? 1 : 0.5
    for (let i = 1; i <= seg; i++) {
      const t = (i / seg) * (Math.PI / 2)
      pts.push(V2(Math.max(1e-3, R * Math.cos(t)), H + R * k * Math.sin(t)))
    }
  } else if (top === 'cone') {
    pts.push(V2(1e-3, H + coneH))
  } else if (top === 'dome') {
    for (let i = 1; i <= seg; i++) {
      const t = (i / seg) * (Math.PI / 2)
      pts.push(V2(Math.max(1e-3, R * Math.cos(t)), H + R * 0.18 * Math.sin(t)))
    }
  }
  return pts
}

// ---- piping ---------------------------------------------------------------------------
// Orthogonal (or any) polyline pipe with torus bends. uv.x = metres along the pipe
// (continuous across segments) so a shader can animate flow.
export function pipe(b, mat, points, r, { bend = Math.max(0.35, r * 3), seg = 10, flangeEnds = true, flangeMat = 'dark' } = {}) {
  const P = points.map((p) => new V3(...p))
  const n = P.length
  if (n < 2) return
  const dirs = []
  for (let i = 0; i < n - 1; i++) dirs.push(P[i + 1].clone().sub(P[i]).normalize())
  const lens = []
  for (let i = 0; i < n - 1; i++) lens.push(P[i + 1].distanceTo(P[i]))
  // bend radius per corner limited by adjacent half-lengths
  const R = []
  for (let i = 1; i < n - 1; i++) R[i] = Math.min(bend, lens[i - 1] * 0.5, lens[i] * 0.5)
  let s = 0
  for (let i = 0; i < n - 1; i++) {
    const r0 = i > 0 ? R[i] : 0
    const r1 = i < n - 2 ? R[i + 1] : 0
    const A = P[i].clone().addScaledVector(dirs[i], r0)
    const B = P[i + 1].clone().addScaledVector(dirs[i], -r1)
    const len = A.distanceTo(B)
    if (len > 1e-4) {
      const g = new THREE.CylinderGeometry(r, r, len, seg, 1, true)
      const uv = g.attributes.uv
      for (let k = 0; k < uv.count; k++) uv.setXY(k, s + uv.getY(k) * len, uv.getX(k))
      const q = new THREE.Quaternion().setFromUnitVectors(UP, dirs[i])
      b.addGeo(mat, g, new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new V3(1, 1, 1)))
      g.dispose()
      s += len
    }
    if (i < n - 2) {
      const d1 = dirs[i], d2 = dirs[i + 1]
      const Rb = R[i + 1]
      const cross = new V3().crossVectors(d1, d2)
      if (cross.length() < 1e-4 || Rb < 1e-4) continue
      // general bend angle
      const ang = Math.acos(THREE.MathUtils.clamp(d1.dot(d2), -1, 1))
      const C = P[i + 1]
      const tanLen = Rb // we trimmed Rb along each leg; for 90° that equals radius
      const radius = tanLen / Math.tan(ang / 2)
      const S = C.clone().addScaledVector(d1, -tanLen)
      // centre: from S toward the inside of the turn
      const inward = new V3().crossVectors(cross.clone().normalize(), d1).normalize()
      const O = S.clone().addScaledVector(inward, radius)
      const X = S.clone().sub(O).normalize() // start radial
      const Y = d1.clone()
      const Z = new V3().crossVectors(X, Y).normalize()
      const g = new THREE.TorusGeometry(radius, r, seg, 8, ang)
      const uv = g.attributes.uv
      const arcLen = radius * ang
      for (let k = 0; k < uv.count; k++) uv.setXY(k, s + uv.getX(k) * arcLen, uv.getY(k))
      const m = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(O)
      b.addGeo(mat, g, m)
      g.dispose()
      s += arcLen
    }
  }
  if (flangeEnds) {
    for (const [p, d] of [[P[0], dirs[0]], [P[n - 1], dirs[n - 2]]]) {
      const q = new THREE.Quaternion().setFromUnitVectors(UP, d)
      b.addGeo(flangeMat, prim.cyl(14), new THREE.Matrix4().compose(p, q, new V3(r * 1.55, r * 0.6, r * 1.55)))
    }
  }
  return s
}

// ---- access steel: ladders, railings, platforms ----------------------------------------
export function ladder(b, x, y0, y1, z, angle = 0, { cage = true, mat = 'rail' } = {}) {
  // ladder runs vertically at (x,z); 'angle' = direction the climber faces (radial)
  b.push([x, 0, z], angle)
  const hw = 0.23
  b.box(mat, [0.05, y1 - y0, 0.07], [-hw, (y0 + y1) / 2, 0])
  b.box(mat, [0.05, y1 - y0, 0.07], [hw, (y0 + y1) / 2, 0])
  for (let y = y0 + 0.3; y < y1; y += 0.32) b.box(mat, [hw * 2, 0.035, 0.035], [0, y, 0])
  if (cage && y1 - y0 > 3) {
    for (let y = y0 + 2.4; y < y1; y += 0.9) b.torus(mat, 0.38, 0.022, [0, y, 0.33], [Math.PI / 2, 0, 0], Math.PI, 4, 10)
    for (const a of [0.15, 0.5, 0.85]) {
      const ax = Math.cos(a * Math.PI) * 0.38, az = 0.33 + Math.sin(a * Math.PI) * 0.38
      b.box(mat, [0.03, y1 - y0 - 2.4, 0.03], [ax, (y0 + 2.4 + y1) / 2, az])
    }
  }
  b.pop()
}

export function railLine(b, a, c, y, { mat = 'rail', h = 1.05, post = 1.4 } = {}) {
  const A = new V3(a[0], y, a[1]), C = new V3(c[0], y, c[1])
  const len = A.distanceTo(C)
  const n = Math.max(1, Math.round(len / post))
  for (let i = 0; i <= n; i++) {
    const p = A.clone().lerp(C, i / n)
    b.box(mat, [0.05, h, 0.05], [p.x, y + h / 2, p.z])
  }
  b.beam(mat, [A.x, y + h, A.z], [C.x, y + h, C.z], 0.05)
  b.beam(mat, [A.x, y + h * 0.5, A.z], [C.x, y + h * 0.5, C.z], 0.04)
}

export function railArc(b, cx, cz, R, a0, a1, y, { mat = 'rail', h = 1.05 } = {}) {
  const arc = a1 - a0
  const n = Math.max(2, Math.round((Math.abs(arc) * R) / 1.3))
  for (let i = 0; i <= n; i++) {
    const a = a0 + (arc * i) / n
    b.box(mat, [0.05, h, 0.05], [cx + Math.cos(a) * R, y + h / 2, cz + Math.sin(a) * R])
  }
  // torus lies in XY; rotate to XZ (rotation x = -90° maps +y to -z, so flip angles)
  b.torus(mat, R, 0.03, [cx, y + h, cz], [Math.PI / 2, 0, a0], arc, 4, Math.max(8, n * 2))
  b.torus(mat, R, 0.025, [cx, y + h * 0.5, cz], [Math.PI / 2, 0, a0], arc, 4, Math.max(8, n * 2))
}

// annular platform segment around a vertical vessel
export function ringPlatform(b, cx, cz, rIn, width, y, a0, a1, { mat = 'grate', railMat = 'rail' } = {}) {
  const prof = [V2(rIn, y - 0.08), V2(rIn + width, y - 0.08), V2(rIn + width, y + 0.04), V2(rIn, y + 0.04), V2(rIn, y - 0.08)]
  // LatheGeometry angle φ: x = r sin φ, z = r cos φ  -> convert from atan2(z,x) convention
  const phiStart = Math.PI / 2 - a1
  b.lathe(mat, prof, [cx, 0, cz], [0, 0, 0], Math.max(8, Math.round((a1 - a0) * 10)), phiStart, a1 - a0)
  railArc(b, cx, cz, rIn + width - 0.06, a0, a1, y + 0.04, { mat: railMat })
  // brackets
  const n = Math.max(2, Math.round((a1 - a0) * 2.2))
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n
    const r0 = rIn, r1 = rIn + width
    b.beam('steel', [cx + Math.cos(a) * r0, y - 0.7, cz + Math.sin(a) * r0], [cx + Math.cos(a) * r1, y - 0.1, cz + Math.sin(a) * r1], 0.08)
  }
}

// rectangular grating deck with toe-board/railing on chosen sides
export function deck(b, x0, x1, z0, z1, y, { rails = 'nsew', mat = 'grate', railMat = 'rail' } = {}) {
  b.box(mat, [x1 - x0, 0.1, z1 - z0], [(x0 + x1) / 2, y, (z0 + z1) / 2])
  const yy = y + 0.05
  if (rails.includes('n')) railLine(b, [x0, z0], [x1, z0], yy, { mat: railMat })
  if (rails.includes('s')) railLine(b, [x0, z1], [x1, z1], yy, { mat: railMat })
  if (rails.includes('w')) railLine(b, [x0, z0], [x0, z1], yy, { mat: railMat })
  if (rails.includes('e')) railLine(b, [x1, z0], [x1, z1], yy, { mat: railMat })
}

// straight stair flight from (x,y0,z) rising along +x by run, to height y1
export function stair(b, x, z, y0, y1, run, width = 0.9, mat = 'rail', rotY = 0) {
  b.push([x, 0, z], rotY)
  const h = y1 - y0
  const n = Math.max(3, Math.round(h / 0.2))
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    b.box('grate', [run / n + 0.04, 0.04, width], [t * run, y0 + t * h, 0])
  }
  b.beam(mat, [0, y0, -width / 2], [run, y1, -width / 2], 0.06, 0.18)
  b.beam(mat, [0, y0, width / 2], [run, y1, width / 2], 0.06, 0.18)
  b.beam(mat, [0, y0 + 1, -width / 2], [run, y1 + 1, -width / 2], 0.04)
  b.beam(mat, [0, y0 + 1, width / 2], [run, y1 + 1, width / 2], 0.04)
  b.pop()
}

// nozzle stub with flange pointing radially out of a vertical vessel
export function nozzle(b, cx, cz, R, y, angle, r = 0.12, len = 0.45) {
  const dx = Math.cos(angle), dz = Math.sin(angle)
  const a = [cx + dx * (R - 0.05), y, cz + dz * (R - 0.05)]
  const c = [cx + dx * (R + len), y, cz + dz * (R + len)]
  b.rod('white', a, c, r, 12)
  b.rod('dark', [c[0] - dx * 0.05, y, c[2] - dz * 0.05], [c[0] + dx * 0.04, y, c[2] + dz * 0.04], r * 1.6, 14)
}

export { V2 }
