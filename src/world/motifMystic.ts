/**
 * 弈山河 · 七章静景
 * Each miniature owns its sculpted actors. Position, rotation, articulated
 * joints and the length of every written stroke are functions of absolute
 * film time, not frame count. No sprites, video, DOM or external art assets.
 */
import * as T from 'three'
import { TAU } from './art'
import { beast } from './beast'
import { PI, bake, box, coat, glow, group, mesh, oval, ring, shaft, strip, turn, vec, type V } from './forms'
import { arch, chain, imperialSeal, type Paint } from './relics'

type Track = (t: number, contact: number) => void
type Atelier = {
  stage: T.Group
  p: Paint
  gilt: T.MeshStandardMaterial
  light: T.MeshBasicMaterial
  milk: T.MeshStandardMaterial
  ink: T.MeshStandardMaterial
  warm: T.MeshBasicMaterial
}
type Section = [number, number, number, number, number]
const sides = [-1, 1]
const { sin, cos, max, min, pow } = Math
const ramp = (t: number, a: number, b: number) => min(1, max(0, (t - a) / (b - a)))
function ease(t: number, a: number, b: number) {
  const x = ramp(t, a, b)
  return x * x * (3 - 2 * x)
}
function scale(o: T.Object3D, s: number) {
  o.visible = s > 0.001
  o.scale.setScalar(max(0.0001, s))
}

// A tapering volume around a calligraphic spline. The normal is transported
// down the curve so wrist turns, crests, gills and bent necks stay continuous.
function brush(parent: T.Group, material: T.Material, profile: Section[], steps = 4, facets = 9) {
  const spine = new T.CatmullRomCurve3(profile.map(([x, y, z]) => vec(x, y, z)))
  const positions: number[] = [],
    index: number[] = []
  const count = (profile.length - 1) * steps
  let normal = vec(0, 0, 1)
  for (let i = 0; i <= count; i++) {
    const f = i / count,
      c = spine.getPoint(f),
      tang = spine.getTangent(f)
    if (Math.abs(normal.dot(tang)) > 0.999) normal = vec(0, 1, 0)
    normal.addScaledVector(tang, -tang.dot(normal)).normalize()
    const vertical = normal.clone().cross(tang)
    const k = min(profile.length - 2, Math.floor(i / steps)),
      part = i / steps - k
    const h = T.MathUtils.lerp(profile[k][3], profile[k + 1][3], part)
    const w = T.MathUtils.lerp(profile[k][4], profile[k + 1][4], part)
    for (let j = 0; j < facets; j++) {
      const a = (j * TAU) / facets,
        point = c
          .clone()
          .addScaledVector(vertical, h * cos(a))
          .addScaledVector(normal, w * sin(a))
      positions.push(point.x, point.y, point.z)
      const q = i * facets + j,
        next = i * facets + ((j + 1) % facets)
      if (i < count) index.push(q, next, q + facets, next, next + facets, q + facets)
    }
  }
  // End caps close the stroke even where its terminal is not a point.
  for (let i = 1; i < facets - 1; i++) {
    const end = count * facets
    index.push(0, i + 1, i, end, end + i, end + i + 1)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return mesh(parent, g, material)
}

// Tube trails with a finite writing head. The index buffer never changes;
// earlier time samples restore both visible ends, including after a cut.
function silk(
  root: T.Group,
  material: T.Material,
  controls: V[],
  width: number,
  open: number,
  close: number,
  trail = 1
) {
  const line = strip(root, material, controls, width)
  line.castShadow = false
  const segments = line.geometry.index!.count / (6 * 7)
  return (t: number) => {
    const head = ease(t, open, close) * (2 - trail)
    const end = Math.round(min(1, head) * segments),
      start = Math.round(max(0, head - trail) * segments)
    line.geometry.setDrawRange(start * 42, max(0, end - start) * 42)
    line.visible = end > start
  }
}

// Soft carved cloud with two diminishing tendrils, like gold wire on enamel.
function ruyi(parent: T.Group, gold: T.Material, glint: T.Material) {
  const a = group(parent)
  brush(a, gold, [
    [-0.98, -0.15, 0, 0.001, 0.001],
    [-0.65, -0.075, 0, 0.035, 0.018],
    [-0.35, -0.02, 0, 0.032, 0.026],
    [-0.18, 0.15, 0, 0.048, 0.028],
    [0.04, 0.22, 0, 0.052, 0.032],
    [0.245, 0.09, 0, 0.048, 0.026],
    [0.29, -0.055, 0.012, 0.032, 0.021],
    [0.166, -0.12, 0.018, 0.02, 0.014],
    [0.103, -0.041, 0.032, 0.011, 0.009],
    [0.17, -0.027, 0.046, 0.001, 0.001],
  ])
  brush(a, glint, [
    [-0.62, -0.22, 0.02, 0.001, 0.001],
    [-0.23, -0.138, 0.026, 0.021, 0.014],
    [0.11, -0.192, 0.03, 0.025, 0.015],
    [0.376, -0.081, 0.015, 0.024, 0.013],
    [0.51, 0.004, 0, 0.019, 0.012],
    [0.84, -0.002, 0, 0.001, 0.001],
  ])
  oval(a, gold, [0.048, 0.048, 0.044], [-0.079, 0.025, 0.018], 10)
  return bake(a)
}

function lantern(parent: T.Group, a: Atelier) {
  const n = group(parent)
  const paper = coat('#e97b46', 0.05, 0.52, { emissive: '#b93410', emissiveIntensity: 0.8 })
  turn(
    n,
    paper,
    [
      [0, -0.22],
      [0.119, -0.219],
      [0.19, -0.146],
      [0.225, 0],
      [0.19, 0.146],
      [0.119, 0.219],
      [0, 0.22],
    ],
    24
  )
  for (let i = 0; i < 8; i++) {
    const wire = group(n)
    wire.rotation.y = (i * PI) / 4
    strip(
      wire,
      a.gilt,
      [
        [0.12, -0.22, 0],
        [0.194, -0.139, 0],
        [0.227, 0, 0],
        [0.194, 0.139, 0],
        [0.12, 0.22, 0],
      ],
      0.008
    )
  }
  for (const s of sides) shaft(n, a.p.bronze, [0, s * 0.196, 0], [0, s * 0.26, 0], 0.129, 0.107)
  shaft(n, a.gilt, [0, 0.25, 0], [0, 0.557, 0], 0.011)
  shaft(n, a.gilt, [0, -0.255, 0], [0, -0.365, 0], 0.014)
  oval(n, a.warm, [0.039, 0.05, 0.039], [0, -0.36, 0], 9)
  shaft(n, a.p.red, [0, -0.38, 0], [0, -0.601, 0], 0.021, 0.054, 10)
  return bake(n)
}

// 闷宫 · lattice wings glide together under a swept roof as the jade seal
// lands. The square double return on the floor is the seal's imprint.
function court(a: Atelier): Track {
  const { stage, p, gilt, light } = a
  const seal = imperialSeal(stage, p)
  seal.name = 'Carved jade seal'
  const wings = sides.map((s) => {
    const slide = group(stage),
      frame = group(slide)
    const wood = coat('#5e2521', 0.23, 0.33)
    const backing = coat('#153f41', 0.21, 0.48)
    for (const k of sides) {
      box(frame, wood, [0.115, 2.4, 0.17], [k * 0.631, 1.205, 0], 0.018)
      box(frame, gilt, [0.024, 2.34, 0.018], [k * 0.558, 1.21, 0.093])
      box(frame, wood, [1.38, 0.134, 0.163], [0, 1.211 + k * 1.145, 0], 0.016)
      box(frame, gilt, [1.305, 0.023, 0.025], [0, 1.211 + k * 1.073, 0.077])
    }
    box(frame, backing, [1.144, 0.602, 0.09], [0, 0.428, 0])
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.343
      box(frame, gilt, [0.204, 0.204, 0.024], [x, 0.415, 0.048]).rotation.z = PI / 4
      box(frame, backing, [0.156, 0.156, 0.028], [x, 0.415, 0.053]).rotation.z = PI / 4
      box(frame, wood, [0.057, 1.589, 0.073], [x, 0.743 + 0.792, 0])
      for (let j = 0; j < 4; j++) {
        const y = 0.994 + j * 0.344
        for (const k of sides) {
          shaft(frame, gilt, [x, y - 0.17, 0.034], [x + k * 0.171, y, 0.034], 0.012, 0.012, 6)
          shaft(frame, gilt, [x + k * 0.171, y, 0.034], [x, y + 0.17, 0.034], 0.012, 0.012, 6)
        }
      }
    }
    // Each eave curls up at its outer corner, away from the central silhouette.
    for (let j = 0; j < 3; j++) {
      const y = 2.379 + j * 0.076
      brush(frame, j === 1 ? a.ink : gilt, [
        [-s * 0.8, y, 0.13, 0.012, 0.044],
        [-s * 0.37, y + 0.016, 0.13, 0.048, 0.167],
        [s * 0.21, y + 0.037, 0.13, 0.064, 0.203],
        [s * 0.674, y + 0.11, 0.13, 0.056, 0.188],
        [s * 0.978, y + 0.323, 0.13, 0.004, 0.039],
      ])
    }
    bake(frame)
    const lamp = lantern(slide, a)
    lamp.position.set(s * 0.751, 1.974, 0.309)
    const curls = ruyi(slide, gilt, light)
    curls.position.set(0, 0.409, 0.102)
    curls.scale.setScalar(0.48)
    return { slide, lamp, s }
  })
  const imprint = group(stage, 0, 0.054, 0)
  for (let i = 0; i < 4; i++) {
    const q = group(imprint)
    q.rotation.y = (i * PI) / 2
    strip(
      q,
      gilt,
      [
        [0.079, 0, 1.17],
        [0.72, 0, 1.17],
        [1.106, 0, 1.106],
        [1.17, 0, 0.72],
        [1.17, 0, 0.079],
      ],
      0.021
    )
    const path: V[] = [
      [0.362, 0.012, 0.987],
      [0.762, 0.012, 0.987],
      [0.762, 0.012, 0.872],
      [0.634, 0.012, 0.872],
      [0.634, 0.012, 0.764],
    ]
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < path.length - 1; j++) shaft(q, light, path[j], path[j + 1], 0.014, 0.014, 6)
      for (const coord of path) [coord[0], coord[2]] = [coord[2], coord[0]]
    }
    box(q, p.red, [0.145, 0.027, 0.145], [1.112, 0.017, 1.112]).rotation.y = PI / 4
  }
  bake(imprint)
  const flank = sides.map((s) => {
    const cloud = ruyi(stage, gilt, light)
    return { s, cloud }
  })
  return (t, contact) => {
    const settle = ease(t, 0.035, 0.39),
      fall = pow(ramp(t, 0.419, 0.66), 2.2),
      lift = ease(t, 0.69, 0.918)
    const d = max(0, t - 0.66)
    seal.position.y =
      1.84 +
      0.105 * sin(t * 9) * (1 - fall) -
      1.785 * fall +
      0.192 * Math.exp(-21 * d) * Math.abs(sin(44 * d)) +
      0.135 * lift
    seal.rotation.y = -0.77 * (1 - settle) + 0.38 * (1 - fall) + 0.17 * lift
    scale(seal, (0.744 + 0.442 * settle) * (1 + 0.022 * contact))
    const close = ease(t, 0.157, 0.659)
    for (const { slide, lamp, s } of wings) {
      slide.position.set(s * (2.603 - 1.901 * close), 0.061, -1.229 + 0.19 * close)
      slide.rotation.y = -s * (0.73 * (1 - close) + 0.057)
      lamp.rotation.z = 0.15 * s * sin(t * 16) * (1 - close) + 0.182 * s * contact * sin((t - 0.66) * 28)
      scale(slide, 0.853 + 0.147 * settle)
    }
    scale(imprint, 0.01 + ease(t, 0.625, 0.742) * 1.107)
    imprint.rotation.y = 0.345 * (1 - close) + 0.17 * lift
    for (const { s, cloud } of flank) {
      const q = ease(t, 0.606, 0.829)
      cloud.position.set(s * (0.73 + 1.081 * q), 0.197 + q * 0.173, -0.087)
      cloud.rotation.y = s < 0 ? PI : 0
      scale(cloud, (0.8 - 0.13 * lift) * q)
    }
  }
}

