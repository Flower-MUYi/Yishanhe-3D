import * as T from 'three'
import { attackers, C, col, down, face, general, moves, N, R, row, type Move } from '../game/rules'
import type { Frame } from '../game/match'
import { TAU, type SceneKey } from './art'
import { BoardInk } from './boardKineticsInk'

export type Markup = {
  selected: number
  hint?: Move
  safe: number[]
  danger: number[]
  showMoves: boolean
}

const { sin, cos, PI } = Math
const sat = (t: number) => Math.max(0, Math.min(1, t))
const flow = (t: number) => 1 - (1 - sat(t)) ** 3
// Dip behind intervening stones (in particular, the cannon screen) while
// keeping both ends above the lip of a piece, even in a one-step capture.
const laneHeight = (p: number, d: number) => 0.148 + 0.187 * sat((0.81 - Math.min(p, d - p)) / 0.39)
const X = (i: number) => col(i) - 4
const Z = (i: number) => row(i) - 4.5
function route(a: number, b: number) {
  const x = X(a),
    z = Z(a),
    dx = X(b) - x,
    dz = Z(b) - z
  const d = Math.hypot(dx, dz) || 1
  return { x, z, d, c: dx / d, s: dz / d, yaw: Math.atan2(dz, dx) }
}
type Route = ReturnType<typeof route>

const dye = (hex: string) => new T.Color(hex)
const ink = dye('#122e32'),
  jade = dye('#078269'),
  red = dye('#cc3522'),
  rust = dye('#972e11')
const gold = dye('#ffc246'),
  ivory = dye('#fff1b0'),
  ember = dye('#ff6d22'),
  mint = dye('#91ffdb')
const palettes = {
  dawn: { river: dye('#0b6e63'), crest: dye('#9df3ca'), leaf: dye('#ef982c') },
  dusk: { river: dye('#504245'), crest: dye('#ffcf78'), leaf: dye('#fc5922') },
  moon: { river: dye('#21507d'), crest: dye('#a0f2ff'), leaf: dye('#eca550') },
}
type Flight = {
  route: Route
  height: number
  k: number
  bow: number
  kind: number
  flip: boolean
  capture: boolean
  warm: boolean
}

export class BoardKinetics {
  power = false
  reduced = false
  private brush: BoardInk
  private palette = palettes.dawn
  private hover = -1
  private data?: Frame
  private marks?: Markup
  private targets: Move[] = []
  private selectAt = 0
  private hintAt = 0
  private flight?: Flight
  private burst?: { start: number; at: number; flight: Flight; king: number; lines: Route[] }
  private previous = new WeakMap<Frame, Frame>()
  private reverse?: { start: number; lines: Route[] }
  private switchAt?: number
  private dirty = true
  constructor(root: T.Group) {
    root.name = 'board-kinetics'
    this.brush = new BoardInk(root)
  }
  get active() {
    return !!(this.flight || this.burst || this.reverse || this.switchAt !== undefined)
  }
  quality(power: boolean, reduced: boolean) {
    this.power = power
    this.reduced = reduced
    if (reduced) this.cancel()
    this.dirty = true
  }
  change(key: SceneKey, now: number, changed: boolean) {
    this.palette = palettes[key]
    if (changed && !this.reduced) this.switchAt = now
    this.dirty = true
  }
  point(i: number) {
    if (this.hover === i) return false
    this.dirty = true
    this.hover = i
    return true
  }
  // Link only frames actually animated in this session. Identical FENs from
  // puzzles, restores and gallery previews must never be mistaken for undo.
  arrived(from: Frame, to: Frame) {
    this.previous.set(to, from)
  }
  show(frame: Frame, now: number) {
    const last = this.data
    if (!this.reduced && last?.last && last !== frame) {
      const parent = this.previous.get(last)
      if (parent && (parent === frame || this.previous.get(parent) === frame)) {
        const lines = [route(last.last.to, last.last.from)]
        if (parent !== frame && parent.last) lines.push(route(parent.last.to, parent.last.from))
        this.reverse = { start: now, lines }
      }
    }
    this.data = frame
    this.point(-1)
    this.dirty = true
  }
  mark(m: Markup, now: number) {
    const h = this.marks?.hint
    if (m.selected !== this.marks?.selected) this.selectAt = now
    if (m.hint && (m.hint.from !== h?.from || m.hint.to !== h?.to)) this.hintAt = now
    this.marks = m
    this.targets = m.selected >= 0 && m.showMoves && this.data ? moves(this.data.pos, m.selected) : []
    this.dirty = true
  }
  // Move appearance uses the visible role, never the identity under a Jieqi cover.
  launch(from: Frame, to: Frame, height: number) {
    this.reverse = this.burst = this.flight = undefined
    if (this.reduced || !to.last) return
    const piece = from.pos.board[to.last.from],
      kind = face(piece)
    const path = route(to.last.from, to.last.to)
    const bow =
      kind === N ? (Math.abs(path.c) > Math.abs(path.s) ? -1 : 1) * Math.sign(path.c * path.s) * 0.23 : 0
    this.flight = {
      route: path,
      k: 0,
      height,
      bow,
      kind,
      flip: down(piece),
      capture: !!to.captured,
      warm: from.pos.turn === 'r',
    }
  }
  track(k: number, p: T.Vector3) {
    if (!this.flight) return
    const f = this.flight
    f.k = k
    const offset = f.bow * 4 * k * (1 - k)
    p.x -= f.route.s * offset
    p.z += f.route.c * offset
  }
  land(to: Frame, now: number) {
    if (!this.flight || !to.last) return
    // A discovered check can come from a stationary piece, or two at once.
    const king = to.check ? general(to.pos.board, to.pos.turn) : -1
    const lines = king < 0 ? [] : attackers(to.pos, to.pos.turn).map((i) => route(i, king))
    this.burst = { start: now, at: to.last.to, flight: this.flight, king, lines }
    this.flight = undefined
  }
  cancel() {
    this.burst = this.flight = this.reverse = this.switchAt = undefined
    this.point(-1)
    this.brush.clear()
    this.brush.publish()
    this.dirty = true
  }
  dispose() {
    this.brush.dispose()
  }

