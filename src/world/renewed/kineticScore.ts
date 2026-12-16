import type { Scene, Group } from 'three'
import type { Passage } from './contract'
import { KineticCraft as Craft, type Knot } from './kineticCraft'
import { coda } from './kineticCoda'

type Palette = [base: string, hotspot: string]
const frost: Palette = ['#36d7f0', '#f2ffff']
const aqua: Palette = ['#41edc0', '#f9ffdf']
const gold: Palette = ['#ff9a37', '#fff0ae']
const red: Palette = ['#f64d2e', '#ffdd99']
const violet: Palette = ['#916cff', '#e9dcff']
const jade: Palette = ['#4ae383', '#f3ffd2']
const ink: Palette = ['#5795bc', '#cadde9']
const paper: Palette = ['#b2ccca', '#fff4cd']
const q = (x: number, z: number, y = 0.15): Knot => [x, y, z]

function twin(a: Craft) {
  // 两根经纬梭穿过不同横档；同色强弱不越过己方用来截路的车。
  a.rail(
    '池色先梭',
    [q(1.57, 0.25, 0.42), q(0.69, 0.23, 0.57), q(-0.45, 0.24, 0.48), q(-2.13, 0.23, 0.39)],
    [0, -0.025],
    0.29,
    frost,
    { width: 0.105, echo: true }
  )
  a.rail(
    '升梁换纬',
    [q(-1.8, 1.39, 0.37), q(-1.96, 0.63, 0.57), q(-1.92, -0.19, 0.53), q(-1.87, -0.96, 0.42)],
    [1, -0.04],
    0.28,
    red,
    { width: 0.128 }
  )
  for (const side of [-1, 1]) {
    a.rail(
      '交错锋线 ' + side,
      [
        q(-1.82, -0.96 + side * 0.14, 0.42),
        q(-0.95, -0.96 + side * 0.2, 0.55),
        q(-0.38, -0.96 + side * 0.26, 0.58),
        q(side > 0 ? 0.69 : 0.59, -0.96 + side * 0.34, 0.39),
      ],
      [2, 0.007 + side * 0.019],
      0.32,
      side === 1 ? gold : red,
      { width: 0.119, tail: 0.78 }
    )
    a.debris('分梭飞铜 ' + side, q(-0.58, -0.96 + side * 0.28, 0.39), [3, -0.022 + side * 0.016], 0.24, gold, {
      direction: side * 1.6,
      spread: 0.51,
      count: 19,
      speed: 0.7,
      height: 0.74,
    })
  }
  a.rail(
    '绷紧的两排纬线',
    [q(-2.13, -0.95, 0.3), q(-1.24, -0.95, 0.35), q(0, -0.95, 0.34), q(1.92, -0.95, 0.3)],
    [3, 0.015],
    0.225,
    gold,
    { width: 0.098, grounded: true, bright: 0.69 }
  )
}

function seal(a: Craft) {
  for (const [i, x, z, dx, dz] of [
    [0, -0.3, -0.84, -0.72, 0],
    [1, 1.3, -0.84, 0.64, 0],
    [2, 0.5, -0.04, 0, 0.64],
  ]) {
    a.rail(
      '入榫 ' + (i + 1),
      [q(x + dx, z + dz, 0.12), q(x + dx * 0.35, z + dz * 0.35, 0.14), q(x - dx * 0.38, z - dz * 0.35, 0.11)],
      [0, -0.09 + 0.093 * i],
      0.17,
      gold,
      { width: 0.073, grounded: true, bright: 0.72 }
    )
    a.debris('铜尘 ' + (i + 1), q(x, z, 0.17), [0, -0.021 + 0.089 * i], 0.23, red, {
      direction: i < 1 ? 3.14 : i < 2 ? 0 : 1.57,
      spread: 0.57,
      count: 14,
      kind: 'dust',
      speed: 0.57,
    })
  }
  a.rail(
    '暗宫马蹄',
    [
      q(-1.85, 1.51, 0.27),
      q(-1.21, 0.79, 0.59),
      q(-1.11, -0.04, 0.38),
      q(-0.55, -0.04, 0.45),
      q(0.17, -0.72, 0.34),
    ],
    [1, 0.011],
    0.4,
    red,
    { width: 0.177, tail: 0.74 }
  )
  a.rail(
    '死门锁齿',
    [q(-0.79, -1.36, 0.46), q(-0.07, -1.44, 0.57), q(0.85, -1.44, 0.54), q(1.62, -1.36, 0.45)],
    [2, 0.016],
    0.25,
    gold,
    { width: 0.1, bright: 0.88 }
  )
  a.debris('禁当前路', q(0.31, -0.79, 0.27), [2, 0.084], 0.32, gold, {
    direction: 2.68,
    spread: 0.79,
    count: 26,
    kind: 'shard',
    speed: 0.58,
    height: 1.01,
  })
  a.pulse('铜门最后的余震', q(0.51, -1.37, 0.4), [3, -0.038], 0.17, red, {
    rx: 1.1,
    rz: 0.26,
    plane: 'upright',
    sides: 4,
    spin: Math.PI * 0.25,
    bright: 0.57,
  })
}

