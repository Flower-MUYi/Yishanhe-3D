import * as T from 'three'
import { bake, box, coat, glow, group, mesh, oval, ring, shaft, strip, turn, PI, type V } from './forms'
import { TAU } from './art'
export function finishes(cold: boolean) {
  return {
    gold: coat(cold ? '#f6e0b1' : '#ffb745', 0.71, 0.26),
    red: coat('#a52017', 0.31, 0.35),
    edge: glow(cold ? '#c1fcff' : '#fff2a0'),
    silver: coat('#e1f3ff', 0.68, 0.21),
    bronze: coat('#875136', 0.53, 0.37),
    dark: coat('#202433', 0.59, 0.27),
    jade: coat('#0d8083', 0.4, 0.23),
    gem: coat(cold ? '#13ddff' : '#ff4b1a', 0.19, 0.19, { emissive: cold ? '#067694' : '#9d1900' }),
  }
}
export type Paint = ReturnType<typeof finishes>
export function arch(
  parent: T.Group,
  m: T.Material,
  outer: number,
  inner: number,
  span: number,
  thickness: number
) {
  const shape = new T.Shape()
  shape.absarc(0, 0, outer, -span / 2, span / 2, false)
  shape.absarc(0, 0, inner, span / 2, -span / 2, true)
  shape.closePath()
  const g = new T.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelSize: 0.011,
    bevelThickness: 0.012,
    bevelSegments: 2,
    curveSegments: 38,
  })
  g.translate(0, 0, -0.5 * thickness)
  return mesh(parent, g, m)
}
export function wheel(parent: T.Group, p: Paint) {
  const o = group(parent)
  for (const [r, b, m] of [
    [0.49, 0.079, p.dark],
    [0.54, 0.022, p.gold],
    [0.41, 0.022, p.gold],
    [0.13, 0.044, p.gold],
  ] as [number, number, T.Material][]) {
    mesh(o, new T.TorusGeometry(r, b, 9, 42), m)
  }
  shaft(o, p.red, [0, 0, -0.135], [0, 0, 0.135], 0.13)
  for (let j = 0; j < 12; j++) {
    const a = group(o)
    a.rotation.z = (j * TAU) / 12
    shaft(a, p.bronze, [0, 0.08, 0], [0, 0.48, 0], 0.045, 0.022, 9)
    oval(a, p.gold, [0.022, 0.022, 0.021], [0, 0.488, 0.079], 9)
  }
  for (const v of [-1, 1]) oval(o, p.gold, [0.098, 0.098, 0.08], [0, 0, v * 0.128], 12)
  bake(o)
  return o
}
export function chariot(root: T.Group, p: Paint, gun: boolean) {
  const base = group(root),
    bed = group(base)
  const rollers: T.Group[] = []
  for (const v of [-1, 1]) {
    const w = wheel(base, p)
    w.position.set(0, 0.56, v * 0.409)
    rollers.push(w)
    box(bed, p.gold, [1.28, 0.063, 0.039], [0, 0.57, v * 0.312])
    if (!gun) {
      box(bed, p.red, [0.952, 0.33, 0.048], [0, 0.89, v * 0.289], 0.023)
      box(bed, p.gold, [1.01, 0.045, 0.065], [0, 1.05, v * 0.289], 0.014)
      shaft(bed, p.gold, [0.444, 1.02, v * 0.288], [0.536, 1.29, v * 0.288], 0.064, 0.016)
      shaft(bed, p.bronze, [-0.41, 0.604, v * 0.263], [-0.41, 1.68, v * 0.263], 0.038)
      box(bed, p.red, [0.51, 0.38, 0.021], [-0.67, 1.43, v * 0.262]).rotation.z = 0.16
    }
  }
  box(bed, p.bronze, [1.19, 0.205, 0.62], [0, 0.673, 0], 0.025)
  if (gun) {
    const vessel = group(bed, 0, 0.96, 0)
    vessel.rotation.z = -1.42
    turn(
      vessel,
      p.dark,
      [
        [0, -0.65],
        [0.19, -0.594],
        [0.313, -0.43],
        [0.327, -0.19],
        [0.263, 0.2],
        [0.189, 0.84],
        [0.253, 0.88],
        [0.254, 1.034],
        [0.163, 1.034],
        [0.157, 0.07],
        [0, 0],
      ],
      40
    )
    for (const y of [-0.396, -0.215, 0.135, 0.219, 0.82, 1.02]) {
      ring(vessel, p.gold, y < 0 ? 0.321 : y < 0.5 ? 0.272 : y < 0.9 ? 0.204 : 0.25, 0.027, y, 36)
    }
    oval(vessel, p.gem, [0.146, 0.021, 0.146], [0, 0.992, 0])
    for (let i = 0; i < 9; i++) {
      const a = group(vessel)
      a.rotation.y = (i * TAU) / 9
      box(a, p.bronze, [0.114, 0.258, 0.024], [0, -0.033, 0.298], 0.012).rotation.z = 0.18
      oval(a, p.gold, [0.028, 0.028, 0.028], [0, -0.058, 0.328], 8)
    }
  }
  bake(bed)
  return { base, roll: (n: number) => rollers.forEach((w) => (w.rotation.z = n)) }
}
export function chain(parent: T.Group, p: Paint, n: number) {
  const c = group(parent)
  for (let j = 0; j < n; j++) {
    const link = mesh(
      c,
      new T.TorusGeometry(0.092, 0.024, 6, 17),
      j % 4 === 1 ? p.gold : p.bronze,
      0,
      j * 0.19,
      0
    )
    link.rotation.y = j % 2 ? 0.98 : -0.55
    link.scale.y = 1.45
  }
  return bake(c)
}
export function mallet(root: T.Group, p: Paint) {
  const o = group(root)
  shaft(o, p.dark, [0, 0.04, 0], [0, 2.46, 0], 0.083, 0.078, 12)
  shaft(o, p.gold, [0, 2.45, 0], [0, 2.55, 0], 0.109, 0.122, 12)
  for (let j = 0; j < 12; j++) ring(o, j % 2 ? p.red : p.gold, 0.083, 0.022, 1.37 + j * 0.08, 12)
  box(o, p.dark, [0.88, 0.794, 0.754], [0, 0.386, 0], 0.114)
  for (const z of [-1, 1]) {
    box(o, p.bronze, [0.94, 0.146, 0.82], [0, 0.384 + 0.317 * z, 0], 0.049)
    box(o, p.gold, [0.92, 0.071, 0.808], [0, 0.384 + 0.216 * z, 0], 0.028)
    box(o, p.gold, [0.292, 0.292, 0.04], [0, 0.386, 0.384 * z], 0.018).rotation.z = PI / 4
    box(o, p.gem, [0.173, 0.173, 0.056], [0, 0.386, 0.401 * z], 0.014).rotation.z = PI / 4
  }
  return bake(o)
}
export function scepter(root: T.Group, p: Paint) {
  const g = group(root)
  const shape = new T.Shape()
  shape.moveTo(0, 0)
  shape.lineTo(0.17, 0.48)
  shape.lineTo(0.21, 2.618)
  shape.lineTo(0, 2.79)
  shape.lineTo(-0.21, 2.618)
  shape.lineTo(-0.17, 0.48)
  shape.closePath()
  mesh(
    g,
    new T.ExtrudeGeometry(shape, { depth: 0.072, bevelThickness: 0.061, bevelSize: 0.026, bevelSegments: 2 }),
    p.silver
  )
  for (const v of [-1, 1]) {
    shaft(g, p.gold, [0, 0.22, 0.036 + v * 0.061], [0, 2.73, 0.036 + v * 0.074], 0.008, 0.071, 5)
    strip(
      g,
      p.gold,
      [
        [0, 2.76, 0],
        [v * 0.39, 2.729, 0],
        [v * 0.623, 2.583, 0],
        [v * 0.72, 2.73, 0],
      ],
      0.075
    )
    strip(
      g,
      p.red,
      [
        [0, 3.604, 0],
        [v * 0.157, 3.431, 0.026],
        [v * 0.366, 3.659, -0.058],
        [v * 0.564, 3.715, -0.316],
      ],
      0.036
    )
  }
  shaft(g, p.jade, [0, 2.693, 0], [0, 3.49, 0], 0.086)
  for (let j = 0; j < 9; j++) ring(g, p.gold, 0.09, 0.012, 2.83 + 0.078 * j, 24)
  oval(g, p.gold, [0.162, 0.192, 0.159], [0, 3.559, 0])
  box(g, p.gold, [0.369, 0.369, 0.274], [0, 2.681, 0], 0.043).rotation.z = PI / 4
  oval(g, p.gem, [0.116, 0.143, 0.116], [0, 2.69, 0.128])
  return bake(g)
}
export function gate(parent: T.Group, p: Paint, v: number) {
  const slab = group(parent)
  box(slab, p.red, [1.603, 2.873, 0.205], [0, 1.438, 0], 0.055)
  for (const sign of [-1, 1]) {
    box(slab, p.bronze, [0.113, 2.98, 0.31], [sign * 0.76, 1.49, 0], 0.025)
    box(slab, p.gold, [0.021, 2.98, 0.036], [sign * 0.711, 1.49, 0.147])
    box(slab, p.gold, [1.617, 0.118, 0.247], [0, 1.442 + sign * 1.398, 0], 0.016)
  }
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 4; j++) {
      const x = j * 0.35 - 0.525,
        y = 0.323 + 0.443 * i
      if (Math.abs(y - 1.43) > 0.44 || v * x > 0.12)
        oval(slab, p.gold, [0.064, 0.064, 0.057], [x, y, 0.119], 12)
    }
  const handle = group(slab, -v * 0.333, 1.522, 0.147)
  box(handle, p.gold, [0.442, 0.442, 0.045], [0, 0, 0], 0.028).rotation.z = PI / 4
  oval(handle, p.bronze, [0.195, 0.177, 0.106], [0, 0, 0.031])
  for (const a of [-1, 1]) oval(handle, p.edge, [0.041, 0.026, 0.017], [a * 0.07, 0.027, 0.12])
  mesh(handle, new T.TorusGeometry(0.153, 0.026, 8, 32), p.gold, 0, -0.216, 0.137)
  return bake(slab)
}
export function imperialSeal(parent: T.Group, p: Paint) {
  const o = group(parent)
  box(o, p.jade, [1.51, 0.795, 1.51], [0, 0.422, 0], 0.069)
  for (const y of [0.054, 0.154, 0.685, 0.794]) box(o, p.gold, [1.566, 0.069, 1.566], [0, y, 0], 0.026)
  for (let i = 0; i < 4; i++) {
    const face = group(o)
    face.rotation.y = (PI / 2) * i
    for (let j = 0; j < 5; j++) {
      const x = (j - 2) * 0.285
      box(face, p.gold, [0.207, 0.207, 0.055], [x, 0.416, 0.745], 0.015).rotation.z = PI / 4
      box(face, p.jade, [0.13, 0.13, 0.057], [x, 0.416, 0.762]).rotation.z = PI / 4
    }
  }
  // Coiled gilded chilong on a square nephrite seal.
  const arc: V[] = []
  for (let i = 0; i < 45; i++) {
    const a = (TAU * i) / 27,
      r = 0.61 - i * 0.0059
    arc.push([r * Math.sin(a), 0.89 + i * 0.0085, r * Math.cos(a)])
  }
  strip(o, p.gold, arc, 0.151)
  for (let i = 1; i < 41; i += 2)
    oval(o, p.bronze, [0.068, 0.065, 0.05], [arc[i][0], arc[i][1] + 0.121, arc[i][2]], 9)
  const face = group(o, -0.17, 1.31, 0.167)
  oval(face, p.gold, [0.276, 0.226, 0.319], [0, 0.017, 0])
  oval(face, p.gold, [0.187, 0.101, 0.234], [0, -0.06, 0.275])
  for (const v of [1, -1]) {
    oval(face, p.gem, [0.052, 0.051, 0.052], [v * 0.159, 0.053, 0.194])
    strip(
      face,
      p.gold,
      [
        [v * 0.13, 0.059, -0.063],
        [v * 0.239, 0.275, -0.197],
        [v * 0.349, 0.306, -0.326],
      ],
      0.048
    )
    strip(
      face,
      p.gold,
      [
        [v * 0.129, -0.083, 0.382],
        [v * 0.392, -0.029, 0.396],
        [v * 0.473, 0.099, 0.217],
      ],
      0.018
    )
  }
  return bake(o)
}