  private corners(i: number, tint: T.Color) {
    const b = this.brush,
      x = X(i),
      z = Z(i)
    for (const dx of [-1, 1])
      for (const dz of [-1, 1]) {
        const a = x + dx * 0.456,
          c = z + dz * 0.456
        b.stroke(2, (t) => {
          const u = Math.max(0, 1 - t * 2),
            v = Math.max(0, t * 2 - 1)
          const w = 0.036 - 0.025 * (u + v)
          b.knot(a - dx * u * 0.22, 0.074, c - dz * v * 0.22, dx * w * (1 - u), 0, dz * w * (1 - v), tint, 0.97)
        })
        b.diamond(a, 0.078, c, PI / 4, 0.031, 0.021, ivory, 0.92)
      }
  }
  private guide(now: number) {
    if (!this.marks || !this.data) return
    const { selected, safe, danger, hint } = this.marks
    const { pos, last, check } = this.data
    const b = this.brush
    if (last) {
      b.arc(X(last.from), Z(last.from), 0.197, 0, TAU, 0.021, rust, 0.94)
      this.corners(last.to, rust)
    }
    for (const i of safe) this.corners(i, jade)
    for (const i of danger) this.corners(i, red)
    if (check) {
      const i = general(pos.board, pos.turn)
      if (i >= 0) {
        const x = X(i),
          z = Z(i)
        b.arc(x, z, 0.472, 0, TAU, 0.043, red, 0.98)
        for (let n = 0; n < 4; ++n) {
          const a = (n * PI) / 2 + PI / 4
          b.diamond(x + 0.53 * cos(a), 0.135, z + 0.53 * sin(a), a, 0.12, 0.058, rust, 1)
          b.diamond(x + 0.512 * cos(a), 0.14, z + 0.512 * sin(a), a, 0.063, 0.029, gold, 1)
        }
      }
    }
    if (this.hover >= 0 && this.hover !== selected && !this.active) {
      const x = X(this.hover),
        z = Z(this.hover),
        r = pos.board[this.hover] ? 0.51 : 0.235
      for (let j = 0; j < 4; j++) {
        const a = (j * PI) / 2 + 0.18
        b.arc(x, z, r, a, 1.2, 0.036, ink, 0.74)
        b.arc(x, z, r + 0.012, a, 1.2, 0.016, ivory, 0.96)
      }
    }
    if (selected >= 0) {
      const age = this.reduced ? 1000 : now - this.selectAt
      const x = X(selected),
        z = Z(selected),
        settle = flow(age / 345)
      const spin = this.reduced ? 0 : 1.44 * settle + (this.power ? 0 : age * 0.00046)
      const r = 0.505 + 0.125 * (1 - settle)
      b.arc(x, z, 0.486, 0, TAU, 0.057, ink, 0.94)
      b.arc(x, z, 0.487, 0, TAU, 0.033, gold, 1)
      for (let n = 0; n < 4; n++) {
        const a = spin + (n * PI) / 2
        b.arc(x, z, r, a, 1.32, 0.054, this.palette.river, 1, 0.19, 0.064)
        b.arc(x, z, r + 0.02, a, 1.36, 0.024, ivory, 1, 0.205, 0.066)
        b.diamond(x + r * cos(a), 0.155, z + r * sin(a), a, 0.117, 0.057, ink, 1)
        b.diamond(x + r * cos(a), 0.16, z + r * sin(a), a, 0.087, 0.039, gold, 1)
      }
      for (const { to } of this.targets) {
        const a = X(to),
          c = Z(to)
        if (pos.board[to]) {
          b.arc(a, c, 0.469, 0, TAU, 0.037, red, 1)
          for (let j = 0; j < 4; j++) b.arc(a, c, 0.487, (j * PI) / 2 + 0.41, 0.72, 0.024, ivory, 1)
        } else {
          b.arc(a, c, 0.126, 0, TAU, 0.019, ink, 0.96)
          b.arc(a, c, 0.056, 0, TAU, 0.057, jade, 0.99)
          b.diamond(a, 0.076, c, PI / 2, 0.067, 0.034, mint, 0.97)
        }
      }
    }
    if (hint) this.hint(hint, this.reduced ? 1000 : now - this.hintAt)
  }
  private hint(m: Move, age: number) {
    const b = this.brush,
      r = route(m.from, m.to)
    const { x, z, c, s, d } = r
    const tx = X(m.to),
      tz = Z(m.to)
    b.arc(x, z, 0.481, 0, TAU, 0.043, jade, 1)
    b.arc(tx, tz, 0.472, 0, TAU, 0.045, ember, 1)
    const start = 0.32,
      stop = d - (this.data!.pos.board[m.to] ? 0.35 : 0.06)
    const head = Math.min(0.33, (stop - start) * 0.47)
    // An enamel arrow inlaid with a travelling gold nib. The arrowhead is
    // above the rim even on a one-step capture; there is no line through a glyph.
    for (let layer = 0; layer < 2; layer++) {
      const shade = layer ? jade : ink
      b.stroke(Math.max(14, Math.ceil(d * 6)), (t) => {
        const p = start + t * (stop - head * 0.81 - start)
        const y = laneHeight(p, d) + 0.01 * layer
        const width = (layer ? 0.053 : 0.078) * (0.88 + 0.15 * sin(t * PI))
        b.knot(x + c * p, y, z + s * p, -s * width, 0, c * width, shade, 0.88)
      })
      b.stroke(1, (t) => {
        const p = stop - (1 - t) * head - 0.035 * layer
        const y = laneHeight(p, d) + 0.01 * layer
        const width = (1 - t) * (layer ? 0.123 : 0.173)
        b.knot(x + c * p, y, z + s * p, -s * width, 0, c * width, layer ? mint : ink, 1)
      })
    }
    const t = sat(age / 735)
    const p = start + (stop - start - head * 0.6) * t
    b.diamond(
      x + c * p,
      laneHeight(p, d) + 0.021,
      z + s * p,
      r.yaw,
      Math.min(head * 0.59, 0.149),
      0.044,
      gold,
      1
    )
    if (t < 1) b.arc(tx, tz, 0.706 - t * 0.217, t * 2, TAU * 0.84, 0.058, ivory, 1 - t, 0.135)
  }

