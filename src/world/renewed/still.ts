import { Group, Shape } from 'three'
import type { Passage } from './contract'
import { badge, disk, ease, group, paint, palette, PI, rail, rim, slab, turn } from './stillCraft'
import { foldingFan } from './stillFan'

/**
 * 对面笑 · 合仪
 * Two meridian rings share one engraved rule. The rook *replaces* the horse at f8.
 * The lit part of the rule stops there: the kings can never see through the rook.
 */
function meridian(root: Group): Passage {
  const p = palette(root)
  const enamel = paint('#1f4b52', 0.3, 0.28)
  const x = 0.48,
    z = -0.3
  const instrument = group(root, '合仪')
  rail(instrument, 0.62, 0.18, 4.3, p.ink, x, -0.125, 0.04)
  rail(instrument, 0.5, 0.088, 4.28, enamel, x, -0.037, 0.04)
  for (const s of [-1, 1]) {
    rail(instrument, 0.043, 0.06, 4.17, p.bronze, x + s * 0.252, -0.012, 0.04)
    rail(instrument, 2.87, 0.075, 0.042, p.gold, -0.787, -0.009, z + s * 0.263)
  }
  rail(instrument, 2.61, 0.164, 0.6, p.ink, -1.13, -0.13, z)
  rail(instrument, 2.6, 0.064, 0.47, enamel, -1.13, -0.024, z)
  for (let i = 0; i <= 12; i++) {
    const w = i % 3 === 0 ? 0.23 : 0.11
    rail(instrument, 0.019, 0.012, w, p.gold, x - 0.186 * i, 0.012, z + 0.21 - w / 2)
  }
  for (let i = 0; i < 12; i++) {
    const w = i % 4 === 0 ? 0.17 : 0.095
    rail(instrument, w, 0.014, 0.016, p.gold, x + 0.217 - w / 2, 0.012, z + 0.147 * (i + 1))
  }
  rail(instrument, 0.057, 0.02, 3.23, p.bronze, x, 0.012, 0.04)
  const thread = rail(instrument, 0.046, 0.016, 1, p.ivory, x, 0.03, 0)
  const seats = [-1.63, 1.72].map((bay, i) => {
    const side = i ? p.win : p.lose
    const g = group(instrument, i ? '近仪' : '远仪', x, 0, bay, i ? 'f0' : 'f9')
    rail(g, 1.57, 0.16, 0.59, p.ink, 0, -0.12, 0)
    rail(g, 1.51, 0.073, 0.53, p.bronze, 0, -0.019, 0)
    rail(g, 1.43, 0.088, 0.46, side, 0, 0.045, 0)
    for (const s of [-1, 1]) {
      const post = group(g, '耳轴', s * 0.678, 0.074, 0)
      turn(
        post,
        [
          [0.127, 0],
          [0.129, 0.065],
          [0.091, 0.105],
          [0.061, 0.584],
          [0.092, 0.64],
          [0.091, 0.706],
          [0.054, 0.754],
        ],
        p.bronze
      )
      disk(post, 0.079, 0.147, p.gold, 0, 0.67, 0).rotation.z = PI / 2
      disk(post, 0.047, 0.16, side, 0, 0.67, 0).rotation.z = PI / 2
    }
    const cage = group(g, '子午座', 0, 0.744, 0)
    rim(cage, 0.6, 0.046, p.bronze).rotation.x = 0
    rim(cage, 0.61, 0.011, p.gold, 0, 0, 0.044).rotation.x = 0
    const inner = group(cage, '刻盘')
    rim(inner, 0.49, 0.036, side).rotation.x = 0
    rim(inner, 0.452, 0.013, p.gold).rotation.x = 0
    for (let k = 0; k < 12; k++) {
      const a = (k * PI) / 6
      const notch = k % 3 === 0 ? 0.149 : 0.066
      const spoke = rail(
        inner,
        0.036,
        notch,
        0.043,
        k % 3 === 0 ? p.gold : p.bronze,
        0.51 * Math.sin(a),
        0.51 * Math.cos(a),
        0.024
      )
      spoke.rotation.z = -a
    }
    // The portrait is independent of the outer dial's angle. It always reads upright.
    const portrait = group(cage, '中轴')
    for (const s of [-1, 1]) rail(portrait, 0.2, 0.042, 0.037, p.bronze, 0.366 * s, 0, 0)
    badge(portrait, i ? p.chief : p.other, 0.374, side, p, 0, 0, -0.063).rotation.x = PI / 2
    return { cage, inner, portrait }
  })
  const farHorse = group(instrument, '占据侧路', -0.724, 0, -1.581, 'e9')
  disk(farHorse, 0.353, 0.23, p.ink, 0, -0.1, 0, 8)
  badge(farHorse, '马', 0.305, p.lose, p, 0, 0.016)
  const captured = group(instrument, '原占 f8 的马', x, 0.029, z)
  badge(captured, '马', 0.312, p.lose, p)
  const car = group(instrument, '横移入位', -1.75, 0.036, z, 'f8')
  rail(car, 0.805, 0.142, 0.75, p.bronze, 0, 0.064, 0)
  rail(car, 0.724, 0.104, 0.704, p.win, 0, 0.167, 0)
  badge(car, '车', 0.375, p.win, p, 0, 0.208)
  const locks = [-1, 1].map((s) => {
    const bolt = group(car, '卡榫', s * 0.38, 0.135, 0)
    rail(bolt, 0.087, 0.098, 0.278, p.gold, 0, 0, 0)
    return bolt
  })
  return {
    focus: [-0.17, 0.23, 0.04],
    girth: 5.62,
    rise: 0.86,
    roll: 0.35,
    color: '#e1b978',
    beats: [0.11, 0.285, 0.525, 0.76],
    score: [196, 293.66, 246.94, 392],
    seek(t) {
      const engage = ease(t, 0.045, 0.325),
        glide = ease(t, 0.215, 0.54),
        seat = ease(t, 0.49, 0.65),
        align = ease(t, 0.47, 0.775)
      for (let i = 0; i < 2; i++) {
        const { cage, inner, portrait } = seats[i]
        const sign = i ? 1 : -1
        cage.rotation.x = -0.68 + sign * (1 - engage) * 0.44 + (1 - align) * 0.105
        inner.rotation.z = sign * ((1 - engage) * 0.85 + ((1 - align) * PI) / 3)
        portrait.rotation.y = sign * (1 - engage) * 0.545
      }
      const withdraw = ease(t, 0.312, 0.423)
      captured.scale.set(1 - 0.994 * withdraw, 1 - 0.94 * withdraw, 1 - 0.994 * withdraw)
      captured.visible = withdraw < 1
      car.position.x = x - 2.232 * (1 - glide)
      car.position.y = 0.036 + 0.035 * Math.sin(glide * PI)
      for (let i = 0; i < 2; i++) locks[i].position.x = (i ? 1 : -1) * (0.457 - 0.101 * seat)
      const length = 0.002 + 1.477 * align
      thread.scale.z = length
      thread.position.z = 1.483 - length / 2
    },
  }
}

