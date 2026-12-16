import { Vector3, type Group } from 'three'
import type { Passage } from './contract.ts'
import {
  Cabinet,
  block,
  cord,
  disc,
  ease,
  oval,
  peg,
  pi,
  ring,
  rod,
  steed,
  type Cell,
  type Point,
} from './cannonCraft.ts'

/** Canonical tactical close-ups, not a reconstruction of the whole position.
 * Each cabinet is a different working object; the finish is always the
 * mating position. x is the file, z increases towards Red's home rank. */
export function cannon(root: Group, id: string): Passage | undefined {
  switch (id) {
    case 'echo':
      return pairedBi(root)
    case 'rider':
      return twoGates(root)
    case 'cross':
      return silkLoom(root)
    case 'thunder':
      return splitDial(root)
    case 'chain':
      return puzzleBox(root)
  }
}

// 重炮 · 双璧。One open aperture is not a check. Only after h2→e2
// does the front pao become the one screen for the *rear* pao.
function pairedBi(root: Group) {
  const w = new Cabinet(root, '重炮·合璧', -0.74),
    g = w.stage
  const k: Cell = [-0.25, -1.52],
    front: Cell = [-0.25, 0.08],
    rear: Cell = [-0.25, 1.54]
  block(g, w.deep, [-0.25, -0.081, 0], [0.86, 0.15, 3.1])
  block(g, w.deep, [0.568, -0.082, 1.54], [1.746, 0.148, 0.7])
  block(g, w.deep, [-0.25, -0.078, -1.52], [1.81, 0.156, 0.7])
  for (const x of [-1.07, 0.57, 1.41]) {
    const z = x > 1 ? 1.54 : -1.52
    disc(g, w.bronze, [x, -0.09, z], 0.395, 0.14, 0.37)
    disc(g, w.celadon, [x, -0.015, z], 0.369, 0.042)
    ring(g, w.gold, [x, 0.009, z], 0.342, 0.018)
    if (z > 0) {
      disc(g, w.deep, [x, 0.007, z], 0.256, 0.018)
      ring(g, w.gold, [x, 0.019, z], 0.221, 0.016)
    }
    if (z < 0) w.piece(x < 0 ? 'd9' : 'f9', 'guard', [x, z], 0.254)
  }
  for (const [x, z] of [k, front, rear]) {
    disc(g, w.bronze, [x, -0.1, z], 0.659, 0.16, 0.686)
    disc(g, w.deep, [x, -0.032, z], 0.685, 0.066, 0.656)
    ring(g, w.gold, [x, 0.005, z], 0.624, 0.021)
    ring(g, w.celadon, [x, 0.014, z], 0.56, 0.026)
    for (let i = 0; i < 8; i++) {
      const a = (i * pi) / 4
      block(
        g,
        w.gold,
        [x + 0.599 * Math.sin(a), 0.027, z + 0.599 * Math.cos(a)],
        [0.054, 0.032, 0.084]
      ).rotation.y = a
    }
  }
  const king = w.piece('e9', 'king', k, 0.337)
  w.piece('e5', 'pao', front, 0.31, true)
  const rearPao = w.piece('e2', 'pao', rear, 0.305, true, 'h2')
  w.slide(rearPao, [1.41, 1.54], 0.086, 0.374)
  function pulley(parent: Group, r: number, y: number, a: number, b: number, hand: number) {
    const joint = peg(parent, '璧托')
    const disk = peg(joint, '旋璧')
    const stand = peg(parent, '升榫')
    ring(disk, w.celadon, [0, 0, 0], r, 0.076).rotation.x = 0
    for (const d of [-0.077, 0.074]) ring(disk, w.gold, [0, 0, 0], r + d, 0.017).rotation.x = 0
    for (let i = 0; i < 12; i++) {
      const t = (i * pi) / 6
      const stud = oval(
        disk,
        i % 3 === 0 ? w.gold : w.deep,
        [Math.sin(t) * r, Math.cos(t) * r, 0.069],
        [0.032, 0.056, 0.018]
      )
      stud.rotation.z = -t
    }
    for (const s of [-1, 1]) {
      rod(stand, w.bronze, [s * r, 0.035, 0], [s * r, y, 0], 0.035, 0.022)
      oval(joint, w.gold, [s * r, 0, 0], [0.104, 0.055, 0.058])
    }
    w.animate.push((t) => {
      const u = ease(t, a, b)
      joint.rotation.x = (-(1 - u) * pi) / 2
      joint.position.y = 0.11 + (y - 0.11) * u + 0.196 * Math.sin(pi * u)
      disk.rotation.z = hand * (u * 1.37 + ease(t, b, 0.876) * 0.63)
      stand.scale.y = joint.position.y / y
    })
  }
  pulley(rearPao, 0.446, 1.406, 0.213, 0.465, -1)
  pulley(peg(g, '前炮为架', front[0], 0, front[1]), 0.473, 1.49, 0.327, 0.591, 1)
  w.halo(front, 0.385, 0.38, 0.55)
  const axis = w.vault(rear, front, k, 1.465, 0.482, 0.812, -0.057, { port: 1.406 })
  // A resonance travels along the *same* axis. It is not a second attack.
  for (let i = 0; i < 3; i++) {
    const wave = peg(g, '璧音')
    const normal = new Vector3(0, 0, 1),
      tangent = new Vector3()
    ring(wave, w.white, [0, 0, 0], 0.19, 0.013).rotation.x = 0
    w.animate.push((t) => {
      const u = ease(t, 0.498 + i * 0.021, 0.835 + i * 0.021)
      wave.visible = u > 0 && u < 1
      axis.getPointAt(u, wave.position)
      wave.quaternion.setFromUnitVectors(normal, axis.getTangentAt(u, tangent))
      wave.scale.setScalar(0.5 + 0.42 * Math.sin(pi * u))
    })
  }
  w.recoil(king, 0.812)
  return w.finish({
    focus: [0, 0.4, 0.02],
    girth: 4.91,
    rise: 0.901,
    roll: 0.055,
    color: '#53bea6',
    beats: [0.086, 0.374, 0.57, 0.812],
    score: [196, 294, 392, 588],
  })
}

