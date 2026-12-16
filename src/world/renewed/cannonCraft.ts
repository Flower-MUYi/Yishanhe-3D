/**
 * Five little mechanical proofs. All faces, including the seal script, are
 * geometry: the miniature can be built offscreen without a canvas or fonts.
 */
import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Shape,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Passage } from './contract.ts'

export type Cell = readonly [x: number, z: number]
export type Point = readonly [x: number, y: number, z: number]
export const pi = Math.PI
export const clamp = (x: number) => Math.max(0, Math.min(1, x))
export function ease(t: number, from: number, to: number) {
  const u = clamp((t - from) / (to - from))
  return u * u * (3 - 2 * u)
}
export function peg(parent: Group, name: string, x = 0, y = 0, z = 0) {
  const g = new Group()
  g.name = name
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
function part(parent: Group, geo: BufferGeometry, m: Material, x: number, y: number, z: number) {
  const p = new Mesh(geo, m)
  p.position.set(x, y, z)
  p.castShadow = p.receiveShadow = !(m instanceof MeshBasicMaterial)
  parent.add(p)
  return p
}
export function block(g: Group, m: Material, p: Point, dims: Point) {
  return part(g, new BoxGeometry(...dims), m, ...p)
}
export function disc(g: Group, m: Material, p: Point, r: number, h: number, top = r, sides = 36) {
  return part(g, new CylinderGeometry(top, r, h, sides), m, ...p)
}
export function oval(g: Group, m: Material, p: Point, size: Point, detail = 1) {
  const b = part(g, new IcosahedronGeometry(1, detail), m, ...p)
  b.scale.set(...size)
  return b
}
export function ring(g: Group, m: Material, p: Point, r: number, w: number, sweep = 2 * pi) {
  const t = part(g, new TorusGeometry(r, w, 7, 48, sweep), m, ...p)
  t.rotation.x = -pi / 2
  return t
}
export function rod(g: Group, m: Material, a: Point, b: Point, w: number, end = w) {
  const v = new Vector3(...b).sub(new Vector3(...a))
  const c = disc(g, m, [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5], w, v.length(), end, 10)
  c.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), v.normalize())
  return c
}
const line = (p: readonly Point[]) => new CatmullRomCurve3(p.map((v) => new Vector3(...v)))
export function cord(g: Group, m: Material, path: readonly Point[], w: number) {
  return part(g, new TubeGeometry(line(path), path.length * 6, w, 6, false), m, 0, 0, 0)
}
function lacquer(color: string, roughness = 0.45, metalness = 0.08) {
  return new MeshStandardMaterial({ color, roughness, metalness })
}
function inlay(color: string) {
  return new MeshBasicMaterial({ color, side: DoubleSide })
}