/**
 * 困毙 · 撤桥
 * f9, the palace corner, has just two neighbours. At no point does a component
 * move towards the king. It remains isolated on an entirely undisturbed pier.
 */
function moorings(root: Group): Passage {
  const p = palette(root)
  const stone = paint('#669992', 0.08, 0.62),
    porcelain = paint('#b1cebc', 0.06, 0.42)
  const deck = group(root, '撤桥')
  const ex = -0.7,
    fx = 1.09,
    z9 = -0.955,
    z8 = 0.835
  const top = 0.307
  for (const [x, z] of [
    [ex, z9],
    [fx, z9],
    [ex, z8],
    [fx, z8],
  ]) {
    rail(deck, 0.948, 0.145, 0.948, p.ink, x, -0.135, z, 0.056)
    rail(deck, 0.865, 0.273, 0.865, p.glaze, x, 0.039, z, 0.068)
    for (const s of [-1, 1]) {
      rail(deck, 0.056, 0.195, 0.026, stone, x + s * 0.261, 0.039, z + 0.43)
      rail(deck, 0.026, 0.195, 0.056, stone, x + 0.43, 0.039, z + s * 0.261)
    }
    rail(deck, 1.07, 0.09, 1.07, stone, x, 0.177, z)
    rail(deck, 1.045, 0.02, 1.045, p.bronze, x, 0.226, z)
    rail(deck, 1.086, 0.076, 1.086, porcelain, x, 0.269, z)
  }
  const king = group(deck, '原位未受将', fx, top, z9, 'f9')
  turn(
    king,
    [
      [0.414, 0],
      [0.453, 0.05],
      [0.434, 0.118],
      [0.338, 0.154],
      [0.317, 0.256],
      [0.409, 0.3],
      [0.403, 0.36],
    ],
    p.ink,
    0,
    0,
    0,
    8
  )
  rim(king, 0.337, 0.021, p.gold, 0, 0.168)
  badge(king, p.other, 0.395, p.lose, p, 0, 0.358)
  const start = -2.067
  rail(deck, 1.49, 0.136, 0.596, p.glaze, -1.75, 0.204, z8)
  rail(deck, 1.47, 0.065, 0.511, stone, -1.75, 0.273, z8)
  for (const s of [-1, 1]) rail(deck, 1.078, 0.016, 0.02, porcelain, -1.782, 0.307, z8 + s * 0.175)
  disk(deck, 0.331, 0.154, p.glaze, start, 0.218, z8, 8)
  const pawn = group(deck, '只控两邻格', start, top, z8, 'e8')
  badge(pawn, p.foot, 0.328, p.win, p)
  const spans = [0, 1].map((i) => {
    const dest = group(deck, i ? 'f8' : 'e9', i ? fx : ex, top, i ? z8 : z9)
    rim(dest, 0.329, 0.012, p.glaze)
    disk(dest, 0.296, 0.033, p.glaze)
    const latch = group(dest, '止步扣')
    disk(latch, 0.155, 0.117, p.glaze, 0, -0.06)
    disk(latch, 0.248, 0.056, p.bronze, 0, 0.016)
    disk(latch, 0.217, 0.037, p.ink, 0, 0.054)
    for (const k of [-1, 1]) rail(latch, 0.278, 0.028, 0.037, p.gold, 0, 0.074, k * 0.059)
    const crossing = group(dest, '退出空隙')
    crossing.rotation.y = i ? PI : PI / 2
    const fingers = [-1, 0, 1].map((j) => {
      const beam = group(crossing, '桥板', j * 0.197, -0.09, 0.892)
      rail(beam, 0.187, 0.094, 0.793, stone, 0, 0, 0)
      rail(beam, 0.154, 0.034, 0.785, porcelain, 0, 0.06, 0)
      rail(beam, 0.159, 0.027, 0.045, p.bronze, 0, 0.063, 0.338)
      return beam
    })
    // The control paths come from e8 and terminate at the two *empty* seats.
    const lane = group(deck, '相邻路线', ex, top, z8)
    lane.rotation.y = i ? PI / 2 : PI
    rail(lane, 0.349, 0.106, 0.784, p.glaze, 0, -0.118, 0.895)
    for (const s of [-1, 1]) rail(lane, 0.045, 0.049, 0.767, p.bronze, s * 0.13, -0.043, 0.895)
    const link = rail(lane, 0.052, 0.036, 1, p.gold, 0, -0.036, 0.535)
    return { fingers, latch, link }
  })
  return {
    focus: [-0.258, 0.24, -0.07],
    girth: 5.53,
    rise: 0.98,
    roll: -0.16,
    color: '#6daaa0',
    beats: [0.115, 0.334, 0.564, 0.758],
    score: [164.81, 0, 123.47, 0],
    seek(t) {
      const slide = ease(t, 0.09, 0.377)
      pawn.position.x = start + (ex - start) * slide
      for (let i = 0; i < 2; i++) {
        const { latch, link, fingers } = spans[i]
        const pull = ease(t, 0.286 + i * 0.06, 0.459 + i * 0.06),
          lock = ease(t, 0.42 + i * 0.125, 0.663 + i * 0.125)
        link.scale.z = 0.002 + 0.731 * pull
        link.position.z = 0.531 + 0.5 * link.scale.z
        latch.position.y = 0.013 + 0.09 * lock
        latch.rotation.y = (i ? 0 : PI / 2) + (PI / 2) * (1 - lock)
        for (let k = 0; k < 3; k++) {
          const dt = 0.114 * i + 0.032 * k
          const withdraw = ease(t, 0.381 + dt, 0.608 + dt)
          fingers[k].position.z = 0.892 - 0.771 * withdraw
          fingers[k].position.y = -0.09 - 0.046 * ease(t, 0.358 + dt, 0.467 + dt)
          // Once it enters the solid stone housing, there is no exposed geometry.
          fingers[k].visible = withdraw < 1
        }
      }
    },
  }
}