function gaze(a: Craft) {
  // 两端子午仪互为照应，光止于车，不能表示将帅已直接照面。
  for (const [i, z] of [-1.63, 1.72].entries()) {
    a.pulse('子午仪验合 ' + i, q(0.477, z, 0.82), [1, -0.06 + i * 0.08], 0.32, i ? gold : violet, {
      plane: 'upright',
      rx: 0.83,
      rz: 0.91,
      sides: 43,
      open: 0.72,
      spin: Math.PI * 0.37 + i,
      width: 0.069,
      scale: 1.02,
    })
    a.rail(
      '入盘窄束 ' + i,
      [
        q(0.48, z + (i ? -0.34 : 0.34), 0.47),
        q(0.48, (z - 0.3) * 0.54, 0.49),
        q(0.48, -0.3 + (i ? 0.34 : -0.34), 0.39),
      ],
      [2, -0.012 + i * 0.031],
      0.235,
      i ? gold : frost,
      { width: 0.078, tail: 0.83 }
    )
  }
  a.rail(
    '中轴车落位',
    [q(-1.76, -0.3, 0.33), q(-0.81, -0.32, 0.53), q(-0.23, -0.3, 0.49), q(0.14, -0.3, 0.38)],
    [1, 0.031],
    0.36,
    gold,
    { width: 0.169, tail: 0.84 }
  )
  a.debris('合仪错金光点', q(0.44, -0.31, 0.25), [2, 0.058], 0.31, gold, {
    direction: 3.04,
    spread: 1.34,
    count: 29,
    kind: 'rain',
    speed: 0.95,
    height: 0.59,
  })
  a.pulse('光止于榫', q(0.47, -0.3, 0.07), [3, -0.054], 0.21, violet, {
    rx: 0.63,
    rz: 0.51,
    sides: 32,
    open: 0.79,
    scale: 1.13,
    bright: 0.65,
  })
}

function echo(a: Craft) {
  a.rail(
    '后炮滑座蓄能',
    [q(1.34, 1.54, 0.16), q(0.68, 1.53, 0.44), q(0.06, 1.54, 0.43), q(-0.25, 1.52, 0.34)],
    [0, 0.018],
    0.29,
    aqua,
    { width: 0.11, tail: 0.74 }
  )
  for (const [i, z, y] of [
    [0, 1.54, 1.4],
    [1, 0.08, 1.49],
  ]) {
    a.pulse('双璧同一根线 ' + i, q(-0.25, z, y), [1, 0.014 + i * 0.083], 0.29, i ? gold : frost, {
      plane: 'upright',
      rx: 0.76,
      rz: 0.65,
      open: 0.82,
      spin: 1.23 + i * 0.9,
      width: 0.138,
    })
    a.debris('磁璧跳珠 ' + i, q(-0.25, z, y), [2, -0.05 + i * 0.07], 0.24, i ? aqua : frost, {
      kind: 'shard',
      count: 12,
      direction: 1.55,
      spread: 1.37,
      speed: 0.44,
      height: 0.48,
    })
  }
  a.rail(
    '分节重叠的同轴光压',
    [
      q(-0.25, 1.51, 1.41),
      q(-0.12, 0.84, 1.57),
      q(-0.34, 0.08, 1.58),
      q(-0.19, -0.54, 1.19),
      q(-0.25, -1.08, 0.38),
    ],
    [2, -0.046],
    0.284,
    gold,
    { width: 0.162, tail: 0.91, echo: false }
  )
  a.pulse('第二声 卷过宫外', q(-0.25, -1.03, 0.46), [3, -0.04], 0.19, gold, {
    plane: 'upright',
    rx: 0.71,
    rz: 0.46,
    open: 0.8,
    spin: 0.37,
    width: 0.11,
    bright: 0.84,
  })
  a.debris('金压散束', q(-0.25, -1.08, 0.46), [3, -0.012], 0.18, frost, {
    direction: -1.57,
    spread: 0.72,
    count: 23,
    speed: 0.57,
    height: 0.81,
    kind: 'rain',
  })
}

