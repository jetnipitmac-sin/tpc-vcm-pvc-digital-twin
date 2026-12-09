// Static site: diorama board, roads, pipe rack + piping network, structures, buildings,
// trees and parked vehicles. Everything here merges into one mesh per material.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Builder, pipe, deck, railLine, stair } from './geo.js'
import * as EQ from './equipment.js'

export const BOARD = { w: 132, d: 92, x0: -66, x1: 66, z0: -46, z1: 46 }
export const RACK = { x0: -56, x1: 58, z: -4, w: 5, t1: 5.5, t2: 7.5 }

function road(b, x0, x1, z0, z1, dashAxis) {
  b.box('asphalt', [x1 - x0, 0.06, z1 - z0], [(x0 + x1) / 2, 0.03, (z0 + z1) / 2])
  if (dashAxis === 'x') {
    const z = (z0 + z1) / 2
    for (let x = x0 + 2; x < x1 - 2; x += 5) b.box('marking', [2.4, 0.02, 0.16], [x + 1.2, 0.07, z])
    for (const zz of [z0 + 0.35, z1 - 0.35]) b.box('marking', [x1 - x0 - 0.4, 0.02, 0.1], [(x0 + x1) / 2, 0.07, zz])
  } else {
    const x = (x0 + x1) / 2
    for (let z = z0 + 2; z < z1 - 2; z += 5) b.box('marking', [0.16, 0.02, 2.4], [x, 0.07, z + 1.2])
    for (const xx of [x0 + 0.35, x1 - 0.35]) b.box('marking', [0.1, 0.02, z1 - z0 - 0.4], [xx, 0.07, (z0 + z1) / 2])
  }
}