/**
 * 海底捞月 · 经纬
 * d5 supports d9, the e4 rook pins e8, and the f0 general denies f9. Three distinct
 * runnels of warp, one weft. The short shuttle's move on the last rank is lateral.
 */
function loom(root: Group): Passage {
  const p = palette(root)
  const loom = group(root, '经纬')
  const wood = paint('#84442f', 0.06, 0.43),
    flax = paint('#e1bb87', 0.06, 0.56),
    silk = paint('#d96c43', 0.15, 0.39)
  const d = -0.62,
    e = 0.552,
    f = 1.724,
    back = -1.335
  rail(loom, 4.31, 0.161, 0.418, p.umber, -0.126, -0.115, back)
  rail(loom, 4.305, 0.086, 0.337, wood, -0.126, 0.001, back)
  for (const s of [-1, 1]) rail(loom, 4.306, 0.052, 0.041, p.gold, -0.126, 0.041, back + s * 0.172)
  const anchors = [
    { x: d, z: 1.1, square: 'd5' },
    { x: e, z: 1.46, square: 'e4' },
    { x: f, z: 1.547, square: 'f0' },
  ]
  const spindles = anchors.map(({ x, z, square }, i) => {
    const len = z - back
    const base = group(loom, '经轴', x, 0, z, square)
    rail(base, 0.48, 0.056, 0.49, p.umber, 0, -0.189, 0)
    for (const s of [-1, 1]) rail(base, 0.089, 0.15, len + 0.217, p.walnut, s * 0.255, -0.107, -len / 2)
    rail(base, 0.705, 0.138, 0.577, wood, 0, -0.113, 0)
    rail(base, 0.621, 0.071, 0.521, p.bronze, 0, -0.007, 0)
    const roller = group(base, '绷线轴', 0, 0.084, -0.306)
    disk(roller, 0.112, 0.704, wood).rotation.z = PI / 2
    for (const s of [-1, 1]) {
      disk(roller, 0.132, 0.072, p.gold, s * 0.329).rotation.z = PI / 2
      disk(roller, 0.06, 0.073, p.ink, s * 0.365).rotation.z = PI / 2
    }
    const cord = i === 0 ? silk : i === 1 ? flax : p.glaze
    disk(roller, 0.119, 0.41, cord).rotation.z = PI / 2
    for (const s of [-1, 1]) rail(roller, 0.426, 0.018, 0.019, p.ivory, 0, 0.118 * s, 0)
    const bobbin = group(base, '绞盘')
    disk(bobbin, 0.347, 0.153, p.umber, 0, 0.092, 0, 10)
    for (let j = 0; j < 5; j++) {
      const a = (2 * j * PI) / 5
      disk(bobbin, 0.028, 0.023, p.gold, 0.309 * Math.cos(a), 0.165, 0.309 * Math.sin(a), 10)
    }
    badge(base, i === 2 ? p.chief : '车', 0.298, p.win, p, 0, 0.157)
    // Filaments change their tension together; each ends against the upper timber.
    const warp = group(base, '并丝')
    const stop = i === 1 ? -0.133 : back + (i === 2 ? 0.212 : 0)
    const length = z - stop - 0.322
    for (let j = -2; j <= 2; j++) {
      rail(warp, 0.025, 0.026, length, j === 0 ? p.ivory : cord, j * 0.084, 0.065, -0.322 - length / 2)
    }
    const comb = group(base, '综片')
    rail(comb, 0.551, 0.088, 0.104, p.bronze, 0, 0, 0)
    rail(comb, 0.485, 0.036, 0.063, wood, 0, 0.047, 0)
    for (let k = -2; k <= 2; k++) rail(comb, 0.026, 0.025, 0.106, flax, k * 0.084, 0.067, 0)
    return { roller, bobbin, comb, length }
  })
  const king = group(loom, '对方主将', e, 0, back, 'e9')
  disk(king, 0.425, 0.18, p.umber, 0, 0.116, 0, 10)
  badge(king, p.other, 0.363, p.lose, p, 0, 0.201)
  const blocked = group(loom, '受牵制的车', e, 0, -0.133, 'e8')
  disk(blocked, 0.36, 0.108, p.ink, 0, 0.087, 0, 8)
  badge(blocked, '车', 0.303, p.lose, p, 0, 0.133)
  for (const s of [-1, 1]) rail(blocked, 0.019, 0.024, 0.916, p.bronze, s * 0.12, 0.071, -0.639)
  const catches = [-1, 1].map((s) => {
    const clamp = group(blocked, '扣经', s * 0.465, 0.13, 0)
    rail(clamp, 0.073, 0.153, 0.44, p.bronze, 0, 0, 0)
    for (const v of [-1, 1]) rail(clamp, 0.164, 0.137, 0.069, wood, -s * 0.046, 0, v * 0.196)
    return clamp
  })
  const stop = group(loom, '主将所控的空位', f, 0.04, back)
  disk(stop, 0.266, 0.074, p.glaze)
  rim(stop, 0.206, 0.015, p.gold, 0, 0.045)
  const pin = group(stop, '收线扣')
  disk(pin, 0.128, 0.079, p.glaze, 0, 0.028)
  for (const s of [-1, 1]) rail(pin, 0.293, 0.047, 0.046, p.ivory, 0, 0.061, s * 0.061)
  const step = e - d
  const shuttle = group(loom, '底线上的兵梭', d - step, 0.093, back, 'd9')
  const hull = new Shape()
  hull.moveTo(-0.523, 0)
  hull.bezierCurveTo(-0.266, 0.464, 0.266, 0.464, 0.523, 0)
  hull.bezierCurveTo(0.266, -0.464, -0.266, -0.464, -0.523, 0)
  slab(shuttle, hull, 0.119, p.bronze, 0, 0.06, 0, 0.025)
  badge(shuttle, p.foot, 0.3, p.win, p, 0, 0.124)
  for (const s of [-1, 1]) disk(shuttle, 0.042, 0.018, p.umber, s * 0.404, 0.122, 0)
  const weft = rail(loom, 1, 0.036, 0.053, silk, d - step, 0.089, back)
  return {
    focus: [-0.025, 0.15, 0.081],
    girth: 5.62,
    rise: 0.992,
    roll: -0.095,
    color: '#e58c58',
    beats: [0.085, 0.294, 0.541, 0.75],
    score: [261.63, 392, 329.63, 523.25],
    seek(t) {
      const bind = ease(t, 0.082, 0.302),
        block = ease(t, 0.18, 0.387),
        throwing = ease(t, 0.298, 0.587)
      for (let i = 0; i < 3; i++) {
        const { roller, bobbin, comb, length } = spindles[i]
        const tension = i === 0 ? ease(t, 0.423, 0.768) : i === 1 ? bind : block
        roller.rotation.x = -tension * PI * 1.48
        bobbin.rotation.y = -tension * 1.98
        comb.position.z = -0.47 - (length - (i === 1 ? 0.725 : 0.66)) * tension
        comb.position.y = 0.082 + 0.065 * Math.sin(tension * PI)
      }
      for (let i = 0; i < 2; i++) catches[i].position.x = (i ? 1 : -1) * (0.485 - 0.123 * bind)
      pin.rotation.y = (PI / 2) * (1 - block)
      pin.position.y = 0.026 * block
      shuttle.position.x = d - step * (1 - throwing)
      shuttle.position.y = 0.093 + 0.071 * Math.sin(PI * throwing)
      shuttle.rotation.x = 0.122 * Math.sin(throwing * PI * 2)
      weft.scale.x = 0.006 + step * throwing
      weft.position.x = d - step + weft.scale.x * 0.5
    },
  }
}

export function still(root: Group, id: string): Passage | undefined {
  switch (id) {
    case 'gaze':
      return meridian(root)
    case 'trigram':
      return moorings(root)
    case 'lotus':
      return loom(root)
    case 'generic':
      return foldingFan(root)
    default:
      return undefined
  }
}