function rider(a: Craft) {
  for (const s of [-1, 1]) {
    a.rail(
      '双阙各落一闸 ' + s,
      [
        q(-0.09 + s * 1.2, -0.83, 0.65),
        q(-0.09 + s * 1.07, -1.15, 0.49),
        q(-0.09 + s * 0.89, -1.46, 0.31),
        q(-0.09 + s * 0.83, -1.84, 0.26),
      ],
      [0, 0.045 + s * 0.025],
      0.36,
      aqua,
      { width: 0.137, bright: 0.83 }
    )
    a.debris('阙门榫尘 ' + s, q(-0.09 + s * 0.92, -1.29, 0.37), [1, -0.036 + s * 0.018], 0.25, aqua, {
      direction: s > 0 ? 0 : 3.14,
      spread: 0.61,
      count: 12,
      kind: 'shard',
      speed: 0.63,
    })
  }
  a.pulse('前马化羽抵住炮线', q(-0.09, -0.052, 0.38), [2, -0.1], 0.25, jade, {
    rx: 0.76,
    rz: 0.45,
    spin: 2.3,
    open: 0.63,
    width: 0.126,
    bright: 0.74,
  })
  a.rail(
    '阙中飞过马背',
    [
      q(-0.12, 1.13, 0.42),
      q(-0.37, 0.58, 1.24),
      q(-0.56, -0.08, 1.76),
      q(-0.56, -0.66, 1.37),
      q(-0.44, -1.3, 0.48),
    ],
    [2, 0.006],
    0.28,
    gold,
    { width: 0.2, tail: 0.91 }
  )
  a.debris('越马余烬', q(-0.39, -0.98, 0.76), [3, -0.077], 0.21, red, {
    direction: -1.69,
    spread: 0.53,
    count: 32,
    kind: 'ember',
    speed: 0.84,
    height: 0.79,
  })
  a.pulse('三段狭光入位', q(-0.27, -1.19, 0.38), [3, -0.028], 0.2, gold, {
    plane: 'wall',
    rx: 0.51,
    rz: 0.75,
    sides: 6,
    open: 0.72,
    width: 0.12,
    bright: 0.72,
  })
}

function gate(a: Craft) {
  for (const [i, z] of [0.615, -0.314].entries()) {
    a.rail(
      '牵制停在屏子 ' + i,
      [q(0.29, z + 0.68, 0.32), q(0.18, z + 0.22, 0.38), q(0.23, z - 0.1, 0.35), q(0.52, z - 0.17, 0.35)],
      [0, -0.07 + i * 0.117],
      0.23,
      frost,
      { width: 0.092, bright: 0.85 }
    )
    a.debris('闸口碎青光 ' + i, q(0.42, z, 0.31), [1, -0.08 + i * 0.064], 0.3, aqua, {
      direction: i * 0.75,
      spread: 1.86,
      kind: 'shard',
      count: 13,
      speed: 0.47,
      height: 0.43,
    })
  }
  a.rail(
    '车沉入底线',
    [q(-1.78, 1.36, 0.5), q(-1.81, 0.36, 0.46), q(-1.84, -0.41, 0.5), q(-1.78, -1.22, 0.53)],
    [1, -0.015],
    0.243,
    red,
    { width: 0.162, tail: 0.76 }
  )
  a.rail(
    '铁栓擦过两樘榫眼',
    [q(-1.83, -1.25, 0.66), q(-0.94, -1.25, 0.69), q(0.01, -1.25, 0.67), q(1.66, -1.25, 0.68)],
    [2, 0.012],
    0.3,
    gold,
    { width: 0.192, tail: 0.75 }
  )
  for (const [i, x] of [-1.05, -0.35, 0.41].entries())
    a.debris('落闩火金 ' + i, q(x, -1.23, 0.46), [2, 0.11 + i * 0.043], 0.27, gold, {
      direction: 1.1 + i * 0.24,
      spread: 0.64,
      count: 20,
      speed: 0.68,
      height: 1.03,
    })
  a.rail(
    '鎏铜余烬',
    [q(-1.72, -1.67, 0.48), q(-0.39, -1.64, 0.62), q(0.81, -1.66, 0.56), q(1.87, -1.66, 0.5)],
    [3, -0.022],
    0.2,
    red,
    { width: 0.14, bright: 0.62 }
  )
}

