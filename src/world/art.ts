import * as T from 'three'

export const scenes = {
  dawn: {
    title: '听竹山房',
    sub: '青瓷 · 竹影 · 金丝楠',
    short: '听竹',
    ink: '#552a16',
    grain: ['#ebbd79', '#ffe0a2', '#cc9151'],
    edge: '#682b13',
    gold: '#d6a059',
    light: '#fff3db',
    shade: '#faead4',
    dark: '#183334',
    pale: '#fff2d6',
  },
  dusk: {
    title: '赤壁烽烟',
    sub: '战旗 · 火鼎 · 红酸枝',
    short: '赤壁',
    ink: '#38170c',
    grain: ['#cf8b59', '#f2bb7c', '#99572f'],
    edge: '#441c18',
    gold: '#ffb65e',
    light: '#ffe0ba',
    shade: '#ffcab4',
    dark: '#2b1d20',
    pale: '#ffdfae',
  },
  moon: {
    title: '云阙月华',
    sub: '河灯 · 玉莲 · 青玉案',
    short: '月华',
    ink: '#183f49',
    grain: ['#a6c7bf', '#d9e7d8', '#6ba4a3'],
    edge: '#163642',
    gold: '#d8b575',
    light: '#e9f6ff',
    shade: '#c1e0ff',
    dark: '#112944',
    pale: '#f3f7fc',
  },
}
export type SceneKey = keyof typeof scenes
export const GX = 9.26,
  GZ = 10.76
