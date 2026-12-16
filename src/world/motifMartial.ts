import * as T from 'three'
import { bake, box, coat, group, mesh, oval, PI, ring, shaft, strip, turn, vec, type V } from './forms'
import { TAU } from './art'
import type { Paint } from './relics'

// The ten martial scenes are illustrated from the couplets, not recolours of a
// particle explosion. Coordinates are relative to the king; +Z faces the viewer.
// Every pose is a function of film time. No timers, random walks, or global caches.
type Track = (t: number, contact: number) => void
type Tint = [string, string]
const rouge: Tint = ['#882016', '#ff7741']
const jade: Tint = ['#084e50', '#7dd7ba']
const gilt: Tint = ['#ab5726', '#ffe394']
const frost: Tint = ['#508798', '#f4ffff']
const dusk: Tint = ['#762137', '#ffc685']
const iris: Tint = ['#574280', '#d3e8ff']
const signs = [-1, 1]
const { sin, cos, min, max, pow } = Math

function ease(x: number, a: number, b: number) {
  const f = max(0, min(1, (x - a) / (b - a)))
  return f * f * (3 - 2 * f)
}
function appear(o: T.Object3D, size: number) {
  o.visible = size > 0.002
  o.scale.setScalar(max(0.0001, size))
}

interface Atelier {
  root: T.Group
  p: Paint
  silk: T.MeshStandardMaterial
  gold: T.MeshStandardMaterial
  light: T.MeshStandardMaterial
  tracks: Track[]
}

