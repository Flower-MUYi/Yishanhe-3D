import {
  BufferGeometry,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  SRGBColorSpace,
} from 'three'
import type { Passage } from './contract'
import { disk, ease, group, mesh, paint, palette, PI, rail, rim } from './stillCraft'

const paperWidth = 768,
  paperHeight = 384
const outer = 2.415,
  inner = 0.965,
  full = 1.202,
  leaves = 15

type RGB = readonly [number, number, number]

// Brush and fibre waves separate into a row wave and a column phase via
// sin(a-b), cos(a-b). This avoids >500,000 first-use trigonometric evaluations.
const wave = (scale: number, fn: (x: number) => number) =>
  Float64Array.from({ length: paperHeight }, (_, i) => fn((scale * 2.5 * (i + 0.5)) / paperHeight))
const sin9 = wave(9, Math.sin),
  cos9 = wave(9, Math.cos),
  sin16 = wave(16, Math.sin),
  cos16 = wave(16, Math.cos),
  sin141 = wave(141, Math.sin),
  cos141 = wave(141, Math.cos)

function paintStrip(
  rgb: Uint8Array,
  col: number,
  x: number,
  peaks: number[],
  ridges: readonly { ink: RGB }[],
  state: number
) {
  const sinA = peaks.map((peak) => 0.06 * Math.sin(40 * x + 9 * peak))
  const cosA = peaks.map((peak) => 0.06 * Math.cos(40 * x + 9 * peak))
  const sinB = peaks.map((peak) => 0.039 * Math.sin(177 * x + 16 * peak))
  const cosB = peaks.map((peak) => 0.039 * Math.cos(177 * x + 16 * peak))
  const sunX = (x - 0.754) ** 2
  const mistRange = 0.45 + 0.025 * Math.sin(x * 6)
  const fibre = 0.4 * Math.sin(x),
    fibreCos = Math.cos(fibre),
    fibreSin = Math.sin(fibre)
  for (let row = 0; row < paperHeight; row++) {
    const y = (2.5 * (row + 0.5)) / paperHeight,
      radius = Math.sqrt(x * x + y * y)
    if (radius > outer + 0.02 || radius < inner - 0.02) continue
    let r = 247,
      g = 231,
      b = 195
    if (sunX + (y - 1.832) ** 2 < 0.169 ** 2) {
      r += (193 - r) * 0.95
      g += (59 - g) * 0.95
      b += (35 - b) * 0.95
    }
    for (let k = 0; k < ridges.length; k++) {
      const depth = peaks[k] - y
      if (depth < 0) continue
      const brush = sinA[k] * cos9[row] - cosA[k] * sin9[row] + cosB[k] * cos16[row] + sinB[k] * sin16[row]
      const opacity = 0.91 + brush - ease(depth, 0.018, mistRange) * (k < 2 ? 0.72 : 0.42)
      const ink = ridges[k].ink
      r += (ink[0] - r) * opacity
      g += (ink[1] - g) * opacity
      b += (ink[2] - b) * opacity
      if (depth < 0.012) {
        r += (44 - r) * 0.21
        g += (79 - g) * 0.21
        b += (77 - b) * 0.21
      }
    }
    if (
      (radius > outer - 0.073 && radius < outer - 0.062) ||
      (radius < inner + 0.077 && radius > inner + 0.063)
    ) {
      r += (146 - r) * 0.68
      g += (94 - g) * 0.68
      b += (45 - b) * 0.68
    }
    if (radius > outer - 0.039 || radius < inner + 0.035) {
      r += (186 - r) * 0.94
      g += (127 - g) * 0.94
      b += (51 - b) * 0.94
    }
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const grain = ((state >>> 16) / 65535 - 0.5) * 15 + 1.5 * (fibreCos * cos141[row] - fibreSin * sin141[row])
    const offset = 4 * (col + row * paperWidth)
    rgb[offset] = Math.min(255, r + grain)
    rgb[offset + 1] = Math.min(255, g + grain)
    rgb[offset + 2] = Math.min(255, b + grain)
    rgb[offset + 3] = 255
  }
  return state
}