export function buildStatic() {
  const b = new Builder()
  // ---- board -------------------------------------------------------------------------
  b.addGeo('padSide', new RoundedBoxGeometry(BOARD.w, 2.6, BOARD.d, 3, 0.5), new THREE.Matrix4().makeTranslation(0, -1.34, 0))
  b.box('pad', [BOARD.w - 0.5, 0.08, BOARD.d - 0.5], [0, -0.04, 0])
  // zone pads (slightly raised concrete)
  const zone = (x0, x1, z0, z1) => b.box('pad2', [x1 - x0, 0.05, z1 - z0], [(x0 + x1) / 2, 0.025, (z0 + z1) / 2])
  zone(-58, -37.6, -38, 11)
  zone(-30.4, 28.4, -38, 11)
  zone(35.6, 58.4, -38, 11)
  zone(-58, -32, 18, 36.5)
  zone(35.6, 58.4, 17.5, 37)

  // ---- roads -------------------------------------------------------------------------
  road(b, -65, 65, 38, 44, 'x')
  road(b, -65, 65, 11, 17, 'x')
  road(b, -65, -59, -44, 44, 'z')
  road(b, 59, 65, -44, 44, 'z')
  road(b, -37, -31, -44, 11, 'z')
  road(b, 29, 35, -44, 11, 'z')
  // parking
  b.box('asphalt', [15, 0.06, 9], [-4.5, 0.03, 32])
  for (let x = -11; x <= 2.5; x += 2.7) b.box('marking', [0.1, 0.02, 4.2], [x, 0.07, 29.6])
  for (let x = -11; x <= 2.5; x += 2.7) b.box('marking', [0.1, 0.02, 4.2], [x, 0.07, 34.4])

  // ---- pipe rack ---------------------------------------------------------------------
  EQ.pipeRack(b, { x0: RACK.x0, x1: RACK.x1, z: RACK.z, w: RACK.w, tiers: [RACK.t1, RACK.t2], bay: 6 })
  const rackLine = (mat, y, dz, r, reverse = false) => {
    const pts = [[RACK.x0 - 0.6, y + r, RACK.z + dz], [RACK.x1 + 0.6, y + r, RACK.z + dz]]
    pipe(b, mat, reverse ? pts.reverse() : pts, r, { flangeEnds: true })
  }
  // tier 1
  rackLine('orangeFlow', RACK.t1, -1.9, 0.3)
  rackLine('orangeFlow', RACK.t1, -1.15, 0.24)
  rackLine('blueFlow', RACK.t1, -0.3, 0.36)
  rackLine('blueFlow', RACK.t1, 0.55, 0.36, true)
  rackLine('greyFlow', RACK.t1, 1.3, 0.18)
  rackLine('alu', RACK.t1, 1.95, 0.28)
  // tier 2
  rackLine('orangeFlow', RACK.t2, -1.8, 0.26)
  rackLine('greyFlow', RACK.t2, -1.0, 0.22, true)
  rackLine('alu', RACK.t2, -0.2, 0.34)
  rackLine('redFlow', RACK.t2, 0.7, 0.2)
  rackLine('orangeFlow', RACK.t2, 1.5, 0.22)

  // ---- process piping ----------------------------------------------------------------
  const P = (mat, pts, r = 0.22) => pipe(b, mat, pts, r)
  const N = RACK.z - RACK.w / 2 // north edge z
  const S = RACK.z + RACK.w / 2 // south edge z
  const t1 = RACK.t1 + 0.3, t2 = RACK.t2 + 0.3
  // ethylene spheres -> rack
  P('orangeFlow', [[-47.5, 0.9, -29], [-41.2, 0.9, -29], [-41.2, 0.9, -15], [-41.2, t1, -15], [-41.2, t1, N]])
  P('orangeFlow', [[-47.5, 0.9, -15], [-41.2, 0.9, -15]], 0.2)
  // chlorine -> rack
  P('orangeFlow', [[-43, 2.2, 1.0], [-43, t1, 1.0], [-43, t1, S]], 0.16)
  // ethylene/Cl2 off rack to the chlorinators
  P('orangeFlow', [[-30.5, t1, N], [-30.5, t1, -31], [-28.7, t1, -31]], 0.18)
  P('orangeFlow', [[-29.6, t1 - 1.2, N], [-29.6, t1 - 1.2, -19], [-29.3, t1 - 1.2, -19]], 0.18)
  // reactors -> EDC column
  P('orangeFlow', [[-25.4, 10, -31], [-23, 10, -31], [-23, 10, -26.6], [-21.6, 10, -26.6]], 0.22)
  P('orangeFlow', [[-24.8, 8, -19], [-22.6, 8, -19], [-22.6, 8, -25.2], [-21.6, 8, -25.2]], 0.22)
  // EDC column overhead -> rack
  P('orangeFlow', [[-19.5, 29.2, -26], [-19.5, 30.2, -26], [-16.7, 30.2, -26], [-16.7, t2, -26], [-16.7, t2, N]], 0.3)
  // rack -> furnace convection inlet
  // feed risers run up the furnace sides so the radiant-box front stays clear for the cut-away
  P('orangeFlow', [[5.0, t1, N], [5.0, t1, -20.2], [5.0, 14.3, -20.2], [2.4, 14.3, -20.2], [2.4, 13.7, -20.2]], 0.26)
  P('orangeFlow', [[-12.9, t1, N], [-12.9, t1, -20.2], [-12.9, 14.3, -20.2], [-10.4, 14.3, -20.2], [-10.4, 13.7, -20.2]], 0.26)
  // furnace transfer line -> quench tower
  P('orangeFlow', [[4.2, 6.5, -22.5], [7, 6.5, -22.5], [7, 6.5, -27], [8.0, 6.5, -27]], 0.32)
  // quench overhead -> HCl column
  P('orangeFlow', [[9.5, 17.3, -27], [9.5, 18.6, -27], [12.6, 18.6, -27], [12.6, 18.6, -29], [15.2, 18.6, -29]], 0.28)
  // HCl col bottoms -> VCM col
  P('orangeFlow', [[17.8, 5, -29], [20.5, 5, -29], [20.5, 6.6, -29], [23.35, 6.6, -29]], 0.22)
  // HCl overhead -> rack (recycle to oxy)
  P('greyFlow', [[16.5, 30.4, -29], [16.5, 31.2, -29], [14.4, 31.2, -29], [14.4, t2, -29], [14.4, t2, N]], 0.22)
  // VCM overhead -> rack
  P('orangeFlow', [[24.5, 32.5, -29], [24.5, 33.3, -29], [26.6, 33.3, -29], [26.6, t2, -29], [26.6, t2, N]], 0.24)
  // rack -> VCM sphere
  P('orangeFlow', [[35.4, t2, N], [35.4, t2, -31.5], [36.9, t2, -31.5]], 0.24)
  // VCM spheres -> reactor charge header
  P('orangeFlow', [[46.75, 2.6, -28], [46.75, 2.6, -20.4], [46.75, 12.7, -20.4], [46.75, 12.7, -17.7]], 0.2)
  P('orangeFlow', [[38.6, 12.7, -17.7], [55.2, 12.7, -17.7]], 0.2)
  for (const x of [40, 46.5, 53]) P('orangeFlow', [[x + 0.01, 12.7, -17.7], [x + 0.01, 12.7, -16.4], [x + 0.01, 11.35, -16.4]], 0.14)
  // reactor bottoms -> stripper (slurry)
  for (const x of [40, 46.5, 53]) P('greyFlow', [[x, 1.9, -15], [x, 1.2, -15], [x, 1.2, -9.4]], 0.16)
  P('greyFlow', [[54, 1.2, -9.4], [37.2, 1.2, -9.4], [37.2, 1.2, 6], [37.55, 1.2, 6]], 0.2)
  // stripper -> dryer, dryer cyclone -> silos (pneumatic)
  P('greyFlow', [[39.45, 8, 6], [40.6, 8, 6], [40.6, 4.4, 6], [40.6, 4.4, 6.5], [41.5, 4.4, 6.5]], 0.18)
  P('greyFlow', [[56.7, 0.8, 6.5], [57.8, 0.8, 6.5], [57.8, 22, 6.5], [57.8, 22, 21.5], [39.5, 22, 21.5]], 0.22)
  for (const x of [39.5, 44.7, 49.9, 55.1]) b.rod('grey', [x, 21.9, 21.5], [x, 21.3, 21.5], 0.1)
  // flare header
  P('greyFlow', [[58.4, t2, N], [58.4, t2, -38.5], [54.5, t2, -38.5], [54.5, 2.6, -38.5]], 0.28)
  // cooling water to/from the cooling tower over a pipe bridge
  P('blueFlow', [[-34.6, 2.4, 26], [-34.6, 6.4, 26], [-34.6, 6.4, S + 0.05]], 0.34)
  P('blueFlow', [[-35.6, 6.4, S + 0.05], [-35.6, 6.4, 28], [-35.6, 2.4, 28]], 0.34)
  for (const z of [11.2, 16.8]) {
    for (const x of [-37, -33.2]) b.box('steel', [0.3, 6.2, 0.3], [x, 3.1, z])
    b.box('steel', [4.2, 0.35, 0.35], [-35.1, 6.05, z])
  }
  // HX bay: CW + process drops (E-301, E-302, E-303 at x = -15, -5.5, 4; z = 6.5)
  const hxs = [[-15, 'blueFlow'], [-5.5, 'blueFlow'], [4, 'orangeFlow']]
  for (const [x, tubeMat] of hxs) {
    const rearX = x + 2.775, frontX = x - 2.775, top = 2.25
    P(tubeMat, [[rearX, t1, S], [rearX, t1, 6.5], [rearX, top, 6.5]], 0.17)
    P(tubeMat, [[frontX, top, 6.5], [frontX, t1 + 0.6, 6.5], [frontX, t1 + 0.6, S]], 0.17)
    P('orangeFlow', [[x - 1.7, t2 - 0.2, S], [x - 1.7, t2 - 0.2, 5.2], [x - 1.7, top + 0.4, 5.2], [x - 1.7, top + 0.4, 6.5], [x - 1.7, top, 6.5]], 0.18)
    P('orangeFlow', [[x + 1.7, 0.62, 6.5], [x + 1.7, 0.62, 9.6], [x + 0.9, 0.62, 9.6]], 0.17)
    EQ.pumpSkid(b, x - 0.2, 10.2, 0)
  }
  // tank farm -> rack over a second pipe bridge
  P('orangeFlow', [[12, 1.1, 19.2], [12, 6.2, 19.2], [12, 6.2, S + 0.05]], 0.24)
  P('orangeFlow', [[9.4, 0.7, 22.5], [12, 0.7, 22.5], [12, 0.7, 31.5], [9.4, 0.7, 31.5]], 0.18)
  P('orangeFlow', [[14.6, 0.7, 22.5], [12, 0.7, 22.5]], 0.18)
  P('orangeFlow', [[14.6, 0.7, 31.5], [12, 0.7, 31.5]], 0.18)
  for (const z of [11.2, 16.8]) {
    for (const x of [10.6, 13.4]) b.box('steel', [0.3, 6, 0.3], [x, 3, z])
    b.box('steel', [3.4, 0.35, 0.35], [12, 5.85, z])
  }
  // column area pumps
  for (const [x, z] of [[19, -24], [21.6, -24], [12, -22], [-23, -24.5], [-16, -21.5]]) EQ.pumpSkid(b, x, z, 0)

  // ---- structures --------------------------------------------------------------------
  // overhead condenser structure between the columns
  EQ.frame(b, { xs: [17.5, 23.5], zs: [-21.5, -17.5], levels: [4.5, 9], brace: 'we' })
  deck(b, 17.3, 23.7, -21.7, -17.3, 9.15, { rails: 'nsew' })
  deck(b, 17.3, 23.7, -21.7, -17.3, 4.65, { rails: 'ns' })
  for (const [y, z] of [[10.0, -20.4], [10.0, -18.6]]) {
    b.push([20.5, 9.2, z]); EQ.heatExchanger(b, { L: 3.6, D: 0.6, color: 'shell' }); b.pop()
  }
  b.push([20.5, 4.75, -19.5]); b.lathe('white', [new THREE.Vector2(0.001, -0.35), new THREE.Vector2(0.55, -0.3), new THREE.Vector2(0.7, 0), new THREE.Vector2(0.7, 2.6), new THREE.Vector2(0.55, 2.9), new THREE.Vector2(0.001, 2.95)], [-1.3, 0.75, 0], [0, 0, -Math.PI / 2], 24); b.pop()
  for (const x of [18.7, 22.3]) b.box('steel', [0.3, 0.7, 1.3], [x, 5.0, -19.5])

  // ---- tank farm bund ------------------------------------------------------------------
  const bx0 = -0.6, bx1 = 24.6, bz0 = 18.2, bz1 = 35.8
  b.box('concrete', [bx1 - bx0, 0.9, 0.35], [(bx0 + bx1) / 2, 0.45, bz0])
  b.box('concrete', [bx1 - bx0, 0.9, 0.35], [(bx0 + bx1) / 2, 0.45, bz1])
  b.box('concrete', [0.35, 0.9, bz1 - bz0], [bx0, 0.45, (bz0 + bz1) / 2])
  b.box('concrete', [0.35, 0.9, bz1 - bz0], [bx1, 0.45, (bz0 + bz1) / 2])
  b.box('pad2', [bx1 - bx0 - 0.4, 0.04, bz1 - bz0 - 0.4], [(bx0 + bx1) / 2, 0.03, (bz0 + bz1) / 2])
  for (const x of [12, 3, 21]) b.box('concrete', [1.2, 0.95, 0.5], [x, 0.47, bz1 + 0.5])
  for (const [x, z] of [[-2.4, 20], [26.4, 34], [26.4, 20]]) {
    b.cylY('red', x, 0, z, 0.12, 1.4, 10)
    b.add('red', new THREE.CylinderGeometry(0.06, 0.09, 0.9, 8), [x, 1.5, z], [0, 0, 0.8])
  }

  // ---- buildings ---------------------------------------------------------------------
  b.push([-20, 0, 34.2]); EQ.building(b, { w: 18, d: 6.5, h: 7, kind: 'admin' }); b.pop()
  b.push([47, 0, 32.8]); EQ.warehouse(b, { w: 19, d: 8.5, h: 7 }); b.pop()
  // fire station
  b.push([-6, 0, 21.6]); b.box('tan', [9, 4.4, 6.5], [0, 2.2, 0]); b.box('roof', [9.3, 0.25, 6.8], [0, 4.5, 0])
  b.box('red', [3.2, 3.4, 0.08], [-2, 1.7, 3.26]); b.box('red', [3.2, 3.4, 0.08], [2, 1.7, 3.26]); b.box('marking', [9.02, 0.4, 6.52], [0, 3.9, 0]); b.pop()
  // substation
  b.push([-25, 0, 6.5]); b.box('concrete', [5, 0.3, 4], [0, 0.15, 0])
  for (const x of [-1.2, 1.2]) { b.box('grey', [1.6, 1.8, 1.4], [x, 1.2, 0]); for (let k = -0.6; k <= 0.6; k += 0.3) b.box('steel', [0.08, 1.6, 1.5], [x + k, 1.1, 0]) } b.pop()

  // ---- trees, lamps, vehicles ------------------------------------------------------------
  let seed = 1
  const T = (x, z, s = 1) => EQ.tree(b, x, z, s, seed++)
  for (let x = -58; x <= 44; x += 4.3) if (Math.abs(x - 32) > 4.5 && Math.abs(x + 34) > 4.5) T(x + (seed % 3) * 0.6, -42 + (seed % 2) * 1.4, 0.9 + (seed % 4) * 0.08)
  for (let z = 19; z <= 36; z += 3.6) { T(-30, z, 0.85); T(27.5, z + 1.2, 0.8) }
  for (let x = -29; x <= -11; x += 3.4) T(x, 29.3, 0.7)
  for (const [x, z] of [[-55, 35], [-51, 36], [-57, 19.5], [-33, 36], [30, 36.4], [32, 20], [57, 36], [57.2, 19.5], [-63, -40], [63, 40], [-63, 40]]) T(x, z, 0.9)
  for (let x = -60; x <= 60; x += 16) EQ.lampPost(b, x, 17.6, Math.PI)
  for (let x = -52; x <= 52; x += 16) EQ.lampPost(b, x, 37.6, Math.PI)
  // parked cars
  const cars = ['white', 'red', 'grey', 'blue', 'white', 'tan']
  for (let i = 0; i < 6; i++) { b.push([-9.6 + i * 2.7, 0, 29.6], Math.PI / 2); EQ.car(b, cars[i]); b.pop() }
  for (let i = 0; i < 3; i++) { b.push([-8.2 + i * 5.4, 0, 34.4], -Math.PI / 2); EQ.car(b, cars[(i + 2) % 6]); b.pop() }
  // trucks at the silos / fire station
  b.push([44.7, 0, 21.5]); EQ.truck(b, 'silo'); b.pop()
  b.push([-6, 0, 26.6]); EQ.truck(b, 'fire'); b.pop()
  return b.build()
}

// PVC reactor structure kept separate so it can be sliced open with the reactor cut-away
export function buildReactorStructure() {
  const b = new Builder()
  EQ.frame(b, { xs: [36, 43.25, 49.75, 57], zs: [-19, -11], levels: [2.6, 7.4, 11.6], brace: 'nwe' })
  for (const y of [2.6, 7.4, 11.6]) {
    const yy = y + 0.17
    deck(b, 36, 57, -19, -17.5, yy, { rails: 'n' })
    deck(b, 36, 57, -12.5, -11, yy, { rails: 's' })
    for (const [x0, x1] of [[36, 37.5], [42.5, 44], [49, 50.5], [55.5, 57]]) deck(b, x0, x1, -17.5, -12.5, yy, { rails: '' })
    railLine(b, [36, -19], [36, -11], yy)
  }
  stair(b, 57.5, -18.2, 0, 2.77, 3.0, 0.9, 'rail', -Math.PI / 2)
  stair(b, 58.4, -15.2, 2.77, 7.57, 4.6, 0.9, 'rail', -Math.PI / 2)
  stair(b, 57.5, -18.2 + 4.6, 7.57, 11.77, 4.2, 0.9, 'rail', -Math.PI / 2)
  return b.build()
}