// 马后炮 · 马踏双阙。The e8 horse-leg branches to the two empty doors.
// The horse does not check the king: the pao's gold path is the only check.
function twoGates(root: Group) {
  const w = new Cabinet(root, '马后炮·双阙', -0.42),
    g = w.stage
  const k: Cell = [-0.09, -1.428],
    n: Cell = [-0.09, -0.012],
    c: Cell = [-0.09, 1.496]
  block(g, w.wood, [-0.09, -0.096, 0.035], [1.268, 0.17, 3.91])
  block(g, w.wood, [-0.09, -0.109, -1.328], [3.74, 0.16, 1.059])
  block(g, w.wood, [0.78, -0.086, 1.496], [2.407, 0.137, 0.775])
  for (const side of [-1, 1]) {
    block(g, w.gold, [0.78, -0.006, 1.496 + side * 0.355], [2.347, 0.022, 0.03])
    block(g, w.bronze, [n[0] + side * 0.573, 0.012, 0.093], [0.06, 0.024, 1.946])
  }
  ring(g, w.gold, [n[0], 0.008, 1.496], 0.376, 0.016)
  disc(g, w.red, [1.587, -0.012, 1.496], 0.343, 0.035)
  ring(g, w.gold, [1.587, 0.009, 1.496], 0.306, 0.016)
  for (let i = 0; i < 8; i++) {
    block(g, i % 2 === 0 ? w.slate : w.black, [-0.09, -0.047, -1.662 + i * 0.472], [1.235, 0.095, 0.458])
  }
  for (const s of [-1, 1]) {
    const x = -0.09 + s * 1.054
    const door = peg(g, '空门', x, 0, -1.428)
    block(door, w.black, [0, -0.026, 0], [1.07, 0.06, 0.938])
    block(door, w.gold, [0, 0.013, 0.28], [0.91, 0.043, 0.099])
    for (const d of [-1, 1]) {
      disc(door, w.red, [d * 0.398, 0.382, 0], 0.059, 0.729, 0.048)
      disc(door, w.gold, [d * 0.398, 0.15, 0], 0.074, 0.057)
      disc(door, w.gold, [d * 0.398, 0.683, 0], 0.067, 0.079)
      const shutter = peg(door, '阖扉', d * 0.353, 0.36, 0)
      block(shutter, w.wine, [-d * 0.174, 0, 0], [0.346, 0.65, 0.055])
      block(shutter, w.red, [-d * 0.172, 0, 0.037], [0.267, 0.479, 0.031])
      for (const y of [-0.229, 0.229]) block(shutter, w.gold, [-d * 0.174, y, 0.061], [0.295, 0.022, 0.023])
      ring(shutter, w.gold, [-d * 0.279, -0.006, 0.075], 0.049, 0.012).rotation.x = 0
      const a = s < 0 ? 0.155 : 0.218
      w.animate.push((t) => {
        shutter.rotation.y = -d * (1 - ease(t, a, a + 0.181)) * 1.37
      })
    }
    block(door, w.wood, [0, 0.745, 0], [1.005, 0.113, 0.341])
    for (const d of [-1, 1]) {
      const roof = block(door, w.deep, [0, 0.881, d * 0.112], [1.087, 0.074, 0.302])
      roof.rotation.x = d * 0.455
      cord(
        door,
        w.celadon,
        [
          [-0.64, 0.95, d * 0.231],
          [-0.486, 0.861, d * 0.237],
          [0, 0.831, d * 0.237],
          [0.486, 0.861, d * 0.237],
          [0.64, 0.95, d * 0.231],
        ],
        0.036
      )
    }
    cord(
      door,
      w.gold,
      [
        [-0.601, 1.094, 0],
        [-0.481, 1.004, 0],
        [0.481, 1.004, 0],
        [0.601, 1.094, 0],
      ],
      0.03
    )
    w.trace(
      '马控宫门',
      [
        [n[0] + s * 0.058, 0.095, n[1] - 0.192],
        [n[0] + s * 0.062, 0.103, -0.658],
        [x, 0.113, -1.15],
      ],
      w.cyan,
      0.032,
      0.042,
      s < 0 ? 0.215 : 0.278
    )
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = n[0] + s * 0.566,
        z = -0.51 + i * 0.531
      block(g, w.wood, [x, 0.094, z], [0.09, 0.217, 0.09])
      oval(g, w.gold, [x, 0.229, z], [0.067, 0.062, 0.067])
    }
    rod(g, w.red, [n[0] + s * 0.566, 0.142, -0.54], [n[0] + s * 0.566, 0.142, 0.572], 0.031)
  }
  const king = w.piece('e9', 'king', k, 0.346)
  const horse = w.piece('e7', 'horse', n, 0.286, true)
  const figure = steed(w, horse)
  w.animate.push((t) => {
    const u = ease(t, 0.05, 0.313)
    figure.rotation.z = 0.183 * Math.sin(pi * u)
    figure.position.set(-0.234, 0.462 + 0.095 * Math.sin(pi * u), -0.172)
  })
  const pao = w.piece('e4', 'pao', c, 0.331, true, 'h4')
  w.slide(pao, [1.587, 1.496], 0.285, 0.557)
  w.halo(n, 0.399, 0.475, 0.614)
  w.vault(c, n, k, 1.724, 0.562, 0.829, -0.473, {
    approach: [k[0] - 0.384, 1.368, k[1] + 0.751],
    contact: [k[0] - 0.32, 0.52, k[1] + 0.161],
  })
  w.recoil(king, 0.829)
  return w.finish({
    focus: [0, 0.422, 0],
    girth: 4.977,
    rise: 0.86,
    roll: 0.088,
    color: '#e77246',
    beats: [0.085, 0.316, 0.557, 0.829],
    score: [293.66, 440, 330, 587.33],
  })
}

