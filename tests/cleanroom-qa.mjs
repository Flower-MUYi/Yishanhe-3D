// From the project root: node tests/cleanroom-qa.mjs [--publish-sheets] [--catalogue]
// Use --render, --controls or --compact to repeat selected phases.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { createServer } from 'vite'
import { filmCatalogue } from '../src/game/studies.ts'
import { audioProbe, instrument } from './cleanroom-audio.mjs'

const dir = path.resolve('.test-output/cleanroom')
fs.mkdirSync(dir, { recursive: true })
const save = (name, data) => fs.writeFileSync(path.join(dir, name), data)
const saveJSON = (name, data) => save(name, JSON.stringify(data, null, 2))
const flags = new Set(process.argv.slice(2))
const only = flags.has('--render') || flags.has('--controls') || flags.has('--compact')
const port = Number(process.env.CLEANROOM_PORT ?? 5267)
const url = 'http://127.0.0.1:' + port + '/'
process.env.XQ_URL = url
const { desk, launch } = await import('./ui-driver.mjs')
// Required support, screen and blocking pieces in addition to the loser
// and last mover. Distant pieces outside the tactical focus are not demanded.
const supports = {
  twin: 'h8',
  seal: 'd9 e8 f9',
  gaze: 'e9 f0',
  echo: 'e5',
  rider: 'e7',
  gate: 'e3 e6 e8',
  tiger: 'c7',
  octagon: 'd7',
  net: 'g7',
  cliff: 'g7',
  thunder: 'e2 e6',
  clamp: 'c9 i8',
  blaze: 'd4 e8 f9',
  chain: 'd9 e8 f9 d7 f7',
  cross: 'e2 e6 e8 f9',
  trigram: '',
  lotus: 'd5 e4 e8 f0',
}
const server = await createServer({
  cacheDir: path.join(dir, 'vite'),
  logLevel: 'warn',
  server: { host: '127.0.0.1', port, strictPort: true, hmr: false },
})
async function probe(browser) {
  const p = await browser.newPage()
  const problems = []
  const world = new Set()
  p.on('pageerror', (e) => problems.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text().slice(0, 250))
  })
  const host = url + 'tests/cleanroom-probe.html'
  await p.route('**/*', (r) => {
    const target = r.request().url()
    if (target === host)
      return r.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><link rel="icon" href="data:,"><title>QA</title>',
      })
    if (!target.startsWith(url)) return r.abort()
    const pathname = new URL(target).pathname
    if (pathname.startsWith('/src/world/')) world.add(pathname)
    return r.continue()
  })
  await p.goto(host)
  const audio = await audioProbe(p)
  saveJSON('audio.json', audio)
  assert.equal(audio.muted.starts, 0)
  assert.equal(audio.rest.starts, 0)
  assert(audio.overlap.live > 1 && audio.resumed.live > 0)
  assert.equal(audio.cleared.live, 0)
  assert.equal(audio.stopped.live, 0)
  assert.equal(audio.renders.length, 16)
  assert(audio.renders.every((r) => r.energy > 0 && r.peak > 0 && r.peak < 1 && r.tail === 0))
  console.log('OK: 16 Web Audio renders, rests, cancellation, simultaneous stop and mute')
  await p.evaluate(async () => {
    window.qa = await import('/tests/cleanroom-probe.mjs')
  })
  const frames = []
  for (const s of filmCatalogue) {
    const row = await p.evaluate((i) => window.qa.run(i), s.index)
    frames.push(row)
    const min = row.tags.portrait.length ? Math.min(...row.tags.portrait.map((tag) => tag.changed)) : 'n/a'
    console.log(
      row.id,
      'seek',
      row.seek.toFixed(4),
      'motion',
      Math.max(...row.motion).toFixed(2),
      'min portrait px',
      min,
      'memory',
      row.memory
    )
    saveJSON('frames.json', frames)
  }
  for (const mode of ['desktop', 'portrait', 'times0', 'times1', 'times2']) {
    for (const preview of mode.startsWith('times') ? [false] : [true, false]) {
      const encoded = await p.evaluate(([mode, preview]) => window.qa.sheet(mode, preview), [mode, preview])
      save(mode + (preview ? '.jpg' : '.png'), Buffer.from(encoded.split(',')[1], 'base64'))
    }
  }
  await p.evaluate(() => window.qa.close())
  await p.close()
  saveJSON('modules.json', [...world].sort())
  assert([...world].every((src) => src === '/src/world/film.ts' || src.startsWith('/src/world/renewed/')))
  assert.deepEqual(problems, [])
  for (const r of frames) {
    assert.equal(r.shape.id, r.id)
    assert.equal(r.shape.defeated, 'b')
    assert.equal(r.valid, true, r.id)
    assert.equal(r.glError, 0, r.id)
    assert.equal(r.lost, false, r.id)
    assert(
      r.checks.every((c) => c.triangles > 100 && c.range > 12 && c.mean > 2 && c.mean < 253),
      r.id + ': blank frame'
    )
    assert(r.meshes > 4 && Math.max(...r.motion) > 1, r.id + ': static geometry')
    assert(r.nearest > 1 && r.contrast > 0, r.id + ': duplicate picture or opposing side indistinguishable')
    assert(r.seek < 0.5, r.id + ': seek changed pose')
    assert.deepEqual(r.cues, [0, 1, 2, 3], r.id)
    assert.deepEqual(r.resumed, [2, 3], r.id)
    assert(
      r.memory.geometries <= frames[0].memory.geometries + 1 &&
        r.memory.textures <= frames[0].memory.textures + 1,
      r.id
    )
    for (const tags of Object.values(r.tags)) {
      if (r.id === 'generic') continue
      for (const sq of [r.king, r.mover, ...supports[r.id].split(' ').filter(Boolean)])
        assert(
          tags.some((t) => t.square === sq),
          r.id + ': missing ' + sq
        )
      for (const t of tags)
        assert(t.occupied && t.matches && t.changed > 8, r.id + ': hidden or incorrect ' + t.square)
    }
  }
  if (flags.has('--publish-sheets')) {
    // pngjs ships in the locked qrcode dependency. Strip redundant alpha
    // and use the Sub filter; read back every pixel to guarantee losslessness.
    const { PNG } = await import('pngjs')
    for (const [name, target] of [
      ['desktop', '横屏'],
      ['portrait', '竖屏'],
    ]) {
      const input = PNG.sync.read(fs.readFileSync(path.join(dir, name + '.png')))
      const data = PNG.sync.write(input, { colorType: 2, filterType: 1, deflateLevel: 7, deflateStrategy: 0 })
      assert(PNG.sync.read(data).data.equals(input.data))
      fs.writeFileSync('docs/绝杀从零重制' + target + '.png', data)
      console.log('OK lossless', name, input.width + '×' + input.height, data.length + ' bytes')
    }
  }
  return frames
}

