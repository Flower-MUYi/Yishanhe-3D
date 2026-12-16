import * as T from 'three'
import { mapOf, paper, TAU, type SceneKey } from './art'

const { sin, cos, PI } = Math

// Eight little brush swatches: three right wings, three bodies, a wash and a
// point of light. Drawn once, not per frame or per scene. The left wing is a
// mirror of the right wing; the bend and pitch happen in world space.
function miniature() {
  const p = paper(768, 384)
  const tile = (index: number) => p.setTransform(1, 0, 0, 1, (index % 4) * 192, index > 3 ? 192 : 0)
  const ink = (path: string, color: string | CanvasGradient, rim?: string, weight = 2) => {
    const mark = new Path2D(path)
    p.fillStyle = color
    p.fill(mark)
    if (rim) {
      p.strokeStyle = rim
      p.lineWidth = weight
      p.stroke(mark)
    }
  }
  const grad = (...colors: string[]) => {
    const g = p.createLinearGradient(16, 154, 153, 24)
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
    return g
  }
  const ivory = '#fffce3',
    dark = '#163c38',
    gold = '#ffd482'
  p.lineJoin = 'round'
  tile(0) // 丹顶鹤 · pale silk above ink-black primary feathers
  ink(
    'M2 89 Q49 44 91 63 Q135 60 187 16 L164 56 L180 48 L149 82 L163 75 L124 110 L138 105 L86 134 L98 134 L56 146 L2 121Z',
    dark,
    '#bc954f'
  )
  ink(
    'M2 85 Q53 44 94 60 Q139 54 185 16 Q144 77 94 86 L126 88 Q89 103 65 100 L87 109 L46 116 L55 123 L2 120Z',
    grad('#bbd8ca', ivory, '#fff9e0'),
    '#ab9856'
  )
  ink('M4 92 Q52 55 96 68 Q121 64 154 48 Q115 74 84 73 Q54 67 4 92', '#c89b57')
  tile(4)
  ink('M87 105 L84 184 L91 175 L97 126 L102 174 L108 185 L103 100Z', dark)
  ink('M94 49 L96 4 L99 45Z', '#623e26')
  ink('M94 31 C76 54 104 62 79 90 Q64 120 96 151 Q128 116 112 88 C89 75 111 45 99 31Z', ivory, dark, 3)
  ink('M89 33 Q96 21 103 33 Q98 47 89 33Z', '#ba3525')
  ink('M82 117 L96 136 L111 115 L96 157Z', dark)
  tile(1) // 朱雀 · nested hot and cold edges
  ink(
    'M3 94 C62 35 109 87 184 8 Q177 49 136 72 L177 56 Q158 89 119 97 L142 95 Q129 118 74 128 L106 138 Q85 148 45 143 L55 169 Q23 145 3 121Z',
    grad('#a32916', '#f87d20', gold),
    '#ffcb62',
    3
  )
  ink(
    'M2 97 C58 51 97 105 166 34 Q137 80 94 87 L123 90 Q81 112 64 103 L96 119 L42 116 L53 136 L2 116Z',
    grad('#ff7c14', gold, ivory)
  )
  ink('M2 98 Q32 79 72 90 L50 94 L73 105 L36 103 L44 115 L2 114Z', ivory)
  tile(5)
  ink(
    'M97 4 Q98 30 118 48 L103 43 C88 74 150 106 101 134 Q116 156 87 187 Q94 157 80 143 C108 119 46 113 82 81 Q96 67 78 51 L87 51Z',
    '#ff7627',
    gold,
    3
  )
  ink('M96 29 C101 69 69 97 109 117 L93 158 C97 126 67 120 86 85Z', ivory)
  tile(2) // 月蛾 · gold piping and translucent eyespots
  ink(
    'M3 103 Q37 28 164 18 Q189 64 142 92 L155 98 Q153 130 105 128 Q119 159 88 182 Q104 147 61 141 Q25 148 3 103Z',
    grad('#215c89', '#58b4ce', '#edffff'),
    gold,
    3
  )
  ink('M5 104 Q70 43 153 28 Q91 52 38 94 Q71 69 149 60 Q71 89 31 102 Q74 95 116 108 Q59 104 5 114Z', ivory)
  ink('M53 118 Q77 100 90 120 Q81 141 53 118Z', '#154766', gold)
  ink('M63 118 Q76 109 81 119 Q71 125 63 118Z', ivory)
  tile(6)
  ink('M96 67 Q79 23 51 24 Q70 18 96 61 Q125 16 143 24 Q118 23 96 67', gold)
  ink('M96 56 Q116 75 96 155 Q74 74 96 56', ivory, gold, 3)
  tile(3)
  const wash = p.createLinearGradient(0, 5, 0, 187)
  for (const [s, a] of [
    [0, 0],
    [0.23, 0.14],
    [0.45, 0.55],
    [0.5, 1],
    [0.55, 0.55],
    [0.77, 0.14],
    [1, 0],
  ])
    wash.addColorStop(s, 'rgba(255,255,255,' + a + ')')
  p.fillStyle = wash
  p.fillRect(0, 0, 192, 192)
  tile(7)
  const glow = p.createRadialGradient(96, 96, 0, 96, 96, 91)
  for (const [s, a] of [
    [0, 1],
    [0.08, 0.96],
    [0.23, 0.48],
    [0.5, 0.17],
    [1, 0],
  ])
    glow.addColorStop(s, 'rgba(255,255,255,' + a + ')')
  p.fillStyle = glow
  p.fillRect(0, 0, 192, 192)
  return mapOf(p, 1)
}