// 天地炮 · 经纬。The vertical warp is tension, not a vertical check:
// e6 and e8 are *two* black men. Only the horizontal shuttle h9 hops f9.
function silkLoom(root: Group) {
  const w = new Cabinet(root, '天地炮·经纬', -0.212),
    g = w.stage
  const k: Cell = [-1.094, -1.367],
    f: Cell = [-0.117, -1.367],
    h: Cell = [1.441, -1.367]
  const knight: Cell = [k[0], -0.462],
    pawn: Cell = [k[0], 0.414],
    back: Cell = [k[0], 1.478]
  block(g, w.wood, [0.066, -0.103, 0.022], [3.576, 0.123, 3.769])
  block(g, w.deep, [0.066, -0.051, 0.022], [3.401, 0.077, 3.61])
  // Discrete lacquered warp bars and thread counterweights along a loom.
  for (let i = 0; i < 22; i++) {
    const x = -1.487 + i * 0.148
    rod(
      g,
      i % 4 === 0 ? w.celadon : w.slate,
      [x, -0.007, -1.769],
      [x, -0.007, 1.796],
      i % 4 === 0 ? 0.013 : 0.009
    )
  }
  for (const side of [-1, 1]) {
    const z = side * 1.836 + 0.015
    rod(g, w.bronze, [-1.664, 0.048, z], [1.823, 0.048, z], 0.115)
    for (let i = 0; i < 6; i++) {
      const x = -1.401 + i * 0.53
      const silk = side < 0 ? (i % 2 === 0 ? w.deep : w.slate) : i % 2 === 0 ? w.bone : w.celadon
      rod(g, silk, [x - 0.222, 0.048, z], [x + 0.222, 0.048, z], 0.122)
    }
    for (const x of [-1.689, 1.841]) {
      disc(g, w.gold, [x, 0.013, z], 0.128, 0.238, 0.118, 8)
      disc(g, w.wine, [x, 0.164, z], 0.097, 0.07, 0.047, 8)
    }
    const rail = 0.076 + side * 1.743
    block(g, w.wood, [rail, 0.008, 0], [0.144, 0.156, 3.55])
    block(g, w.gold, [rail, 0.094, 0], [0.031, 0.018, 3.52])
    for (let i = 0; i < 5; i++) {
      const z0 = -0.751 + i * 0.457
      rod(g, w.gold, [rail, 0.097, z0], [rail, 0.177, z0], 0.036, 0.027)
    }
  }
  // A woven lozenge at the empty corner. It turns as the two heddles lift.
  const spindle = peg(g, '织梭', 0.518, 0.024, 0.491)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const d = 0.46 - j * 0.116
      cord(
        spindle,
        j === 0 ? w.gold : w.celadon,
        [
          [0, 0, -d],
          [s * d * 0.61, 0.022, 0],
          [0, 0, d],
        ],
        0.024
      )
    }
  }
  oval(spindle, w.gold, [0, 0.033, 0], [0.106, 0.035, 0.106])
  w.animate.push((t) => {
    spindle.rotation.y = ease(t, 0.12, 0.6) * pi * 0.5
  })
  const king = w.piece('e9', 'king', k, 0.333)
  w.piece('f9', 'guard', f, 0.286)
  w.piece('e8', 'horse', knight, 0.306)
  w.piece('e6', 'pawn', pawn, 0.296)
  w.piece('e2', 'pao', back, 0.328, true)
  const shuttle = w.piece('h9', 'pao', h, 0.323, true, 'h5')
  for (const s of [-1, 1]) {
    const x = k[0]
    const warp: Point[] = [
      [x + s * 0.166, 0.09, 1.304],
      [x + s * 0.305, 0.139, 0.91],
      [x + s * 0.378, 0.15, pawn[1]],
      [x + s * 0.022, 0.117, -0.014],
      [x - s * 0.378, 0.14, knight[1]],
      [x - s * 0.261, 0.176, -0.751],
      [x, 0.106, -0.797],
    ]
    w.trace('牵制止于马', warp, w.cyan, 0.024, 0.062, 0.36)
    const heddle = peg(g, '综框', x + s * 0.433, 0, 0.005)
    rod(heddle, w.gold, [0, 0, -0.791], [0, 0, 0.791], 0.026)
    for (const z of [knight[1], pawn[1]]) oval(heddle, w.gold, [0, 0, z], [0.058, 0.052, 0.048])
    w.animate.push((t) => {
      heddle.position.y = 0.027 + 0.129 * ease(t, 0.108, 0.31)
    })
  }
  w.slide(shuttle, [h[0], 0.87], 0.316, 0.569)
  w.halo(f, 0.376, 0.493, 0.664)
  w.vault(h, f, k, 1.059, 0.572, 0.812, -0.255)
  w.recoil(king, 0.812)
  return w.finish({
    focus: [0.025, 0.315, 0],
    girth: 5.01,
    rise: 1.046,
    roll: 0.042,
    color: '#77bfc6',
    beats: [0.062, 0.311, 0.569, 0.812],
    score: [220, 330, 493.88, 659.26],
  })
}