  private flightTrail(f: Flight) {
    const { x, z, c, s, d, yaw } = f.route
    const b = this.brush,
      k = f.k,
      leap = f.kind === N
    const cannon = f.kind === C
    const body = f.warm ? (f.capture ? rust : this.palette.river) : ink
    const trim = f.warm ? gold : this.palette.crest
    const visible = sat(k * 9) * sat((1 - k) * 6)
    const reach = Math.min(0.98, 3.7 / d)
    const lead = k * d,
      tail = Math.max(0, lead - reach * d)
    const baseWidth = f.capture ? 0.24 : f.kind === R ? 0.16 : 0.127
    if (visible <= 0) return
    const steps = this.power ? 14 : 30
    for (let j = 0; j < (this.power ? 3 : 6); j++) {
      const side = j % 2 ? 1 : -1
      const pigment = j === 0 ? body : j > 3 ? ivory : j === 1 ? trim : j === 2 ? this.palette.crest : ink
      b.stroke(steps, (t) => {
        const distance = tail + (lead - tail) * t,
          phase = distance / d
        const u = 4 * phase * (1 - phase)
        const swell = sin(PI * t) ** 0.62
        const roll = cannon ? phase * 2.53 * TAU - k * 4 : (leap ? 5 : 1.5) * phase + j * 0.76
        const spread = (j === 0 ? 0 : j < 4 ? 0.14 : 0.255) * swell * side
        const offset = f.bow * u + spread * (0.64 + 0.54 * cos(roll))
        const y = 0.105 + f.height * u + spread * 0.54 * sin(roll)
        const w = (j === 0 ? baseWidth : j > 3 ? 0.017 : 0.034) * swell * (0.51 + 0.67 * t)
        b.knot(
          x + c * distance - s * offset,
          y,
          z + s * distance + c * offset,
          -s * w,
          w * 0.57 * sin(roll),
          c * w,
          pigment,
          visible * (j ? 1 : 0.83),
          j ? 0.88 : 0.28
        )
      })
    }
    // Underside of the arc casts a short, dry-brush wash on the wood.
    b.stroke(steps, (t) => {
      const p = tail + (lead - tail) * t
      const w = 0.063 * sin(t * PI)
      b.knot(x + c * p, 0.05, z + s * p, -s * w, 0, c * w, body, visible * 0.4)
    })
    const arc = 4 * k * (1 - k)
    if (f.flip || cannon) {
      const a = x + c * lead - s * f.bow * arc,
        h = z + s * lead + c * f.bow * arc
      for (let j = 0; j < 2; j++) {
        b.arc(
          a,
          h,
          0.46,
          yaw + TAU * k + j * PI,
          2.83,
          0.045,
          j ? ivory : trim,
          visible,
          0.17,
          0.13,
          0.11 + f.height * arc
        )
      }
    }
    const n = this.power ? 3 : 11
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n,
        p = tail + (lead - tail) * t
      const u = 4 * (p / d) * (1 - p / d),
        a = j * 2.4 + k * 5
      const offset = f.bow * u + sin(a) * (0.38 - 0.16 * t)
      b.flake(
        x + c * p - s * offset,
        0.19 + f.height * u + cos(a) * 0.12,
        z + s * p + c * offset,
        yaw,
        a * 0.28,
        0.024 * t * visible,
        (0.05 + 0.077 * t) * visible,
        j % 3 ? trim : ivory
      )
    }
  }
  private impact(event: NonNullable<BoardKinetics['burst']>, age: number) {
    const { flight: f, at, lines, king } = event
    const {
      capture,
      route: { yaw, c, s },
    } = f
    const x = X(at),
      z = Z(at),
      b = this.brush
    const duration = capture ? 720 : 455
    if (age < duration) {
      const t = sat(age / duration),
        wave = flow(t)
      const start = 0.406 + wave * (capture ? 0.85 : 0.38)
      const tide = f.warm ? this.palette.leaf : this.palette.crest
      const body = capture ? (f.warm ? rust : ink) : this.palette.river
      const alpha = 1 - t * t
      // A short pool of reflected light, anchored to the board. Its outer
      // edge fades before the next rank instead of a full-screen flash.
      const pool = (capture ? 0.38 : 0.16) * wave
      b.stroke(48, (u) => {
        const a = u * TAU,
          dx = cos(a),
          dz = sin(a)
        b.knot(
          x + dx * (0.41 + pool),
          0.048,
          z + dz * (0.41 + pool),
          dx * pool,
          0,
          dz * pool,
          tide,
          alpha * 0.69,
          0
        )
      })
      b.arc(x, z, start, yaw, TAU, (capture ? 0.055 : 0.036) * (1 - t), body, 0.74 * alpha)
      b.arc(x, z, start - 0.048, yaw, TAU, 0.024, ivory, alpha)
      // Torn, banked crests peel away in the direction of travel. A capture
      // opens higher than the stone and fractures into fired glaze and gold.
      const count = capture ? 5 : 3
      for (let j = 0; j < count; j++) {
        const a = yaw + (j / count) * TAU + wave * (capture ? 1.62 : 0.84)
        const r = 0.412 + wave * (capture ? 0.33 : 0.16)
        const reach = (capture ? 0.715 : 0.28) * wave
        const raise = (capture ? 0.94 : 0.252) * sin(PI * t) ** 0.66
        const sweep = (TAU / count) * 0.948
        b.arc(x, z, r, a, sweep, capture ? 0.17 : 0.08, body, 0.92 * alpha, raise, reach)
        b.arc(x, z, r + 0.019, a, sweep, capture ? 0.084 : 0.041, tide, alpha, raise + 0.066, reach)
        if (!this.power) b.arc(x, z, r + 0.042, a, sweep, 0.026, ivory, alpha, raise + 0.115, reach)
      }
      const flakes = capture ? (this.power ? 11 : 34) : this.power ? 4 : 12
      for (let i = 0; i < flakes; i++) {
        const a = yaw + i * 2.39996,
          seed = 0.5 + 0.5 * sin(i * 83.42 + at)
        const u = sat(t * (1.36 - 0.37 * seed))
        const drift = capture ? 0.337 * wave : 0.073 * wave
        const radius = 0.35 + (capture ? 1.55 : 0.65) * (0.34 + 0.66 * seed) * flow(u)
        const height = (capture ? 1.09 : 0.357) * u * (1 - u) * (1.2 + 2.8 * seed)
        const scale = (1 - u ** 2) * (capture ? 1.06 : 0.55)
        const tint = i % 4 === 1 ? body : i % 4 === 2 ? ivory : tide
        const px = x + cos(a) * radius + c * drift,
          pz = z + sin(a) * radius + s * drift
        b.flake(
          px,
          0.097 + height,
          pz,
          a,
          -1.4 + u * (3 + seed * 6),
          (0.023 + seed * 0.04) * scale,
          (0.071 + seed * 0.076) * scale,
          tint
        )
        if (!this.power && capture && i % 3 === 0) {
          b.diamond(px, 0.1 + height, pz, a, 0.288 * scale, 0.023 * scale, ivory, alpha)
          if (i % 9 === 0) {
            const glint = Math.max(0, sin(t * TAU + i * 0.65)) * scale
            b.diamond(px, 0.109 + height, pz, a + PI / 2, 0.158 * glint, 0.025 * glint, ivory, alpha)
          }
        }
      }
    }
    if (king >= 0) this.alarm(king, lines, sat(age / 920))
    return age >= (king < 0 ? duration : 920)
  }
  private alarm(king: number, lines: Route[], t: number) {
    const x = X(king),
      z = Z(king),
      b = this.brush
    const strike = sat(t / 0.328)
    for (const line of lines) {
      this.thread(line, strike, sat((t - 0.23) / 0.4), red, gold)
    }
    const u = sat((t - 0.161) / 0.839),
      v = flow(u)
    if (!u) return
    const alpha = sin(PI * u) ** 0.66
    // Four folded palace pennants close in; their tips stop outside the glyph.
    // The torn gold edge lags behind the vermilion fold.
    const edge = 0.51 + 0.175 * (1 - v)
    b.arc(x, z, edge, 0, TAU, 0.092, red, 0.32 * alpha)
    b.arc(x, z, edge + 0.055, 0, TAU, 0.014, ivory, 0.84 * alpha)
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) * PI) / 2
      const r = 0.545 + (1 - v) * 0.573
      const l = 0.155 + 0.38 * (1 - v)
      b.diamond(x + (r + l) * cos(a), 0.23, z + (r + l) * sin(a), a, l, 0.092, rust, alpha)
      b.diamond(x + (r + l) * cos(a), 0.235, z + (r + l) * sin(a), a, l * 0.78, 0.042, gold, alpha)
      for (const side of [-1, 1]) {
        const spread = side * (0.32 + 0.18 * alpha)
        b.arc(x, z, r, a, spread, 0.106, red, alpha, 0.66 * alpha, 0.464, 0.09)
        b.arc(x, z, r + 0.052, a, spread, 0.036, ivory, alpha, 0.706 * alpha, 0.474, 0.096)
        if (!this.power) {
          b.arc(x, z, r + 0.064, a + side * 0.22, spread * 0.92, 0.06, rust, alpha, 0.368 * alpha, 0.195, 0.078)
          b.arc(x, z, r + 0.076, a + side * 0.22, spread, 0.025, gold, alpha, 0.407 * alpha, 0.216, 0.086)
        }
      }
    }
  }
  private thread(r: Route, head: number, tail: number, tint: T.Color, trim: T.Color) {
    if (tail >= head) return
    const b = this.brush
    for (let j = 0; j < 2; j++) {
      b.stroke(20, (t) => {
        const u = tail + t * (head - tail)
        const p = 0.362 + (r.d - 0.724) * u
        const y = laneHeight(p, r.d) + 0.012 * j
        const width = sin(t * PI) ** 0.646 * (j ? 0.032 : 0.086)
        b.knot(r.x + r.c * p, y, r.z + r.s * p, -r.s * width, 0, r.c * width, j ? trim : tint, 0.93)
      })
    }
  }
  private rewind(now: number) {
    if (!this.reverse) return
    const age = now - this.reverse.start
    const { lines } = this.reverse
    lines.forEach((r, i) => {
      const t = sat((age - i * 132) / 540)
      if (!t || t >= 1) return
      this.thread(r, flow(t * 1.7), flow((t - 0.28) * 1.55), ink, mint)
      const x = r.x + r.c * r.d,
        z = r.z + r.s * r.d
      const b = this.brush
      for (let j = 0; j < 2; j++) {
        b.arc(x, z, 0.478 + (1 - t) ** 2, r.yaw + PI * j - 3.3 * t, -3, 0.077, jade, sin(PI * t), 0.2, 0.197)
        b.arc(x, z, 0.505 + (1 - t) ** 2, r.yaw + PI * j - 3.3 * t, -3, 0.028, ivory, sin(PI * t), 0.25, 0.197)
      }
    })
    if (age >= 540 + 132 * (lines.length - 1)) this.reverse = undefined
  }
  private wash(now: number) {
    if (this.switchAt === undefined) return
    const u = sat((now - this.switchAt) / 930)
    if (u === 1) {
      this.switchAt = undefined
      return
    }
    const b = this.brush
    const alpha = sin(u * PI) ** 0.8
    // Lift a pair of tidal fronts out of the river. Their height stays
    // below every stone, so this reads as a change in the lacquer itself.
    for (const dir of [-1, 1]) {
      for (let j = 0; j < (this.power ? 2 : 4); j++) {
        const tint = [this.palette.river, ivory, this.palette.crest, gold][j]
        b.stroke(62, (t) => {
          const x = (t - 0.5) * 9.1,
            bulge = sin(t * PI)
          const wake = 0.18 * sin(x * 1.71 + u * 6) + 0.052 * cos(x * 4.1 - u * 14)
          const z = dir * (5.15 * (u * u * (3 - 2 * u)) + wake + bulge * 0.24 - j * 0.076)
          const w = (j ? 0.033 : 0.181) * bulge
          b.knot(x, 0.049 + bulge * 0.03, z, 0, 0, dir * w, tint, alpha * (j ? 0.85 : 0.47), 0.14)
        })
      }
    }
  }
  draw(now: number) {
    const selected = (this.marks?.selected ?? -1) >= 0
    const guiding = !!this.marks?.hint && now - this.hintAt < 770
    const animated = !this.reduced && (guiding || (selected && (!this.power || now - this.selectAt < 390)))
    if (!this.dirty && !this.active && !animated) return
    // Publish one final settled pose after an animation ends.
    this.dirty = animated || this.active
    this.brush.clear()
    this.wash(now)
    this.guide(now)
    if (this.flight) this.flightTrail(this.flight)
    if (this.burst && this.impact(this.burst, now - this.burst.start)) this.burst = undefined
    this.rewind(now)
    this.brush.publish()
  }
}