const skies = {
  dawn: { wing: 0, edge: new T.Color('#997438'), light: new T.Color('#fff7cd'), air: new T.Color('#88b298') },
  dusk: { wing: 1, edge: new T.Color('#ff692d'), light: new T.Color('#ffe99d'), air: new T.Color('#ff8827') },
  moon: { wing: 2, edge: new T.Color('#74e3ff'), light: new T.Color('#fff4bf'), air: new T.Color('#6aafff') },
}
const white = new T.Color('white')
const budget = 384
const stream = (size: number) =>
  new T.BufferAttribute(new Float32Array(budget * 4 * size), size).setUsage(T.DynamicDrawUsage)

/**
 * One small, transparent batch for the whole table. The stage's clock, depth
 * buffer and camera are the only inputs. No separate RAF, capture, post pass,
 * shadow or light; a resting portrait board never needs to draw this mesh.
 */
export class KineticWeather {
  private geom = new T.BufferGeometry()
  private xyz = stream(3)
  private uv = stream(2)
  private rgba = stream(4)
  private sheet = miniature()
  private mat = new T.MeshBasicMaterial({
    map: this.sheet,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    toneMapped: false,
  })
  private mesh = new T.Mesh(this.geom, this.mat)
  private count = 0
  private key?: SceneKey
  private started = -Infinity
  private right = new T.Vector3()
  private up = new T.Vector3()
  private normal = new T.Vector3()
  private axis = new T.Vector3()
  private spine = new T.Vector3()
  private hinge = new T.Vector3()

  constructor(scene: T.Scene) {
    const indices = []
    for (let i = 0; i < budget * 4; i += 4) indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
    this.geom.setIndex(indices)
    this.geom.setAttribute('position', this.xyz)
    this.geom.setAttribute('uv', this.uv)
    this.geom.setAttribute('color', this.rgba)
    this.geom.setDrawRange(0, 0)
    this.mesh.name = 'kinetic-weather'
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    this.mesh.renderOrder = 4
    scene.add(this.mesh)
  }
  change(key: SceneKey, clock: number) {
    if (key === this.key) return
    if (this.key) this.started = clock
    this.key = key
  }
  private vertex(x: number, y: number, z: number, tile: number, u: number, v: number, c: T.Color, a: number) {
    const i = this.count++
    this.xyz.setXYZ(i, x, y, z)
    this.uv.setXY(i, ((tile % 4) + 0.022 + 0.956 * u) * 0.25, 1 - ((tile >> 2) + 0.022 + 0.956 * v) * 0.5)
    this.rgba.setXYZW(i, c.r, c.g, c.b, a)
  }
  private stamp(
    tile: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    c: T.Color,
    a: number,
    across = this.right,
    up = this.up,
    from = 0,
    to = 1
  ) {
    const l = w * (from - 0.5),
      r = w * (to - 0.5)
    const dx = up.x * h * 0.5,
      dy = up.y * h * 0.5,
      dz = up.z * h * 0.5
    this.vertex(x + across.x * l + dx, y + across.y * l + dy, z + across.z * l + dz, tile, from, 0, c, a)
    this.vertex(x + across.x * r + dx, y + across.y * r + dy, z + across.z * r + dz, tile, to, 0, c, a)
    this.vertex(x + across.x * r - dx, y + across.y * r - dy, z + across.z * r - dz, tile, to, 1, c, a)
    this.vertex(x + across.x * l - dx, y + across.y * l - dy, z + across.z * l - dz, tile, from, 1, c, a)
  }
  private spirit(
    tile: number,
    x: number,
    y: number,
    z: number,
    span: number,
    bank: number,
    beat: number,
    a: number
  ) {
    const across = this.axis.copy(this.right).multiplyScalar(cos(bank)).addScaledVector(this.up, -sin(bank))
    const up = this.spine.copy(this.up).multiplyScalar(cos(bank)).addScaledVector(this.right, sin(bank))
    const w = span * 0.5,
      h = span * (tile === 2 ? 0.78 : 0.61)
    for (let s = -1; s <= 1; s += 2) {
      let px = x,
        py = y,
        pz = z
      for (let j = 0; j < 2; j++) {
        const flap = (tile === 2 ? 0.59 : 0.17) + (tile === 2 ? 0.6 : 0.47) * sin(beat - j * 0.48) - 0.16 * j
        const axis = this.hinge
          .copy(across)
          .multiplyScalar(cos(flap) * s)
          .addScaledVector(this.normal, sin(flap))
        const offset = w * (0.5 - j * 0.5)
        this.stamp(
          tile,
          px + axis.x * offset,
          py + axis.y * offset,
          pz + axis.z * offset,
          w,
          h,
          white,
          a,
          axis,
          up,
          j * 0.5,
          j * 0.5 + 0.5
        )
        px += axis.x * w * 0.5
        py += axis.y * w * 0.5
        pz += axis.z * w * 0.5
      }
    }
    this.stamp(tile + 4, x, y, z, h, h, white, a, across, up)
  }