// The pigment is laid on the *open* sheet. A single deterministic sRGB swatch, retained on
// the CPU, is all we need to rebind it after a context loss or another visit to the gallery.
let swatch: Uint8Array<ArrayBuffer> | undefined
function landscape() {
  if (swatch) return swatch
  const rgb = new Uint8Array(paperWidth * paperHeight * 4)
  type Silhouette = readonly [number, number][]
  const ridges: { points: Silhouette; ink: RGB }[] = [
    {
      points: [
        [-2.5, 1.2],
        [-2, 1.48],
        [-1.8, 1.54],
        [-1.45, 1.76],
        [-1.07, 1.66],
        [-0.79, 1.92],
        [-0.58, 1.79],
        [-0.28, 1.56],
        [0.11, 1.72],
        [0.43, 1.61],
        [0.77, 1.32],
        [1.42, 1.51],
        [1.72, 1.28],
        [2.18, 1.1],
        [2.5, 1.2],
      ],
      ink: [132, 166, 156],
    },
    {
      points: [
        [-2.5, 1.06],
        [-2.03, 1.29],
        [-1.72, 1.18],
        [-1.48, 1.5],
        [-1.26, 1.19],
        [-0.93, 1.4],
        [-0.66, 1.28],
        [-0.24, 1.45],
        [0.23, 1.26],
        [0.49, 1.39],
        [0.72, 1.47],
        [0.91, 1.29],
        [1.46, 1.88],
        [1.8, 1.52],
        [2.13, 1.32],
        [2.5, 1.1],
      ],
      ink: [62, 120, 118],
    },
    {
      points: [
        [-2.5, 1.12],
        [-1.89, 1.31],
        [-1.62, 1.09],
        [-1.21, 1.32],
        [-1.05, 1.21],
        [-0.77, 1.12],
        [-0.38, 0.93],
        [-0.17, 0.98],
        [0.4, 0.76],
        [0.89, 1.03],
        [1.31, 0.89],
        [1.76, 1.28],
        [2.25, 0.74],
        [2.5, 0.65],
      ],
      ink: [32, 81, 85],
    },
    {
      points: [
        [-2.5, 0.65],
        [-2.1, 0.83],
        [-1.66, 0.73],
        [-1.38, 0.84],
        [-0.84, 0.71],
        [-0.52, 0.28],
        [0.25, 0.48],
        [0.87, 0.62],
        [1.12, 0.74],
        [1.41, 0.92],
        [1.61, 0.84],
        [1.88, 0.66],
        [2.5, 0.58],
      ],
      ink: [17, 51, 62],
    },
  ]
  function ridgeAt(points: Silhouette, x: number, k: number) {
    let j = 1
    while (j < points.length - 1 && x > points[j][0]) j++
    const [x0, a] = points[j - 1],
      [x1, b] = points[j]
    const u = (x - x0) / (x1 - x0),
      v = x + k * 4
    const relief = 0.024 * Math.sin(39 * v) + 0.012 * Math.sin(95 * v) + 0.006 * Math.sin(231 * v)
    return a + (b - a) * (0.3 * u + 0.7 * u * u * (3 - 2 * u)) + relief
  }
  let state = 2473
  // Keep the hot pixel loop allocation-free. In particular, avoid closing over three
  // fresh colour channels for every grain of rice paper on the first play.
  for (let col = 0; col < paperWidth; col++) {
    const x = (5 * (col + 0.5)) / paperWidth - 2.5
    const peaks = ridges.map((r, k) => ridgeAt(r.points, x, k))
    state = paintStrip(rgb, col, x, peaks, ridges, state)
  }
  function dab(x: number, y: number, ink: RGB, s = 1) {
    const cx = Math.round(((x + 2.5) * paperWidth) / 5),
      cy = Math.round((y * paperHeight) / 2.5)
    for (let j = cy - s; j <= cy + s; j++)
      for (let i = cx - s; i <= cx + s; i++) {
        const off = 4 * (i + j * paperWidth)
        rgb[off] = ink[0]
        rgb[off + 1] = ink[1]
        rgb[off + 2] = ink[2]
      }
  }
  const dark: RGB = [28, 61, 61]
  function line(x: number, y: number, a: number, b: number, ink: RGB = dark, s = 0) {
    const n = 1 + Math.ceil(340 * Math.hypot(a - x, b - y))
    for (let k = 0; k <= n; k++) dab(x + ((a - x) * k) / n, y + ((b - y) * k) / n, ink, s)
  }
  // Sparse lines deliberately cross creases: a stand of pines, distant birds, the artist's chop.
  for (const [x, y, h] of [
    [-1.34, 1.2, 0.225],
    [-1.22, 1.28, 0.329],
    [-1.107, 1.19, 0.183],
    [1.75, 1.23, 0.183],
    [1.59, 1.1, 0.284],
  ]) {
    line(x, y, x + 0.026, y + h, dark, 1)
    for (let k = 1; k <= 7; k++) {
      const u = k / 8,
        sign = k % 2 ? 1 : -1
      const tip = x + 0.026 * u + sign * h * (1 - u) * 0.51
      const yy = y + h * (u + 0.16)
      line(x + 0.026 * u, y + h * u, tip, yy)
      line(tip - 0.04, yy, tip + 0.04, yy + 0.008, dark, 1)
      line(tip - 0.026, yy + 0.014, tip + 0.018, yy + 0.017, dark, 1)
    }
  }
  for (const [x, y, s] of [
    [0.14, 1.99, 0.085],
    [0.337, 1.924, 0.066],
    [-0.16, 2.042, 0.062],
  ]) {
    line(x - s, y + s * 0.46, x - 0.36 * s, y + s * 0.33)
    line(x - 0.36 * s, y + s * 0.33, x, y, dark, 1)
    line(x, y, x + 0.41 * s, y + s * 0.46)
    line(x + 0.41 * s, y + s * 0.46, x + s, y + s * 0.62)
  }
  const seal: RGB = [181, 58, 34]
  for (const [a, b, c, d] of [
    [0, 0, 1, 0],
    [0, 1, 1, 1],
    [0, 0, 0, 1],
    [1, 0, 1, 1],
    [0.26, 0.24, 0.26, 0.67],
    [0.51, 0.26, 0.51, 0.85],
    [0.76, 0.31, 0.76, 0.69],
    [0.26, 0.67, 0.76, 0.67],
  ]) {
    line(-0.51 + a * 0.126, 1.943 + b * 0.145, -0.51 + c * 0.126, 1.943 + d * 0.145, seal, 1)
  }
  swatch = rgb
  return rgb
}

