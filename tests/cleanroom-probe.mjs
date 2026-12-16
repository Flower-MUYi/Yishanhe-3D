// A Vite-only fixture. Render the public makeFilm result without board assets,
// production controls or a pre-existing environment, in a fresh browser profile.
import * as T from 'three'
import { makeFilm } from '../src/world/film.ts'
import { classify, filmCatalogue, studyPosition } from '../src/game/studies.ts'
import { fromUci, general, notation, team, uci } from '../src/game/rules.ts'
import { line, step, tail } from '../src/game/match.ts'

const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
const context = (width, height) => {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d', { willReadFrequently: true })
}
const times = [0.035, 0.19, 0.34, 0.49, 0.63, 0.78, 0.935]
// Expose the tactical relationship after the last move, not a common timestamp
// halfway through every scene (some of the horses are still in flight then).
const hero = {
  twin: 0.74,
  seal: 0.91,
  gaze: 0.67,
  echo: 0.83,
  rider: 0.8,
  gate: 0.77,
  tiger: 0.79,
  octagon: 0.84,
  net: 0.85,
  cliff: 0.8,
  thunder: 0.79,
  clamp: 0.84,
  blaze: 0.86,
  chain: 0.83,
  cross: 0.82,
  trigram: 0.88,
  lotus: 0.75,
  generic: 0.78,
}
const layout = {
  desktop: [960, 540, 3],
  portrait: [390, 844, 6],
}
const sheets = {}
const cards = []
const gaps = 12
for (const [mode, [w, h, cols]] of Object.entries(layout)) {
  const target = context(cols * (w + gaps) + gaps, (18 / cols) * (h + gaps + 72) + gaps)
  target.fillStyle = '#0e151c'
  target.fillRect(0, 0, target.canvas.width, target.canvas.height)
  sheets[mode] = target
}
for (let i = 0; i < 3; i++) sheets['times' + i] = context(256 * times.length, 6 * 170)
const lines = [
  '一车将军，一车封住将前一线',
  '两士一马堵住出口，红马从侧面将军',
  '帅遥护贴将的车，将不能吃车',
  '前炮作架，后炮隔子将军',
  '马封两翼，同时为炮搭架',
  '中炮牵制守子，车横锁底线',
  '侧马既护车，又看住将前的路',
  '宫角马控出口，车封底线',
  '高马钩住宫心，远车横将',
  '车吃马贴将，侧马护车',
  '马跳开炮路，马与炮同时将军',
  '炮隔底兵将军，车守将前一线',
  '马从侧面将军，车守另一侧宫门',
  '黑方自堵宫门，中士又成炮架',
  '底炮隔士将军，中炮牵制守子',
  '将未受攻，兵却封住仅有的两个出口',
  '底兵有车护，另一车牵制守车',
  '通用终局，不代入特定杀法',
]
function caption(ctx, x, y, w, i, title, mark) {
  ctx.fillStyle = '#1b2832'
  ctx.fillRect(x, y, w, 72)
  ctx.fillStyle = '#d4b16e'
  ctx.font = 'bold 18px "Microsoft YaHei", sans-serif'
  ctx.fillText(i === 17 ? '∗' : String(i + 1).padStart(2, '0'), x + 18, y + 30)
  ctx.fillStyle = '#fff2d9'
  ctx.font = 'bold 21px "Microsoft YaHei", sans-serif'
  ctx.fillText(title, x + 55, y + 30)
  ctx.textAlign = 'right'
  ctx.font = '17px "Microsoft YaHei", sans-serif'
  ctx.fillStyle = '#d4b16e'
  ctx.fillText(mark, x + w - 18, y + 30)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#bfd0d6'
  ctx.font = '16px "Microsoft YaHei", sans-serif'
  ctx.fillText(lines[i], x + 18, y + 57)
}
function addCell(mode, i, study, start) {
  const [w, h, cols] = layout[mode]
  const ctx = sheets[mode]
  const x = gaps + (i % cols) * (w + gaps)
  const y = gaps + Math.floor(i / cols) * (h + gaps + 72)
  const mark = notation(start, study.move).replace('俥', '车').replace('傌', '马')
  ctx.drawImage(renderer.domElement, x, y, w, h)
  caption(ctx, x, y + h, w, i, study.name, i === 17 ? '通用' : mark)
}
function release(scene) {
  const assets = new Set()
  scene.traverse((obj) => {
    if (obj.shadow) assets.add(obj.shadow)
    if (obj.geometry) assets.add(obj.geometry)
    for (const material of [obj.material].flat().filter(Boolean)) {
      assets.add(material)
      for (const value of Object.values(material)) if (value?.isTexture) assets.add(value)
    }
  })
  for (const resource of assets) resource.dispose()
  renderer.renderLists.dispose()
}
const thumb = context(112, 72)
function sample() {
  thumb.drawImage(renderer.domElement, 0, 0, 112, 72)
  const rgba = thumb.getImageData(0, 0, 112, 72).data
  const values = new Uint8Array(112 * 72)
  let sum = 0,
    min = 255,
    max = 0
  for (let i = 0; i < rgba.length; i += 4) {
    const y = (rgba[i] * 54 + rgba[i + 1] * 183 + rgba[i + 2] * 19) >> 8
    values[i >> 2] = y
    min = Math.min(min, y)
    max = Math.max(max, y)
    sum += y
  }
  return { values, range: max - min, mean: sum / values.length }
}
function delta(a, b) {
  let sum = 0
  for (let i = 0; i < b.length; i++) sum += Math.abs(a[i] - b[i])
  return sum / b.length
}
// Hiding a tagged piece and rerendering tells us whether it actually contributed
// visible pixels. Metadata alone cannot distinguish a visible piece from a hidden one.
function visibility(obj, board) {
  const { width: w, height: h } = renderer.domElement
  const canvas = context(w, h)
  const current = () => {
    canvas.drawImage(renderer.domElement, 0, 0)
    return canvas.getImageData(0, 0, w, h).data
  }
  const original = current()
  const parts = []
  obj.scene.traverse((o) => {
    if (o.userData.square) parts.push(o)
  })
  const results = []
  for (const part of parts) {
    const square = part.userData.square
    const point = part.getWorldPosition(new T.Vector3()).project(obj.camera)
    const before = part.visible
    part.visible = false
    renderer.render(obj.scene, obj.camera)
    part.visible = before
    const other = current()
    let changed = 0
    for (let i = 0; i < other.length; i += 4) {
      const diff =
        Math.abs(original[i] - other[i]) +
        Math.abs(original[i + 1] - other[i + 1]) +
        Math.abs(original[i + 2] - other[i + 2])
      if (diff > 42) changed++
    }
    const unit = board[fromUci(square + square).from]
    results.push({
      square,
      occupied: !!unit,
      matches: !part.userData.side || part.userData.side === team(unit),
      x: Math.round(((1 + point.x) * w) / 2),
      y: Math.round(((1 - point.y) * h) / 2),
      changed,
    })
  }
  return results
}

