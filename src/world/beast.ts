import * as T from 'three'
import { PI, bake, box, coat, glow, group, mesh, oval, shaft, strip, vec, type V } from './forms'
import { TAU } from './art'

// A section is a centre, its half-height and its half-breadth. Cross sections
// follow the spine tangent so the silhouette stays continuous around the neck.
type Section = [number, number, number, number, number]
function sweep(parent: T.Group, mat: T.Material, p: Section[]) {
  const axis = new T.CatmullRomCurve3(p.map(([x, y, z]) => vec(x, y, z)))
  const geo = new T.BufferGeometry(),
    points: number[] = [],
    ix: number[] = []
  const n = 20,
    h = (p.length - 1) * 4
  for (let i = 0; i <= h; i++) {
    const center = axis.getPoint(i / h),
      tan = axis.getTangent(i / h)
    const up = vec(-tan.y, tan.x, 0).normalize(),
      side = tan.clone().cross(up)
    const a = Math.min(p.length - 2, Math.floor(i / 4))
    const rad = (q: 3 | 4) => T.MathUtils.lerp(p[a][q], p[a + 1][q], i / 4 - a)
    for (let j = 0; j < n; j++) {
      const angle = (j * TAU) / n,
        k = i * n + j,
        l = i * n + ((j + 1) % n)
      const point = center
        .clone()
        .addScaledVector(up, rad(3) * Math.cos(angle))
        .addScaledVector(side, rad(4) * Math.sin(angle))
      points.push(point.x, point.y, point.z)
      if (i < h) ix.push(k, l, k + n, l, l + n, k + n)
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setIndex(ix)
  geo.computeVertexNormals()
  return mesh(parent, geo, mat)
}
function horseHead(chest: T.Group, coatM: T.Material, gold: T.Material, dark: T.Material, light: T.Material) {
  sweep(chest, coatM, [
    [0.25, 1.25, 0, 0.21, 0.22],
    [0.55, 1.54, 0, 0.33, 0.29],
    [0.66, 1.85, 0, 0.247, 0.2],
    [0.81, 2.15, 0, 0.197, 0.178],
    [0.91, 2.22, 0, 0.072, 0.08],
  ])
  const skull = group(chest, 0.89, 2.12, 0)
  sweep(skull, coatM, [
    [-0.17, 0.04, 0, 0.04, 0.04],
    [-0.05, 0.04, 0, 0.186, 0.177],
    [0.13, 0.033, 0, 0.182, 0.161],
    [0.325, -0.116, 0, 0.124, 0.114],
    [0.496, -0.216, 0, 0.113, 0.129],
    [0.565, -0.24, 0, 0.026, 0.022],
  ])
  oval(skull, dark, [0.127, 0.096, 0.129], [0.48, -0.245, 0])
  for (const v of [-1, 1]) {
    oval(skull, coatM, [0.159, 0.167, 0.069], [0.003, -0.038, v * 0.126])
    const ear = oval(skull, coatM, [0.067, 0.147, 0.047], [-0.029, 0.236, 0.108 * v])
    ear.rotation.z = 0.33
    ear.rotation.x = v * 0.29
    oval(skull, dark, [0.029, 0.092, 0.029], [0.011, 0.268, 0.114 * v]).rotation.z = 0.3
    oval(skull, dark, [0.058, 0.038, 0.025], [0.148, 0.08, 0.154 * v]).rotation.z = -0.36
    oval(skull, light, [0.017, 0.019, 0.01], [0.161, 0.089, 0.177 * v])
    oval(skull, coatM, [0.042, 0.017, 0.021], [0.526, -0.214, 0.11 * v]).rotation.z = 0.46
    strip(
      skull,
      gold,
      [
        [0.495, -0.18, 0.099 * v],
        [0.379, -0.132, 0.135 * v],
        [0.13, 0.013, 0.187 * v],
        [-0.052, 0.068, 0.199 * v],
      ],
      0.016
    )
    strip(
      skull,
      dark,
      [
        [0.475, -0.29, 0.102 * v],
        [0.113, -0.273, 0.238 * v],
        [-0.201, -0.45, 0.31 * v],
        [-0.73, -0.413, 0.355 * v],
      ],
      0.012
    )
    mesh(skull, new T.TorusGeometry(0.045, 0.012, 6, 22), gold, 0.422, -0.24, v * 0.139)
    oval(skull, gold, [0.041, 0.046, 0.015], [0.011, 0.018, 0.214 * v])
  }
  strip(
    skull,
    gold,
    [
      [0.362, -0.21, -0.121],
      [0.406, -0.073, -0.104],
      [0.432, -0.03, 0],
      [0.406, -0.073, 0.104],
      [0.362, -0.21, 0.121],
    ],
    0.021
  )
  strip(
    skull,
    gold,
    [
      [0.005, 0.015, -0.21],
      [0.035, 0.177, -0.124],
      [0.045, 0.213, 0],
      [0.035, 0.177, 0.124],
      [0.005, 0.015, 0.21],
    ],
    0.024
  )
  for (let i = 0; i < 15; i++) {
    const q = i / 15,
      x = 0.81 - 0.46 * q,
      y = 2.276 - 0.56 * q,
      z = 0.07 * Math.sin(i * 2.4)
    sweep(chest, i % 6 === 0 ? gold : dark, [
      [x + 0.089, y - 0.065, z, 0.015, 0.04],
      [x - 0.063, y + 0.043, z, 0.082, 0.064],
      [x - 0.27, y + 0.064, z + 0.033, 0.059, 0.039],
      [x - 0.43 - q * 0.16, y - 0.016, z + 0.083, 0.032, 0.022],
      [x - 0.495 - q * 0.21, y + 0.013, z + 0.05, 0, 0],
    ])
  }
}
function tigerHead(chest: T.Group, coatM: T.Material, dark: T.Material, light: T.Material) {
  const cream = coat('#fff0c8', 0.09, 0.52)
  oval(chest, coatM, [0.42, 0.38, 0.39], [0.57, 1.25, 0])
  const face = group(chest, 0.88, 1.46, 0)
  face.rotation.y = -0.38
  oval(face, coatM, [0.368, 0.371, 0.377], [0, 0, 0], 32)
  oval(face, dark, [0.156, 0.136, 0.189], [0.281, -0.176, 0])
  oval(face, cream, [0.15, 0.067, 0.171], [0.292, -0.289, 0])
  for (const v of [-1, 1]) {
    const u = (x: number, y: number, z: number): V => [x, y, z * v]
    oval(face, dark, [0.073, 0.137, 0.117], u(-0.136, 0.266, 0.244)).rotation.x = v * 0.4
    oval(face, cream, [0.039, 0.085, 0.068], u(-0.091, 0.28, 0.25))
    oval(face, cream, [0.148, 0.101, 0.126], u(0.306, -0.087, 0.092))
    oval(face, dark, [0.074, 0.043, 0.084], u(0.291, 0.079, 0.194)).rotation.x = 0.37 * v
    oval(face, light, [0.044, 0.027, 0.044], u(0.341, 0.081, 0.211))
    shaft(face, cream, u(0.379, -0.112, 0.115), u(0.408, -0.244, 0.109), 0.034, 0.004, 12)
    oval(face, cream, [0.088, 0.173, 0.093], u(0.155, -0.114, 0.272)).rotation.x = 0.46 * v
    for (let i = 0; i < 3; i++) {
      strip(
        face,
        dark,
        [
          u(-0.08, 0.195 - i * 0.131, 0.3),
          u(0.058, 0.137 - i * 0.113, 0.347),
          u(0.168, 0.129 - i * 0.095, 0.285),
        ],
        0.024
      )
      strip(
        face,
        cream,
        [
          u(0.396, -0.076 - i * 0.03, 0.14),
          u(0.405, -0.063 - i * 0.034, 0.24),
          u(0.41, -0.077 - i * 0.049, 0.479),
        ],
        0.004
      )
    }
    for (let n = 0; n < 7; n++) {
      const x = 0.47 - n * 0.173
      sweep(chest, dark, [
        [x, 1.621, 0, 0.008, 0.008],
        [x - 0.093, 1.586, 0.22 * v, 0.052, 0.02],
        [x - 0.133, 1.412, 0.337 * v, 0.033, 0.026],
        [x - 0.053, 1.215, 0.314 * v, 0.003, 0.003],
      ])
    }
  }
  oval(face, dark, [0.064, 0.047, 0.099], [0.423, -0.028, 0])
  for (let i = 0; i < 3; i++)
    strip(
      face,
      dark,
      [
        [0.19 - i * 0.06, 0.177 + i * 0.067, -0.148],
        [0.317 - i * 0.057, 0.195 + i * 0.066, 0],
        [0.19 - i * 0.06, 0.177 + i * 0.067, 0.148],
      ],
      0.018
    )
  strip(
    face,
    dark,
    [
      [0.356, 0.104, 0],
      [0.268, 0.265, 0],
      [0.051, 0.384, 0],
    ],
    0.018
  )
}
export function beast(parent: T.Group, tiger: boolean, ivory = false) {
  const rig = group(parent),
    chest = group(rig),
    tail = group(rig, -0.741, 1.392, 0)
  const hide = coat(tiger ? '#e39227' : ivory ? '#f5e3bb' : '#a13b20', 0.23, 0.33)
  const gold = coat('#ffbd56', 0.68, 0.26),
    dark = coat(tiger ? '#161320' : '#26172a', 0.21, 0.38),
    light = glow('#fff09e')
  sweep(chest, hide, [
    [-0.953, 1.27, 0, 0.04, 0.044],
    [-0.731, 1.292, 0, 0.348, 0.303],
    [-0.55, 1.327, 0, 0.386, 0.344],
    [-0.176, 1.287, 0, 0.32, 0.325],
    [0.217, 1.26, 0, 0.373, 0.336],
    [0.532, 1.28, 0, 0.375, 0.333],
    [0.704, 1.299, 0, 0.235, 0.232],
    [0.787, 1.317, 0, 0.067, 0.036],
  ])
  if (tiger) tigerHead(chest, hide, dark, light)
  else {
    horseHead(chest, hide, gold, dark, light)
    const saddle = coat('#124651', 0.31, 0.34)
    oval(chest, saddle, [0.44, 0.103, 0.335], [-0.143, 1.584, 0])
    oval(chest, dark, [0.36, 0.069, 0.226], [-0.139, 1.671, 0])
    for (const sign of [-1, 1]) {
      const tile = box(chest, saddle, [0.48, 0.332, 0.042], [-0.135, 1.442, 0.333 * sign], 0.02)
      tile.rotation.x = -sign * 0.24
      strip(
        chest,
        gold,
        [
          [-0.396, 1.596, 0.278 * sign],
          [-0.338, 1.292, 0.373 * sign],
          [-0.1, 1.225, 0.382 * sign],
          [0.098, 1.291, 0.369 * sign],
          [0.145, 1.57, 0.285 * sign],
        ],
        0.024
      )
      for (let j = 0; j < 5; j++)
        oval(
          chest,
          gold,
          [0.022, 0.044, 0.02],
          [-0.295 + 0.083 * j, 1.213 + Math.abs(j - 2) * 0.017, 0.384 * sign]
        )
      box(chest, gold, [0.123, 0.123, 0.026], [-0.133, 1.461, 0.359 * sign]).rotation.z = PI / 4
      strip(
        chest,
        gold,
        [
          [0.268, 1.577, 0.239 * sign],
          [0.365, 1.318, 0.36 * sign],
          [0.625, 1.184, 0.306 * sign],
          [0.766, 1.157, 0.093 * sign],
        ],
        0.028
      )
    }
  }
  if (tiger) {
    const points: V[] = [
      [0, 0, 0],
      [-0.31, -0.07, 0.08],
      [-0.74, -0.28, 0.11],
      [-1.1, -0.22, 0.024],
      [-1.31, 0.034, -0.185],
      [-1.57, 0.106, -0.14],
    ]
    strip(tail, hide, points, 0.053)
    for (let i = 1; i < points.length; i++) oval(tail, dark, [0.069, 0.059, 0.06], points[i], 10)
  } else
    for (let n = 0; n < 8; n++) {
      const z = 0.1 * Math.sin(3.5 * n),
        y = 0.08 * Math.cos(n)
      sweep(tail, n === 4 ? gold : dark, [
        [0, 0, 0, 0.04, 0.03],
        [-0.2, y + 0.04, z, 0.09, 0.055],
        [-0.49, y - 0.108, z * 1.42, 0.089, 0.043],
        [-0.76, y - 0.32, z, 0.043, 0.037],
        [-1.12 + n * 0.03, y - 0.277 + n * 0.019, z * 2, 0, 0],
      ])
    }
  bake(chest)
  bake(tail)
  const legs = [-1, 1].flatMap((side) =>
    [-1, 1].map((end) => {
      const parent = group(rig, end * 0.558, 1.32, side * 0.227)
      const upper = group(parent),
        shin = group(upper, 0, -0.61, 0),
        foot = group(shin, 0, -0.565, 0)
      oval(upper, hide, [end === 1 ? 0.17 : 0.215, 0.401, 0.168], [0, -0.166, 0])
      shaft(upper, hide, [0, -0.17, 0], [0, -0.594, 0], 0.141, 0.086)
      oval(upper, hide, [0.101, 0.135, 0.102], [0, -0.589, 0])
      shaft(shin, hide, [0, 0, 0], [0, -0.566, 0], 0.082, 0.049)
      for (const y of [-0.11, -0.19, -0.494])
        shaft(shin, tiger ? dark : gold, [0, y, 0], [0, y - 0.034, 0], 0.083, 0.08, 14)
      if (tiger) {
        oval(foot, hide, [0.167, 0.09, 0.106], [0.048, -0.028, 0])
        for (const j of [-1, 0, 1])
          shaft(foot, light, [0.135, -0.014, j * 0.06], [0.245, -0.085, j * 0.069], 0.026, 0, 9)
      } else {
        oval(foot, hide, [0.075, 0.08, 0.069], [0, -0.007, 0])
        shaft(foot, dark, [0.004, -0.016, 0], [0.052, -0.123, 0], 0.083, 0.101, 12)
      }
      return { parent, upper, shin, foot, end, side }
    })
  )
  function pose(stride: number, rear: number) {
    chest.rotation.z = 0.19 * rear
    tail.rotation.z = Math.sin(stride + 0.3) * 0.16
    tail.rotation.y = 0.13 * Math.cos(stride * 0.52)
    for (const l of legs) {
      const a = stride + l.side * 0.95 + (l.end === 1 ? 0 : PI)
      const swing = Math.sin(a) * 0.62 + 0.28 * rear * l.end
      const bend = (0.24 + 0.82 * Math.max(0, Math.cos(a)) + 0.61 * rear) * l.end
      l.parent.position.y = 1.32 + rear * l.end * 0.108
      l.upper.rotation.z = swing + bend * 0.48
      l.shin.rotation.z = -bend
      l.foot.rotation.z = -swing * 0.64 + bend * 0.13
    }
  }
  return { rig, pose }
}
