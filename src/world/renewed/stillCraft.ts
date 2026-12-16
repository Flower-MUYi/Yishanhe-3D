/** Small, solid joinery primitives shared by the four quiet endings. Y up, Z towards the audience. */
import {
  BufferGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  Shape,
  TorusGeometry,
  Vector2,
  type Material,
} from 'three'

export const PI = Math.PI
export function ease(t: number, a: number, b: number) {
  const f = Math.max(0, Math.min(1, (t - a) / (b - a)))
  return f * f * (3 - 2 * f)
}

export function group(parent: Group, name: string, x = 0, y = 0, z = 0, square?: string) {
  const g = new Group()
  g.name = name
  if (square) g.userData.square = square
  g.position.set(x, y, z)
  parent.add(g)
  return g
}

export function paint(color: string, metalness = 0.08, roughness = 0.49) {
  return new MeshStandardMaterial({ color, metalness, roughness })
}

export function palette(root: Group) {
  const reversed = root.userData.defeated === 'r'
  const black = paint('#153244', 0.21, 0.29),
    red = paint('#af3021', 0.1, 0.32)
  return {
    win: reversed ? black : red,
    lose: reversed ? red : black,
    chief: reversed ? ('将' as const) : ('帅' as const),
    other: reversed ? ('帅' as const) : ('将' as const),
    foot: reversed ? ('卒' as const) : ('兵' as const),
    bronze: paint('#b5793b', 0.5, 0.38),
    gold: paint('#efbf71', 0.46, 0.34),
    walnut: paint('#4e3029', 0.05, 0.52),
    umber: paint('#321e22', 0.09, 0.46),
    ink: paint('#11252d', 0.13, 0.5),
    glaze: paint('#296666', 0.12, 0.33),
    ivory: paint('#fff2cf', 0.08, 0.42),
  }
}

export function mesh(parent: Group, geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0) {
  const obj = new Mesh(geometry, material)
  obj.position.set(x, y, z)
  obj.castShadow = true
  obj.receiveShadow = true
  parent.add(obj)
  return obj
}

/** Rectangular rail with softly broken edges. A drawing can also be extruded into a custom shuttle. */
export function slab(
  p: Group,
  shape: Shape,
  h: number,
  m: Material,
  x: number,
  y: number,
  z: number,
  bevel = 0.014
) {
  const b = Math.min(bevel, h * 0.45)
  const geo = new ExtrudeGeometry(shape, {
    depth: h - 2 * b,
    bevelSize: b,
    bevelThickness: b,
    bevelSegments: 2,
    curveSegments: 4,
    steps: 1,
  })
  geo.translate(0, 0, b - h / 2)
  geo.rotateX(-PI / 2)
  return mesh(p, geo, m, x, y, z)
}
export function rail(
  p: Group,
  w: number,
  h: number,
  d: number,
  m: Material,
  x: number,
  y: number,
  z: number,
  bevel = 0.024
) {
  const b = Math.min(bevel, Math.min(w, h, d) * 0.44)
  const a = w * 0.5 - b,
    c = d * 0.5 - b
  const s = new Shape()
  s.moveTo(-a, -c)
  s.lineTo(a, -c)
  s.lineTo(a, c)
  s.lineTo(-a, c)
  s.closePath()
  return slab(p, s, h, m, x, y, z, b)
}

/** Turned part; coordinates are outside radii/heights. Both ends are capped. */
export function turn(
  p: Group,
  profile: readonly [number, number][],
  m: Material,
  x = 0,
  y = 0,
  z = 0,
  sides = 40
) {
  const lines = [
    new Vector2(0, profile[0][1]),
    ...profile.map(([r, h]) => new Vector2(r, h)),
    new Vector2(0, profile[profile.length - 1][1]),
  ]
  return mesh(p, new LatheGeometry(lines, sides), m, x, y, z)
}
export function disk(p: Group, r: number, h: number, m: Material, x = 0, y = 0, z = 0, sides = 40) {
  const b = Math.min(h * 0.24, r * 0.09)
  return turn(
    p,
    [
      [r - b, -h / 2],
      [r, -h / 2 + b],
      [r, h / 2 - b],
      [r - b, h / 2],
    ],
    m,
    x,
    y,
    z,
    sides
  )
}
export function rim(p: Group, r: number, tube: number, m: Material, x = 0, y = 0, z = 0) {
  const obj = mesh(p, new TorusGeometry(r, tube, 8, 56), m, x, y, z)
  obj.rotation.x = -PI / 2
  return obj
}