  // Cross sections of one tapering brush stroke. Each pair is joined to
  // its predecessor, so the wash can turn without seams or additive knots.
  private last = new T.Vector3()
  private width = new T.Vector3()
  private alpha = 0
  private brush(
    first: boolean,
    x: number,
    y: number,
    z: number,
    n: T.Vector3,
    w: number,
    c: T.Color,
    a: number
  ) {
    if (!first) {
      const p = this.last,
        d = this.width
      this.vertex(p.x + d.x, p.y + d.y, p.z + d.z, 3, 0.25, 0, c, this.alpha)
      this.vertex(x + n.x * w, y + n.y * w, z + n.z * w, 3, 0.75, 0, c, a)
      this.vertex(x - n.x * w, y - n.y * w, z - n.z * w, 3, 0.75, 1, c, a)
      this.vertex(p.x - d.x, p.y - d.y, p.z - d.z, 3, 0.25, 1, c, this.alpha)
    }
    this.last.set(x, y, z)
    this.width.copy(n).multiplyScalar(w)
    this.alpha = a
  }
  private flight(s: typeof skies.dawn, t: number, g: number, a: number, immersive: boolean, low: boolean) {
    const fire = s.wing === 1,
      lunar = s.wing === 2
    const speed = lunar ? 1.36 : fire ? 0.9 : 0.72
    const phase = t * speed
    const size = (lunar ? 0.88 : 1.42) * (1 + g * 0.21) * (immersive ? 1.08 : 1)
    // Keep both wings below the upper player's plaque. A straight-down view
    // needs extra depth instead of extra lift to separate them from the props.
    const x = -6.48 + 0.56 * sin(phase) + 0.14 * sin(2.6 * phase)
    const y = (fire ? 2.06 : lunar ? 1.36 : 1.13) + 0.17 * cos(phase * 1.7) + 0.23 * g
    const z =
      (fire ? -0.92 : -1.36) +
      0.32 * cos(phase) +
      0.11 * sin(phase * 1.3) -
      Math.max(0, 0.47 - this.up.y) * (fire ? 1.98 : 1.07)
    const bank = 0.47 * cos(phase) + 0.28 * sin(phase * 1.9)
    const lift = fire ? 0.93 : lunar ? 0.45 : 0.24
    const origin = fire ? 0.1 : lunar ? 0 : -0.17
    // Cup steam, spiralling brazier heat, or the filament of a river lamp.
    const cuts = low ? 14 : 30
    for (let j = 0; j < (low ? 2 : 4); j++) {
      const turns = fire ? 1.2 : lunar ? 0.9 : 0.74
      const trail = j === 3
      for (let i = 0; i <= cuts; i++) {
        const u = i / cuts,
          v = 1 - u,
          pressure = sin(PI * u)
        const spiral = TAU * (u * turns + j * 0.21) - phase * (fire ? 2.3 : 1.22)
        const r = (0.19 + g * 0.21) * pressure
        const px = -6.53 * v + x * u + (r + 0.028) * sin(spiral)
        const py = lift * v + y * u + (r + 0.038) * cos(spiral)
        const pz = origin * v + z * u + r * 0.81 * cos(spiral + 0.37)
        this.brush(
          !i,
          px,
          py,
          pz,
          this.right,
          (0.28 + pressure * 0.72) * (trail ? 0.38 : j === 1 ? 0.077 : 0.046),
          trail ? s.air : j === 1 ? s.edge : s.light,
          a * pressure * (trail ? 0.34 : 0.79)
        )
      }
    }
    if (!low) {
      const dots = fire ? 19 : 11
      for (let i = 0; i < dots; i++) {
        const u = (i * 0.618 + t * (fire ? 0.41 : 0.184)) % 1
        const angle = TAU * u + i * 2.73 + t * 0.44
        const h = (0.15 + 0.13 * sin(i * 9.1)) * (1 + g * 0.67)
        const spread = 0.18 + u * (fire ? 0.86 : 0.63)
        const px = -6.53 * (1 - u) + u * x + spread * sin(angle)
        const py = lift + u * (y - lift + 0.29) + 0.22 * cos(angle)
        const pz = origin + u * (z - origin - 0.18) + spread * cos(angle)
        this.stamp(7, px, py, pz, h, fire ? h * 1.85 : h, i % 2 ? s.light : s.edge, a * sin(PI * u))
      }
    }
    const beat = t * (lunar ? 8.4 : fire ? 5.7 : 3.25)
    this.stamp(7, x, y, z, size * 1.48, size * 1.48, s.air, a * (fire ? 0.86 : 0.59))
    this.spirit(s.wing, x, y, z, size, bank, beat, a * (0.88 + g * 0.12))
    if (lunar && !low) {
      this.spirit(
        2,
        x - 0.72 + 0.27 * sin(phase),
        y - 0.25,
        z + 0.4 * cos(phase * 2),
        size * 0.62,
        -bank - 0.36,
        beat * 1.35,
        a * 0.83
      )
    }
  }
  // A scene change sends two gilded currents past the *outside* of the
  // board, including when a phone has no room for the flanking props.
  private swell(s: typeof skies.dawn, u: number, g: number, low: boolean) {
    const steps = low ? 12 : 28
    const head = u * u * (3 - 2 * u)
    for (let sign = -1; sign <= 1; sign += 2) {
      for (let j = 0; j < (low ? 1 : 3); j++) {
        for (let i = 0; i <= steps; i++) {
          const f = i / steps
          // All three tips meet at one spark before the individual threads
          // fan out. This avoids a hard, square end to the broad wash.
          const fork = T.MathUtils.smoothstep(f, 0, 0.24)
          const phase = f * TAU + u * TAU + j * 0.74 * fork
          const x = sign * (-5.24 + head * 11.5 - f * 4.6)
          const y = 0.05 + 0.13 * sin(phase) + 0.21 * g
          const z = sign * (5.68 + 0.22 * cos(phase) + j * 0.07 * fork)
          const opacity = T.MathUtils.smoothstep(5.7 - Math.abs(x), 0, 1) * g
          if (!i && j === 0) this.stamp(7, x, y, z, 0.71, 0.71, s.light, opacity)
          this.brush(
            !i,
            x,
            y,
            z,
            this.up,
            (j === 1 ? 0.39 : 0.105) * (1 - f * 0.92) * (0.1 + 0.9 * fork),
            j === 1 ? s.air : j === 2 ? s.edge : s.light,
            opacity * (1 - f) * (j === 1 ? 0.6 : 1)
          )
        }
      }
    }
  }

