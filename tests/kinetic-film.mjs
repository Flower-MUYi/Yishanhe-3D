// Browser-side fixture for the shipped cinematic modules; deliberately no live
// board, old effects, or camera cutouts. A fresh WebGL context owns its assets.
import * as T from 'three'
import { makeFilm } from '../src/world/film.ts'
import { release } from '../src/world/forms.ts'
import { filmCatalogue, studyPosition } from '../src/game/studies.ts'
import { line, step, tail } from '../src/game/match.ts'
import { fromUci, general, uci } from '../src/game/rules.ts'

const filmKeys = [
  'twin',
  'seal',
  'gaze',
  'echo',
  'rider',
  'gate',
  'tiger',
  'octagon',
  'net',
  'cliff',
  'thunder',
  'clamp',
  'blaze',
  'chain',
  'cross',
  'trigram',
  'lotus',
  'generic',
]
const needed = [
  'h8',
  'd9 e8 f9',
  'e9 f0',
  'e5',
  'e7',
  'e3 e6 e8',
  'c7',
  'd7',
  'g7',
  'g7',
  'e2 e6',
  'c9 i8',
  'd4 e8 f9',
  'd9 d7 e8 f7 f9',
  'e2 e6 e8 f9',
  '',
  'd5 e4 e8 f0',
  '',
]
const note = [
  '并列双梭，分开标出攻线和封路',
  '三道宫锁闭合，侧马将军',
  '帅车共轴，将不能吃车',
  '金光依次穿过炮环，隔前炮将军',
  '马守两翼，为身后炮搭架',
  '中炮锁住守子，底车横闩',
  '侧马护车并看住将前一格',
  '宫角马锁出口，车压底线',
  '高马钩住宫心，远车横将',
  '车吃马落位，另一马护车',
  '马跳开炮路，两道攻击同时到达',
  '炮隔底兵，车封将前',
  '马从侧面将军，车守另一侧的宫门',
  '宫中守子堵路，又成炮架',
  '底炮隔士将军，中炮只牵制',
  '撤去两条退路，将并未受攻',
  '底兵横进，车护兵、牵制敌车，帅封路',
  '山水扇收篇，不套用特定棋形',
]
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
r.shadowMap.enabled = false
const context = (w, h) => {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas.getContext('2d', { willReadFrequently: true })
}
const meter = context(80, 45)
const sheet = context(2280, 3180)
sheet.fillStyle = '#101820'
sheet.fillRect(0, 0, 2280, 3180)
sheet.font = 'bold 54px "Microsoft YaHei", sans-serif'
sheet.fillStyle = '#fff0d6'
sheet.fillText('弈山河 · 十八幕绝杀动效', 55, 81)
sheet.font = '22px "Microsoft YaHei", sans-serif'
sheet.fillStyle = '#bfcfd6'
sheet.fillText('真实 WebGL 画面｜逐式选取动效与棋理同时可读的一帧', 55, 128)
const squareName = (sq) => uci({ from: sq, to: sq }).slice(0, 2)
const max = (xs, fn) => xs.reduce((a, x) => Math.max(a, fn(x)), 0)