function tiger(a: Craft) {
  for (let i = 0; i < 4; i++) {
    const w = 0.15 * i
    a.rail(
      '伏扇第 ' + (i + 1) + ' 枚叶脉',
      [
        q(-0.42 + 0.036 * i, 0.41, 0.22),
        q(-0.67 + 0.52 * i, -0.29 + w, 0.55),
        q(-1.15 + 1.01 * i, -1.04 + w, 0.67),
        q(-1.22 + 0.87 * i, -1.25 + w, 0.36),
      ],
      [0, 0.064 + i * 0.046],
      0.235,
      i === 3 ? jade : aqua,
      { width: 0.117 - i * 0.013, bright: i === 3 ? 0.95 : 0.73 }
    )
  }
  a.rail(
    '扇轴藏车',
    [q(-1.22, 1.69, 0.34), q(-1.24, 0.81, 0.48), q(-1.22, -0.22, 0.51), q(-1.22, -1.15, 0.32)],
    [1, 0.015],
    0.237,
    aqua,
    { width: 0.13, echo: true }
  )
  a.rail(
    '伏军封底一掠',
    [q(-1.21, -1.18, 0.37), q(-0.43, -1.23, 0.63), q(0.4, -1.23, 0.56), q(1.5, -1.2, 0.34)],
    [2, 0.105],
    0.25,
    gold,
    { width: 0.158, tail: 0.78 }
  )
  a.debris('金扇外缘的反光', q(1.11, -0.41, 0.23), [3, -0.072], 0.25, aqua, {
    direction: 1.06,
    spread: 1.29,
    kind: 'petal',
    count: 24,
    speed: 0.66,
    height: 0.73,
  })
}

function octagon(a: Craft) {
  a.pulse('外八角起刃', q(0, 0.02, 0.09), [1, -0.05], 0.33, aqua, {
    rx: 2.34,
    rz: 2.34,
    sides: 8,
    spin: Math.PI / 8,
    scale: 1.04,
    width: 0.168,
    bright: 0.87,
  })
  a.rail(
    '隅马护住宫心',
    [q(-1.53, 0.76, 0.21), q(-0.75, 0.76, 0.42), q(-0.61, 0.33, 0.57), q(-0.1, 0.02, 0.36)],
    [1, 0.038],
    0.24,
    violet,
    { width: 0.115 }
  )
  a.pulse('内八角折射', q(0, 0.05, 0.28), [2, 0.016], 0.29, frost, {
    rx: 1.02,
    rz: 1.02,
    sides: 8,
    spin: Math.PI / 8,
    scale: 0.91,
    width: 0.133,
  })
  a.rail(
    '车压底线',
    [q(1.52, -0.78, 0.37), q(0.73, -0.83, 0.56), q(0.24, -0.81, 0.37)],
    [2, 0.088],
    0.25,
    gold,
    { width: 0.133 }
  )
  for (let i = 0; i < 8; i++) {
    const d = ((i + 0.5) * Math.PI) / 4
    a.debris(
      '八角晶棱 ' + i,
      q(Math.cos(d) * 1.8, Math.sin(d) * 1.8, 0.12),
      [3, -0.029 + 0.006 * i],
      0.18,
      frost,
      { direction: d, spread: 0.16, count: 5, speed: 0.52, height: 0.67, kind: 'shard' }
    )
  }
}

function net(a: Craft) {
  a.rail(
    '钓丝斜出',
    [
      q(1.95, 0.66, 0.35),
      q(1.6, 0.67, 0.64),
      q(1.27, 0.65, 0.85),
      q(1.15, 0.39, 0.77),
      q(0.88, 0.07, 0.54),
      q(0.65, 0.03, 0.34),
      q(0.48, -0.03, 0.39),
      q(0.5, 0.28, 0.49),
      q(0.72, 0.26, 0.51),
    ],
    [1, -0.018],
    0.363,
    frost,
    { width: 0.125, tail: 0.83, echo: true }
  )
  a.pulse('水环只在退路', q(0.66, 0.03, 0.043), [2, -0.05], 0.36, aqua, {
    rx: 0.85,
    rz: 0.69,
    sides: 35,
    open: 0.86,
    spin: 0.86,
    width: 0.147,
    bright: 0.88,
  })
  a.pulse('反卷水纹', q(0.66, 0.03, 0.051), [2, 0.04], 0.3, frost, {
    rx: 0.89,
    rz: 0.89,
    sides: 34,
    open: 0.7,
    spin: 2.1,
    width: 0.104,
    bright: 0.79,
  })
  a.rail(
    '远车收底',
    [q(-1.94, -0.64, 0.39), q(-1.27, -0.67, 0.66), q(-0.53, -0.65, 0.64), q(0.32, -0.64, 0.36)],
    [2, 0.035],
    0.256,
    gold,
    { width: 0.146, tail: 0.71 }
  )
  a.debris('薄浪飞珠', q(0.65, 0.01, 0.16), [3, -0.124], 0.285, aqua, {
    direction: 1.24,
    spread: 2.37,
    count: 33,
    kind: 'rain',
    speed: 1.09,
    height: 0.95,
    flick: 0.42,
  })
}