  draw(
    clock: number,
    camera: T.PerspectiveCamera,
    flip: boolean,
    scenery: boolean,
    power: boolean,
    immersive: boolean,
    reduced = false
  ) {
    const elapsed = (clock - this.started) / 1180
    const gust = elapsed >= 0 && elapsed < 1 ? sin(PI * elapsed) ** 2 : 0
    this.mesh.visible = false
    if (!this.key || reduced || (!scenery && !gust)) return
    this.count = 0
    this.mesh.rotation.y = flip ? PI : 0
    for (const [i, axis] of [this.right, this.up, this.normal].entries()) {
      axis.setFromMatrixColumn(camera.matrixWorld, i)
      if (flip) {
        axis.x *= -1
        axis.z *= -1
      }
    }
    const color = skies[this.key]
    const time = clock * 0.001
    // Fade the ornament before a free-orbit camera could project it across
    // the central playing area. The actual prop remains anchored to the table.
    const weight = scenery ? T.MathUtils.smoothstep(this.right.x, 0.81, 0.957) : 0
    if (weight > 0) this.flight(color, time, gust, weight, immersive, power)
    if (gust && (scenery || !power)) this.swell(color, elapsed, gust, power)
    if (!this.count) return
    for (const attr of [this.xyz, this.uv, this.rgba]) {
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, this.count * attr.itemSize)
      attr.needsUpdate = true
    }
    this.geom.setDrawRange(0, this.count * 1.5)
    this.mesh.visible = true
  }
  dispose() {
    this.mesh.removeFromParent()
    this.geom.dispose()
    this.mat.dispose()
    this.sheet.dispose()
  }
}