// 双将 · 开晷。Starting with two screens (e6, e7), the e7 horse flies
// to g8. Its L and the newly unblocked pao line reach e9 on one cue.
function splitDial(root: Group) {
  const w = new Cabinet(root, '双将·开晷', -0.307),
    g = w.stage
  const k: Cell = [-0.4, -1.545],
    c: Cell = [-0.4, 1.708],
    p: Cell = [-0.4, 0.62]
  const n: Cell = [-0.4, -0.21],
    to: Cell = [1.264, -0.813]
  disc(g, w.bronze, [0, -0.117, 0], 2.24, 0.142, 2.198, 64)
  disc(g, w.black, [0, -0.058, 0], 2.179, 0.093, 2.141, 64)
  for (const r of [2.145, 1.897, 1.197, 0.798]) ring(g, r > 1.3 ? w.gold : w.slate, [0, -0.009, 0], r, 0.019)
  for (let j = 0; j < 48; j++) {
    const a = (j * pi) / 24
    const tooth = block(
      g,
      j % 4 === 0 ? w.gold : w.bronze,
      [Math.sin(a) * 2.016, 0.008, Math.cos(a) * 2.016],
      j % 4 === 0 ? [0.069, 0.055, 0.163] : [0.022, 0.033, 0.069]
    )
    tooth.rotation.y = a
  }
  // Counter-rotating bronze leaves slide apart under the starting horse.
  for (const side of [-1, 1]) {
    const leaf = peg(g, '分晷', n[0], 0.025, n[1] + 0.324)
    leaf.scale.z = 0.849
    const arc = ring(leaf, side < 0 ? w.celadon : w.gold, [0, 0, 0], 1.272, 0.072, pi * 0.79)
    arc.rotation.z = side < 0 ? pi * 0.605 : -pi * 0.395
    for (let i = 0; i < 7; i++) {
      const a = (i - 3) * pi * 0.12
      const point: Point = [side * 1.272 * Math.cos(a), 0.058, 1.272 * Math.sin(a)]
      oval(leaf, w.gold, point, [0.049, 0.054, 0.049])
    }
    w.animate.push((t) => {
      const u = ease(t, 0.13, 0.532)
      leaf.position.x = n[0] + side * (0.016 + 0.236 * u)
      leaf.rotation.y = side * (0.057 + 0.202 * u)
      leaf.rotation.z = side * (0.048 + 0.332 * u)
    })
    w.piece(side < 0 ? 'd9' : 'f9', 'guard', [k[0] + side * 0.762, k[1]], 0.244)
  }
  const king = w.piece('e9', 'king', k, 0.332)
  w.piece('e2', 'pao', c, 0.32, true)
  w.piece('e6', 'pawn', p, 0.303)
  const horse = w.piece('g8', 'horse', to, 0.268, true, 'e7')
  const figure = steed(w, horse)
  figure.scale.setScalar(0.855)
  figure.position.set(0.045, 0.472, -0.194)
  w.animate.push((t) => {
    const u = ease(t, 0.118, 0.521),
      hop = Math.sin(pi * u)
    horse.position.set(n[0] + (to[0] - n[0]) * u, 0.725 * hop, n[1] + (to[1] - n[1]) * u * u)
    figure.rotation.z = 0.32 * Math.sin(2 * pi * u)
    horse.rotation.y = 0.23 * hop
  })
  w.halo(p, 0.394, 0.37, 0.574)
  w.halo(to, 0.383, 0.482, 0.66, w.cyan)
  w.vault(c, p, k, 1.247, 0.507, 0.791, -0.292)
  w.trace(
    '马走日·将',
    [
      [to[0] - 0.323, 0.39, to[1]],
      [0.845, 0.676, to[1]],
      [0.422, 0.762, to[1]],
      [0.193, 0.543, -1.057],
      [k[0] + 0.374, 0.377, k[1] + 0.197],
    ],
    w.cyan,
    0.044,
    0.509,
    0.791
  )
  w.recoil(king, 0.791)
  return w.finish({
    focus: [0, 0.368, 0],
    girth: 4.98,
    rise: 0.971,
    roll: 0.102,
    color: '#67afd3',
    beats: [0.118, 0.323, 0.521, 0.791],
    score: [164.81, 246.94, 329.63, 493.88],
  })
}