function cliff(a: Craft) {
  a.rail(
    '左悬臂负起风',
    [q(0.358, 1.258, 0.65), q(-0.4, 1.25, 0.78), q(-0.78, 0.78, 0.77), q(-1.28, 0.23, 0.7)],
    [0, -0.056],
    0.25,
    frost,
    { width: 0.122, tail: 0.77 }
  )
  a.rail(
    '右悬臂保住车',
    [
      q(0.36, 1.25, 0.66),
      q(0.34, 0.63, 0.79),
      q(0.34, 0.21, 0.85),
      q(-0.02, -0.37, 0.76),
      q(-0.44, -0.8, 0.69),
    ],
    [2, -0.143],
    0.266,
    frost,
    { width: 0.15, tail: 0.77 }
  )
  a.rail(
    '凌空拉轨换柱',
    [
      q(1.94, -0.817, 0.74),
      q(1.09, -0.86, 0.87),
      q(0.3, -0.86, 0.95),
      q(-0.43, -0.82, 0.83),
      q(-1.79, -0.82, 0.68),
    ],
    [2, -0.096],
    0.291,
    red,
    { width: 0.172, tail: 0.71 }
  )
  a.debris('坠入承口的铜屑', q(-0.46, -0.75, 0.69), [2, -0.028], 0.25, gold, {
    direction: 1.71,
    spread: 0.98,
    count: 29,
    speed: 0.89,
    height: 0.49,
    kind: 'shard',
  })
  a.debris('栏杆向两边回震', q(-1.22, -0.87, 0.73), [3, -0.026], 0.24, frost, {
    direction: 3.11,
    spread: 1.53,
    count: 18,
    kind: 'rain',
    speed: 0.55,
    height: 0.61,
  })
}

function thunder(a: Craft) {
  a.pulse('开晷的两叶低光', q(-0.4, 0.1, 0.05), [1, -0.078], 0.303, violet, {
    rx: 1.38,
    rz: 1.21,
    sides: 34,
    open: 0.56,
    spin: 1.9,
    width: 0.167,
    bright: 0.85,
  })
  a.rail(
    '闪马脱离原炮路',
    [q(-0.42, -0.18, 0.36), q(0.06, -0.2, 1.25), q(0.69, -0.52, 1.19), q(1.26, -0.81, 0.39)],
    [1, -0.104],
    0.308,
    frost,
    { width: 0.181, tail: 0.77 }
  )
  a.rail(
    '双将: 马的一路',
    [q(1.26, -0.81, 0.35), q(0.61, -0.81, 0.68), q(0.42, -1.16, 0.59), q(-0.09, -1.48, 0.39)],
    [2, 0.012],
    0.269,
    frost,
    { width: 0.143, tail: 1.1 }
  )
  a.rail(
    '双将: 炮的一路',
    [
      q(-0.4, 1.37, 0.41),
      q(-0.72, 0.62, 1.3),
      q(-0.73, -0.01, 1.1),
      q(-0.64, -0.77, 0.75),
      q(-0.4, -1.09, 0.39),
    ],
    [2, -0.004],
    0.287,
    gold,
    { width: 0.181, tail: 1.02 }
  )
  a.pulse('综合色在两线交会', [-0.4, 0.45, -1.11], [3, -0.021], 0.2, violet, {
    rx: 0.7,
    rz: 0.68,
    open: 0.73,
    plane: 'upright',
    spin: 0.45,
    width: 0.169,
    bright: 1.16,
  })
  for (const [i, c] of [gold, frost].entries())
    a.debris('双簇落花 ' + i, q(-0.4, -1.17, 0.33), [3, -0.017], 0.215, c, {
      direction: -0.63 - i * 1.99,
      spread: 0.67,
      count: 26,
      kind: 'shard',
      speed: 0.89,
      height: 1.05,
    })
}