function sample() {
  meter.drawImage(r.domElement, 0, 0, 80, 45)
  return meter.getImageData(0, 0, 80, 45).data
}
function diff(a, b) {
  let total = 0,
    strong = 0
  for (let i = 0; i < a.length; i += 4) {
    const d = (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3
    total += d
    if (d > 22) strong++
  }
  return { average: total / (a.length / 4), strong: strong / (a.length / 4) }
}
function counts(group) {
  let mesh = 0,
    vertices = 0
  group?.traverseVisible((o) => {
    const a = o.geometry?.attributes?.position
    if (a) {
      mesh++
      vertices += a.count * (o.count ?? 1)
    }
  })
  return { mesh, vertices }
}
function dispose(o) {
  const list = new Set()
  o.scene.traverse((n) => {
    if (n.shadow) list.add(n.shadow)
  })
  list.forEach((item) => item.dispose())
  release(o.scene)
  r.renderLists.dispose()
}
function toSheet(study, i, t) {
  const x = 30 + (i % 3) * 750,
    y = 166 + Math.floor(i / 3) * 499
  sheet.fillStyle = '#1b2630'
  sheet.fillRect(x, y, 720, 475)
  sheet.drawImage(r.domElement, x + 20, y + 18, 680, 383)
  sheet.fillStyle = '#f1d5a0'
  sheet.font = 'bold 21px "Microsoft YaHei", sans-serif'
  sheet.fillText(String(i + 1).padStart(2, '0') + '  ' + study.name, x + 20, y + 432)
  sheet.fillStyle = '#c7d1d3'
  sheet.font = '15px "Microsoft YaHei", sans-serif'
  sheet.fillText(note[i], x + 20, y + 457)
  sheet.textAlign = 'right'
  sheet.fillText('进度 ' + Math.round(t * 100) + '%', x + 698, y + 433)
  sheet.textAlign = 'left'
}
// Diagnostic for widespread, abrupt positive/negative luminance reversals.
// Contrast and duration checks here are not a statutory photosensitivity test.
function reversal(series) {
  let most = 0,
    broad = 0,
    saturated = 0
  for (let i = 2; i < series.length; i++) {
    const a = series[i - 2],
      b = series[i - 1],
      c = series[i]
    let opposite = 0,
      bouncedRed = 0
    const l = (s, j) => s[j] * 0.2126 + s[j + 1] * 0.7152 + s[j + 2] * 0.0722
    const red = (s, j) => s[j] > 120 && s[j] > 1.6 * (s[j + 1] + s[j + 2])
    for (let n = 0; n < a.length; n += 4) {
      const from = l(b, n) - l(a, n),
        to = l(c, n) - l(b, n)
      if (from * to < 0 && Math.min(Math.abs(from), Math.abs(to)) > 26) opposite++
      if (red(b, n) !== red(a, n) && red(c, n) === red(a, n) && Math.min(Math.abs(from), Math.abs(to)) > 16)
        bouncedRed++
    }
    const pixels = a.length / 4
    most = Math.max(most, opposite / pixels)
    saturated = Math.max(saturated, bouncedRed / pixels)
    if (opposite > pixels * 0.25 || bouncedRed > pixels * 0.25) broad++
  }
  return { most, saturated, broad }
}

export function run(i) {
  const s = filmCatalogue[i]
  if (filmKeys[i] !== s.id) throw Error('catalogue mismatch: ' + s.id)
  const p = studyPosition(s)
  const frame = tail(step(line(p), s.move))
  const g = general(frame.pos.board, frame.pos.turn)
  const loser = frame.pos.board[g]
  const heard = []
  const film = makeFilm(s, loser, null, (p) => heard.push(p))
  const fx = film.scene.getObjectByName('kinetics')
  const parts = []
  film.scene.getObjectByName('miniature').traverse((o) => {
    if (o.userData.square) parts.push(o)
  })
  const check = Array.from(
    new Set([squareName(g), squareName(s.move.to), ...needed[i].split(' ').filter(Boolean)])
  )
  const squareValid = parts.every((o) => frame.pos.board[fromUci(o.userData.square.repeat(2)).from])
  const targetMissing =
    s.id === 'generic' ? [] : check.filter((q) => !parts.some((o) => o.userData.square === q))
  let goodGeometry = true
  const used = new Set()
  function draw(t, w, h, reduced = false, audible = false, clip) {
    if (r.domElement.width !== w || r.domElement.height !== h) r.setSize(w, h, false)
    film.draw(t, w / h, audible, clip, reduced)
    r.render(film.scene, film.camera)
    film.scene.traverseVisible((o) => {
      if (!o.matrixWorld.elements.every(Number.isFinite)) goodGeometry = false
      if (o.geometry && !used.has(o.geometry)) {
        used.add(o.geometry)
        for (const a of Object.values(o.geometry.attributes))
          if (!a.array.every(Number.isFinite)) goodGeometry = false
      }
    })
    return sample()
  }
  const rapid = []
  for (let j = 0; j <= 72; j++) rapid.push(draw(j / 72, 192, 108, false, true))
  const pairs = []
  for (const t of [0.13, 0.28, 0.39, 0.5, 0.59, 0.65, 0.7, 0.75, 0.79, 0.83, 0.87, 0.92, 0.96]) {
    const normal = draw(t, 336, 189)
    const full = counts(fx)
    if (fx) fx.visible = false
    r.render(film.scene, film.camera)
    const clean = sample()
    if (fx) fx.visible = true
    const low = draw(t, 336, 189, true)
    const reduced = counts(fx)
    const energy = diff(normal, clean)
    const energyLow = diff(low, clean)
    pairs.push({ t, energy, energyLow, compare: diff(normal, low), full, reduced })
  }
  const brightest = (a, b) => (b.energy.average > a.energy.average ? b : a)
  const best = pairs.reduce(brightest)
  const climax = pairs.filter((p) => p.t >= 0.59).reduce(brightest)
  const pick = climax.energy.average > 0.53 * best.energy.average ? climax.t : best.t
  r.shadowMap.enabled = true
  r.shadowMap.needsUpdate = true
  const poster = draw(pick, 680, 383)
  toSheet(s, i, pick)
  draw(0.15, 390, 844, true)
  draw(0.99, 568, 320, false, false, { top: 0.11, bottom: 0.82 })
  const rebuilt = draw(pick, 680, 383)
  const seek = diff(poster, rebuilt)
  r.shadowMap.enabled = false
  const opacitySafe = { out: [], congestion: [] }
  const ids = parts.map((o) => o.userData.square)
  for (const [w, h, clip] of [
    [568, 320, { top: 0.105, bottom: 0.825 }],
    [390, 844, { top: 0.13, bottom: 0.9 }],
  ]) {
    draw(Math.max(0.78, pick), w, h, false, false, clip)
    for (const [i, o] of parts.entries()) {
      const q = o.getWorldPosition(new T.Vector3()).project(film.camera)
      const y = (1 - q.y) / 2
      if (Math.abs(q.x) > 0.97 || y < clip.top - 0.03 || y > clip.bottom + 0.035)
        opacitySafe.out.push([w, h, ids[i], q.x, y])
    }
    if (!parts.length) continue
    const initial = sample()
    for (const o of parts) {
      const visible = o.visible
      o.visible = false
      r.render(film.scene, film.camera)
      const delta = diff(initial, sample())
      o.visible = visible
      if (delta.strong < 0.00055) opacitySafe.congestion.push([w, h, o.userData.square, delta])
    }
  }
  const metadata = fx?.userData
  dispose(film)
  const gl = r.getContext()
  return {
    id: s.id,
    pick,
    metadata,
    heard,
    goodGeometry,
    squareValid,
    targetMissing,
    seek,
    rev: reversal(rapid),
    opacitySafe,
    fullMesh: max(pairs, (p) => p.full.mesh),
    lowMesh: max(pairs, (p) => p.reduced.mesh),
    fullVertices: max(pairs, (p) => p.full.vertices),
    lowVertices: max(pairs, (p) => p.reduced.vertices),
    effect: max(pairs, (p) => p.energy.average),
    coverage: max(pairs, (p) => p.energy.strong),
    relativeReduced: max(pairs, (p) => p.compare.average),
    memory: { ...r.info.memory },
    gl: gl.getError(),
    lost: gl.isContextLost(),
  }
}
export function image(full = true) {
  if (full) return sheet.canvas.toDataURL('image/png')
  const sm = context(1140, 1590)
  sm.drawImage(sheet.canvas, 0, 0, 1140, 1590)
  return sm.canvas.toDataURL('image/jpeg', 0.94)
}
export function close() {
  r.dispose()
}