// A brush stroke is a swept, twisted volume with an elliptical section. Gilt
// margins and a darker reverse are built into the vertices. Its tip narrows
// as it is drawn; trimming either end never spawns or abandons a mesh.
function brush(
  studio: Atelier,
  parent: T.Group,
  path: V[],
  radius: number,
  [ink, tint]: Tint,
  twist = 0.32,
  floor = false
) {
  const curve = new T.CatmullRomCurve3(path.map((q) => vec(...q)))
  const m = min(80, max(18, (path.length - 1) * 6))
  const n = 10
  const points = curve.getPoints(m)
  const axis = floor ? vec(0, 1, 0) : vec(0, 0.13, 1).normalize()
  const offsets = new Float32Array((m + 1) * n * 3)
  const pos = new Float32Array(offsets.length)
  const colors = new Float32Array(offsets.length)
  const normals = new Float32Array(offsets.length)
  const indices: number[] = []
  const low = new T.Color(ink)
  const high = new T.Color(tint)
  const rim = new T.Color('#ffe59d')
  const section = new T.Vector3()
  const paint = new T.Color()
  for (let i = 0; i <= m; i++) {
    const s = i / m
    const d = points[min(m, i + 1)]
      .clone()
      .sub(points[max(0, i - 1)])
      .normalize()
    const across = axis.clone().cross(d)
    if (across.lengthSq() < 1e-5) across.crossVectors(vec(1, 0, 0), d)
    across.normalize().applyAxisAngle(d, twist * sin(TAU * s - 0.5))
    const up = d.clone().cross(across)
    const width = radius * pow(max(0, sin(PI * s)), 0.72) * (0.84 + 0.16 * cos(TAU * s + 1.6))
    const depth = 0.34
    for (let j = 0; j < n; j++) {
      const k = n * i + j
      const x = cos((TAU * j) / n)
      const z = sin((TAU * j) / n)
      section
        .copy(across)
        .multiplyScalar(width * x)
        .addScaledVector(up, depth * width * z)
      section.toArray(offsets, 3 * k)
      section.add(points[i]).toArray(pos, 3 * k)
      section
        .copy(across)
        .multiplyScalar(x)
        .addScaledVector(up, z / depth)
        .normalize()
        .toArray(normals, 3 * k)
      paint.copy(low).lerp(high, 0.15 + 0.59 * s + 0.17 * max(0, z))
      if (j === 0 || j === n / 2) paint.lerp(rim, 0.86)
      paint.toArray(colors, 3 * k)
      if (i < m) {
        const next = i * n + ((j + 1) % n)
        indices.push(k, next, k + n, next, next + n, k + n)
      }
    }
  }
  const g = new T.BufferGeometry()
  const attr = new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position', attr)
  g.setAttribute('normal', new T.BufferAttribute(normals, 3))
  g.setAttribute('color', new T.BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeBoundingSphere()
  const piece = mesh(parent, g, studio.silk)
  piece.castShadow = piece.receiveShadow = false
  let previousStart = 0,
    previousEnd = 1
  return (from: number, to: number) => {
    if (previousStart === from && previousEnd === to) return
    previousStart = from
    previousEnd = to
    piece.visible = to - from > 0.003
    const tail = max(0, Math.floor(from * m))
    const head = min(m, Math.ceil(to * m))
    g.setDrawRange(tail * n * 6, max(0, head - tail) * n * 6)
    // Also reset the clipped sections. This keeps picking bounds, exports and
    // later scrubbing bit-identical even after a jump across an entire scene.
    for (let j = 0; j <= m; j++) {
      const size = ease(j / m - from, 0, 0.104) * ease(to - j / m, 0, 0.116)
      const center = points[j]
      for (let k = 3 * j * n; k < 3 * (j + 1) * n; k += 3) {
        pos[k] = center.x + size * offsets[k]
        pos[k + 1] = center.y + size * offsets[k + 1]
        pos[k + 2] = center.z + size * offsets[k + 2]
      }
    }
    attr.needsUpdate = true
  }
}

// A raised, four-petal glint rather than an additive billboard.
function floret(
  s: Atelier,
  parent: T.Group,
  x: number,
  y: number,
  z: number,
  petals = 4,
  face: T.Material = s.gold
) {
  const bud = group(parent, x, y, z)
  for (let j = 0; j < petals; j++) {
    const a = (j * TAU) / petals
    oval(bud, face, [0.139, 0.46, 0.099], [0.434 * sin(a), 0.434 * cos(a), 0], 8).rotation.z = -a
  }
  oval(bud, s.light, [0.263, 0.263, 0.18], [0, 0, 0.077], 9)
  return bake(bud)
}

// 双车错 · two different ribbons of cloud silk pass over and under one another.
function twin(s: Atelier) {
  for (const v of signs) {
    const arc = group(s.root)
    const band: V[] = [
      [v * 2.32, 0.33, -0.8],
      [v * 2.76, 1.53, -1.25],
      [v * 2.35, 2.2, -1.12],
      [v * 1.24, 2.53, -0.74],
      [0, 1.89, -0.18 + v * 0.25],
      [-v * 1.09, 1.61, 0.25],
      [-v * 1.84, 2.19, 0.23],
      [-v * 1.34, 2.66, -0.04],
      [-v * 1.02, 2.28, 0.09],
      [-v * 1.36, 2.13, 0.22],
    ]
    const main = brush(s, arc, band, 0.156, v === 1 ? jade : rouge, v * 0.77)
    const hem = brush(
      s,
      arc,
      band.map(([x, y, z]) => [x * 1.12, y * 1.078, z - 0.136]),
      0.031,
      gilt
    )
    const lane = brush(
      s,
      arc,
      [
        [v * 2.73, 0.075, 0.77],
        [v * 2.06, 0.095, 1.34],
        [-v * 1.25, 0.09, 1.34 + v * 0.33],
        [-v * 2.42, 0.24, 0.68],
        [-v * 2.84, 1.04, 0.21],
      ],
      0.099,
      v === 1 ? jade : gilt,
      0.38,
      true
    )
    const delay = v === 1 ? 0.043 : 0
    s.tracks.push((t, c) => {
      const q = t - delay
      arc.rotation.y = v * (0.48 * (1 - ease(q, 0.09, 0.54)) - 0.095 * ease(q, 0.68, 1))
      arc.position.y = 0.057 * c
      main(0.3 * ease(q, 0.74, 1), ease(q, 0.08, 0.72))
      hem(ease(q, 0.67, 0.944), ease(q, 0.143, 0.776))
      lane(ease(q, 0.705, 0.98), ease(q, 0.26, 0.684))
    })
  }
  const jewel = floret(s, s.root, 0, 1.95, 0.185, 6)
  s.tracks.push((t, c) => {
    appear(jewel, (0.178 + c * 0.17) * ease(t, 0.46, 0.65))
    jewel.rotation.z = 1.8 * ease(t, 0.47, 0.87)
  })
}

// 重炮 · a pair of bronze bianzhong chimes answers in staggered cloud-scrolls.
function echo(s: Atelier) {
  for (const v of signs) {
    const pivot = group(s.root, 1.5 * v, 2.976, -1.45)
    const bell = group(pivot)
    turn(
      bell,
      s.p.jade,
      [
        [0.017, -0.933],
        [0.395, -0.99],
        [0.41, -0.92],
        [0.326, -0.826],
        [0.267, -0.37],
        [0.211, -0.261],
        [0, -0.22],
      ],
      24
    )
    for (const [y, r] of [
      [-0.93, 0.409],
      [-0.864, 0.358],
      [-0.44, 0.284],
      [-0.3, 0.254],
    ]) {
      ring(bell, s.gold, r, 0.021, y, 28)
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4
      oval(bell, s.gold, [0.046, 0.065, 0.046], [0.3 * cos(a), -0.65, 0.3 * sin(a)], 8)
    }
    shaft(bell, s.gold, [0, 0, 0], [0, -1.055, 0], 0.024, 0.019, 9)
    oval(bell, s.light, [0.088, 0.091, 0.088], [0, -1.063, 0], 9)
    mesh(bell, new T.TorusGeometry(0.118, 0.032, 6, 16), s.gold, 0, -0.157, 0)
    bake(bell)
    const delay = v < 0 ? 0 : 0.127
    const strike = 0.306 + delay
    s.tracks.push((t) => {
      const f = ease(t, 0.04 + delay, 0.283 + delay)
      const a = max(0, t - strike)
      pivot.rotation.z = v * (0.704 * sin(a * 36) * Math.exp(-a * 6.5) - 0.32 * (1 - f))
      pivot.position.y = 2.884
      appear(pivot, f)
    })
    for (let i = 0; i < 3; i++) {
      const waves = group(s.root, v * 1.52, 1.83, -1.41)
      const write = brush(
        s,
        waves,
        [
          [0, 0, 0],
          [-v * 0.42, -0.036, 0.17],
          [-v * 0.982, 0.164, 0.34],
          [-v * 1.379, 0.542, 0.44],
          [-v * 1.376, 1.046, 0.59],
          [-v * 0.899, 1.238, 0.631],
          [-v * 0.645, 0.883, 0.74],
          [-v * 0.967, 0.642, 0.69],
          [-v * 1.12, 0.884, 0.66],
        ],
        i === 1 ? 0.11 : 0.037,
        i === 1 ? (v < 0 ? dusk : jade) : gilt
      )
      s.tracks.push((t, c) => {
        const q = t - delay - i * 0.026
        const fall = ease(q, 0.31, 0.742)
        waves.rotation.z = v * (i - 1) * 0.046 + v * c * 0.038
        waves.scale.set(0.769 + 0.171 * fall, 0.88 + i * 0.022, 1 + 0.29 * fall)
        waves.position.y = 1.728 - 0.462 * fall - 0.122 * i
        write((i === 1 ? 0.17 : 1) * ease(q, 0.588, 0.901), ease(q, 0.269, 0.585))
      })
    }
  }
  const bridge = group(s.root, 0, 2.875, -1.476)
  strip(
    bridge,
    s.gold,
    [
      [-2.05, 0.062, 0],
      [-1.5, 0, 0],
      [-0.45, 0.017, 0],
      [0, 0.141, 0],
      [0.45, 0.017, 0],
      [1.5, 0, 0],
      [2.05, 0.062, 0],
    ],
    0.042
  )
  for (const sign of signs) {
    const wing = group(bridge, sign * 2.04, 0.053, 0)
    strip(
      wing,
      s.gold,
      [
        [0, 0, 0],
        [sign * 0.151, 0.079, 0],
        [sign * 0.27, 0.055, 0],
        [sign * 0.326, 0.178, 0],
      ],
      0.036
    )
    shaft(wing, s.gold, [0, 0, 0], [0, -0.246, 0], 0.012)
    oval(wing, s.p.jade, [0.067, 0.124, 0.067], [0, -0.289, 0], 10)
  }
  const knot = floret(s, bridge, 0, 0.021, 0.028, 6)
  knot.scale.setScalar(0.207)
  bake(bridge)
  s.tracks.push((t) => {
    bridge.scale.x = max(0.001, ease(t, 0, 0.142))
  })
}

// 马后炮 · the steed opens a pair of celadon wings; a seven-star trail lifts off.
function rider(s: Atelier) {
  let steed: T.Object3D | undefined
  for (const v of signs) {
    const wing = group(s.root, 0, 0.68, -1.278)
    for (let i = 0; i < 6; i++) {
      const quill = group(wing)
      const reach = 2.96 - i * 0.172
      const w = brush(
        s,
        quill,
        [
          [0, 0, 0],
          [v * 0.691, 0.98 - i * 0.123, 0.091],
          [v * 1.65, 1.16 - i * 0.164, 0.19 - i * 0.035],
          [v * reach, 2.23 - i * 0.397, -0.24 + i * 0.169],
        ],
        0.144 - i * 0.007,
        i % 3 === 0 ? gilt : i % 3 === 1 ? frost : jade,
        v * 0.48
      )
      s.tracks.push((t, c) => {
        const q = t - 0.02 * i
        const u = ease(q, 0.179, 0.542)
        quill.rotation.z = v * (-0.104 + 0.036 * c + 0.29 * (1 - u) + 0.08 * ease(t, 0.7, 0.96))
        quill.rotation.y = -v * (0.027 * i + 0.4 * (1 - u) + 0.29 * ease(t, 0.704, 1))
        w(0.092 * i * ease(t, 0.77, 1), u)
      })
    }
    s.tracks.push((t) => {
      // The hero rig is added after this layer. Resolve once and then follow
      // the saddle directly, so edits to its flight cannot detach the wings.
      steed ??= s.root.parent?.getObjectByName('rig:rider')
      const flight = min(1, max(0, (t - 0.39) / 0.297))
      const landing = ease(t, 0.686, 0.923)
      if (steed) wing.position.set(steed.position.x, 0.963 + 0.87 * steed.position.y, steed.position.z - 0.531)
      else
        wing.position.set(
          -1.473 + flight * 1.155 + landing * 0.42,
          0.993 + 1.756 * flight * (1 - flight),
          -1.274 + 0.42 * flight
        )
      wing.scale.x = 0.944 - (v < 0 ? 0.392 : 0.034) * (1 - flight)
      wing.scale.y = 0.821 - 0.188 * landing
    })
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 0.499 - 1.495
    const star = floret(s, s.root, 0, 0, 0)
    s.tracks.push((t, c) => {
      const flight = ease(t, 0.53 + i * 0.018, 0.863 + i * 0.018)
      star.position.set(2.52 * flight * sin(a), 0.61 + (1.91 + 0.52 * cos(a)) * flight, -0.43 + 0.41 * cos(a))
      star.rotation.z = 1.35 * flight + i * 0.47
      appear(star, (0.084 + (i % 3) * 0.022 + 0.066 * c) * ease(flight, 0, 0.36))
    })
  }
}

// 铁门栓 · bronze upturned eaves, swaying palace lanterns and a square vermilion lock.
function gate(s: Atelier) {
  const roof = group(s.root, 0, 2.886, 1.045)
  const paper = coat('#ce3924', 0.12, 0.42, { emissive: '#af2b0e', emissiveIntensity: 0.81 })
  const rafters = group(roof)
  for (let j = 0; j < 5; j++) {
    const z = 0.45 - j * 0.192
    const h = 0.042 + j * 0.066
    const x = 2.631 - j * 0.095
    strip(
      rafters,
      j === 0 || j === 4 ? s.gold : s.p.dark,
      [
        [-x, h + 0.32, z],
        [-x * 0.821, h + 0.086, z],
        [-x * 0.58, h + 0.015, z],
        [0, h, z],
        [x * 0.58, h + 0.015, z],
        [x * 0.821, h + 0.086, z],
        [x, h + 0.32, z],
      ],
      j === 0 ? 0.042 : 0.108
    )
  }
  for (let i = -12; i <= 12; i++) {
    const x = i * 0.178
    const h = 0.011 + 0.098 * pow(Math.abs(i) / 12, 4)
    shaft(rafters, s.p.jade, [x, h, 0.39], [x * 0.84, h + 0.245, -0.281], 0.065, 0.042, 8)
    oval(rafters, s.gold, [0.046, 0.046, 0.043], [x, h, 0.464], 8)
  }
  bake(rafters)
  for (const v of signs) {
    const lantern = group(roof, v * 2.109, 0.045, 0.23)
    shaft(lantern, s.gold, [0, 0, 0], [0, -0.36, 0], 0.013)
    oval(lantern, paper, [0.287, 0.42, 0.287], [0, -0.686, 0])
    for (let j = 0; j < 8; j++) {
      const a = (TAU * j) / 8
      const x = sin(a),
        z = cos(a)
      strip(
        lantern,
        s.gold,
        [
          [0.133 * x, -0.325, 0.133 * z],
          [0.263 * x, -0.5, 0.263 * z],
          [0.29 * x, -0.686, 0.29 * z],
          [0.263 * x, -0.871, 0.263 * z],
          [0.133 * x, -1.047, 0.133 * z],
        ],
        0.009
      )
    }
    for (const y of [-0.318, -1.054]) shaft(lantern, s.gold, [0, y - 0.034, 0], [0, y + 0.034, 0], 0.163)
    for (let j = -1; j <= 1; j++)
      shaft(lantern, paper, [0, -1.081, 0], [j * 0.047, -1.445 + 0.035 * j * j, 0], 0.017, 0.021, 7)
    oval(lantern, s.gold, [0.054, 0.076, 0.054], [0, -1.147, 0], 9)
    bake(lantern)
    s.tracks.push((t, c) => {
      lantern.rotation.z = v * (0.13 * sin(17 * t + 0.45 * v) + 0.21 * c)
      lantern.rotation.x = 0.084 * sin(13 * t)
    })
  }
  const lock = group(s.root, 0, 1.135, 1.575)
  box(lock, s.gold, [0.654, 0.654, 0.109], [0, 0, 0], 0.052)
  box(lock, s.p.red, [0.554, 0.554, 0.071], [0, 0, 0.059], 0.026)
  for (let i = 0; i < 4; i++) {
    const corner = group(lock)
    corner.rotation.z = (i * PI) / 2
    strip(
      corner,
      s.gold,
      [
        [0.039, 0.211, 0.108],
        [0.207, 0.211, 0.108],
        [0.207, 0.042, 0.108],
        [0.139, 0.025, 0.108],
        [0.139, 0.127, 0.108],
      ],
      0.015
    )
  }
  oval(lock, s.light, [0.066, 0.066, 0.027], [0, 0, 0.109], 12)
  bake(lock)
  s.tracks.push((t, c) => {
    const open = ease(t, 0.05, 0.37)
    roof.scale.set(max(0.001, open), max(0.001, open), max(0.001, open))
    roof.position.y = 2.886 + 0.77 * (1 - open) - 0.024 * c
    const slide = ease(t, 0.507, 0.664)
    lock.position.y = 1.135 + 1.615 * (1 - slide)
    lock.rotation.z = PI * 0.25 + (1 - slide) * 1.6
    appear(lock, slide * (1 - 0.172 * ease(t, 0.801, 1)))
  })
}

// A five-lobed pine tuft. The ridged perimeter splits into uneven little
// whorls; all of these solid forms are baked into the same two draw calls.
function tuft(parent: T.Group, bark: T.Material, pos: V, span: number, phase: number) {
  const geo = new T.SphereGeometry(1, 20, 6)
  const vertices = geo.getAttribute('position')
  for (let k = 0; k < vertices.count; k++) {
    const x = vertices.getX(k),
      y = vertices.getY(k),
      z = vertices.getZ(k)
    const a = Math.atan2(z, x)
    const r = 1 + 0.19 * sin(5 * a + phase) + 0.103 * cos(9 * a - phase)
    const ridge = 0.037 * sin(4 * a + phase) * (1 - y * y)
    vertices.setXYZ(k, span * 1.26 * x * r, 0.076 * y + ridge + 0.06 * x * sin(phase), span * 0.781 * z * r)
  }
  geo.computeVertexNormals()
  mesh(parent, geo, bark, ...pos)
}

// 侧面虎 · pine boughs bow in sequence as the tiger crests the valley.
function tiger(s: Atelier) {
  const needles = coat('#307760', 0.13, 0.54)
  const tips = coat('#93b579', 0.12, 0.43)
  for (const v of signs) {
    const tree = group(s.root, 2.73 * v, 0.031, -1.26)
    const body = group(tree)
    for (let j = 0; j < 4; j++) {
      const rock = mesh(
        body,
        new T.DodecahedronGeometry(1),
        j % 2 ? s.p.dark : s.p.jade,
        (j - 1.6) * 0.154,
        0.074,
        0.116 * sin(j * 1.612)
      )
      rock.scale.set(0.207, 0.085 + 0.094 * (j % 2), 0.177)
      rock.rotation.y = 5.61 * j
    }
    strip(
      body,
      s.p.dark,
      [
        [0, 0, 0],
        [v * 0.15, 0.53, 0],
        [-v * 0.29, 1.135, 0],
        [-v * 0.12, 1.754, -0.18],
        [-v * 0.453, 2.197, 0],
      ],
      0.081
    )
    strip(
      body,
      s.gold,
      [
        [0, 0, 0.07],
        [v * 0.15, 0.53, 0.076],
        [-v * 0.29, 1.135, 0.07],
        [-v * 0.12, 1.754, -0.116],
        [-v * 0.453, 2.197, 0.066],
      ],
      0.019
    )
    for (let j = 0; j < 5; j++) {
      const x = -(j % 2 === 0 ? 1 : -0.36) * v
      const y = 0.681 + j * 0.367
      const bx = j === 0 ? 0 : -v * 0.24
      const endX = bx + x * (0.775 - j * 0.056)
      const z = j * 0.019
      strip(
        body,
        s.p.bronze,
        [
          [bx, y - 0.127, -0.031],
          [bx + x * 0.471, y + 0.037, z],
          [endX, y + 0.207, z],
        ],
        0.037
      )
      for (let i = 0; i < 6; i++) {
        const d = i * 1.56 + j * 3.79
        const r = 0.291 - i * 0.022
        const px = endX + 0.293 * cos(d),
          py = y + 0.222 + 0.064 * sin(d * 3.03)
        tuft(body, i % 3 === 0 ? tips : needles, [px, py, z + 0.225 * sin(d)], r, d)
        shaft(body, s.p.bronze, [endX, y + 0.133, z], [px, py, z + 0.225 * sin(d)], 0.02, 0.009, 6)
      }
    }
    bake(body)
    s.tracks.push((t, c) => {
      const sway = sin(18 * t + 1.84 * v)
      const size = ease(t, 0.02 + 0.038 * v, 0.301 + 0.038 * v)
      tree.scale.set(max(0.001, size * 0.842), max(0.001, size * (0.861 - 0.122 * v)), max(0.001, size))
      tree.rotation.z = 0.023 * sway - 0.112 * c - 0.101 * v * (1 - size)
    })
  }
  // Bands of ochre wind slip behind the shoulders, not over the tiger's face.
  for (let j = 0; j < 3; j++) {
    const wind = group(s.root, 0, 0.21 + j * 0.124, -0.71 - j * 0.21)
    const stroke = brush(
      s,
      wind,
      [
        [-2.873, 0.671 + j * 0.252, -0.171],
        [-2.178, 0.238 + j * 0.086, 0.107],
        [-1.157, 0.311, 0.07],
        [0.56, 0.596 + j * 0.075, 0.016],
        [1.691, 1.133 + j * 0.21, 0.016],
        [2.211 + j * 0.164, 1.829 + j * 0.19, 0.344],
      ],
      j === 1 ? 0.157 : 0.061,
      j === 1 ? jade : gilt,
      0.32 + j * 0.31
    )
    s.tracks.push((t, c) => {
      const q = t - j * 0.037
      wind.position.y = 0.228 + j * 0.124 + c * 0.265
      stroke(ease(q, 0.513, 0.909), ease(q, 0.151, 0.686))
    })
  }
}

// A small enamel crane built around separately hinged wings.
function crane(s: Atelier, v: number) {
  const bird = group(s.root)
  const body = group(bird)
  oval(body, s.p.silver, [0.316, 0.086, 0.098], [0, 0, 0], 12)
  strip(
    body,
    s.p.silver,
    [
      [0.173, 0.002, 0],
      [0.358, 0.031, 0],
      [0.529, 0.079, 0],
      [0.621, 0.058, 0],
    ],
    0.039
  )
  oval(body, s.p.red, [0.073, 0.059, 0.061], [0.625, 0.078, 0], 9)
  shaft(body, s.gold, [0.681, 0.062, 0], [0.959, 0.049, 0], 0.032, 0.004, 8)
  for (const j of signs)
    shaft(body, s.p.dark, [-0.197, 0.015, j * 0.023], [-0.684, -0.12, j * 0.029], 0.017, 0.007, 6)
  bake(body)
  for (const j of signs) {
    const wing = group(bird)
    for (let i = 0; i < 6; i++) {
      const feather = oval(
        wing,
        i === 5 ? s.p.dark : s.p.silver,
        [0.082, 0.028, 0.421 - 0.029 * i],
        [0.146 - 0.081 * i, 0.021 * i, j * (0.342 - 0.025 * i)],
        9
      )
      feather.rotation.y = -j * (i - 1) * 0.129
    }
    bake(wing)
    s.tracks.push((t) => {
      wing.rotation.x = -j * (0.168 + 0.553 * sin(12 * t + v * 1.33))
    })
  }
  s.tracks.push((t) => {
    const f = ease(t, 0.051, 1)
    bird.position.set(
      0.275 + f * 2.022 + 0.351 * v,
      2.266 + 0.326 * v + sin(5 * t + v) * 0.19,
      -1.381 - v * 0.257
    )
    bird.rotation.set(0.279 * sin(6 * t), -0.48, 0.13 * sin(5 * t + v))
    appear(bird, (0.598 - v * 0.078) * ease(t, 0.025, 0.28))
  })
}

// 列马车 · a carved waterfall cuts the crag, a pair of cranes crosses the afterglow.
function cliff(s: Atelier) {
  for (const v of signs) crane(s, v)
  const cascade = group(s.root, -2.181, 0.038, -1.629)
  const crags = group(cascade)
  for (let j = 0; j < 7; j++) {
    const x = (j - 3) * 0.228
    const h = 0.695 + 1.807 * pow(0.5 + 0.5 * cos(x * 5.13 + 0.385), 0.57)
    const summit = mesh(crags, new T.DodecahedronGeometry(1), j % 2 ? s.p.dark : s.p.jade, x, h * 0.5, -0.285)
    summit.scale.set(0.287, h * 0.506, 0.382)
    summit.rotation.set(0.046 * j, 0.679 * j, 0.108 * sin(7 * j))
    shaft(crags, s.gold, [x, h * 0.97, -0.071], [x - 0.074, h * 0.68, 0.023], 0.023, 0.003, 7)
  }
  bake(crags)
  s.tracks.push((t) => {
    cascade.scale.y = max(0.001, ease(t, 0.013, 0.311))
  })
  for (let j = 0; j < 5; j++) {
    const x = (j - 2) * 0.068
    const stream = group(cascade)
    const pen = brush(
      s,
      stream,
      [
        [x - 0.14, 2.286 - 0.081 * j, 0.01],
        [x - 0.021, 2.161 - 0.057 * j, 0.217],
        [x + 0.067, 1.722, 0.265],
        [x - 0.053, 1.271, 0.327],
        [x + 0.026, 0.715, 0.427],
        [x + 0.536, 0.201, 0.618],
        [x + 1.6, 0.097, 1.006],
      ],
      j % 2 === 0 ? 0.077 : 0.035,
      j % 2 === 0 ? frost : jade
    )
    s.tracks.push((t) => {
      stream.position.x = 0.046 * sin(t * 21 + 0.81 * j)
      stream.position.z = 0.086 + 0.029 * cos(t * 13 + j * 3.03)
      pen(0.046 + 0.046 * sin(j * 7 + t * 23), ease(t, 0.111 + j * 0.022, 0.458 + j * 0.042))
    })
  }
  for (let j = 0; j < 2; j++) {
    const bank = group(s.root, 0, 0.033, -0.614 - j * 0.373)
    const rose = brush(
      s,
      bank,
      [
        [-2.173, 0.324, 0.422],
        [-0.929, 0.134, 0.217],
        [0.122, 0.401, -0.494],
        [1.346, 0.819 + j * 0.286, -0.32],
        [2.28, 0.618 + j * 0.277, 0.027],
        [2.836, 1.165 + j * 0.344, 0.31],
      ],
      0.116 - j * 0.052,
      j === 0 ? dusk : gilt
    )
    s.tracks.push((t, c) => {
      bank.position.y = 0.046 + 0.137 * c
      rose(0.297 * ease(t, 0.752, 1), ease(t, 0.26 + j * 0.048, 0.713 + j * 0.035))
    })
  }
}

// 双将 · paired drums answer the two strokes on slightly different beats.
function thunder(s: Atelier) {
  for (const v of signs) {
    const drum = group(s.root, 1.857 * v, 1.041, -1.487)
    const skin = coat('#dcb895', 0.12, 0.536)
    turn(
      drum,
      s.p.red,
      [
        [0, -0.444],
        [0.526, -0.444],
        [0.619, -0.357],
        [0.687, 0],
        [0.619, 0.357],
        [0.526, 0.444],
        [0, 0.444],
      ],
      24
    )
    shaft(drum, skin, [0, 0.414, 0], [0, 0.463, 0], 0.583, 0.552, 30)
    for (const y of [-0.385, 0.385, 0.448]) ring(drum, s.gold, y > 0.401 ? 0.565 : 0.609, 0.034, y, 33)
    for (let j = 0; j < 16; j++) {
      const a = (TAU * j) / 16
      oval(drum, s.gold, [0.034, 0.031, 0.034], [0.638 * cos(a), 0.317, 0.638 * sin(a)], 8)
    }
    for (let j = 0; j < 3; j++) {
      const pin = group(drum)
      pin.rotation.y = (TAU * j) / 3
      strip(
        pin,
        s.p.bronze,
        [
          [0.015, 0.478, 0.026],
          [0.134, 0.478, 0.076],
          [0.307, 0.478, 0.089],
          [0.362, 0.478, -0.057],
          [0.205, 0.478, -0.293],
          [0.128, 0.478, -0.19],
          [0.168, 0.478, -0.081],
        ],
        0.031
      )
    }
    bake(drum)
    const peal = group(s.root, 0, 0, -0.977)
    const brushwork = brush(
      s,
      peal,
      [
        [v * 0.019, 3.404, -0.587],
        [v * 1.007, 3.083, -0.449],
        [v * 1.133, 3.023, -0.411],
        [v * 1.051, 2.946, -0.304],
        [v * 0.663, 2.712, -0.169],
        [v * 0.613, 2.651, -0.122],
        [v * 0.737, 2.603, -0.092],
        [v * 1.775, 2.248, 0.135],
        [v * 1.835, 2.139, 0.257],
        [v * 0.536, 1.431, 0.794],
        [v * 0.505, 1.36, 0.835],
        [v * 0.925, 1.248, 0.964],
        [v * 0.881, 1.157, 0.986],
        [0, 0.258, 1.224],
      ],
      0.079,
      v > 0 ? iris : frost,
      0.614
    )
    const fork = brush(
      s,
      peal,
      [
        [v * 1.714, 2.255, 0.175],
        [v * 2.123, 2.419, 0.031],
        [v * 2.041, 2.663, -0.126],
        [v * 2.393, 2.717, -0.19],
        [v * 2.673, 2.483, -0.161],
      ],
      0.043,
      frost
    )
    const flash = floret(s, peal, v * 1.746, 2.228, 0.204)
    const after = brush(
      s,
      peal,
      [
        [0, 0.215, 1.146],
        [v * 0.546, 1.126, 1.002],
        [v * 1.643, 1.674, 0.72],
        [v * 2.448, 1.358, 0.486],
        [v * 2.338, 0.895, 0.22],
        [v * 1.879, 1.017, 0.067],
        [v * 2.023, 1.245, 0.148],
      ],
      0.069,
      iris
    )
    s.tracks.push((t, c) => {
      const q = t - v * 0.016
      const beat = max(0, q - 0.647)
      drum.rotation.set(1.243, -0.188 + 0.34 * t, v * (0.631 - 0.51 * ease(t, 0.053, 0.648)))
      drum.position.y =
        1.117 + 0.273 * (1 - ease(q, 0.142, 0.428)) + 0.087 * sin(beat * 66) * Math.exp(-beat * 11)
      appear(drum, ease(q, 0.032, 0.371) * (1 + 0.101 * c + 0.042 * sin(beat * 76) * Math.exp(-beat * 11)))
      peal.rotation.y = v * (0.177 * (1 - ease(t, 0.28, 0.69)) - 0.057 * c)
      fork(ease(q, 0.674, 0.799), ease(q, 0.448, 0.602))
      appear(flash, 0.226 * ease(q, 0.452, 0.58) * (1 - ease(q, 0.661, 0.765)))
      flash.rotation.z = 0.211 * v + q * 1.3
      brushwork(ease(q, 0.688, 0.874), ease(q, 0.293, 0.654))
      after(ease(q, 0.862, 1.07) * 0.56, ease(q, 0.607, 0.81))
    })
  }
}

// The scales, gill seam and enamel body all sample the very same curved
// surface. At an oblique angle the gold inlay still sits flush with the flank.
function carp(s: Atelier, parent: T.Group, paint: Tint) {
  const body = group(parent)
  const rows = 48,
    sides = 24
  const pos: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const ink = new T.Color(paint[0]),
    high = new T.Color(paint[1]),
    rim = new T.Color('#ffd98e')
  const swatch = new T.Color()
  function flank(f: number, angle: number): V {
    const arc = -1.402 + f * 2.933
    const belly = pow(max(0, sin(PI * f)), 0.57) * (0.108 + 0.377 * f)
    const r = 1.138 + belly * cos(angle)
    return [r * cos(arc), r * sin(arc), 0.096 * sin(PI * f) - 0.061 * f + 0.554 * belly * sin(angle)]
  }
  for (let i = 0; i <= rows; i++) {
    const f = i / rows
    for (let k = 0; k < sides; k++) {
      const angle = (k * TAU) / sides
      pos.push(...flank(f, angle))
      swatch.copy(ink).lerp(high, 0.355 + 0.176 * f - 0.223 * cos(angle))
      if (k === 0 || k === sides / 2) swatch.lerp(rim, 0.737)
      colors.push(swatch.r, swatch.g, swatch.b)
      const a = i * sides + k,
        b = i * sides + ((k + 1) % sides)
      if (i < rows) indices.push(a, a + sides, b, b, a + sides, b + sides)
    }
  }
  const silhouette = new T.BufferGeometry()
  silhouette.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  silhouette.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  silhouette.setIndex(indices)
  silhouette.computeVertexNormals()
  mesh(body, silhouette, s.silk)
  for (let j = 0; j < 9; j++) {
    for (let row = -1; row <= 1; row++) {
      const f = 0.224 + j * 0.069 + Math.abs(row) * 0.031
      const phi = PI / 2 + row * 0.578
      const seam: V[] = []
      for (let k = -2; k <= 2; k++) seam.push(flank(f + 0.006 * k * k, phi + 0.155 * k))
      strip(body, s.gold, seam, 0.012)
    }
  }
  const gill: V[] = []
  for (let k = -6; k <= 6; k++) gill.push(flank(0.853 + 0.0011 * k * k, PI / 2 + 0.218 * k))
  strip(body, s.gold, gill, 0.016)
  const eye = flank(0.925, 1.278)
  oval(body, s.gold, [0.085, 0.086, 0.03], eye, 12)
  oval(body, s.p.dark, [0.057, 0.058, 0.023], [eye[0], eye[1], eye[2] + 0.023], 10)
  oval(body, s.light, [0.017, 0.017, 0.011], [eye[0] - 0.017, eye[1] + 0.017, eye[2] + 0.041], 8)
  strip(
    body,
    s.gold,
    [
      [0.096, 1.143, -0.018],
      [-0.093, 1.149, 0.037],
      [-0.212, 1.082, 0.061],
      [-0.177, 1.016, 0.042],
    ],
    0.015
  )
  bake(body)
  // Pectoral, dorsal and caudal fans have separate hinges, like an articulated pendant.
  const tail = group(parent, ...flank(0.029, PI / 2))
  for (const side of signs) {
    brush(
      s,
      tail,
      [
        [0.137, 0.052, 0],
        [-0.117, 0.045 * side, 0.035],
        [-0.386, 0.251 * side, 0.006],
        [-0.637, 0.396 * side, -0.02],
        [-0.791, 0.283 * side, 0.023],
      ],
      0.154,
      side > 0 ? paint : gilt,
      0.379
    )
  }
  const fin = group(parent, ...flank(0.756, 1.987))
  brush(
    s,
    fin,
    [
      [0, 0, 0],
      [0.018, -0.238, 0.099],
      [-0.193, -0.544, 0.18],
      [-0.138, -0.712, 0.081],
    ],
    0.143,
    gilt
  )
  const dorsal = group(parent, ...flank(0.792, 0.189))
  brush(
    s,
    dorsal,
    [
      [0, 0, 0],
      [0.35, -0.105, 0.018],
      [0.655, -0.403, -0.079],
      [0.722, -0.691, -0.076],
      [0.519, -0.835, 0.022],
    ],
    0.182,
    paint
  )
  return (t: number, v: number, c: number) => {
    tail.rotation.z = 0.187 * sin(21 * t + v) - 0.08 * c
    tail.rotation.y = 0.162 * cos(18 * t + v)
    fin.rotation.z = 0.217 * sin(17 * t + v) + 0.168 * c
    fin.rotation.x = -0.101 * cos(18 * t)
    dorsal.rotation.z = 0.064 * sin(15 * t + v)
    appear(dorsal, ease(t, 0.197, 0.421))
  }
}

// 夹车炮 · red and jade fish form the two halves of a closing clasp.
function clamp(s: Atelier) {
  for (const v of signs) {
    const fish = group(s.root)
    const swim = carp(s, fish, v === 1 ? jade : rouge)
    s.tracks.push((t, c) => {
      const slip = ease(t, 0.127, 0.649)
      const returnUp = ease(t, 0.779, 1)
      fish.position.set(
        v * (1.061 * (1 - slip) + 0.119),
        1.412 + 0.243 * (1 - slip) + returnUp * 0.083,
        -1.201 + 0.546 * slip + 1.421 * ease(t, 0.512, 0.67)
      )
      fish.rotation.set(
        -0.26 + 0.125 * sin(6 * t),
        0.216 * (1 - slip),
        (v > 0 ? 0 : PI) - 0.937 * (1 - slip) + 0.588 * returnUp
      )
      appear(fish, (0.77 + 0.16 * slip - 0.046 * c) * ease(t, 0.061, 0.373))
      swim(t, v, c)
    })
  }
}

// 卧槽马 · phoenix-tail fire opens into frost flowers under the departing hoof.
function blaze(s: Atelier) {
  const wake = group(s.root, -0.645, 0.228, -1.123)
  for (let j = 0; j < 8; j++) {
    const f = j / 7
    const tail = group(wake)
    const tongue = brush(
      s,
      tail,
      [
        [-2.842 + 0.93 * f, 0.296 + 2.404 * f, -0.279 + 0.471 * sin(j * 3)],
        [-2.234 + 0.67 * f, 0.243 + 1.471 * f, -0.31 + 0.115 * j],
        [-1.361 + 0.421 * f, 0.354 + 1.046 * f, -0.246 + 0.064 * j],
        [-0.638 + 0.187 * f, 0.571 + 0.466 * f, 0.241],
        [0.411, 0.368, 0.71],
      ],
      0.193 - 0.012 * (j % 4),
      j % 3 === 1 ? gilt : j % 3 === 0 ? rouge : dusk,
      0.422 + 0.101 * j
    )
    s.tracks.push((t, c) => {
      const q = t - 0.019 * (j % 4)
      tail.rotation.z = 0.067 * sin(17 * t + 0.88 * j) + 0.111 * c - 0.066
      tail.rotation.y = 0.213 * sin(t * 7.7 + f)
      tongue(ease(q, 0.611, 0.929), ease(q, 0.106, 0.488))
    })
  }
  s.tracks.push((t) => {
    const leap = ease(t, 0.34, 0.686)
    wake.position.set(
      -0.684 + 0.811 * leap + 1.013 * ease(t, 0.691, 0.954),
      0.174 + 0.235 * sin(PI * leap),
      -0.453 + 0.231 * leap
    )
  })
  for (let j = 0; j < 9; j++) {
    const x = (j - 4) * 0.567
    const flower = floret(s, s.root, x, 0, 1.138 + 0.328 * sin(j * 1.86), 6, s.p.silver)
    s.tracks.push((t, c) => {
      const f = ease(t, 0.465 + 0.037 * j, 0.693 + 0.029 * j)
      flower.position.y = 0.097 + 0.159 * sin(PI * f)
      flower.rotation.set(-1.353 + 0.36 * sin(PI * f), -0.26, f * 1.867 + j * 0.74)
      appear(flower, f * (0.196 + 0.073 * cos(j * 1.67) + 0.072 * c))
    })
  }
  for (const v of signs) {
    const petal = group(s.root, 0, 0.077, 0.948)
    const bend = brush(
      s,
      petal,
      [
        [0, 0, 0],
        [0.684 * v, 0.037, -0.31],
        [1.201 * v, 0.086, -0.298],
        [1.896 * v, 0.509, -0.447],
        [2.459 * v, 0.82, -0.233],
        [2.683 * v, 0.784, 0],
      ],
      0.076,
      frost
    )
    s.tracks.push((t) => bend(0, ease(t, 0.626, 0.858)))
  }
}

// 天地炮 · the ancient round heaven and square earth. One river on the
// horizontal, one in the sky: two ribbons meet exactly on the t=.66 beat.
function cross(s: Atelier) {
  const sky = group(s.root, 0, 2.047, -1.307)
  const earth = group(s.root, 0, 0.071, 0)
  for (let j = 0; j < 4; j++) {
    const arc = group(sky)
    arc.rotation.z = (j * PI) / 2
    const points: V[] = []
    for (let k = 0; k <= 12; k++) {
      const a = (k * PI) / 24
      points.push([1.32 * cos(a), 1.32 * sin(a), 0.124 * sin(4 * a)])
    }
    brush(s, arc, points, 0.132, j % 2 ? gilt : jade, 0.672)
    const corner = group(earth)
    corner.rotation.y = (j * PI) / 2
    for (let k = 0; k < 2; k++) {
      const r = 1.696 - 0.177 * k
      strip(
        corner,
        k === 0 ? s.gold : s.p.jade,
        [
          [0, 0, r],
          [r - 0.164, 0, r],
          [r, 0, r],
          [r, 0, r - 0.164],
          [r, 0, 0],
        ],
        0.041 - k * 0.009
      )
    }
    box(corner, s.gold, [0.317, 0.039, 0.317], [1.641, 0.013, 1.641], 0.008).rotation.y = PI / 4
    box(corner, s.p.red, [0.214, 0.039, 0.214], [1.641, 0.051, 1.641], 0.008).rotation.y = PI / 4
    bake(corner)
  }
  s.tracks.push((t, c) => {
    const drop = ease(t, 0.349, 0.669)
    sky.position.y = 2.012 - 0.443 * drop + 0.145 * ease(t, 0.748, 1)
    sky.rotation.z = 0.377 + 1.122 * drop + 0.434 * t
    appear(sky, ease(t, 0.074, 0.394) * (1 + 0.051 * c))
    earth.rotation.y = 0.785 * (1 - drop) + 0.246 * ease(t, 0.681, 1)
    appear(earth, ease(t, 0.035, 0.562) * (1 - 0.17 * c))
  })
  for (const v of signs) {
    const horizontal = brush(
      s,
      s.root,
      [
        [v * 2.977, 1.142, -0.458],
        [v * 2.463, 0.812, -0.281],
        [v * 1.767, 0.926, 0.146],
        [v * 1.104, 0.943, 0.247],
        [0, 0.9, 0.377],
      ],
      0.112,
      jade,
      0.744
    )
    const vertical = brush(
      s,
      s.root,
      [
        [v * 0.61, 3.571, -0.351],
        [v * 0.122, 2.93, -0.108],
        [v * 0.049, 2.366, 0.034],
        [v * 0.122, 1.692, 0.19],
        [0, 0.9, 0.377],
      ],
      0.104,
      gilt,
      0.522
    )
    const reflection = brush(
      s,
      s.root,
      [
        [0, 0.9, 0.377],
        [v * 0.061, 0.492, 0.503],
        [v * 0.111, 0.128, 0.639],
        [v * 0.267, 0.095, 1.039],
        [v * 0.496, 0.103, 1.227],
        [v * 0.602, 0.143, 1.022],
        [v * 0.442, 0.161, 0.954],
      ],
      0.062,
      gilt
    )
    s.tracks.push((t) => {
      horizontal(ease(t, 0.733, 1), ease(t, 0.204, 0.66))
      vertical(ease(t, 0.727, 0.971), ease(t, 0.256, 0.66))
      reflection(ease(t, 0.778, 0.99), ease(t, 0.53, 0.721))
    })
  }
  const emblem = floret(s, s.root, 0, 0.9, 0.486, 8)
  s.tracks.push((t, c) => {
    emblem.position.y = 0.9 + 0.816 * ease(t, 0.677, 1)
    emblem.rotation.z = 0.646 * t
    appear(emblem, ease(t, 0.604, 0.669) * (0.348 + 0.351 * c))
  })
}

const chapters = new Map<string, (s: Atelier) => void>([
  ['twin', twin],
  ['echo', echo],
  ['rider', rider],
  ['gate', gate],
  ['tiger', tiger],
  ['cliff', cliff],
  ['thunder', thunder],
  ['clamp', clamp],
  ['blaze', blaze],
  ['cross', cross],
])

export function martialMotif(root: T.Group, id: string, p: Paint, accent: string): Track | undefined {
  const draw = chapters.get(id)
  if (!draw) return
  const layer = group(root)
  layer.name = 'martial:' + id
  const s: Atelier = {
    root: layer,
    p,
    tracks: [],
    silk: coat('#ffffff', 0.292, 0.326, { vertexColors: true, emissive: '#401e14', emissiveIntensity: 0.138 }),
    gold: coat('#ffdb87', 0.53, 0.301, { emissive: '#b26731', emissiveIntensity: 0.286 }),
    light: coat('#fff5d4', 0.143, 0.24, { emissive: accent, emissiveIntensity: 0.763 }),
  }
  draw(s)
  const tick: Track = (t, contact) => {
    for (const update of s.tracks) update(t, contact)
  }
  tick(0, 0)
  return tick
}