export function run(i) {
  const study = filmCatalogue[i]
  const start = studyPosition(study)
  const frame = tail(step(line(start), study.move))
  const king = general(frame.pos.board, frame.pos.turn)
  const piece = frame.pos.board[king]
  const cues = [],
    resumed = [],
    checks = []
  const obj = makeFilm(classify(frame), piece, undefined, (n) => cues.push(n))
  const shape = obj.scene.userData
  const pose = hero[study.id]
  const meshes = new Set()
  let valid = true
  function draw(t, w, h, audible = false) {
    if (renderer.domElement.width !== w || renderer.domElement.height !== h) renderer.setSize(w, h, false)
    obj.draw(t, w / h, audible)
    renderer.render(obj.scene, obj.camera)
    if (!obj.camera.projectionMatrix.elements.every(Number.isFinite)) valid = false
    obj.scene.traverseVisible((o) => {
      if (!o.matrixWorld.elements.every(Number.isFinite)) valid = false
      if (o.geometry && !meshes.has(o.geometry)) {
        meshes.add(o.geometry)
        for (const a of Object.values(o.geometry.attributes)) if (!a.array.every(Number.isFinite)) valid = false
      }
    })
    const { range, mean, values } = sample()
    checks.push({
      t,
      w,
      h,
      range,
      mean,
      triangles: renderer.info.render.triangles,
      calls: renderer.info.render.calls,
    })
    return values
  }
  const keyframes = times.map((t, n) => {
    const pixels = draw(t, 640, 360, true)
    const sheet = sheets['times' + Math.floor(i / 6)]
    const x = n * 256,
      y = (i % 6) * 170
    sheet.drawImage(renderer.domElement, x, y, 256, 144)
    sheet.fillStyle = '#1b2832'
    sheet.fillRect(x, y + 144, 256, 26)
    sheet.fillStyle = '#ffedc3'
    sheet.font = '15px "Microsoft YaHei"'
    sheet.fillText(study.name + '   ' + (t * 100).toFixed(1) + '%', x + 8, y + 163)
    return pixels
  })
  draw(1, 640, 360, true)
  const tags = {}
  const desktop = draw(pose, 960, 540)
  addCell('desktop', i, study, start)
  tags.desktop = visibility(obj, frame.pos.board)
  const portrait = draw(pose, 390, 844)
  addCell('portrait', i, study, start)
  tags.portrait = visibility(obj, frame.pos.board)
  draw(0.11, 568, 320)
  draw(0.98, 320, 568)
  const portraitBack = draw(pose, 390, 844)
  const desktopBack = draw(pose, 960, 540)
  const seek = Math.max(delta(portrait, portraitBack), delta(desktop, desktopBack))
  const nearest = Math.min(255, ...cards.map((prior) => delta(prior, desktop)))
  cards.push(desktop)
  const motion = keyframes.slice(1).map((v, n) => delta(v, keyframes[n]))
  const sight = draw(0.49, 640, 360)
  release(obj.scene)
  const mirror = makeFilm(study, piece ^ 128, undefined, (n) => resumed.push(n))
  mirror.draw(0.4, 16 / 9, false)
  mirror.draw(0.49, 16 / 9, true)
  renderer.render(mirror.scene, mirror.camera)
  const contrast = delta(sight, sample().values)
  mirror.draw(0.96, 16 / 9, true)
  mirror.draw(0.08, 16 / 9, true)
  mirror.draw(1, 16 / 9, true)
  release(mirror.scene)
  const gl = renderer.getContext()
  return {
    id: study.id,
    name: study.name,
    king: uci({ from: king, to: king }).slice(0, 2),
    mover: uci(study.move).slice(2),
    shape,
    pose,
    valid,
    meshes: meshes.size,
    cues,
    resumed,
    motion,
    nearest,
    tags,
    checks,
    seek,
    contrast,
    glError: gl.getError(),
    lost: gl.isContextLost(),
    memory: { ...renderer.info.memory },
  }
}
export function sheet(which, preview) {
  let canvas = sheets[which].canvas
  if (!preview) return canvas.toDataURL('image/png')
  const copy = context(canvas.width / 2, canvas.height / 2)
  copy.imageSmoothingQuality = 'high'
  copy.drawImage(canvas, 0, 0, copy.canvas.width, copy.canvas.height)
  return copy.canvas.toDataURL('image/jpeg', 0.93)
}
export function close() {
  renderer.dispose()
}