function clamp(a: Craft) {
  a.rail(
    '对岸车钳先占前路',
    [q(2.03, 0.31, 0.38), q(0.94, 0.31, 0.54), q(0.11, 0.31, 0.43), q(-0.63, 0.31, 0.35)],
    [0, -0.015],
    0.308,
    aqua,
    { width: 0.164, tail: 0.91, echo: true }
  )
  a.rail(
    '炮沿桥座进底',
    [q(-2.01, 1.2, 0.38), q(-2.05, 0.45, 0.57), q(-2.02, -0.09, 0.6), q(-2.01, -0.63, 0.44)],
    [1, -0.012],
    0.268,
    red,
    { width: 0.142 }
  )
  a.rail(
    '压水的高拱火索',
    [
      q(-1.72, -0.865, 0.48),
      q(-1.45, -0.9, 1.3),
      q(-0.58, -0.86, 1.65),
      q(0.03, -0.865, 1.17),
      q(0.43, -0.865, 0.54),
    ],
    [2, -0.109],
    0.305,
    gold,
    { width: 0.191, tail: 0.89, echo: true }
  )
  a.pulse('水下错珠回纹', q(0.06, 0.03, 0.073), [2, 0.059], 0.31, frost, {
    rx: 1.66,
    rz: 1.39,
    sides: 45,
    open: 0.64,
    spin: 0.62,
    width: 0.125,
    bright: 0.85,
  })
  a.debris('合璧清润落水', q(0.48, -0.86, 0.52), [3, -0.055], 0.27, gold, {
    direction: 0.74,
    spread: 1.46,
    count: 30,
    kind: 'rain',
    speed: 0.91,
    height: 1.02,
  })
}

function blaze(a: Craft) {
  a.rail(
    '槽底车刃',
    [
      q(-0.42, 1.98, 0.31),
      q(-0.4, 1.18, 0.43),
      q(-0.41, 0.33, 0.44),
      q(-0.4, -0.63, 0.34),
      q(-0.4, -1.2, 0.19),
    ],
    [1, -0.146],
    0.36,
    red,
    { width: 0.159, tail: 0.74 }
  )
  a.rail(
    '马蹄斜掠三路线',
    [
      q(0.4, 0.38, 0.24),
      q(-0.34, 0.42, 0.53),
      q(-0.79, 0.23, 0.79),
      q(-1.19, -0.42, 0.42),
      q(-1.2, -0.69, 0.46),
      q(0.09, -1.06, 0.36),
    ],
    [1, 0.089],
    0.39,
    gold,
    { width: 0.183, tail: 0.73 }
  )
  for (const i of [0, 1, 2])
    a.debris(
      '卧槽飞起砖屑 ' + i,
      q(-1.2 + i * 0.29, -0.45 - i * 0.2, 0.21),
      [2, -0.089 + i * 0.047],
      0.287,
      i ? red : gold,
      { direction: 2.9 + i * 0.65, spread: 0.74, count: 17, kind: 'ember', speed: 0.9, height: 0.68 }
    )
  a.rail(
    '宫墙后边的斜火',
    [q(-1.55, -1.775, 0.41), q(-0.82, -1.78, 0.58), q(-0.07, -1.76, 0.64), q(1.16, -1.77, 0.49)],
    [3, -0.087],
    0.25,
    gold,
    { width: 0.146, bright: 0.89 }
  )
}