export const TAU = 2 * Math.PI
export function rng(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}
export function paper(w: number, h = w) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')!
}
export function mapOf(ctx: CanvasRenderingContext2D, aniso = 4) {
  const map = new T.CanvasTexture(ctx.canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = aniso
  return map
}
export function softSpot(tint = 'rgba(25,9,1,', core = 0.72) {
  const c = paper(128)
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [k, v] of [
    [0, 1],
    [0.49, 0.92],
    [0.67, 0.57],
    [0.83, 0.15],
    [1, 0],
  ])
    g.addColorStop(k, tint + v * core + ')')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  return mapOf(c, 1)
}
// Wood growth bands are cross sections of nested, locally deformed rings.
// Long fibres, diffuse pores and fine ray flecks break the regular pattern.
function grain(c: CanvasRenderingContext2D, key: SceneKey) {
  const { width: w, height: h } = c.canvas,
    random = rng(711)
  const a = scenes[key],
    sea = key === 'moon'
  const g = c.createLinearGradient(0.22 * w, 0, 0.7 * w, h)
  for (const [t, color] of [
    [0, a.grain[0]],
    [0.38, a.grain[1]],
    [0.74, a.grain[0]],
    [1, a.grain[2]],
  ] as [number, string][])
    g.addColorStop(t, color)
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  c.save()
  for (let z = -200; z < h + 200; z += random() * 2 + 0.45) {
    const k = 30 * Math.sin(z * 0.005) + 70 * Math.cos(z * 0.012),
      span = random() * 1.3 + 0.15
    c.strokeStyle =
      (random() > 0.66 ? 'rgba(255,255,221,' : 'rgba(97,47,18,') + random() * (sea ? 0.022 : 0.09) + ')'
    c.lineWidth = span
    c.beginPath()
    for (let x = -5; x < w + 18; x += 10) {
      const y =
        z +
        Math.sin(x * 0.0027 + Math.sin(z * 0.009) * 0.4) * k * 0.36 +
        Math.cos(x * 0.012 + z * 0.023) * 3 +
        2 * Math.sin(0.03 * x + z * 0.02) +
        1.6 * random()
      if (x === -5) c.moveTo(x, y)
      else c.lineTo(x, y)
    }
    c.stroke()
  }
  c.restore()
  const img = c.getImageData(0, 0, w, h),
    bytes = img.data
  for (let y = 0; y < h; y++) {
    const dy = y / h
    for (let x = 0; x < w; x++) {
      const dx = x / w,
        idx = (y * w + x) * 4
      const dist = Math.min(dx, dy, 1 - dy, 1 - dx)
      const wave = Math.sin(17 * dx + Math.sin(23 * dy) + Math.cos(16 * dx + 21 * dy))
      const dark = 40 * Math.exp(-Math.max(0, dist) * 68)
      const pores = (random() + random() - 1) * 11
      const v = pores + wave * 2.1 - dark + Math.sin(6 * dy + dx * 5) * 3
      bytes[idx] += v
      bytes[idx + 1] += v
      bytes[idx + 2] += v * 0.91
    }
  }
  c.putImageData(img, 0, 0)
}
function engraving(c: CanvasRenderingContext2D, key: SceneKey) {
  c.strokeStyle = scenes[key].ink
  c.fillStyle = scenes[key].ink
  c.lineCap = 'round'
  c.lineJoin = 'round'
  const path = (pts: number[], line = 0.017) => {
    c.lineWidth = line
    c.beginPath()
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
    c.stroke()
  }
  c.save()
  // Lightly engraved water and distant ridges, deliberately confined to the river.
  c.globalAlpha = 0.17
  const r = rng(731)
  for (let j = 0; j < 3; j++) {
    const y = 0.035 + j * 0.105
    c.beginPath()
    c.moveTo(-4, 0.44)
    for (let i = 0; i <= 350; i++) {
      const x = (i / 350) * 8 - 4
      c.lineTo(
        x,
        y +
          0.1 * Math.sin(x * 3 + j * 2.3) +
          0.071 * Math.sin(x * 8 + 4 * j) +
          0.044 * Math.sin(x * 19 + 11 * j) +
          r() * 0.05
      )
    }
    c.lineTo(4, 0.44)
    c.closePath()
    c.fill()
    c.globalAlpha *= 0.7
  }
  c.globalAlpha = 0.41
  for (let i = 0; i < 150; i++) {
    const x = r() * 7.85 - 3.95,
      y = 0.21 + r() * 0.23
    path([x, y, Math.min(3.94, x + 0.06 + r() * 0.32), y], 0.005)
  }
  c.restore()
  c.shadowColor = '#ffedbe'
  c.shadowBlur = 0.75
  c.shadowOffsetY = 1.6
  for (let j = 0; j < 10; j++) path([-4, j - 4.5, 4, j - 4.5], 0.019)
  for (let i = -4; i <= 4; i++) {
    path([i, -4.5, i, -0.5])
    path([i, 0.5, i, 4.5])
  }
  for (const v of [-1, 1]) {
    path([4 * v, -0.5, 4 * v, 0.5])
    path([-1, 4.5 * v, 1, 2.5 * v])
    path([1, 4.5 * v, -1, 2.5 * v])
    for (const [x, z] of [
      [-3, 2.5],
      [3, 2.5],
      [-4, 1.5],
      [-2, 1.5],
      [0, 1.5],
      [2, 1.5],
      [4, 1.5],
    ]) {
      for (const dx of [-1, 1])
        for (const dz of [-1, 1]) {
          if (Math.abs(x + dx * 0.21) > 4) continue
          path(
            [
              x + 0.215 * dx,
              v * z + 0.063 * dz,
              x + 0.063 * dx,
              v * z + 0.063 * dz,
              x + 0.063 * dx,
              v * z + 0.215 * dz,
            ],
            0.024
          )
        }
    }
  }
  c.lineWidth = 0.044
  c.strokeRect(-4.086, -4.586, 8.172, 9.172)
  c.lineWidth = 0.012
  c.strokeRect(-4.143, -4.643, 8.286, 9.286)
  c.shadowColor = 'transparent'
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      c.save()
      c.scale(a, b)
      c.translate(-4.565, -5.315)
      path([0, 1.2, 0, 0, 0.89, 0], 0.018)
      path(
        [0, 0.45, 0.21, 0.45, 0.21, 0.21, 0.08, 0.21, 0.08, 0.31, 0.35, 0.31, 0.35, 0.09, 0.55, 0.09, 0.55, 0],
        0.019
      )
      c.restore()
    }
  c.save()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '0.71px Brush, KaiTi, serif'
  c.shadowColor = 'rgba(255,247,208,.87)'
  c.shadowOffsetY = 2
  for (const [i, char] of [...'楚河汉界'].entries()) {
    c.save()
    c.translate([-2.52, -1.47, 1.47, 2.52][i], 0.025)
    c.rotate([-0.045, 0.023, -0.045, 0.04][i])
    c.fillText(char, 0, 0)
    c.restore()
  }
  c.restore()
}
export function boardSkin(key: SceneKey) {
  const ctx = paper(1920, 2140)
  grain(ctx, key)
  ctx.translate(960, 1070)
  ctx.scale(1920 / GX, 2140 / GZ)
  engraving(ctx, key)
  return mapOf(ctx, 8)
}
export function coordinates(flip: boolean, key: SceneKey) {
  const c = paper(1900, 2118)
  c.translate(950, 1059)
  c.scale(1900 / GX, 2118 / GZ)
  c.fillStyle = scenes[key].ink
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  c.globalAlpha = 0.87
  for (let x = 0; x < 9; x++) {
    for (const v of [-1, 1]) {
      c.save()
      c.translate(x - 4, v * 5.2)
      if (flip) c.rotate(Math.PI)
      c.font = v === 1 ? 'bold .204px Kai,serif' : 'bold .205px Georgia'
      c.fillText(v === 1 ? '九八七六五四三二一'[x] : String(x + 1), 0, 0)
      c.restore()
    }
  }
  return mapOf(c)
}
export function marble(isBlack: boolean) {
  const c = paper(256),
    r = rng(948)
  c.fillStyle = isBlack ? '#fbffff' : '#fffaf3'
  c.fillRect(0, 0, 256, 256)
  for (let k = 0; k < 170; k++) {
    c.beginPath()
    const x = r() * 256,
      y = r() * 256
    c.moveTo(x, y)
    c.bezierCurveTo(x + 25, y - 50, x + 70, y - 40, x + 130, y - 163)
    c.strokeStyle = isBlack ? '#85adc312' : '#cf9a5b10'
    c.lineWidth = r() * 2
    c.stroke()
  }
  return mapOf(c)
}
export function studio() {
  const c = paper(512, 256)
  const g = c.createLinearGradient(0, 0, 0, 256)
  for (const [v, color] of [
    [0, '#bbcbd1'],
    [0.33, '#7f8580'],
    [0.49, '#29302c'],
    [0.53, '#9b7657'],
    [1, '#5c4836'],
  ] as [number, string][])
    g.addColorStop(v, color)
  c.fillStyle = g
  c.fillRect(0, 0, 512, 256)
  c.fillStyle = '#fffff3'
  c.fillRect(33, 36, 127, 45)
  c.fillRect(345, 60, 84, 22)
  for (let i = 0; i < 6; i++) c.fillRect(202 + i * 14, 70, 8, 44)
  const env = mapOf(c)
  env.mapping = T.EquirectangularReflectionMapping
  return env
}