// 闷杀 · 榫匣。The four corners occupied by the defender lock their
// own central advisor. Nothing on a black square changes square.
function puzzleBox(root: Group) {
  const w = new Cabinet(root, '闷杀·榫匣', -0.194),
    g = w.stage
  const k: Cell = [-0.093, -1.459],
    a: Cell = [k[0], -0.481],
    c: Cell = [k[0], 1.488]
  block(g, w.wine, [k[0], -0.095, -0.487], [3.359, 0.186, 3.046])
  block(g, w.wood, [0.145, -0.104, 1.434], [3.741, 0.159, 0.925])
  for (const side of [-1, 1]) {
    block(g, w.gold, [0.145, -0.011, 1.434 + side * 0.417], [3.658, 0.028, 0.026])
    block(g, w.bronze, [0.145 + side * 1.812, -0.006, 1.434], [0.052, 0.036, 0.846])
  }
  const key = peg(g, '锁眼', k[0] - 1, 0.026, 1.463)
  disc(key, w.bronze, [0, 0, 0], 0.329, 0.052, 0.286, 8)
  disc(key, w.black, [0, 0.038, 0], 0.254, 0.033, 0.247, 8)
  ring(key, w.gold, [0, 0.047, 0], 0.228, 0.019)
  for (const side of [-1, 1]) {
    block(key, w.gold, [side * 0.082, 0.068, 0], [0.064, 0.042, 0.193])
    block(key, w.gold, [0, 0.068, side * 0.076], [0.139, 0.042, 0.038])
  }
  w.animate.push((t) => {
    key.rotation.y = pi * 0.5 * ease(t, 0.257, 0.481)
  })
  block(g, w.black, [k[0], 0.002, -0.488], [3.294, 0.048, 3.01])
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      const x = a[0] + i * 1.001,
        z = a[1] + j * 0.978
      block(g, i * j !== 0 ? w.slate : w.wood, [x, 0.018, z], [0.94, 0.041, 0.913])
      if (Math.abs(i * j) > 0) {
        const sq = (i === -1 ? 'd' : 'f') + (j === -1 ? '9' : '7')
        w.piece(sq, j === 1 ? 'horse' : i === -1 ? 'guard' : 'rook', [x, z], 0.303)
        const catchArm = peg(g, '斜榫', x, 0.068, z)
        catchArm.rotation.y = Math.atan2(-i, -j)
        block(catchArm, w.bronze, [0, 0, 0.342], [0.133, 0.068, 0.526])
        block(catchArm, w.gold, [0, 0.035, 0.621], [0.192, 0.104, 0.106])
        block(catchArm, w.gold, [0, 0.047, 0.423], [0.045, 0.052, 0.324])
        const beat = 0.064 + (i + 1) * 0.041 + (j + 1) * 0.038
        w.animate.push((t) => {
          const u = ease(t, beat, beat + 0.212)
          catchArm.position.x = x - i * 0.268 * u
          catchArm.position.z = z - j * 0.268 * u
          catchArm.position.y = 0.088 + 0.069 * Math.sin(pi * u)
        })
      }
    }
  }
  // The cheeks telescope but the pieces on the sockets remain stationary.
  for (const s of [-1, 1]) {
    const cheek = peg(g, '匣颊', k[0] + s * 1.49, 0, -0.49)
    block(cheek, w.red, [0, 0.203, 0], [0.193, 0.445, 2.962])
    block(cheek, w.gold, [0, 0.449, 0], [0.205, 0.055, 2.971])
    block(cheek, w.wine, [0, 0.478, 0], [0.133, 0.022, 2.878])
    for (let j = 0; j < 4; j++) {
      const z = -1.404 + 0.936 * j
      block(cheek, w.gold, [-s * 0.076, 0.232, z], [0.24, 0.475, 0.137])
      block(cheek, w.wine, [-s * 0.229, 0.197, z], [0.19, 0.388, 0.123])
    }
    w.animate.push((t) => {
      const u = ease(t, 0.096, 0.393)
      cheek.position.x = k[0] + s * (1.49 + 0.196 * (1 - u))
      cheek.scale.y = 0.291 + 0.709 * u
    })
  }
  const bar = peg(g, '闩', k[0], 0, -1.932)
  block(bar, w.red, [0, 0.199, 0], [3.031, 0.427, 0.157])
  block(bar, w.gold, [0, 0.415, 0], [3.053, 0.053, 0.168])
  for (const s of [-1, 1]) {
    block(bar, w.gold, [s * 0.484, 0.244, 0.043], [0.099, 0.39, 0.176])
    block(bar, w.wood, [s * 0.484, 0.134, 0.487], [0.087, 0.229, 0.909])
    block(bar, w.gold, [s * 0.484, 0.275, 0.487], [0.077, 0.049, 0.901])
  }
  w.animate.push((t) => {
    bar.scale.y = 0.062 + 0.938 * ease(t, 0.215, 0.482)
  })
  const king = w.piece('e9', 'king', k, 0.348)
  w.piece('e8', 'guard', a, 0.325)
  const pao = w.piece('e6', 'pao', c, 0.339, true, 'h6')
  w.slide(pao, [1.627, c[1]], 0.325, 0.561)
  w.halo(a, 0.403, 0.498, 0.667)
  w.vault(c, a, k, 1.191, 0.571, 0.827, 0.511, {
    approach: [k[0] + 0.455, 0.796, k[1] + 0.634],
    contact: [k[0] + 0.377, 0.37, k[1] + 0.138],
  })
  w.recoil(king, 0.827)
  return w.finish({
    focus: [0, 0.327, -0.044],
    girth: 5.01,
    rise: 1.031,
    roll: 0.029,
    color: '#db7c4a',
    beats: [0.114, 0.367, 0.561, 0.827],
    score: [130.81, 196, 261.63, 392],
  })
}
