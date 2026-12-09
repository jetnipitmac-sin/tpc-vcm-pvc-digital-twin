// Instanced "bead" particles: lit low-poly spheres stretched along their velocity so they
// read as glossy droplets with a short motion streak. Colour per instance.
import * as THREE from 'three'

export function makeBeads(count, radius = 0.02, { emissive = 0.35, detail = 1 } = {}) {
  const geo = new THREE.IcosahedronGeometry(1, detail)
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.0 })
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       #ifdef USE_INSTANCING_COLOR
         totalEmissiveRadiance += vColor * ${emissive.toFixed(2)};
       #endif`
    )
  }
  const mesh = new THREE.InstancedMesh(geo, mat, count)
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3)
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.castShadow = false
  mesh.userData.radius = radius
  return mesh
}

const _m = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const _p = new THREE.Vector3()
const _s = new THREE.Vector3()
const _v = new THREE.Vector3()
const X = new THREE.Vector3(1, 0, 0)

// set instance i: position, velocity (for stretch), radius scale, colour
export function setBead(mesh, i, x, y, z, vx, vy, vz, stretch, r, cr, cg, cb) {
  const rad = (r ?? 1) * mesh.userData.radius
  _p.set(x, y, z)
  const sp = Math.hypot(vx, vy, vz)
  if (sp > 1e-6 && stretch > 0) {
    _v.set(vx / sp, vy / sp, vz / sp)
    _q.setFromUnitVectors(X, _v)
    _s.set(rad * (1 + Math.min(sp * stretch, 3.5)), rad, rad)
  } else {
    _q.identity()
    _s.set(rad, rad, rad)
  }
  _m.compose(_p, _q, _s)
  mesh.setMatrixAt(i, _m)
  mesh.instanceColor.setXYZ(i, cr, cg, cb)
}

export function hideBead(mesh, i) {
  _m.makeScale(0, 0, 0)
  mesh.setMatrixAt(i, _m)
}

export function commit(mesh) {
  mesh.instanceMatrix.needsUpdate = true
  mesh.instanceColor.needsUpdate = true
}
