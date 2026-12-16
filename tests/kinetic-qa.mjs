// Run in project root: node tests/kinetic-qa.mjs [--film] [--board] [--transport] [--publish]
// All fixtures share one fresh browser. SwiftShader leaves the main GPU alone;
// set KINETIC_NATIVE=1 for a separate hardware-renderer confirmation.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createServer } from 'vite'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright'
import { filmCatalogue } from '../src/game/studies.ts'
import { boardTest } from './kinetic-board.mjs'

const flags = new Set(process.argv.slice(2))
const all = !['--film', '--board', '--transport', '--sheet'].some((x) => flags.has(x))
const port = Number(process.env.KINETIC_PORT || 5277)
const url = 'http://127.0.0.1:' + port + '/'
const dir = path.resolve('.test-output/kinetic-qa')
const save = (name, data) => fs.writeFileSync(path.join(dir, name), data)
const saveJSON = (name, data) => save(name, JSON.stringify(data, null, 2))
const read = (name) => fs.readFileSync(path.join(dir, name))
fs.mkdirSync(dir, { recursive: true })
process.env.XQ_URL = url
const { desk } = await import('./ui-driver.mjs')
const server = await createServer({
  cacheDir: path.join(dir, 'vite'),
  logLevel: 'warn',
  server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null },
})
const chrome = () =>
  chromium.launch({
    channel: process.env.BROWSER || 'chrome',
    headless: true,
    args: [
      '--enable-webgl',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--disable-renderer-backgrounding',
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
      ...(process.env.KINETIC_NATIVE ? [] : ['--use-angle=swiftshader']),
    ],
  })
const decode = (u) => Buffer.from(u.split(',')[1], 'base64')
async function publish(bytes, filename) {
  const { PNG } = await import('pngjs')
  const img = PNG.sync.read(bytes)
  const encoded = PNG.sync.write(img, { colorType: 2, filterType: 1, deflateLevel: 5, deflateStrategy: 0 })
  assert(PNG.sync.read(encoded).data.equals(img.data))
  fs.writeFileSync(path.join('docs', filename), encoded)
  console.log('OK lossless capture', filename, img.width + '×' + img.height, encoded.length + ' bytes')
}

