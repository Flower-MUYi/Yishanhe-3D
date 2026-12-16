import * as T from 'three'
import { TAU, rng, type SceneKey } from './art'
import { firelight, silk } from './fire'
import {
  PI,
  bake,
  box,
  coat,
  glow,
  group,
  lotus,
  mesh,
  oval,
  petalGeometry,
  ring,
  shade,
  shaft,
  strip,
  turn,
  type V,
} from './forms'

function tea(g: T.Group) {
  const brass = coat('#b57b31', 0.61, 0.34),
    jade = coat('#83aea1', 0.09, 0.19),
    pool = coat('#9c4912', 0.21, 0.15)
  const deep = coat('#30564b', 0.24, 0.3),
    cane = coat('#ac733e', 0.01, 0.6)
  const tray = group(g, 0, 0.015, 0)
  tray.rotation.y = -0.23
  for (let j = 0; j < 14; j++) {
    const x = (j - 6.5) * 0.115
    box(tray, cane, [0.11, 0.049, 2.06], [x, 0.013, 0], 0.014)
    for (const z of [-0.91, 0.91]) box(tray, deep, [0.117, 0.018, 0.034], [x, 0.036, z], 0.004)
  }
  const pot = group(tray, -0.04, 0.055, -0.32)
  pot.rotation.y = 0.37
  turn(pot, jade, [
    [0, 0],
    [0.27, 0],
    [0.28, 0.065],
    [0.365, 0.106],
    [0.461, 0.214],
    [0.489, 0.335],
    [0.475, 0.436],
    [0.439, 0.504],
    [0.339, 0.567],
    [0.318, 0.59],
    [0.325, 0.641],
    [0.29, 0.665],
    [0.25, 0.664],
    [0.23, 0.6],
    [0, 0.597],
  ])
  for (const [r, y] of [
    [0.281, 0.052],
    [0.326, 0.627],
    [0.481, 0.406],
    [0.486, 0.391],
  ])
    ring(pot, brass, r, 0.009, y)
  turn(pot, jade, [
    [0, 0.621],
    [0.3, 0.626],
    [0.327, 0.669],
    [0.292, 0.705],
    [0.19, 0.74],
    [0.083, 0.762],
    [0.052, 0.781],
    [0.059, 0.83],
    [0, 0.873],
  ])
  ring(pot, brass, 0.311, 0.008, 0.687)
  oval(pot, brass, [0.085, 0.068, 0.085], [0, 0.814, 0])
  const handle: V[] = [
    [-0.318, 0.542, 0],
    [-0.57, 0.661, 0],
    [-0.762, 0.565, 0],
    [-0.747, 0.325, 0],
    [-0.588, 0.201, 0],
    [-0.386, 0.207, 0],
  ]
  strip(pot, jade, handle, 0.057)
  for (let i = 0; i < 6; i++) ring(pot, brass, 0.059, 0.009, 0, 20).position.set(-0.765, 0.4 + i * 0.021, 0)
  const spout = group(pot, 0.369, 0.232, 0)
  spout.rotation.z = -0.79
  turn(
    spout,
    jade,
    [
      [0, 0],
      [0.162, 0],
      [0.143, 0.115],
      [0.083, 0.31],
      [0.06, 0.439],
      [0.077, 0.519],
      [0.058, 0.529],
      [0.04, 0.44],
      [0, 0.42],
    ],
    36
  )
  ring(spout, brass, 0.07, 0.006, 0.526, 32)
  oval(spout, deep, [0.052, 0.005, 0.052], [0, 0.485, 0])
  for (let k = 0; k < 26; k++) {
    const a = (TAU * k) / 26
    const leaf = oval(pot, deep, [0.03, 0.09, 0.012], [0.464 * Math.sin(a), 0.265, 0.464 * Math.cos(a)], 10)
    leaf.rotation.set(0.26, a, 0.16, 'YXZ')
  }
  for (const i of [-1, 1]) {
    const cup = group(tray, i * 0.354, 0.055, 0.54 + 0.08 * i)
    turn(
      cup,
      jade,
      [
        [0, 0],
        [0.16, 0],
        [0.16, 0.031],
        [0.19, 0.064],
        [0.235, 0.135],
        [0.268, 0.239],
        [0.284, 0.29],
        [0.267, 0.29],
        [0.25, 0.25],
        [0.197, 0.16],
        [0, 0.139],
      ],
      48
    )
    ring(cup, brass, 0.277, 0.008, 0.289, 44)
    ring(cup, deep, 0.265, 0.005, 0.234, 44)
    oval(cup, pool, [0.248, 0.012, 0.248], [0, 0.218, 0])
    for (let k = 0; k < 3; k++) {
      oval(cup, deep, [0.014, 0.004, 0.053], [0.063 * k - 0.08, 0.231, 0.036 * (k - 1)], 8).rotation.y =
        i * 0.4 + k
    }
  }
  bake(tray)
  shade(g, 3.03, 0.007, 0.52)
}
function bamboo(g: T.Group) {
  const plumage = [coat('#39563b'), coat('#527a52'), coat('#7d9255'), coat('#295b46')]
  plumage.forEach((m) => (m.side = T.DoubleSide))
  const twigs = coat('#59462a')
  const branch = group(g, 0.74, 0.08, -1.35)
  for (let j = 0; j < 4; j++) {
    const center: V = [0.08 - j * 0.08, 0.067, j * 0.33 - 0.27]
    shaft(branch, twigs, [0.12, 0.035, -0.56], center, 0.019, 0.01, 7)
    for (let k = 0; k < 4; k++) {
      const leaf = mesh(branch, petalGeometry(0.72 + 0.06 * j, 0.079, 0.06), plumage[(k + j) % 4], ...center)
      leaf.rotation.set(0.03 * k, 0.51 + k * 0.55 + j * 0.96, 0.44 * Math.sin(k), 'YXZ')
    }
  }
  bake(branch)
}
function beacon(g: T.Group) {
  const iron = coat('#433839', 0.63, 0.37),
    gold = coat('#d3933c', 0.69, 0.28)
  const body = group(g)
  for (let i = 0; i < 4; i++) {
    const side = group(body)
    side.rotation.y = (i * PI) / 2
    shaft(side, iron, [0.32, 0.04, 0.32], [0.22, 0.66, 0.22], 0.064, 0.042, 8)
    oval(side, gold, [0.11, 0.08, 0.11], [0.32, 0.075, 0.32], 10)
    box(side, gold, [0.72, 0.05, 0.05], [0, 0.21, 0.294])
    box(side, iron, [0.61, 0.072, 0.092], [0, 0.39, 0.27])
  }
  turn(
    body,
    iron,
    [
      [0, 0.45],
      [0.22, 0.48],
      [0.444, 0.57],
      [0.574, 0.72],
      [0.643, 0.96],
      [0.61, 1],
      [0.54, 0.95],
      [0.481, 0.75],
      [0, 0.61],
    ],
    10
  )
  for (const [r, y] of [
    [0.64, 0.983],
    [0.579, 0.738],
    [0.466, 0.584],
  ])
    ring(body, gold, r, 0.032, y, 10)
  for (let i = 0; i < 10; i++) {
    const side = group(body)
    side.rotation.y = (TAU * i) / 10
    const tile = box(side, gold, [0.15, 0.15, 0.043], [0, 0.844, 0.596], 0.015)
    tile.rotation.z = PI / 4
    tile.rotation.x = 0.2
    oval(side, iron, [0.044, 0.044, 0.029], [0, 0.844, 0.628], 9)
  }
  bake(body)
  shade(g, 2.04, 0.008)
  const flame = firelight(g)
  const light = new T.PointLight('#ff6114', 4, 4)
  light.position.y = 1.45
  g.add(light)
  return (t: number) => {
    flame(t)
    light.intensity = 4 + Math.sin(t * 0.008)
  }
}
function lamp(g: T.Group) {
  const gold = coat('#d79d4a', 0.62, 0.24),
    celadon = coat('#49868e', 0.44, 0.25)
  const body = group(g)
  turn(body, celadon, [
    [0, 0],
    [0.36, 0],
    [0.394, 0.084],
    [0.29, 0.14],
    [0.23, 0.32],
    [0.34, 0.37],
    [0.38, 0.417],
    [0.23, 0.47],
    [0.27, 0.525],
    [0, 0.525],
  ])
  for (const [y, r] of [
    [0.08, 0.404],
    [0.154, 0.281],
    [0.41, 0.375],
  ])
    ring(body, gold, r, 0.012, y)
  const flower = group(body, 0, 0.45, 0)
  const leaf = coat('#91c8d8', 0.19, 0.31, { emissive: '#246887', emissiveIntensity: 0.45 })
  lotus(flower, leaf, gold, glow('#fff8c5'))
  oval(body, glow('#fff9b6'), [0.137, 0.291, 0.137], [0, 0.89, 0])
  bake(body)
  shade(g, 2.52, 0.009)
  const light = new T.PointLight('#ffbd5d', 1.8, 2.3)
  light.position.y = 1.16
  g.add(light)
  return (t: number) => {
    light.intensity = (0.43 + Math.sin(t * 0.003) * 0.057) * g.scale.x ** 2
  }
}
export function decor(parent: T.Group, key: SceneKey) {
  const left = group(parent, -6.53, -0.52, 0.1)
  const ticks: ((t: number) => void)[] = []
  if (key === 'dawn') {
    tea(left)
    bamboo(left)
  } else if (key === 'dusk') {
    ticks.push(beacon(left))
    const flags = group(left, 0, 0, -0.88)
    const red = coat('#ffffff', 0.14, 0.39, { side: T.DoubleSide, map: silk() }),
      gold = coat('#f4ae42', 0.55, 0.22)
    for (const k of [-1, 1]) {
      const banner = group(flags, k * 0.41, 0, -0.19)
      banner.rotation.z = -k * 0.17
      shaft(banner, gold, [0, 0, 0], [0, 1.96, 0], 0.025)
      oval(banner, gold, [0.074, 0.12, 0.074], [0, 1.96, 0])
      const cloth = mesh(banner, new T.PlaneGeometry(0.625, 1.16, 18, 15), red, 0.3125, 1.21, 0)
      cloth.rotation.x = -0.31
      const a = cloth.geometry.attributes.position
      ticks.push((t) => {
        for (let j = 0; j < a.count; j++)
          a.setZ(j, 0.215 * (0.313 + a.getX(j)) * Math.sin(t * 0.0025 + 8 * a.getX(j) + 3 * a.getY(j) + k))
        a.needsUpdate = true
        cloth.geometry.computeVertexNormals()
      })
    }
  } else {
    ticks.push(lamp(left))
    for (let i = 0; i < 3; i++) {
      const extra = group(left, 0.8 * Math.cos(2 * i), 0, 1.16 * Math.sin(2 * i))
      extra.scale.setScalar(0.36)
      ticks.push(lamp(extra))
    }
  }
  const r = rng(23)
  const airborne = group(parent)
  const leaf =
    key === 'dawn'
      ? coat('#6b8137', 0.04, 0.57, { side: T.DoubleSide })
      : glow(key === 'dusk' ? '#ffc264' : '#a5e5ff')
  const geo = key === 'dawn' ? petalGeometry(0.37, 0.049, 0.049) : new T.OctahedronGeometry(0.022)
  const drift = Array.from({ length: key === 'dawn' ? 12 : 35 }, (_, i) => {
    const obj = mesh(airborne, geo, leaf)
    obj.castShadow = false
    obj.scale.setScalar(0.38 + r() * 0.87)
    return {
      obj,
      x: (i % 2 ? 1 : -1) * (5.45 + r() * 5.4),
      y: r() * 2,
      z: r() * 14,
      phase: r() * 8,
      rate: r() * 0.00026 + 0.00022,
    }
  })
  ticks.push((t) =>
    drift.forEach(({ obj, x, y, z, phase, rate }) => {
      obj.position.set(
        x + 0.41 * Math.sin(phase + t * 0.00054),
        0.1 + y + 0.24 * Math.sin(z + t * 0.00087),
        ((z + t * rate) % 14) - 7
      )
      obj.rotation.set(phase + t * rate, t * 0.00031 + y, Math.sin(phase + t * 0.001))
    })
  )
  return (t: number, flip: boolean, show: boolean) => {
    parent.visible = show
    if (!show) return
    parent.rotation.y = flip ? PI : 0
    ticks.forEach((f) => f(t))
  }
}