function chain(a: Craft) {
  // 方匣以闭合四边预告；真正攻击只在 e8 守子架起以后出现。
  for (const [i, rot] of [0, Math.PI * 0.5].entries()) {
    a.pulse('榫匣沉锁 ' + (i + 1), q(-0.093, -0.49, 0.089), [0, 0.019 + i * 0.142], 0.296, i ? red : gold, {
      rx: 1.6,
      rz: 1.49,
      sides: 4,
      open: 1,
      spin: Math.PI / 4 + rot,
      width: 0.146,
      bright: 0.82,
    })
    a.debris('断续金扣 ' + i, q(-1.18 + i * 2.15, -0.48, 0.16), [1, -0.043 - i * 0.067], 0.22, red, {
      direction: i ? 0 : Math.PI,
      spread: 0.52,
      kind: 'shard',
      count: 17,
      speed: 0.7,
      height: 0.71,
    })
  }
  a.rail(
    '炮身插进门轴',
    [q(1.62, 1.488, 0.27), q(0.76, 1.49, 0.56), q(0.27, 1.49, 0.43), q(-0.09, 1.46, 0.38)],
    [1, -0.027],
    0.246,
    red,
    { width: 0.151, tail: 0.72 }
  )
  a.rail(
    '过唯一炮架落锁',
    [
      q(-0.09, 1.13, 0.42),
      q(0.38, 0.47, 1.01),
      q(0.417, -0.48, 1.2),
      q(0.39, -0.85, 0.796),
      q(0.28, -1.32, 0.37),
    ],
    [2, 0.01],
    0.294,
    gold,
    { width: 0.167, tail: 0.84 }
  )
  a.debris('榫眼打紧', q(0.27, -1.25, 0.39), [3, -0.054], 0.23, gold, {
    direction: 0.82,
    spread: 0.7,
    count: 36,
    speed: 0.61,
    height: 0.93,
    kind: 'shard',
  })
}

function cross(a: Craft) {
  // 下方为牵制束，必须停在 e8 一列。上方则越 f9 到底线主将。
  for (const s of [-1, 1]) {
    a.rail(
      '纵综框 ' + s,
      [
        q(-1.095 + s * 0.23, 1.3, 0.15),
        q(-1.095 + s * 0.3, 0.58, 0.29),
        q(-1.095 + s * 0.32, -0.1, 0.38),
        q(-1.095 + s * 0.29, -0.74, 0.23),
      ],
      [0, 0.028 + s * 0.034],
      0.39,
      frost,
      { width: 0.107, tail: 0.72 }
    )
    a.debris('综框扣眼 ' + s, q(-1.09 + s * 0.28, -0.64, 0.22), [1, -0.02 + s * 0.034], 0.234, aqua, {
      direction: s > 0 ? 0 : 3.14,
      spread: 0.5,
      count: 12,
      speed: 0.57,
    })
  }
  a.rail(
    '梭走纵梁',
    [q(1.44, 0.79, 0.26), q(1.48, 0.11, 0.47), q(1.44, -0.65, 0.56), q(1.44, -1.38, 0.38)],
    [1, 0.037],
    0.251,
    violet,
    { width: 0.13, tail: 0.81 }
  )
  a.rail(
    '横轴炮跃 f9',
    [
      q(1.08, -1.36, 0.42),
      q(0.45, -1.13, 0.86),
      q(-0.12, -1.112, 1.1),
      q(-0.44, -1.18, 0.65),
      q(-0.67, -1.35, 0.4),
    ],
    [2, 0.012],
    0.263,
    gold,
    { width: 0.173, tail: 0.9 }
  )
  a.debris('绞交出两侧的金屑', q(-0.67, -1.35, 0.38), [3, -0.05], 0.254, gold, {
    direction: 1.97,
    spread: 1.22,
    count: 31,
    speed: 0.85,
    height: 0.71,
    kind: 'rain',
  })
}

function trigram(a: Craft) {
  // 只撤桥、封出路；不出现飞向 f9 的攻击光、不亮将领脚下。
  a.rail(
    '前桥上浮的断续冷光',
    [q(-2.06, 0.83, 0.3), q(-1.51, 0.83, 0.62), q(-1.1, 0.83, 0.53), q(-0.73, 0.81, 0.41)],
    [1, -0.038],
    0.277,
    ink,
    { width: 0.141, bright: 0.9 }
  )
  a.rail(
    '西渡口退卷',
    [q(-0.35, -0.955, 0.32), q(-0.1, -0.955, 0.36), q(0.08, -0.95, 0.42), q(0.39, -0.955, 0.34)],
    [2, -0.066],
    0.2,
    aqua,
    { width: 0.125, negative: true, bright: 0.79 }
  )
  a.rail(
    '南渡口沉桥',
    [q(1.09, 0.03, 0.33), q(1.09, 0.21, 0.44), q(1.07, 0.36, 0.46), q(1.09, 0.61, 0.34)],
    [2, 0.023],
    0.224,
    frost,
    { width: 0.138, bright: 0.79 }
  )
  a.debris('冷桥沉没 · 左', q(-0.06, -0.96, 0.28), [2, 0.05], 0.23, ink, {
    direction: 3.14,
    spread: 1.39,
    kind: 'dust',
    count: 19,
    speed: 0.53,
    height: 0.35,
  })
  a.debris('冷桥沉没 · 下', q(1.09, 0.28, 0.17), [3, -0.088], 0.2, ink, {
    direction: 1.57,
    spread: 0.9,
    kind: 'dust',
    count: 21,
    speed: 0.59,
    height: 0.28,
  })
}