async function films(b) {
  const p = await b.newPage({ viewport: { width: 760, height: 520 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const host = url + 'tests/kinetic-film.html'
  await p.route('**/*', (r) => {
    const request = r.request().url()
    if (request === host)
      return r.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><title>Kinetic QA</title><link rel="icon" href="data:,">',
      })
    return request.startsWith(url) ? r.continue() : r.abort()
  })
  await p.goto(host)
  await p.evaluate(async () => {
    window.fxProbe = await import('/tests/kinetic-film.mjs')
  })
  const report = []
  try {
    const audio = await p.evaluate(async () => (await import('/tests/kinetic-audio.mjs')).run())
    saveJSON('audio-report.json', audio)
    assert(audio.profiles.every((x) => x.energy > 0 && x.max < 0.98))
    for (const event of ['move', 'capture', 'check', 'hint', 'scene']) {
      const samples = audio.profiles.filter((x) => x.event === event)
      assert.equal(samples.length, 3)
      assert.equal(new Set(samples.map((x) => x.fingerprint)).size, 3, 'duplicate scene timbre: ' + event)
    }
    assert(audio.before.film === 1 && audio.before.weather > 0)
    assert(audio.switchTo.film === 1 && audio.switchTo.weather > 0 && !audio.switchTo.reused)
    assert.deepEqual(audio.after, { film: 0, weather: 0, board: 0 })
    assert.equal(audio.stop.tail, 0)
    console.log('OK 15 effective sound cues, scene interrupt isolated from film, mute waveform tail is silent')
    for (const s of filmCatalogue) {
      const a = await p.evaluate((i) => window.fxProbe.run(i), s.index)
      report.push(a)
      saveJSON('film-report.json', report)
      console.log(
        'film',
        a.id,
        't',
        a.pick,
        'delta',
        a.effect.toFixed(3),
        'reduced',
        a.relativeReduced.toFixed(3),
        'nodes',
        a.fullMesh + '/' + a.lowMesh,
        'flash',
        a.rev.most.toFixed(3),
        'seek',
        a.seek.average.toFixed(4)
      )
    }
    save('film-preview.jpg', decode(await p.evaluate(() => window.fxProbe.image(false))))
    const png = decode(await p.evaluate(() => window.fxProbe.image(true)))
    save('film.png', png)
    assert.deepEqual(errors, [])
    assert(report.every((a) => a.metadata?.motif && a.metadata?.events?.length))
    assert.equal(new Set(report.map((a) => a.metadata.motif)).size, 18)
    assert.equal(new Set(report.map((a) => a.metadata.events.join('|'))).size, 18)
    for (const a of report) {
      assert(
        a.goodGeometry && a.squareValid && !a.targetMissing.length && !a.gl && !a.lost,
        a.id + ' has invalid geometry/squares'
      )
      assert(a.rev.broad === 0, a.id + ': rapid wide-area high-contrast reversals')
      assert(a.seek.average < 0.25, a.id + ' seek differs')
      assert.deepEqual(a.heard, [0, 1, 2, 3], a.id)
      assert(a.effect > 0.12 && a.coverage > 0.003, a.id + ' visible effects missing')
      assert(a.relativeReduced > 0.045, a.id + ' has no perceptible reduction')
      assert(a.lowVertices <= a.fullVertices, a.id + ' reduced increases effect cost')
      assert(a.memory.geometries <= report[0].memory.geometries + 2, a.id + ' geometry accumulation')
      assert(a.memory.textures <= report[0].memory.textures + 1, a.id + ' texture accumulation')
      assert.equal(
        a.opacitySafe.out.length,
        0,
        a.id + ' has a tagged piece outside compact/portrait: ' + JSON.stringify(a.opacitySafe)
      )
      assert.equal(
        a.opacitySafe.congestion.length,
        0,
        a.id + ' a tagged piece vanished under effects: ' + JSON.stringify(a.opacitySafe)
      )
    }
    if (flags.has('--publish')) await publish(png, '绝杀动效总览.png')
    console.log('OK all 18 distinct VFX, deterministic seek, cue order, gesture-safe framing, resources')
  } finally {
    await p.evaluate(() => window.fxProbe.close())
    await p.close()
  }
}

async function board(b) {
  const cases = process.env.KINETIC_BOARD
    ? [process.env.KINETIC_BOARD]
    : flags.has('--normal-only')
      ? ['normal']
      : ['normal', 'power', 'reduced']
  const logs = []
  for (const mode of cases) logs.push(await boardTest(b, { url, desk, dir, save, saveJSON, mode }))
  for (const { mode, rows, undo } of logs) {
    for (const id of ['capture', 'move', 'check', 'hint']) {
      const r = rows.find((x) => x.id === id)
      assert(
        r.counts.some((g) => g.name === 'board-kinetics' && g.meshes > 0),
        mode + ' ' + id + ' has no board kinetic layer'
      )
      assert(
        r.changed > (mode === 'reduced' ? 0 : 3),
        mode + ' ' + id + ' layer did not visibly change rendered image'
      )
    }
    assert.equal(undo.fx?.active, false, mode + ' lingering effect after undo')
  }
  const n = logs.find((x) => x.mode === 'normal')?.rows
  if (n)
    for (const name of ['dawn', 'dusk', 'moon']) {
      const r = n.find((x) => x.id === name + '-weather')
      assert(
        r?.counts.some((g) => g.name === 'kinetic-weather' && g.meshes),
        name + ' no weather group drawn'
      )
      assert(r.changed > 3, name + ' weather layer did not visibly change rendered image')
    }
  if (logs.length === 3) {
    const action = (x) => x.rows.find((r) => r.id === 'capture')
    assert(action(logs[0]).flakes > action(logs[1]).flakes, 'power did not lower transient particle count')
    assert.equal(action(logs[2]).flakes, 0, 'reduced motion still shows flying particles')
  }
  if (flags.has('--publish')) await boardSheet(b)
  console.log('OK board VFX surface changes, power budgets, cancelled transients, and 3 weather palettes')
}

async function boardSheet(browser) {
  const p = await browser.newPage()
  const items = [
    ['normal-move.png', '落子 · 墨迹随行'],
    ['normal-capture.png', '吃子 · 碎屑和冲击波'],
    ['normal-check.png', '将军 · 独立警示'],
    ['normal-hint.png', '支招 · 指向清楚'],
    ['power-capture.png', '省电 · 低粒子量'],
    ['reduced-capture.png', '减少动态 · 保留提示'],
    ['normal-dawn-ui.png', '听竹山房'],
    ['normal-dusk-ui.png', '赤壁烽烟'],
    ['normal-moon-ui.png', '云阙月华'],
  ]
  const input = items.map(([name, label]) => ['data:image/png;base64,' + read(name).toString('base64'), label])
  try {
    const encoded = await p.evaluate(async (input) => {
      const c = document.createElement('canvas')
      c.width = 2280
      c.height = 1740
      const g = c.getContext('2d')
      g.fillStyle = '#142027'
      g.fillRect(0, 0, c.width, c.height)
      g.fillStyle = '#f6e3be'
      g.font = 'bold 56px "Microsoft YaHei", sans-serif'
      g.fillText('弈山河 · 对局动效实拍', 42, 82)
      g.fillStyle = '#c2ced1'
      g.font = '22px "Microsoft YaHei", sans-serif'
      g.fillText('游戏实际走棋与场景切换｜含省电和减少动态示例', 44, 132)
      for (let i = 0; i < input.length; i++) {
        const [data, label] = input[i]
        const img = new Image()
        img.src = data
        await img.decode()
        const x = 28 + (i % 3) * 750,
          y = 166 + Math.floor(i / 3) * 520
        g.fillStyle = i < 6 ? '#203238' : '#19252e'
        g.fillRect(x, y, 722, 500)
        const scale = Math.min(698 / img.width, 430 / img.height),
          w = img.width * scale,
          h = img.height * scale
        g.drawImage(img, x + (722 - w) / 2, y + (454 - h) / 2, w, h)
        g.fillStyle = '#ead7b2'
        g.font = 'bold 24px "Microsoft YaHei", sans-serif'
        g.fillText(label, x + 15, y + 482)
      }
      return c.toDataURL('image/png')
    }, input)
    const png = decode(encoded)
    save('board.png', png)
    await publish(png, '对局动效实拍.png')
  } finally {
    await p.close()
  }
}
async function transport() {
  const args = ['tests/cleanroom-qa.mjs', '--controls', '--compact', '--catalogue']
  const p = spawn(process.execPath, args, {
    windowsHide: true,
    stdio: 'inherit',
    env: {
      ...process.env,
      CLEANROOM_PORT: String(port + 1),
    },
  })
  const code = await new Promise((res, rej) => {
    p.once('exit', res)
    p.once('error', rej)
  })
  assert.equal(code, 0, 'real film player regression')
}
try {
  if (!flags.has('--sheet')) await server.listen()
  if (all || flags.has('--film') || flags.has('--board') || flags.has('--sheet')) {
    const b = await chrome()
    try {
      if (all || flags.has('--film')) await films(b)
      if (all || flags.has('--board')) await board(b)
      if (flags.has('--sheet')) await boardSheet(b)
    } finally {
      await b.close()
    }
  }
} finally {
  await server.close()
}
if (flags.has('--transport')) await transport()