// Original engraved lettering. Unit strokes lie in a 10 x 10 square; a single mesh per inscription.
// Only the pieces relevant to the tactic are named. No OS font, canvas or downloaded typeface.
const strokes = {
  帅: [
    [1, 2, 1, 6],
    [3, 0.6, 3, 5.5, 2.7, 7.3, 1.6, 9.5],
    [4.7, 7.7, 4.7, 3, 9.3, 3, 9.3, 7.4, 8.9, 7.8, 8.3, 7.7],
    [7, 0.45, 7, 9.7],
  ],
  将: [
    [0.7, 1.7, 2, 3.5],
    [0.5, 7, 2.6, 5],
    [2.8, 0.4, 2.8, 9.7],
    [5.7, 0.5, 4.2, 2.3],
    [5, 1.5, 9, 1.5, 7.7, 3.2, 5.4, 4.3],
    [5.4, 2.6, 6.6, 3.6],
    [4.1, 5.6, 9.8, 5.6],
    [8.1, 4.4, 8.1, 9.1, 7.6, 9.5, 6.3, 9.3],
    [4.9, 6.7, 5.9, 7.9],
  ],
  兵: [
    [7.4, 0.5, 2.4, 1.7, 2.4, 6.4],
    [2.4, 3.4, 9, 3.4],
    [7.2, 3.4, 7.2, 6.4],
    [0.4, 6.5, 9.6, 6.5],
    [3.5, 7.7, 1, 9.5],
    [6.7, 7.7, 9, 9.5],
  ],
  卒: [
    [4.4, 0.3, 5.2, 1.5],
    [0.8, 1.9, 9.2, 1.9],
    [3, 2.9, 1.2, 5.4],
    [2.4, 3.7, 3.9, 5],
    [7.3, 2.9, 5.7, 5.2],
    [6.8, 3.9, 8.7, 5.3],
    [0.4, 6.7, 9.6, 6.7],
    [5, 5.9, 5, 9.8],
  ],
  车: [
    [0.9, 2, 9.1, 2],
    [4.4, 0.4, 1.7, 5.2, 8.9, 5.2],
    [5.6, 3.4, 5.6, 9.7],
    [0.4, 7.4, 9.6, 7.4],
  ],
  马: [
    [1.4, 1.1, 7.6, 1.1, 7, 5.3],
    [2.7, 2.4, 2.1, 5.4, 9, 5.4, 8.4, 8.7, 7.8, 9.4, 6.4, 9.2],
    [0.6, 7.8, 6.8, 7.1],
  ],
} as const

type Mark = keyof typeof strokes
function engraving(c: Mark) {
  const positions: number[] = []
  const point = (x: number, y: number) => positions.push((x - 5) / 5, (5 - y) / 5, 0)
  const tri = (x: number, y: number, u: number, v: number, w: number, h: number) => {
    point(x, y)
    point(u, v)
    point(w, h)
  }
  const width = c === '将' ? 0.39 : 0.46
  for (const path of strokes[c]) {
    for (let i = 0; i < path.length; i += 2) {
      const x = path[i],
        y = path[i + 1]
      for (let k = 0; k < 8; k++) {
        const a = (-k * PI) / 4,
          b = a - PI / 4
        tri(
          x,
          y,
          x + width * Math.cos(a),
          y + width * Math.sin(a),
          x + width * Math.cos(b),
          y + width * Math.sin(b)
        )
      }
      if (i + 3 >= path.length) continue
      const u = path[i + 2],
        v = path[i + 3]
      const scale = width / Math.hypot(u - x, v - y)
      const dx = (y - v) * scale,
        dy = (u - x) * scale
      tri(x + dx, y + dy, u + dx, v + dy, u - dx, v - dy)
      tri(x + dx, y + dy, u - dx, v - dy, x - dx, y - dy)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(positions, 3))
  g.computeVertexNormals()
  return g
}

/** Radius is the external flange; local origin is on the mounting surface, not at the centre. */
export function badge(
  parent: Group,
  mark: Mark,
  r: number,
  m: Material,
  p: ReturnType<typeof palette>,
  x = 0,
  y = 0,
  z = 0
) {
  const g = group(parent, mark, x, y, z)
  turn(
    g,
    [
      [0.9 * r, 0],
      [r, 0.075 * r],
      [r, 0.17 * r],
      [0.91 * r, 0.26 * r],
    ],
    p.bronze
  )
  disk(g, 0.925 * r, 0.14 * r, m, 0, 0.25 * r)
  rim(g, 0.82 * r, 0.018 * r, p.gold, 0, 0.319 * r)
  const text = mesh(g, engraving(mark), p.ivory, 0, 0.324 * r, 0)
  text.rotation.x = -PI / 2
  text.scale.setScalar((mark === '将' ? 0.57 : 0.6) * r)
  text.castShadow = false
  return g
}