/**
 * 一着定局 · 收篇
 * An unclassified finish says nothing about any specific attacker. Open a painted fan
 * on its stand instead. The angular distance between consecutive paper rulings is fixed:
 * cos(beta) = cos(rho)^2 cos(step) - sin(rho)^2. No uniform scaling of the picture.
 */
export function foldingFan(root: Group): Passage {
  const p = palette(root)
  const base = group(root, '收篇')
  rail(base, 2.61, 0.091, 0.695, p.umber, 0, -0.169, 0.33)
  rail(base, 2.39, 0.052, 0.601, p.bronze, 0, -0.102, 0.33)
  rail(base, 2.345, 0.089, 0.575, p.walnut, 0, -0.038, 0.33)
  for (const s of [-1, 1]) {
    const foot = group(base, '扇座', s * 0.93, -0.002, 0.33)
    rail(foot, 0.279, 0.069, 0.514, p.gold, 0, 0.034, 0)
    rail(foot, 0.217, 0.115, 0.445, p.glaze, 0, 0.1, 0)
    rail(foot, 0.077, 0.149, 0.202, p.bronze, 0, 0.186, -0.052).rotation.z = -s * 0.48
  }
  const fan = group(base, '折扇', 0, 0.145, 0.423)
  fan.rotation.x = -0.451
  const data = new DataTexture(landscape(), paperWidth, paperHeight)
  data.colorSpace = SRGBColorSpace
  data.magFilter = LinearFilter
  data.minFilter = LinearMipmapLinearFilter
  data.generateMipmaps = true
  data.needsUpdate = true
  const rice = paint('#fff9f1', 0.006, 0.79)
  rice.map = data
  rice.shadowSide = DoubleSide
  const geometry = new BufferGeometry()
  const n = leaves * 2
  const position = new Float32BufferAttribute(new Float32Array(n * 4 * 3), 3)
  const uv: number[] = [],
    indices: number[] = []
  const arc = full / leaves + 0.0015
  function pitch(half: number) {
    return Math.asin(
      Math.sqrt(Math.max(0, (Math.cos(half / leaves) - Math.cos(arc)) / (1 + Math.cos(half / leaves))))
    )
  }
  const flatten = Math.cos(pitch(full))
  for (let j = 0; j < n; j++) {
    const k = j * 4
    for (const ray of [j, j + 1]) {
      const a = (ray / leaves - 1) * full
      for (const r of [inner, outer])
        uv.push(0.5 + (Math.sin(a) * r * flatten) / 5, (Math.cos(a) * r * flatten) / 2.5)
    }
    indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
  }
  geometry.setAttribute('position', position)
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  const sheet = mesh(fan, geometry, rice)
  sheet.frustumCulled = false
  sheet.name = '青绿扇面'
  const ribs = Array.from({ length: leaves + 1 }, (_, j) => {
    const rib = group(fan, '扇骨')
    const edge = j === 0 || j === leaves
    rail(rib, edge ? 0.102 : 0.058, outer + 0.04, 0.044, edge ? p.umber : p.bronze, 0, outer * 0.5, -0.022)
    if (edge) {
      rail(rib, 0.022, outer - 0.24, 0.019, p.gold, 0, outer * 0.5, 0.003)
      for (const r of [0.37, outer - 0.07]) disk(rib, 0.038, 0.028, p.glaze, 0, r, 0.016).rotation.x = PI / 2
    }
    return rib
  })
  const boss = group(fan, '扇钉')
  disk(boss, 0.188, 0.105, p.walnut, 0, 0, 0.036).rotation.x = PI / 2
  disk(boss, 0.137, 0.127, p.gold, 0, 0, 0.046).rotation.x = PI / 2
  rim(boss, 0.116, 0.013, p.bronze, 0, 0, 0.112).rotation.x = 0
  disk(boss, 0.09, 0.056, p.glaze, 0, 0, 0.113).rotation.x = PI / 2
  disk(boss, 0.039, 0.031, p.gold, 0, 0, 0.144).rotation.x = PI / 2
  return {
    focus: [0, 1.212, -0.035],
    girth: 5.48,
    rise: 0.44,
    roll: -0.073,
    color: '#dfbd82',
    beats: [0.096, 0.282, 0.527, 0.746],
    score: [220, 329.63, 293.66, 440],
    seek(t) {
      const open = ease(t, 0.054, 0.735)
      const half = 0.202 + (full - 0.202) * open,
        fold = pitch(half)
      const c = Math.cos(fold),
        s = Math.sin(fold)
      fan.rotation.z = -0.32 * (1 - open)
      for (let j = 0; j <= n; j++) {
        const theta = (j / leaves - 1) * half
        const x = Math.sin(theta) * c,
          y = Math.cos(theta) * c,
          z = (j % 2 ? 1 : -1) * s
        const k = j * 4
        if (j < n) {
          position.setXYZ(k, x * inner, y * inner, z * inner)
          position.setXYZ(k + 1, x * outer, y * outer, z * outer)
        }
        if (j > 0) {
          position.setXYZ(k - 2, x * inner, y * inner, z * inner)
          position.setXYZ(k - 1, x * outer, y * outer, z * outer)
        }
        if (j % 2 === 0) ribs[j / 2].rotation.set(-fold, 0, -theta, 'ZXY')
      }
      position.needsUpdate = true
      geometry.computeVertexNormals()
      geometry.computeBoundingSphere()
    },
  }
}
