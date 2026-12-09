// "Diorama Clay" palette — soft greige board, off-white vessels, charcoal steel,
// safety-orange process lines, signal red. Tuned to sit with the reference look.
import * as THREE from 'three'

export const PALETTE = {
  bg: '#bdb8ae',
  table: '#b6b0a6',
  pad: '#e7e0d2',
  padSide: '#cbc2b1',
  pad2: '#ddd5c5',
  asphalt: '#8d8983',
  marking: '#f4f0e7',
  white: '#f1ede6',
  shell: '#e9e5dd',
  steel: '#3d4249',
  grey: '#a9b0b7',
  alu: '#d3d7db',
  orange: '#e5762d',
  red: '#cf4433',
  rail: '#c67b3d',
  grate: '#9a8f80',
  blue: '#4f84b5',
  green: '#8fb27b',
  leaf: '#7da86d',
  trunk: '#8a6a4e',
  glass: '#9fc4d2',
  dark: '#2c2f34',
  tan: '#e8e0d0',
  roof: '#bab3a7',
  concrete: '#cfc7b8',
  cut: '#e8653d',
  yellow: '#e3b23c',
}

export const COLD = '#3f78b0'
export const HOT = '#d8452f'

function std(color, rough = 0.7, metal = 0.05, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra })
}

// shared flow uniform (animated by the scene clock)
export const flowUniforms = { uTime: { value: 0 }, uFlow: { value: 1 } }

function flowify(mat, speed = 0.9, spacing = 3.2) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = flowUniforms.uTime
    shader.uniforms.uFlow = flowUniforms.uFlow
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFlowUv;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvFlowUv = uv;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFlowUv;\nuniform float uTime;\nuniform float uFlow;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float fs = fract(vFlowUv.x / ${spacing.toFixed(2)} - uTime * ${speed.toFixed(2)});
        float band = smoothstep(0.0, 0.12, fs) * (1.0 - smoothstep(0.22, 0.42, fs));
        diffuseColor.rgb = mix(diffuseColor.rgb, min(diffuseColor.rgb * 1.45 + 0.10, vec3(1.0)), band * uFlow);`
      )
  }
  mat.customProgramCacheKey = () => 'flow' + speed + spacing
  return mat
}

export function makeMaterials() {
  const P = PALETTE
  const m = {
    pad: std(P.pad, 0.95, 0),
    padSide: std(P.padSide, 0.95, 0),
    pad2: std(P.pad2, 0.92, 0),
    asphalt: std(P.asphalt, 0.95, 0),
    marking: std(P.marking, 0.8, 0),
    white: std(P.white, 0.48, 0.02),
    shell: std(P.shell, 0.55, 0.02),
    steel: std(P.steel, 0.55, 0.25),
    grey: std(P.grey, 0.45, 0.35),
    alu: std(P.alu, 0.32, 0.55),
    orange: std(P.orange, 0.42, 0.05),
    red: std(P.red, 0.45, 0.05),
    rail: std(P.rail, 0.6, 0.1),
    grate: std(P.grate, 0.85, 0.1),
    blue: std(P.blue, 0.45, 0.1),
    green: std(P.green, 0.8, 0, { flatShading: true }),
    leaf: std(P.leaf, 0.8, 0, { flatShading: true }),
    trunk: std(P.trunk, 0.9, 0),
    glass: std(P.glass, 0.12, 0.3, { envMapIntensity: 1.4 }),
    dark: std(P.dark, 0.6, 0.2),
    tan: std(P.tan, 0.85, 0),
    roof: std(P.roof, 0.9, 0),
    concrete: std(P.concrete, 0.95, 0),
    yellow: std(P.yellow, 0.5, 0.05),
    cut: std(P.cut, 0.55, 0.0),
    ember: new THREE.MeshStandardMaterial({ color: '#ffb36b', emissive: '#ff6a1f', emissiveIntensity: 2.6, roughness: 1 }),
    lamp: new THREE.MeshStandardMaterial({ color: '#ff5a4a', emissive: '#ff2d1f', emissiveIntensity: 3.0, roughness: 1 }),
    orangeFlow: flowify(std(P.orange, 0.42, 0.05), 0.55, 3.6),
    blueFlow: flowify(std(P.blue, 0.45, 0.1), 0.4, 3.0),
    greyFlow: flowify(std(P.grey, 0.45, 0.35), 0.35, 4.0),
    redFlow: flowify(std(P.red, 0.45, 0.05), 0.3, 4.0),
  }
  return m
}

// per-unit clones so hover/selection can tint a single unit
export function cloneForUnit(base, keys) {
  const out = {}
  for (const k of keys) {
    const src = base[k]
    if (!src) continue
    const c = src.clone()
    if (src.onBeforeCompile) {
      c.onBeforeCompile = src.onBeforeCompile
      c.customProgramCacheKey = src.customProgramCacheKey
    }
    c.userData.baseEmissive = c.emissive ? c.emissive.clone() : null
    c.userData.baseEmissiveIntensity = c.emissiveIntensity
    out[k] = c
  }
  return out
}

// temperature colormap: cold steel-blue -> cream -> orange -> red (perceptually smooth-ish)
const STOPS = [
  [0.0, [0.20, 0.42, 0.68]],
  [0.25, [0.42, 0.66, 0.80]],
  [0.5, [0.94, 0.90, 0.80]],
  [0.75, [0.94, 0.58, 0.27]],
  [1.0, [0.80, 0.22, 0.16]],
]
export function heat(t, out = [0, 0, 0]) {
  t = Math.min(1, Math.max(0, t))
  for (let i = 1; i < STOPS.length; i++) {
    if (t <= STOPS[i][0]) {
      const [t0, c0] = STOPS[i - 1]
      const [t1, c1] = STOPS[i]
      const f = (t - t0) / (t1 - t0)
      out[0] = c0[0] + (c1[0] - c0[0]) * f
      out[1] = c0[1] + (c1[1] - c0[1]) * f
      out[2] = c0[2] + (c1[2] - c0[2]) * f
      return out
    }
  }
  out[0] = STOPS[4][1][0]; out[1] = STOPS[4][1][1]; out[2] = STOPS[4][1][2]
  return out
}
export function heatCss(t) {
  const c = heat(t)
  return `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`
}