// A folded petal with a solid lenticular cross-section. Its edges rise above
// a scooped centre; cooler pigment pools in the fold and fades out at the tip.
// Local +Z runs from the hinge to the tip. Shared by feathers, fins and lotus.
function folio(length: number, width: number, bend: number, start: string, end: string) {
  const g = new T.BufferGeometry(),
    pos: number[] = [],
    colour: number[] = [],
    indices: number[] = []
  const root = new T.Color(start),
    tip = new T.Color(end),
    rows = 14,
    n = 14
  for (let i = 0; i <= rows; i++) {
    const t = i / rows
    const bell = pow(max(0, sin(PI * t)), 0.73) * (0.723 + 0.381 * t)
    for (let j = 0; j < n; j++) {
      const u = cos((TAU * j) / n),
        v = sin((TAU * j) / n)
      const x = u * width * bell,
        z = length * t
      const y = bend * t * t + bell * (width * (0.23 * u * u + 0.095 * v) - 0.027 * length * sin(TAU * t))
      pos.push(x, y, z)
      const col = root.clone().lerp(tip, min(1, 0.78 * pow(t, 1.5) + 0.22 * pow(Math.abs(u), 3)))
      col.multiplyScalar(0.95 + 0.05 * v)
      colour.push(col.r, col.g, col.b)
      const q = i * n + j,
        r = i * n + ((j + 1) % n)
      if (i < rows) indices.push(q, r, q + n, r, r + n, q + n)
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colour, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
function feathers(metalness = 0.11) {
  return coat('#ffffff', metalness, 0.4, { vertexColors: true })
}

// 对面笑 · the mutual gaze is literal: two red-crowned cranes lower their
// heads across a painterly river. A single line dissolves into two banks.
function crane(parent: T.Group, a: Atelier) {
  const { milk, ink, gilt, p } = a
  const bird = group(parent),
    body = group(bird),
    neck = group(bird, 0.315, 0.04, 0)
  brush(
    body,
    milk,
    [
      [-0.773, 0.084, 0, 0.008, 0.01],
      [-0.431, 0.077, 0, 0.112, 0.139],
      [-0.174, 0, 0, 0.238, 0.208],
      [0.144, -0.013, 0, 0.246, 0.211],
      [0.353, 0.02, 0, 0.187, 0.155],
      [0.455, 0.122, 0, 0.065, 0.065],
    ],
    5,
    14
  )
  for (const s of sides) {
    shaft(body, ink, [-0.155, -0.116, s * 0.102], [-0.833, -0.231, 0.073 * s], 0.021, 0.016, 8)
    shaft(body, ink, [-0.833, -0.231, 0.073 * s], [-1.172, -0.327, 0.091 * s], 0.016, 0.005, 8)
    brush(body, ink, [
      [-0.279, 0.066, 0.09 * s, 0.061, 0.033],
      [-0.504, 0.133, 0.067 * s, 0.089, 0.039],
      [-0.921, 0.26, 0.156 * s, 0.002, 0.002],
    ])
  }
  bake(body)
  brush(
    neck,
    milk,
    [
      [-0.134, -0.035, 0, 0.171, 0.119],
      [0.011, 0.144, 0, 0.121, 0.106],
      [0.097, 0.351, 0, 0.099, 0.087],
      [0.055, 0.614, 0, 0.08, 0.079],
      [0.207, 0.824, 0, 0.081, 0.076],
      [0.378, 0.858, 0, 0.071, 0.074],
      [0.441, 0.834, 0, 0.062, 0.06],
    ],
    5,
    13
  )
  oval(neck, milk, [0.157, 0.123, 0.096], [0.42, 0.835, 0], 16)
  oval(neck, p.red, [0.113, 0.047, 0.071], [0.403, 0.933, 0], 16)
  for (const s of sides) {
    brush(neck, ink, [
      [0.494, 0.837, s * 0.055, 0.008, 0.009],
      [0.304, 0.808, s * 0.058, 0.037, 0.025],
      [0.132, 0.698, s * 0.069, 0.043, 0.017],
      [0.11, 0.452, s * 0.065, 0.003, 0.003],
    ])
    oval(neck, ink, [0.027, 0.026, 0.022], [0.468, 0.864, s * 0.085], 10)
    oval(neck, a.warm, [0.01, 0.009, 0.008], [0.473, 0.873, s * 0.104], 8)
  }
  shaft(neck, gilt, [0.531, 0.81, 0], [0.916, 0.742, 0], 0.048, 0.001, 9)
  bake(neck)
  const wingMat = feathers()
  const joints = sides.map((s) => {
    const hinge = group(bird, 0.14, 0.105, 0.119 * s)
    for (let i = 0; i < 10; i++) {
      const v = i / 9
      const feather = mesh(
        hinge,
        folio(
          0.978 + 0.226 * cos(v * PI),
          0.105,
          0.082,
          v < 0.55 ? '#d9eadf' : '#a7c3bc',
          v < 0.46 ? '#f7edcb' : '#18233a'
        ),
        wingMat
      )
      feather.position.set(-v * 0.327, 0.016 + 0.022 * sin(v * PI), 0.025 * i)
      feather.rotation.order = 'YXZ'
      feather.rotation.y = -0.209 - v * 0.906
      feather.rotation.x = -0.074 - 0.065 * v
      feather.scale.z = 0.966 + 0.101 * sin(v * PI)
    }
    for (let i = 0; i < 6; i++) {
      const feather = mesh(hinge, folio(0.758, 0.129, 0.061, '#9db6b6', '#fff9e5'), wingMat)
      feather.position.set(-i * 0.068, 0.067, 0.03)
      feather.rotation.y = -0.281 - 0.214 * i
      feather.rotation.x = -0.096
    }
    bake(hinge)
    if (s < 0) hinge.scale.z = -1
    return { hinge, s }
  })
  return { bird, neck, joints }
}
function banks(a: Atelier): Track {
  const { stage, light, gilt, warm } = a
  const pair = sides.map((s) => {
    const bird = crane(stage, a)
    const bank = group(stage)
    const b = ruyi(bank, gilt, light)
    b.position.set(0.132, 0.225, -0.079)
    b.scale.setScalar(0.829)
    for (let i = 0; i < 3; i++) {
      const z = 0.175 + i * 0.139
      brush(bank, i === 1 ? light : gilt, [
        [-1.082, 0.052, z, 0.002, 0.002],
        [-0.56, 0.059, z - 0.201, 0.018, 0.029],
        [0.015, 0.07, z + 0.058, 0.024, 0.051],
        [0.578, 0.06, z - 0.063, 0.017, 0.04],
        [1.07, 0.04, z - 0.153, 0.001, 0.001],
      ])
    }
    bake(bank)
    return { s, ...bird, bank, tip: new T.Vector3() }
  })
  // Stretch a single strand between the true bill-tip positions. Jetting
  // the glint along it also makes the contact clear on a narrow viewport.
  const echo = oval(stage, warm, [0.061, 0.061, 0.061], [0, 0, 0], 14)
  const line = shaft(stage, light, [0, -0.5, 0], [0, 0.5, 0], 0.009, 0.009, 8)
  const direction = new T.Vector3(),
    vertical = vec(0, 1, 0)
  const rising = group(stage, 0, 1.423, -0.87)
  mesh(rising, new T.TorusGeometry(0.775, 0.024, 8, 64), gilt)
  mesh(rising, new T.TorusGeometry(0.812, 0.008, 6, 72), warm)
  for (const s of sides) {
    const streamer = ruyi(rising, gilt, light)
    streamer.position.set(s * 0.41, -0.576, 0.171)
    streamer.rotation.y = s < 0 ? PI : 0
    streamer.scale.setScalar(0.519)
  }
  bake(rising)
  const bright = oval(rising, warm, [0.115, 0.115, 0.115], [0, 0, 0])
  const bridges = sides.map((s) =>
    silk(
      stage,
      light,
      [
        [s * 2.84, 0.09, 0.267],
        [s * 2, 0.175, 0.792],
        [s * 1.14, 0.218, 1.12],
        [s * 0.44, 0.197, 0.955],
        [0, 0.152, 0.678],
        [-s * 0.826, 0.159, 0.452],
        [-s * 1.578, 0.092, 0.379],
        [-s * 2.675, 0.046, 0.755],
      ],
      0.012,
      0.225,
      0.78,
      0.68
    )
  )
  return (t, contact) => {
    const glide = ease(t, 0, 0.43),
      bow = ease(t, 0.364, 0.66),
      release = ease(t, 0.665, 0.913)
    for (const { s, bird, neck, joints, bank, tip } of pair) {
      const x = 1.436 + 1.347 * (1 - glide) + 0.191 * (1 - bow) + 0.106 * release
      const beat = sin(14 * t + 0.219 * s) * (0.56 - 0.234 * bow)
      bird.position.set(
        s * x,
        1.141 + 0.457 * (1 - glide) + 0.097 * beat + 0.166 * release,
        -0.037 + s * 0.107 * (1 - bow)
      )
      bird.rotation.y = (s > 0 ? PI : 0) + s * 0.167 * (1 - bow)
      bird.rotation.z = -0.099 * (1 - glide) + 0.061 * bow
      neck.rotation.z = 0.389 * (1 - bow) - 0.317 * bow + 0.225 * release
      for (const wing of joints)
        wing.hinge.rotation.x = wing.s * (-0.898 - 0.495 * beat + 0.338 * bow - 0.354 * release)
      bank.position.set(s * (1.594 + 0.527 * (1 - glide)), 0.048, 0.232 * s)
      bank.rotation.y = s < 0 ? 0 : PI
      scale(bank, glide)
      neck.updateMatrix()
      bird.updateMatrix()
      tip.set(0.916, 0.742, 0).applyMatrix4(neck.matrix).applyMatrix4(bird.matrix)
    }
    const reach = ease(t, 0.341, 0.51) * (1 - ease(t, 0.69, 0.788))
    direction.subVectors(pair[1].tip, pair[0].tip)
    line.position.lerpVectors(pair[0].tip, pair[1].tip, reach * 0.5)
    line.scale.y = max(0.0001, direction.length() * reach)
    line.visible = reach > 0.001
    line.quaternion.setFromUnitVectors(vertical, direction.normalize())
    echo.position.lerpVectors(pair[0].tip, pair[1].tip, reach * (0.5 + 0.41 * sin(15 * t) * (1 - bow)))
    scale(echo, (0.034 + contact * 0.078) * reach)
    const remaining = ease(t, 0.653, 0.863)
    for (const bridge of bridges) bridge(t)
    scale(rising, remaining)
    rising.position.y = 1.565 + 0.181 * remaining
    bright.scale.setScalar(0.11 + 0.039 * sin(10 * t))
  }
}

// 八角马 · the horse takes the diagonal across eight independent enamel
// facets. The outside stop points form an octagonal silk window, not a ring.
function snowGate(a: Atelier): Track {
  const { stage, gilt, light, p } = a
  const { rig, pose } = beast(stage, false, true)
  rig.name = 'Ivory corner horse'
  const frame = group(stage, 0, 1.78, -1.043)
  const fins: T.Group[] = []
  const jade = coat('#26666f', 0.42, 0.29, { emissive: '#123643', emissiveIntensity: 0.34 })
  const sample = group(frame)
  const len = 1.542 * Math.tan(PI / 8)
  for (const k of [-1, 1]) {
    const x = k * len
    brush(sample, gilt, [
      [x, 1.542, 0.008, 0.017, 0.02],
      [x * 0.8, 1.489, 0.062, 0.041, 0.05],
      [x * 0.51, 1.41, 0.127, 0.029, 0.041],
      [x * 0.274, 1.51, 0.176, 0.021, 0.024],
      [x * 0.201, 1.639, 0.19, 0.01, 0.014],
      [x * 0.106, 1.663, 0.193, 0.001, 0.001],
    ])
    shaft(sample, gilt, [0, 1.542, 0], [x, 1.542, 0], 0.021, 0.021, 8)
    shaft(sample, light, [0, 1.61, 0], [x * 1.04, 1.61, 0], 0.009, 0.009, 6)
    brush(sample, light, [
      [0, 1.207, 0.034, 0.008, 0.007],
      [k * 0.145, 1.346, 0.103, 0.024, 0.014],
      [k * 0.265, 1.376, 0.076, 0.014, 0.014],
      [k * 0.348, 1.339, 0, 0.001, 0.001],
    ])
  }
  const diamond = box(sample, gilt, [0.267, 0.267, 0.071], [0, 1.544, 0.063], 0.025)
  diamond.rotation.z = PI / 4
  box(sample, jade, [0.217, 0.217, 0.079], [0, 1.544, 0.087], 0.019).rotation.z = PI / 4
  oval(sample, p.edge, [0.042, 0.083, 0.035], [0, 1.544, 0.137], 12)
  oval(sample, p.gold, [0.059, 0.06, 0.062], [len, 1.542, 0], 10)
  bake(sample)
  for (let i = 0; i < 8; i++) {
    const blade = i === 0 ? sample : sample.clone()
    if (i) frame.add(blade)
    blade.rotation.z = (i * PI) / 4
    fins.push(blade)
  }
  const flakes = sides.map((s) => {
    const cloud = ruyi(stage, gilt, light)
    const wake = silk(
      stage,
      light,
      [
        [-2.71, 0.15, -1.174 + s * 0.019],
        [-2.359, 0.324, -1.304 + s * 0.075],
        [-1.63, 0.661, -0.935 + s * 0.09],
        [-1.17, 0.574, -0.467 + s * 0.051],
        [-0.674, 0.29, 0.086 + s * 0.091],
        [0.04, 0.127, 0.557 + s * 0.096],
        [0.612, 0.076, 0.916 + s * 0.133],
        [1.218, 0.184, 1.152 + s * 0.139],
        [1.789, 0.39, 1.065 + s * 0.131],
      ],
      s > 0 ? 0.018 : 0.009,
      0.156,
      0.836,
      0.77
    )
    return { cloud, wake, s }
  })
  const marks = group(stage, 0, 0.064, 0)
  for (let i = 0; i < 8; i++) {
    const f = group(marks)
    f.rotation.y = (i * PI) / 4
    const x = 0.735
    shaft(f, light, [-x, 0, 1.776], [x, 0, 1.776], 0.014, 0.014, 7)
    box(f, gilt, [0.118, 0.023, 0.118], [x, 0.009, 1.776]).rotation.y = PI * 0.25
  }
  bake(marks)
  return (t, contact) => {
    const enter = ease(t, 0.015, 0.32),
      jump = ease(t, 0.28, 0.658),
      bow = ease(t, 0.661, 0.823)
    const arc = sin(PI * jump)
    const rear = 0.87 * arc + 0.39 * bow
    pose(17.23 * (1 - pow(1 - ease(t, 0, 0.769), 0.77)), rear)
    rig.position.set(
      -2.05 + 1.085 * enter + 1.083 * jump + 0.038 * bow,
      0.013 + arc * 0.771 + 0.021 * (1 - bow),
      -0.893 + 0.478 * enter + 0.541 * jump
    )
    rig.rotation.y = -0.512 + 0.521 * jump - 0.294 * bow
    rig.rotation.z = -0.048 + 0.094 * arc + 0.071 * bow
    scale(rig, 0.634 + 0.323 * enter + 0.055 * contact)
    const turnIn = ease(t, 0.112, 0.66)
    frame.rotation.z = PI * 0.497 * (1 - turnIn) + 0.046 * sin(t * 8) * (1 - contact)
    frame.rotation.y = 0.206 * (1 - turnIn) - 0.146 * bow
    for (let i = 0; i < fins.length; i++) {
      const grow = ease(t, 0.075 + 0.033 * i, 0.407 + 0.032 * i)
      const f = fins[i]
      const angle = (i * PI) / 4
      const drift = 0.382 * (1 - turnIn) + 0.039 * contact
      f.position.set(-sin(angle) * drift, cos(angle) * drift, (1 - grow) * 0.488)
      f.rotation.x = (1 - grow) * 0.41
      scale(f, grow)
    }
    for (const { cloud, wake, s } of flakes) {
      wake(t)
      cloud.position.set(1.57 * s + 0.18 * jump, 0.206 + 0.142 * contact + 0.086 * sin(11 * t + s), 0.516 * s)
      cloud.rotation.y = s < 0 ? PI - 0.13 : 0.13
      scale(cloud, ease(t, 0.36, 0.668) * (0.91 - 0.148 * bow))
    }
    scale(marks, ease(t, 0.561, 0.723) * (1.009 + 0.179 * bow))
    marks.rotation.y = 0.785 * (1 - turnIn) + 0.231
  }
}

// 钓鱼马 · articulated koi. The tail, dorsal sail and each lacquered
// pectoral fin travel on their own joints, following the body through a leap.
function carp(stage: T.Group, a: Atelier, white: boolean) {
  const body = group(stage),
    torso = group(body),
    tail = group(body, -0.467, -0.008, 0)
  const { milk, ink, gilt } = a
  const vermilion = coat('#e05431', 0.16, 0.343, { emissive: '#7f1306', emissiveIntensity: 0.251 })
  const pigment = white ? milk : vermilion
  brush(
    torso,
    pigment,
    [
      [-0.557, 0, 0, 0.039, 0.031],
      [-0.357, -0.011, 0, 0.105, 0.076],
      [-0.121, -0.007, 0, 0.169, 0.102],
      [0.167, 0.016, 0, 0.231, 0.146],
      [0.343, 0.008, 0, 0.197, 0.125],
      [0.509, 0, 0, 0.093, 0.071],
      [0.57, -0.022, 0, 0.024, 0.021],
    ],
    5,
    13
  )
  brush(torso, white ? vermilion : milk, [
    [-0.297, 0.069, 0, 0.002, 0.002],
    [-0.154, 0.143, 0, 0.034, 0.072],
    [0.021, 0.181, 0, 0.041, 0.083],
    [0.098, 0.177, 0, 0.003, 0.003],
  ])
  const fins: T.Group[] = []
  const sail = feathers(0.214)
  const tint = white ? '#fff0bd' : '#fab749',
    tip = white ? '#e55f39' : '#fff4cd'
  for (const s of sides) {
    oval(torso, gilt, [0.046, 0.05, 0.028], [0.392, 0.043, s * 0.113], 12)
    oval(torso, ink, [0.033, 0.034, 0.019], [0.401, 0.052, s * 0.134], 10)
    oval(torso, a.warm, [0.009, 0.01, 0.009], [0.404, 0.062, s * 0.151], 8)
    for (let i = 0; i < 3; i++) {
      const x = 0.295 - i * 0.157,
        r = 0.138 - 0.01 * i
      brush(torso, i === 0 ? gilt : white ? vermilion : milk, [
        [x, 0.172, s * 0.049, 0.003, 0.003],
        [x - 0.045, 0.13, s * r * 0.864, 0.019, 0.012],
        [x - 0.071, 0.023, s * r, 0.014, 0.011],
        [x - 0.031, -0.123, s * r * 0.674, 0.003, 0.002],
      ])
    }
    strip(
      torso,
      gilt,
      [
        [0.53, -0.036, s * 0.043],
        [0.58, -0.072, s * 0.087],
        [0.622, -0.074, s * 0.132],
        [0.642, -0.046, s * 0.159],
      ],
      0.006
    )
    const fin = group(body, 0.199, -0.057, s * 0.113)
    const blade = mesh(fin, folio(0.348, 0.121, 0.072, tint, tip), sail)
    blade.rotation.y = -0.915
    if (s < 0) fin.scale.z = -1
    fins.push(fin)
    const flag = mesh(tail, folio(0.581, 0.142, 0.096, tint, tip), sail)
    flag.rotation.order = 'ZXY'
    flag.rotation.y = -PI / 2
    flag.rotation.x = PI / 2
    flag.rotation.z = s * 0.51
    flag.position.set(0.026, 0, s * 0.012)
  }
  const ridge = mesh(torso, folio(0.486, 0.089, 0.07, tint, tip), sail)
  ridge.rotation.y = -PI / 2
  ridge.rotation.x = PI / 2
  ridge.position.set(0.165, 0.192, 0)
  bake(torso)
  bake(tail)
  return { body, tail, fins }
}
function fisher(a: Atelier): Track {
  const { stage, gilt, light, p } = a
  const hook = group(stage)
  arch(hook, gilt, 0.442, 0.39, 4.25, 0.048).rotation.z = -PI / 2
  shaft(hook, gilt, [0.367, 0.179, 0], [0.357, 0.838, 0], 0.036, 0.022, 10)
  shaft(hook, gilt, [-0.344, 0.211, 0], [-0.193, 0.414, 0], 0.056, 0.002, 9)
  mesh(hook, new T.TorusGeometry(0.065, 0.014, 6, 24), p.gold, 0.36, 0.902, 0)
  // A hairline brush tail fades into the mountains, even in portrait.
  brush(hook, a.warm, [
    [0.36, 0.945, 0, 0.009, 0.009],
    [0.481, 1.171, 0, 0.01, 0.01],
    [0.446, 1.503, 0.046, 0.01, 0.01],
    [0.657, 2.162, 0, 0.012, 0.012],
    [1.337, 3.075, -0.327, 0.008, 0.008],
    [1.907, 4.053, -0.564, 0.004, 0.004],
    [2.102, 5.103, -0.62, 0.0002, 0.0002],
  ])
  bake(hook)
  const shoal = sides.map((s) => {
    const fish = carp(stage, a, s === 1)
    const wave = group(stage)
    for (let k = 0; k < 3; k++) {
      const controls: Section[] = []
      for (let i = 0; i <= 14; i++) {
        const f = i / 14,
          r = 1.772 + k * 0.139 + 0.133 * sin(f * TAU)
        const angle = (f - 0.52) * 2.174
        const h = 0.003 + 0.029 * sin(f * PI)
        controls.push([
          s * r * cos(angle),
          0.094 + 0.173 * pow(sin(f * PI), 2) + 0.049 * k,
          r * sin(angle),
          h,
          h * 0.56,
        ])
      }
      brush(wave, k === 0 ? gilt : light, controls, 2, 7)
    }
    bake(wave)
    return { s, ...fish, wave }
  })
  const mantle = group(stage)
  for (let i = 0; i < 12; i++) {
    const rib = group(mantle)
    rib.rotation.y = (i * TAU) / 12
    for (const sign of sides) {
      const points: V[] = []
      for (let j = 0; j <= 8; j++) {
        const v = j / 8,
          r = 0.169 + 1.259 * pow(v, 0.72),
          b = sign * 1.184 * v
        points.push([r * cos(b), 1.437 * (1 - v) + 0.036, r * sin(b)])
      }
      strip(rib, gilt, points, 0.0085)
    }
    oval(rib, p.silver, [0.033, 0.056, 0.033], [1.427, 0.053, 0], 9)
  }
  ring(mantle, gilt, 1.429, 0.013, 0.048, 48)
  bake(mantle)
  const glimmer = oval(hook, a.warm, [0.14, 0.14, 0.14], [0, -0.26, 0.014])
  const sweep = sides.map((s) =>
    silk(
      stage,
      light,
      [
        [s * 2.699, 0.076, -0.176],
        [s * 2.004, 0.381, -0.584],
        [s * 1.304, 0.953, -0.574],
        [s * 0.964, 1.296, -0.179],
        [s * 0.726, 1.48, 0.179],
        [s * 0.247, 0.669, 0.719],
        [s * 1.517, 0.164, 1.174],
        [s * 2.643, 0.039, 0.314],
      ],
      0.013,
      0.147,
      0.896,
      0.726
    )
  )
  return (t, contact) => {
    const drop = ease(t, 0.207, 0.659),
      rise = ease(t, 0.675, 0.952)
    const center = 1.13 * (1 - drop) - 0.204 + 0.13 * rise
    const y = 0.579 + (1 - drop) * 1.924 + rise * 1.026
    hook.position.set(center, y, -0.16 * (1 - drop) + 0.102)
    hook.rotation.z = -0.197 * (1 - drop) + 0.058 * sin(t * 13) + 0.074 * rise
    scale(hook, 0.882 + 0.115 * drop)
    const radius = 0.129 + 0.049 * contact + 0.097 * rise
    glimmer.position.y = -0.394 + radius * 0.93
    glimmer.scale.setScalar(radius)
    mantle.position.y = 0.016 + 0.283 * (1 - drop) + 0.018 * rise
    mantle.rotation.y = t * 1.986
    const snare = ease(t, 0.32, 0.644)
    mantle.scale.set(
      1.176 - 0.439 * snare + 0.46 * rise,
      0.048 + 0.734 * snare - 0.724 * rise,
      1.176 - 0.439 * snare + 0.46 * rise
    )
    mantle.visible = t > 0.024
    mantle.scale.multiplyScalar(max(0.0001, ease(t, 0.024, 0.216)))
    for (const fish of shoal) {
      const s = fish.s,
        age = ramp(t, 0.074 + (s > 0 ? 0.123 : 0), 0.712 + (s > 0 ? 0.114 : 0))
      const arc = sin(PI * age)
      const x = s * (1.853 - 0.814 * arc + 0.082 * sin(12 * t)),
        z = -0.846 + ease(age, 0.163, 0.791) * 1.613 + (0.5 - rise) * 0.479 * s
      const size = s > 0 ? 1.051 : 1.195
      fish.body.position.set(x, 0.223 + arc * (s > 0 ? 1.203 : 1.571) + 0.095 * rise, z)
      fish.body.rotation.order = 'YXZ'
      fish.body.rotation.y = (s > 0 ? PI : 0) + s * (0.117 + PI * ease(age, 0.421, 0.684) - 0.204 * rise)
      fish.body.rotation.z = 1.085 * cos(PI * age) * (0.22 + arc * 1.32)
      scale(fish.body, size * (0.651 + 0.377 * ease(t, 0.065, 0.36)))
      fish.tail.rotation.y = 0.528 * sin(28 * t + s)
      fish.tail.rotation.z = 0.238 * sin(18 * t - s)
      fish.fins[0].rotation.x = 0.41 + 0.34 * cos(t * 26 + s)
      fish.fins[1].rotation.x = -fish.fins[0].rotation.x
      fish.wave.rotation.y = -s * (0.732 * t + 0.225)
      fish.wave.scale.set(0.911 + 0.162 * contact, 0.49 + 0.96 * arc, 0.928 + 0.241 * contact)
    }
    for (const run of sweep) run(t)
  }
}

// 闷杀 · two lamp-red endless knots draw the cloud lock home. The cord is
// woven over and under in depth, and the gilded chain ends track the shackle.
function knot(parent: T.Group, a: Atelier) {
  const g = group(parent)
  const cord = coat('#d44324', 0.19, 0.338, { emissive: '#871506', emissiveIntensity: 0.371 })
  const loop: V[] = [],
    edge: V[] = []
  for (let i = 0; i < 96; i++) {
    const t = (TAU * i) / 96
    const r = 0.362 + 0.216 * cos(6 * t)
    const x = r * cos(5 * t),
      y = r * sin(5 * t),
      z = 0.057 * sin(t * 12 + 0.57)
    loop.push([x, y, z])
    edge.push([x, y, z + 0.034])
  }
  strip(g, cord, loop, 0.037, true)
  strip(g, a.gilt, edge, 0.006, true)
  for (const s of sides) {
    strip(
      g,
      a.gilt,
      [
        [0, s * 0.199, 0],
        [s * 0.165, s * 0.492, -0.041],
        [0, s * 0.698, 0],
        [-s * 0.165, s * 0.492, -0.041],
        [0, s * 0.199, 0],
      ],
      0.017
    )
    oval(g, a.p.gold, [0.054, 0.062, 0.047], [0, s * 0.682, 0], 10)
  }
  oval(g, a.gilt, [0.137, 0.137, 0.071], [0, 0, 0.054], 14)
  oval(g, a.p.jade, [0.089, 0.089, 0.054], [0, 0, 0.102], 14)
  for (let i = 0; i < 7; i++) {
    const u = (i - 3) * 0.032
    shaft(
      g,
      i === 3 ? a.gilt : cord,
      [u * 0.169, -0.719, 0],
      [u, -1.048 - 0.083 * cos(i * 0.88), 0],
      0.014,
      0.019,
      7
    )
  }
  return bake(g)
}
function padlock(a: Atelier): Track {
  const { stage, gilt, warm, p, ink } = a
  const holder = group(stage)
  const shackle = group(holder),
    lock = group(holder),
    escutcheon = group(holder, 0, 0.008, 0.237)
  const shape = new T.Shape()
  shape.moveTo(0, 0.42)
  for (const side of [1, -1]) {
    if (side === 1) {
      shape.bezierCurveTo(0.211, 0.504, 0.41, 0.44, 0.556, 0.274)
      shape.bezierCurveTo(1.068, 0.396, 1.154, -0.34, 0.699, -0.411)
      shape.bezierCurveTo(0.339, -0.429, 0.366, -0.612, 0, -0.651)
    } else {
      shape.bezierCurveTo(-0.366, -0.612, -0.339, -0.429, -0.699, -0.411)
      shape.bezierCurveTo(-1.154, -0.34, -1.068, 0.396, -0.556, 0.274)
      shape.bezierCurveTo(-0.41, 0.44, -0.211, 0.504, 0, 0.42)
    }
  }
  shape.closePath()
  const plate = (depth: number, mat: T.Material, s: number, z: number) => {
    const g = new T.ExtrudeGeometry(shape, {
      depth,
      curveSegments: 11,
      bevelSegments: 2,
      bevelThickness: 0.033,
      bevelSize: 0.038,
    })
    const part = mesh(lock, g, mat, 0, 0, z)
    part.scale.setScalar(s)
  }
  plate(0.264, p.bronze, 1, -0.156)
  plate(0.048, gilt, 0.958, 0.12)
  plate(0.031, ink, 0.863, 0.181)
  for (const s of sides) {
    const scroll = ruyi(lock, gilt, warm)
    scroll.scale.setScalar(0.413)
    scroll.position.set(s * 0.589, -0.039, 0.227)
    scroll.rotation.y = s < 0 ? PI : 0
    oval(lock, gilt, [0.126, 0.17, 0.114], [s * 0.506, 0.337, 0], 12)
  }
  bake(lock)
  strip(
    shackle,
    gilt,
    [
      [-0.511, -0.103, 0],
      [-0.511, 0.61, 0],
      [-0.364, 0.987, 0],
      [0, 1.104, 0],
      [0.364, 0.987, 0],
      [0.511, 0.61, 0],
      [0.511, -0.103, 0],
    ],
    0.087
  )
  for (const s of sides) shaft(shackle, p.bronze, [s * 0.512, 0.173, 0], [s * 0.512, 0.509, 0], 0.109, 0.108)
  bake(shackle)
  for (let i = 0; i < 8; i++) {
    const pivot = group(escutcheon)
    pivot.rotation.z = (i * PI) / 4
    oval(pivot, gilt, [0.061, 0.169, 0.043], [0, 0.176, 0.033], 12)
  }
  oval(escutcheon, p.red, [0.199, 0.199, 0.081], [0, 0, 0.079], 18)
  oval(escutcheon, ink, [0.059, 0.059, 0.022], [0, 0.029, 0.158], 12)
  shaft(escutcheon, ink, [0, -0.095, 0.158], [0, 0.038, 0.158], 0.044, 0.021, 8)
  bake(escutcheon)
  const corners = sides.map((s) => {
    const ornament = knot(stage, a)
    const tether = chain(stage, p, 10)
    const end = chain(stage, p, 7)
    const thread = silk(
      stage,
      warm,
      [
        [s * 2.936, 1.803, -0.679],
        [s * 2.37, 1.138, -0.162],
        [s * 1.743, 0.69, 0.182],
        [s * 1.069, 0.208, 0.48],
        [s * 0.215, 0.138, 0.937],
        [-s * 0.671, 0.104, 1.13],
        [-s * 1.6, 0.304, 1.041],
      ],
      0.013,
      0.269,
      0.867,
      0.833
    )
    return { ornament, tether, end, thread, s }
  })
  const seal = group(stage, 0, 0.042, 0)
  for (let i = 0; i < 4; i++) {
    const q = group(seal)
    q.rotation.y = (i * PI) / 2
    strip(
      q,
      gilt,
      [
        [-0.681, 0.01, 1.167],
        [-0.263, 0.03, 1.573],
        [0, 0.027, 1.096],
        [0.263, 0.03, 1.573],
        [0.681, 0.01, 1.167],
      ],
      0.019
    )
    const crescent = arch(q, gilt, 1.494, 1.443, 0.578, 0.024)
    crescent.rotation.set(-PI / 2, 0, -PI / 4)
  }
  bake(seal)
  return (t, contact) => {
    const appear = ease(t, 0.045, 0.361)
    const drop = ease(t, 0.374, 0.66),
      recoil = 0.115 * sin(PI * ramp(t, 0.66, 0.798))
    const closed = ease(t, 0.502, 0.667),
      after = ease(t, 0.662, 0.912)
    const y = 1.799 + 0.331 * (1 - appear) - 0.974 * drop + recoil + 0.107 * after
    holder.position.set(0, y, -0.158 * (1 - drop))
    scale(holder, 0.511 + 0.524 * appear)
    shackle.position.set(-0.331 * (1 - closed), 0.356 * (1 - closed), 0)
    shackle.rotation.z = -0.253 * (1 - closed)
    escutcheon.rotation.z = (1 - closed) * PI
    for (const { s, ornament, tether, end, thread } of corners) {
      const x = s * (2.481 - 0.398 * appear - 0.397 * closed),
        h = 2.218 - 0.341 * closed + 0.099 * after
      const u = 0.136 * sin(t * 9 + s) * (1 - after) + s * 0.103 * contact
      ornament.position.set(x, h, -0.377)
      ornament.rotation.z = u
      ornament.rotation.y = -s * 0.269
      const size = 0.862 + 0.076 * appear
      scale(ornament, size)
      const ax = x - s * 0.343,
        ay = h - 0.112,
        bx = s * 0.725,
        by = y + 0.018
      const len = Math.hypot(ax - bx, ay - by, -0.328)
      tether.position.set(bx, by, -0.049)
      tether.rotation.order = 'ZXY'
      tether.rotation.z = -Math.atan2(ax - bx, ay - by)
      tether.rotation.x = Math.asin(-0.328 / len)
      tether.scale.set(0.718, len / (0.19 * 9), 0.718)
      end.position.set(x - 0.682 * size * sin(u), h + 0.682 * size * cos(u), -0.377)
      end.rotation.z = -0.346 * s + 0.058 * sin(10 * t)
      end.scale.setScalar(0.737)
      thread(t)
    }
    scale(seal, ease(t, 0.494, 0.744) * (1 + 0.126 * after))
    seal.rotation.y = PI * 0.25 * (1 - closed)
  }
}

// 困毙 · yin and yang drift together. The eight stone shutters approach
// independently, then every degree of motion stops at the same final beat.
function balance(a: Atelier): Track {
  const { stage, ink, gilt, milk, warm, p } = a
  const court = group(stage),
    tablets: T.Group[] = []
  const jade = coat('#2b595c', 0.24, 0.331)
  const placings = [7, 3, 5, 1, 0, 4, 2, 6] // 乾、兑、离、震、坤、艮、坎、巽 (read bottom to top)
  for (let i = 0; i < 8; i++) {
    const socket = group(court)
    socket.rotation.y = (i * PI) / 4
    const g = group(socket)
    const face = i % 2 ? jade : ink
    box(g, face, [0.926, 1.039, 0.239], [0, 0.57, 0], 0.052)
    for (const s of sides) {
      box(g, gilt, [0.978, 0.061, 0.284], [0, 0.573 + s * 0.477, 0], 0.014)
      box(g, p.bronze, [0.033, 0.872, 0.261], [0.39 * s, 0.57, 0])
    }
    // Recessed gilding front and back: still legible during the overhead drift.
    for (const s of sides) {
      for (let row = 0; row < 3; row++) {
        const whole = (placings[i] & (1 << row)) !== 0
        const y = 0.349 + row * 0.221
        if (whole) box(g, warm, [0.563, 0.061, 0.025], [0, y, s * 0.126])
        else for (const sign of sides) box(g, warm, [0.227, 0.061, 0.025], [sign * 0.17, y, s * 0.126])
      }
    }
    box(g, gilt, [0.168, 0.056, 0.168], [0, 1.139, 0]).rotation.y = PI / 4
    bake(g)
    tablets.push(g)
  }
  const grain = group(stage, 0, 0.042, 0),
    ringSet = group(stage, 0, 0.056, 0)
  for (let i = 0; i < 8; i++) {
    const ray = group(ringSet)
    ray.rotation.y = (i * PI) / 4
    const x = 0.815
    shaft(ray, gilt, [-x, 0, 1.968], [x, 0, 1.968], 0.018, 0.018, 8)
    for (const v of sides) shaft(ray, gilt, [0, 0, 1.157], [x * v, 0, 1.969], 0.011, 0.011, 6)
    oval(ray, warm, [0.049, 0.027, 0.049], [x, 0, 1.968], 9)
  }
  ring(grain, gilt, 1.029, 0.027, 0.008)
  ring(grain, warm, 1.087, 0.008, 0.011)
  bake(grain)
  bake(ringSet)
  const fish = sides.map((s) => {
    const piece = group(grain)
    const shape = new T.Shape()
    shape.moveTo(0, 1)
    shape.absarc(0, 0, 1, PI / 2, -PI / 2, true)
    shape.absarc(0, -0.5, 0.5, -PI / 2, PI / 2, true)
    shape.absarc(0, 0.5, 0.5, -PI / 2, PI / 2, false)
    shape.closePath()
    const stone = new T.ExtrudeGeometry(shape, {
      depth: 0.059,
      curveSegments: 26,
      bevelThickness: 0.009,
      bevelSize: 0.007,
      bevelSegments: 2,
    })
    mesh(piece, stone, s === 1 ? ink : milk).rotation.x = -PI / 2
    oval(piece, s === 1 ? milk : ink, [0.149, 0.033, 0.149], [0, 0.067, 0.5], 24)
    piece.rotation.y = s > 0 ? 0 : PI
    return { piece, s }
  })
  return (t, contact) => {
    const wind = ease(t, 0, 0.687),
      latch = ease(t, 0.378, 0.669),
      dust = ease(t, 0.657, 0.811)
    court.rotation.y = (1 - wind) * 1.491 + 0.191
    ringSet.rotation.y = 0.191 - 0.373 * (1 - latch)
    scale(ringSet, 0.731 + 0.369 * wind)
    for (let i = 0; i < 8; i++) {
      const plate = tablets[i],
        phase = ease(t, 0.029 + 0.034 * i, 0.389 + 0.027 * i)
      plate.position.set(0, 0.068 + 0.076 * sin(PI * phase), -1.997 + 0.468 * latch)
      plate.rotation.x = -1.151 * (1 - phase) - 0.344 * phase - 0.092 * dust
      plate.rotation.y = (1 - phase) * 0.206
      scale(plate, 0.971 * phase)
    }
    const grow = ease(t, 0.592, 0.738)
    scale(grain, 0.012 + grow * (0.891 + 0.046 * contact))
    grain.rotation.y = -1.794 * (1 - wind) + 0.276
    for (const q of fish) q.piece.position.x = 0.411 * (1 - grow) * q.s
  }
}

// 海底捞月 · the reflection dives between four tiers of porcelain, then
// re-emerges in an open flower. Each dew pearl slides along its own petal.
function moonFlower(a: Atelier): Track {
  const { stage, gilt, light, warm } = a
  const lotus = group(stage)
  const porcelain = feathers(0.226)
  const petals: {
    pivot: T.Group
    blade: T.Mesh
    dew: T.Mesh
    n: number
    length: number
    bend: number
    lag: number
    az: number
  }[] = []
  const droplet = new T.SphereGeometry(1, 10, 7)
  const colors = [
    ['#095c70', '#74e9cb'],
    ['#238893', '#bff6e9'],
    ['#72b2ae', '#fef7dd'],
    ['#d79580', '#ffe4c5'],
  ]
  for (let n = 0; n < 4; n++) {
    const count = 12 - n * 2,
      length = 1.939 - 0.296 * n,
      width = 0.584 - 0.063 * n,
      bend = 0.315 + 0.049 * n
    const geometry = folio(length, width, bend, colors[n][0], colors[n][1])
    for (let i = 0; i < count; i++) {
      const az = (i * TAU) / count + n * 0.372
      const socket = group(lotus, 0, 0.068 + n * 0.052, 0)
      socket.rotation.y = az
      const pivot = group(socket, 0, 0, 0.102)
      const blade = mesh(pivot, geometry, porcelain)
      const dew = mesh(pivot, droplet, i % 3 === 0 ? warm : light)
      dew.castShadow = false
      petals.push({ pivot, blade, dew, n, length, bend, lag: 0.036 * sin(az * 2) + n * 0.051, az })
    }
  }
  const heart = group(lotus, 0, 0.175, 0)
  oval(heart, gilt, [0.361, 0.17, 0.361], [0, 0.017, 0], 24)
  for (let i = 0; i < 19; i++) {
    const stalk = group(heart)
    stalk.rotation.y = (TAU * i) / 19
    const y = 0.361 + 0.133 * sin(i * 2.147)
    shaft(stalk, gilt, [0, 0.01, 0.087], [0, y, 0.329], 0.01, 0.006, 7)
    oval(stalk, warm, [0.023, 0.043, 0.029], [0, y, 0.329], 8)
  }
  bake(heart)
  const pearl = group(stage)
  const shell = coat('#fff3c9', 0.128, 0.224, { emissive: '#ffd185', emissiveIntensity: 0.49 })
  oval(pearl, shell, [0.426, 0.426, 0.426], [0, 0, 0], 38)
  for (const s of sides) {
    const belt = mesh(pearl, new T.TorusGeometry(0.496 + s * 0.026, 0.008, 6, 57), s > 0 ? gilt : warm)
    belt.rotation.x = s * 0.39
    belt.rotation.y = 0.317 * s
  }
  bake(pearl)
  const droplets = group(stage),
    drops: T.Mesh[] = []
  const gold = new T.SphereGeometry(1, 8, 6)
  for (let i = 0; i < 18; i++) {
    const d = mesh(droplets, gold, i % 3 === 0 ? warm : light)
    d.castShadow = false
    drops.push(d)
  }
  const stems = sides.map((s) =>
    silk(
      stage,
      gilt,
      [
        [0, 0.126, -2.33],
        [s * 1.48, 0.196, -1.773],
        [s * 2.107, 0.306, -0.618],
        [s * 1.964, 0.348, 0.879],
        [s * 1.166, 0.459, 1.725],
        [0, 0.507, 1.925],
        [-s * 1.491, 0.637, 1.251],
        [-s * 1.873, 0.691, -0.297],
        [-s * 1.18, 0.971, -1.03],
        [0, 1.244, -0.698],
      ],
      0.011,
      0.294,
      0.959,
      0.537
    )
  )
  return (t, contact) => {
    const arrive = ease(t, 0.015, 0.363),
      plunge = ease(t, 0.314, 0.713),
      close = ease(t, 0.608, 0.755),
      rise = ease(t, 0.656, 0.931)
    lotus.rotation.y = 0.638 * (1 - plunge) - rise * 0.286
    // Keep the king in a clear central well until the ink cut. As the
    // token vanishes, bring the petal roots in to cup the revealed pearl.
    lotus.position.y = -0.158 * (1 - arrive) - 0.025
    scale(heart, close)
    const unfurl = 0.051 + 0.696 * arrive + 0.253 * close
    for (const petal of petals) {
      const { pivot, blade, dew, n, length, bend, lag, az } = petal
      const bloom = ease(t, 0.162 + lag, 0.671 + lag)
      pivot.position.z = 0.102 + 0.743 * (1 - close)
      pivot.rotation.x = -0.517 * (1 - bloom) - bloom * (0.031 + 0.144 * n) + 0.046 * sin(az * 3 + t * 6)
      pivot.rotation.z = 0.056 * cos(az + TAU * t)
      const size = (0.593 + 0.388 * bloom + 0.029 * cos(az * 3)) * unfurl
      blade.scale.set(0.061 + 0.942 * arrive, size, size)
      const travel = ease(t, 0.424 + lag, 0.815 + lag)
      const v = 0.226 + 0.579 * travel
      dew.position.set(0, (bend * v * v - 0.024 * length * sin(v * TAU)) * size + 0.046, length * v * size)
      dew.scale.setScalar(0.009 + 0.026 * sin(PI * travel) + 0.013 * rise)
    }
    pearl.position.set(
      0.377 * (1 - plunge),
      1.803 - 1.136 * plunge + 1.018 * rise,
      -1.186 * (1 - ease(t, 0.549, 0.716))
    )
    pearl.rotation.set(0.143 * sin(7 * t), t * 1.733, t * 1.384)
    scale(pearl, 0.583 + 0.384 * arrive - 0.418 * contact + 0.209 * rise)
    for (let i = 0; i < drops.length; i++) {
      const v = ramp(t, 0.557 + (i % 6) * 0.017, 0.946 + (i % 3) * 0.021)
      const r = 0.266 + 0.917 * v
      const az = i * 2.39996 + v * 0.956
      drops[i].position.set(
        r * cos(az),
        0.34 + v * 0.303 + sin(PI * v) * (0.576 + 0.172 * (i % 6)),
        r * sin(az)
      )
      scale(drops[i], 0.038 * sin(PI * v))
    }
    for (const run of stems) run(t)
  }
}

const designs: Record<string, (a: Atelier) => Track> = {
  seal: court,
  gaze: banks,
  octagon: snowGate,
  net: fisher,
  chain: padlock,
  trigram: balance,
  lotus: moonFlower,
}
export function mysticMotif(root: T.Group, id: string, p: Paint, accent: string): Track | undefined {
  if (!Object.hasOwn(designs, id)) return undefined
  const stage = group(root)
  stage.name = 'Mystic:' + id
  const cue = designs[id]({
    stage,
    p,
    gilt: coat('#eabe72', 0.506, 0.323, { emissive: '#6c3e19', emissiveIntensity: 0.164 }),
    light: glow(accent),
    milk: coat('#f1eade', 0.083, 0.364),
    ink: coat('#192733', 0.344, 0.319),
    warm: glow('#ffdc95'),
  })
  // Disable shadows on the inlay threads, retaining those of the solids.
  stage.traverse((o) => {
    if (o instanceof T.Mesh && o.material instanceof T.MeshBasicMaterial) o.castShadow = false
  })
  cue(0, 0)
  return cue
}