async function controls(browser) {
  const d = await desk(browser, 1366, 768, { audio: true, power: true, films: true })
  const { p, click, dialog, loc, wait, title } = d
  await instrument(p)
  const state = () => p.evaluate(() => window.transport())
  const live = () => p.waitForFunction(() => window.transport().live > 0, null, { timeout: 9000 })
  const player = loc('.film-overlay')
  const action = (name) => player.getByRole('button', { name, exact: true }).click()
  const slider = player.getByRole('slider', { name: '绝杀动画进度' })
  const trace = []
  try {
    for (const [i, w, h] of [
      [0, 1366, 768],
      [1, 390, 844],
      [3, 844, 390],
      [2, 320, 568],
    ]) {
      await p.setViewportSize({ width: w, height: h })
      await click('绝杀演武', 'nav')
      await dialog('观赏动画')
      await loc('.studies button').nth(i).click()
      await loc('.film-overlay[data-film="' + filmCatalogue[i].id + '"]').waitFor()
      await live()
      await action('暂停动画')
      const paused = await state()
      assert.equal(paused.live, 0)
      const stamp = await slider.inputValue()
      await wait(280)
      assert.equal(await slider.inputValue(), stamp)
      await slider.press('Home')
      await action('继续播放')
      await live()
      await slider.press('End')
      const seek = await state()
      assert.equal(seek.live, 0)
      await wait(180)
      assert.equal((await state()).starts, seek.starts)
      await action('重新播放')
      await live()
      await p.keyboard.press('Escape')
      await loc('.modal-drills').waitFor()
      const skip = await state()
      assert.equal(skip.live, 0)
      const row = { id: filmCatalogue[i].id, w, h, paused, seek, skip }
      trace.push(row)
      saveJSON('transport.json', trace)
      await title('关闭')
      console.log('OK transport', row.id, w + '×' + h)
    }
    await d.close()
  } catch (e) {
    await p.screenshot({ path: path.join(dir, 'controls-failure.png') })
    console.log('controls failure', await state(), d.errors, (await loc('body').innerText()).slice(-330))
    throw e
  }
}
// The shortest supported landscape layout leaves the least room for the
// controls. Capture actual paused screenshots to verify the title and slider.
async function compact(browser) {
  const d = await desk(browser, 568, 320, { audio: false, power: true, films: true })
  const { p, click, dialog, loc, wait } = d
  const player = loc('.film-overlay')
  const slider = player.getByRole('slider', { name: '绝杀动画进度' })
  await click('绝杀演武', 'nav')
  await dialog('观赏动画')
  await loc('.studies button').first().click()
  for (const s of filmCatalogue) {
    await loc('.film-overlay[data-film="' + s.id + '"]').waitFor()
    await slider.press('Home')
    const positions = ['cliff', 'lotus', 'cross'].includes(s.id) ? [100, 450, 830] : [830]
    for (const value of positions) {
      await slider.evaluate((control, v) => {
        control.value = String(v)
        control.dispatchEvent(new Event('input', { bubbles: true }))
      }, value)
      await wait(640)
      assert.equal(Number(await slider.inputValue()), value)
      await p.screenshot({ path: path.join(dir, 'compact-' + s.id + '-' + value + '.png') })
    }
    if (s.id !== 'generic') await player.getByRole('button', { name: '下一式', exact: true }).click()
  }
  await d.close()
  console.log('OK compact: 18 actual paused scenes + 6 extra framing checks')
}
async function regression(name) {
  const child = spawn(process.execPath, [path.resolve('tests/' + name + '.mjs')], {
    cwd: dir,
    stdio: 'inherit',
    windowsHide: true,
  })
  const status = await new Promise((resolve, reject) => {
    child.once('error', reject)
    child.once('exit', resolve)
  })
  assert.equal(status, 0, name)
}
try {
  await server.listen()
  const browser = await launch()
  try {
    if (!only || flags.has('--render')) await probe(browser)
    if (!only || flags.has('--controls')) await controls(browser)
    if (flags.has('--compact')) await compact(browser)
  } finally {
    await browser.close()
  }
  if (flags.has('--catalogue')) {
    await regression('gallery')
    await regression('finales')
  }
} finally {
  await server.close()
}