// The stroke skeletons are drawn on a 100-unit square. Tapered ink strokes
// are joined in one flat mesh; even a tiny black or red counter stays legible.
const strokes = {
  炮: [
    [12, 29, 9, 47],
    [33, 26, 25, 40],
    [22, 10, 22, 46, 18, 70, 7, 91],
    [22, 61, 34, 79],
    [54, 10, 46, 26, 35, 38],
    [48, 22, 87, 22, 85, 60, 79, 68, 71, 66],
    [44, 40, 69, 40, 69, 55, 45, 55],
    [45, 39, 45, 81, 49, 87, 84, 87, 91, 81, 92, 72],
  ],
  马: [
    [16, 15, 75, 15, 70, 55],
    [29, 28, 24, 55, 87, 55, 83, 80, 78, 89, 64, 87],
    [9, 73, 68, 73],
  ],
  将: [
    [29, 8, 29, 93],
    [9, 23, 20, 40],
    [8, 75, 27, 58],
    [59, 8, 37, 30],
    [53, 18, 85, 18, 68, 37, 40, 49],
    [52, 31, 61, 40],
    [39, 57, 93, 57],
    [76, 43, 76, 88, 71, 92, 60, 89],
    [46, 66, 56, 78],
  ],
  帅: [
    [10, 24, 10, 65],
    [27, 10, 27, 57, 22, 77, 10, 91],
    [43, 79, 43, 30, 86, 30, 86, 76, 81, 80, 74, 78],
    [65, 9, 65, 93],
  ],
  士: [
    [11, 41, 89, 41],
    [50, 11, 50, 83],
    [20, 83, 80, 83],
  ],
  仕: [
    [34, 9, 24, 28, 8, 49],
    [23, 32, 23, 92],
    [35, 42, 93, 42],
    [63, 12, 63, 82],
    [40, 82, 87, 82],
  ],
  卒: [
    [44, 8, 52, 20],
    [11, 23, 88, 23],
    [31, 31, 24, 44, 12, 55],
    [28, 41, 40, 52],
    [71, 31, 66, 43, 55, 52],
    [67, 41, 84, 54],
    [8, 66, 92, 66],
    [50, 54, 50, 92],
  ],
  兵: [
    [74, 9, 23, 19, 23, 60],
    [24, 34, 85, 34],
    [65, 36, 65, 58],
    [9, 60, 90, 60],
    [37, 71, 13, 90],
    [64, 71, 86, 89],
  ],
  车: [
    [12, 23, 88, 23],
    [43, 8, 21, 49, 83, 49],
    [54, 34, 54, 93],
    [8, 69, 93, 69],
  ],
}
type Mark = keyof typeof strokes
function seal(mark: Mark) {
  const points: number[] = []
  const indices: number[] = []
  const width = mark === '士' || mark === '马' ? 5.9 : 4.8
  for (const s of strokes[mark]) {
    for (let i = 0; i < s.length; i += 2) {
      const a = Math.max(i - 2, 0),
        b = Math.min(i + 2, s.length - 2)
      const x = s[i] - 50,
        y = 50 - s[i + 1]
      const dx = s[b] - s[a],
        dy = s[a + 1] - s[b + 1],
        d = Math.hypot(dx, dy)
      const w = (width * (i === 0 ? 0.88 : i === s.length - 2 ? 0.76 : 1.18)) / d
      const k = points.length / 3
      points.push((x - dy * w) / 50, (y + dx * w) / 50, 0, (x + dy * w) / 50, (y - dx * w) / 50, 0)
      if (i > 0) indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(points, 3))
  geo.setIndex(indices)
  return geo
}

type Man = 'king' | 'guard' | 'pawn' | 'horse' | 'rook' | 'pao'

// Batch only fixed hardware attached to the *same* articulation. Moving
// joints and partial traces have their own local coordinate spaces.
function bind(g: Group) {
  const groups = new Map<Material, Mesh[]>()
  for (const c of g.children) {
    if (c instanceof Group) bind(c)
    if (!(c instanceof Mesh) || c.material instanceof MeshBasicMaterial || Array.isArray(c.material)) continue
    const bucket = groups.get(c.material) ?? []
    groups.set(c.material, bucket)
    bucket.push(c)
  }
  for (const [m, meshes] of groups) {
    if (meshes.length < 2) continue
    const parts = meshes.map((p) => {
      p.updateMatrix()
      p.geometry.applyMatrix4(p.matrix)
      return p.geometry.index ? p.geometry.toNonIndexed() : p.geometry
    })
    const geo = mergeGeometries(parts)
    if (!geo) throw new Error('Incompatible miniature joinery')
    for (const p of meshes) {
      g.remove(p)
      p.geometry.dispose()
    }
    for (const p of parts) p.dispose()
    part(g, geo, m, 0, 0, 0)
  }
}

export class Cabinet {
  readonly wood = lacquer('#69382c')
  readonly black = lacquer('#182832')
  readonly slate = lacquer('#325060')
  readonly celadon = lacquer('#68b9a2', 0.29)
  readonly deep = lacquer('#1c655e', 0.31)
  readonly red = lacquer('#bf3425', 0.27)
  readonly wine = lacquer('#7d1c18', 0.32)
  readonly bone = lacquer('#f5dcad', 0.39)
  readonly gold = lacquer('#d6a053', 0.32, 0.46)
  readonly bronze = lacquer('#79512b', 0.42, 0.37)
  readonly white = inlay('#ffe9b2')
  readonly vermilion = inlay('#a62019')
  readonly amber = inlay('#ffb740')
  readonly cyan = inlay('#80f8e0')
  readonly stage: Group
  readonly yaw: number
  readonly defeatedRed: boolean
  readonly animate: ((t: number) => void)[] = []

  constructor(root: Group, name: string, yaw: number) {
    this.yaw = yaw
    this.stage = peg(root, name)
    this.stage.rotation.y = yaw
    this.defeatedRed = root.userData.defeated === 'r'
  }
  finish(script: Omit<Passage, 'seek'>): Passage {
    const seek = (t: number) => {
      const u = Number.isFinite(t) ? clamp(t) : 0
      for (const pose of this.animate) pose(u)
    }
    bind(this.stage)
    seek(0)
    return { ...script, seek }
  }
  piece(square: string, man: Man, pos: Cell, r: number, attacking = false, origin = square) {
    const red = attacking !== this.defeatedRed
    const mark: Mark = (
      {
        king: red ? '帅' : '将',
        guard: red ? '仕' : '士',
        pawn: red ? '兵' : '卒',
        horse: '马',
        rook: '车',
        pao: '炮',
      } as const
    )[man]
    const g = peg(this.stage, mark + '.' + square, pos[0], 0, pos[1])
    Object.assign(g.userData, { square, origin, side: red ? 'r' : 'b', role: man })
    const shoulder = red ? this.red : this.slate
    const body = red ? this.wine : this.black
    const base = peg(g, '足')
    disc(base, body, [0, 0.061, 0], r * 0.97, 0.115, r * 0.87)
    ring(base, this.gold, [0, 0.095, 0], r * 0.89, 0.013)
    disc(base, shoulder, [0, 0.125, 0], r * 0.77, 0.075, r * 0.68)
    const swivel = peg(g, '印座')
    swivel.rotation.y = -this.yaw
    const face = peg(swivel, '印面', 0, 0.135 + r * 0.44, 0)
    face.rotation.x = -1.06
    face.scale.setScalar(r)
    disc(face, body, [0, 0, 0], 1, 0.49, 0.93).rotation.x = pi / 2
    disc(face, shoulder, [0, 0, 0.22], 0.97, 0.16, 1).rotation.x = pi / 2
    disc(face, red ? this.bone : this.black, [0, 0, 0.314], 0.88, 0.064, 0.86).rotation.x = pi / 2
    ring(face, this.gold, [0, 0, 0.328], 0.915, 0.037).rotation.x = 0
    const letter = part(face, seal(mark), red ? this.vermilion : this.white, 0, 0, 0.355)
    letter.scale.setScalar(0.775)
    if (man === 'king') {
      for (const side of [-1, 1]) {
        block(face, this.gold, [side * 0.87, 0.64, 0.06], [0.145, 0.54, 0.19]).rotation.z = -side * 0.59
      }
      block(face, this.gold, [0, 1.01, 0], [0.95, 0.16, 0.21])
      oval(face, this.gold, [0, 1.2, 0], [0.16, 0.2, 0.16], 0)
    }
    return g
  }
  /** A visible track is a move. It is never drawn as a checking beam. */
  slide(g: Group, from: Cell, start: number, end: number) {
    const x = g.position.x,
      z = g.position.z
    const [a, b] = from
    for (const s of [-0.137, 0.137]) {
      const dx = a === x ? s : 0,
        dz = b === z ? s : 0
      rod(this.stage, this.gold, [a + dx, 0.026, b + dz], [x + dx, 0.026, z + dz], 0.017)
    }
    this.animate.push((t) => {
      const u = ease(t, start, end)
      g.position.set(a + (x - a) * u, 0.038 * Math.sin(pi * u), b + (z - b) * u)
    })
  }
  /** A hand-laid path. The travelled portion remains as a thin proof line. */
  trace(name: string, path: Point[], m: Material, w: number, a: number, b: number) {
    const c = line(path),
      n = 68,
      sides = 7
    const g = peg(this.stage, name)
    const trail = part(g, new TubeGeometry(c, n, w, sides, false), m, 0, 0, 0)
    const tip = peg(g, '引珠')
    oval(tip, this.white, [0, 0, 0], [2 * w, 2 * w, 2 * w])
    this.animate.push((t) => {
      const u = ease(t, a, b)
      g.visible = u > 0
      trail.geometry.setDrawRange(0, Math.floor(n * u) * sides * 6)
      tip.visible = u > 0 && u < 1
      c.getPointAt(u, tip.position)
    })
    return c
  }
  /** A single clean arch, offset towards one edge so the screen is readable. */
  vault(
    from: Cell,
    over: Cell,
    to: Cell,
    top: number,
    a: number,
    b: number,
    side = 0.24,
    { port, approach, contact }: { port?: number; approach?: Point; contact?: Point } = {}
  ) {
    const v = new Vector3(to[0] - from[0], 0, to[1] - from[1]).normalize()
    const px = -v.z * side,
      pz = v.x * side
    const start: Point =
      port === undefined ? [from[0] + v.x * 0.355, 0.42, from[1] + v.z * 0.355] : [from[0], port, from[1]]
    const end: Point = contact ?? [to[0] - v.x * 0.451, 0.37, to[1] - v.z * 0.451]
    const path: Point[] = [
      start,
      [
        (start[0] + over[0]) * 0.5 + px * 0.86,
        port === undefined ? top * 0.83 : top + 0.058,
        (start[2] + over[1]) * 0.5 + pz * 0.86,
      ],
      [over[0] + px, top, over[1] + pz],
      approach ?? [
        (over[0] + end[0]) * 0.5 + px * 0.733,
        top * 0.56 + 0.183,
        (over[1] + end[2]) * 0.5 + pz * 0.733,
      ],
      end,
    ]
    const centre = this.trace('隔一子·将', path, this.amber, 0.038, a, b)
    const silk: Point[] = path.map(([x, y, z], i) => [
      x + px * 0.29,
      y + 0.052 * Math.sin((i * pi) / 4),
      z + pz * 0.29,
    ])
    this.trace('金丝', silk, this.white, 0.011, a + 0.017, b + 0.01)
    return centre
  }
  halo(pos: Cell, r: number, a: number, b: number, m = this.amber) {
    const g = peg(this.stage, '着力点', pos[0], 0.064, pos[1])
    ring(g, m, [0, 0, 0], r, 0.023)
    this.animate.push((t) => {
      const u = ease(t, a, b)
      g.visible = u > 0
      g.scale.setScalar(0.62 + 0.38 * u + 0.21 * Math.sin(pi * u))
      g.position.y = 0.056 + 0.19 * Math.sin(pi * u)
    })
  }
  recoil(king: Group, t0: number) {
    const [x, z] = [king.position.x, king.position.z]
    const g = peg(this.stage, '断纹', x, 0.05, z)
    for (let i = 0; i < 8; i++) {
      const a = (i * pi) / 4
      ring(g, this.white, [0, 0, 0], 0.47, 0.016, 0.46).rotation.z = a
      rod(
        g,
        this.gold,
        [0.47 * Math.cos(a), 0, 0.47 * Math.sin(a)],
        [0.57 * Math.cos(a), 0.022, 0.57 * Math.sin(a)],
        0.025,
        0.005
      )
    }
    this.animate.push((t) => {
      const u = ease(t, t0, Math.min(1, t0 + 0.16))
      king.rotation.z = 0.18 * Math.sin(pi * u) - 0.105 * u
      king.position.y = 0.095 * Math.sin(pi * u)
      g.visible = u > 0 && u < 1
      g.scale.setScalar(0.81 + 0.81 * u)
      g.rotation.y = 0.32 * u
    })
  }
}

/** Tang-style glazed horse: pierced ears, arched neck, relief saddle cloth,
 * separate forelegs and a swept tail. It rides the marked piece, not a sprite. */
export function steed(w: Cabinet, token: Group) {
  const g = peg(token, '三彩马', 0, 0.36, -0.075)
  g.rotation.y = -w.yaw
  const coat = w.defeatedRed ? w.celadon : w.bone
  const mane = w.defeatedRed ? w.black : w.wood
  const saddle = w.defeatedRed ? w.gold : w.red
  oval(g, coat, [-0.04, 0.26, 0], [0.31, 0.147, 0.128], 2).rotation.z = 0.14
  const neck = new Shape()
  neck.moveTo(0.04, 0.23)
  neck.bezierCurveTo(0.12, 0.45, 0.07, 0.67, 0.23, 0.7)
  neck.lineTo(0.37, 0.59)
  neck.bezierCurveTo(0.21, 0.49, 0.31, 0.29, 0.16, 0.17)
  neck.closePath()
  part(
    g,
    new ExtrudeGeometry(neck, {
      depth: 0.117,
      bevelSize: 0.022,
      bevelThickness: 0.022,
      bevelSegments: 2,
      curveSegments: 6,
    }),
    coat,
    0,
    0,
    -0.058
  )
  for (let j = 0; j < 5; j++) {
    oval(g, mane, [0.119 - 0.017 * j, 0.62 - 0.05 * j, 0], [0.081, 0.07, 0.086]).rotation.z = 0.48
  }
  oval(g, coat, [0.325, 0.596, 0], [0.183, 0.091, 0.093], 2).rotation.z = -0.51
  oval(g, mane, [0.463, 0.51, 0], [0.055, 0.043, 0.067])
  for (const s of [-1, 1]) {
    rod(g, coat, [0.223, 0.662, s * 0.04], [0.214, 0.774, s * 0.078], 0.038, 0.006)
    oval(g, w.black, [0.322, 0.634, s * 0.086], [0.016, 0.017, 0.012])
    cord(
      g,
      w.gold,
      [
        [0.244, 0.68, s * 0.074],
        [0.353, 0.568, s * 0.09],
        [0.412, 0.493, s * 0.068],
      ],
      0.011
    )
    const x = s * 0.042
    rod(g, coat, [-0.235, 0.255, s * 0.06], [-0.282 + x, 0.112, s * 0.075], 0.07, 0.046)
    rod(g, coat, [-0.282 + x, 0.121, s * 0.075], [-0.197 + x, 0.005, s * 0.085], 0.045, 0.029)
    oval(g, mane, [-0.19 + x, 0.014, s * 0.085], [0.057, 0.027, 0.04])
    rod(g, coat, [0.146, 0.24, s * 0.068], [0.287 + x, 0.249 + x, s * 0.104], 0.058, 0.041)
    rod(g, coat, [0.287 + x, 0.249 + x, s * 0.104], [0.216 + x, 0.118 + x, s * 0.119], 0.04, 0.023)
    oval(g, mane, [0.214 + x, 0.116 + x, s * 0.119], [0.044, 0.029, 0.031])
    oval(g, saddle, [-0.065, 0.339, s * 0.081], [0.132, 0.087, 0.071])
    rod(g, w.gold, [-0.147, 0.31, s * 0.14], [0.024, 0.318, s * 0.14], 0.011)
    cord(
      g,
      mane,
      [
        [-0.287, 0.316, s * 0.031],
        [-0.423, 0.255, s * 0.058],
        [-0.456, 0.093, s * 0.057],
        [-0.527, 0.079, s * 0.061],
      ],
      0.033
    )
  }
  return g
}