function lotus(a: Craft) {
  for (const [i, x, z] of [
    [0, -0.62, 1.1],
    [1, 0.552, 1.46],
    [2, 1.724, 1.547],
  ]) {
    a.rail(
      '织口丝光 ' + i,
      [q(x, z - 0.31, 0.26), q(x - 0.13, 0.18, 0.43), q(x + 0.11, -0.66, 0.36), q(x, -1.17, 0.23)],
      [i === 0 ? 1 : 0, 0.025 + i * 0.047],
      0.293,
      i === 2 ? aqua : gold,
      { width: 0.106, tail: 0.9, bright: i === 2 ? 0.7 : 0.91 }
    )
  }
  a.rail(
    '横向兵梭借根',
    [q(-1.79, -1.335, 0.34), q(-1.26, -1.26, 0.69), q(-0.64, -1.33, 0.47), q(-0.16, -1.335, 0.31)],
    [2, -0.112],
    0.333,
    red,
    { width: 0.167, tail: 0.84, echo: true }
  )
  a.debris('抽出的琥珀金线', q(-0.6, -1.31, 0.28), [2, 0.075], 0.303, gold, {
    direction: 2.19,
    spread: 1.91,
    count: 29,
    speed: 0.88,
    height: 1.14,
    kind: 'petal',
  })
  a.rail(
    '纬线拉紧后静止',
    [q(-1.95, -1.41, 0.24), q(-1.07, -1.41, 0.36), q(0.34, -1.41, 0.41), q(1.86, -1.41, 0.22)],
    [3, -0.051],
    0.245,
    gold,
    { width: 0.115, bright: 0.78 }
  )
}

function generic(a: Craft) {
  // 非将杀谱型：扇面后展开透光，飞墨仍沿纸边，不编造攻将路线。
  a.rail(
    '递卷的扇骨',
    [q(-1.23, 0.2, 0.11), q(-0.68, 0.26, 0.39), q(0, 0.301, 0.52), q(0.68, 0.26, 0.42), q(1.23, 0.2, 0.14)],
    [1, -0.106],
    0.327,
    gold,
    { width: 0.112, tail: 1.4 }
  )
  for (const s of [-1, 1]) {
    a.rail(
      '山脊外缘的回锋 ' + s,
      [
        q(0, 0, 0.18),
        q(s * 0.75, -0.01, 1.01),
        q(s * 1.66, -0.28, 1.66),
        q(s * 2.29, -0.55, 2.03),
        q(s * 1.7, -0.64, 2.44),
        q(s * 0.29, -0.74, 2.59),
      ],
      [1, 0.043 + s * 0.032],
      0.37,
      s < 0 ? frost : gold,
      { width: 0.195, tail: 0.91 }
    )
    a.debris('扇纸飞纤 ' + s, q(s * 1.65, -0.41, 1.65), [2, -0.059 + s * 0.022], 0.328, paper, {
      kind: 'petal',
      count: 19,
      direction: s < 0 ? 3.22 : -0.15,
      spread: 0.69,
      speed: 0.52,
      height: 0.92,
    })
  }
  a.rail(
    '笔锋收成山河',
    [
      q(-2.05, -0.49, 1.74),
      q(-1.34, -0.74, 2.37),
      q(-0.52, -0.88, 2.7),
      q(0.46, -0.87, 2.69),
      q(1.44, -0.69, 2.36),
      q(2.01, -0.43, 1.76),
    ],
    [3, -0.063],
    0.252,
    gold,
    { width: 0.141, tail: 1.28, bright: 0.83 }
  )
}

const scores: Record<string, (a: Craft) => void> = {
  twin,
  seal,
  gaze,
  echo,
  rider,
  gate,
  tiger,
  octagon,
  net,
  cliff,
  thunder,
  clamp,
  blaze,
  chain,
  cross,
  trigram,
  lotus,
  generic,
}

export function kinetic(scene: Scene, root: Group, passage: Passage, id: string) {
  const score = Object.hasOwn(scores, id) ? scores[id] : generic
  const kit = new Craft(scene, root, passage, id)
  score(kit)
  coda(kit, id)
  return kit
}
