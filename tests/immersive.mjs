import assert from 'node:assert/strict'
import { base, launch, desk } from './ui-driver.mjs'

const browser = await launch()
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 240))
  })
  await p.goto(base + 'tests/look.html')
  await p.waitForFunction(() => window.s)
  await p.waitForTimeout(650)
  const stats = await p.evaluate(() => {
    const s = window.s
    s.setView('immersive', false, true)
    const tests = { center: 0, raised: 0, out: 0, errors: [] }
    const rect = s.field.getBoundingClientRect()
    for (const pitch of [0.82, 1.04, 1.105, 1.15, 1.19]) {
      for (let i = 0; i < 36; i++) {
        s.pitch = pitch
        s.yaw = (i * Math.PI) / 18
        s.fit()
        for (let j = 0; j < 90; j++) {
          const piece = s.bySquare.get(j)
          const [x, y] = s.project(j, piece ? 0.274 : 0.023)
          const hit = s.square(x, y)
          if (hit !== j) tests.errors.push([pitch, i, j, hit])
          if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) tests.out++
          tests.center++
          if (piece) {
            s.selected = j
            piece.children[0].position.y = 0.143
            if (s.square(...s.project(j, 0.42)) !== j) tests.errors.push([pitch, i, j, 'raised'])
            piece.children[0].position.y = 0
            s.selected = -1
            tests.raised++
          }
        }
      }
    }
    s.setView('immersive', false, true)
    return tests
  })
  console.log('projected centers', stats.center, 'raised', stats.raised, 'errors', stats.errors.length)
  assert.deepEqual(stats.errors.slice(0, 4), [])
  assert.equal(stats.out, 0)
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
    [844, 390],
  ]) {
    await p.setViewportSize({ width: w, height: h })
    await p.waitForTimeout(350)
    for (const flip of [false, true]) {
      const positions = await p.evaluate((flip) => {
        const s = window.s
        window.hits.length = 0
        s.setView('immersive', flip, true)
        return [0, 4, 8, 16, 33, 41, 52, 69, 81, 85, 89].map((i) => [
          i,
          ...s.project(i, s.bySquare.has(i) ? 0.265 : 0.036),
        ])
      }, flip)
      for (const [, x, y] of positions) await p.mouse.click(x, y)
      assert.deepEqual(
        await p.evaluate(() => window.hits),
        positions.map((a) => a[0])
      )
    }
  }
  console.log('OK 66 actual clicks at three viewport sizes from both sides')
  await p.setViewportSize({ width: 1300, height: 820 })
  const results = await p.evaluate(async () => {
    const s = window.s
    s.setPower(true)
    const switchTo = async (k) => {
      s.switchScene(k)
      s.setView('immersive', false, true)
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      return { ...s.renderer.info.memory, triangles: s.renderer.info.render.triangles }
    }
    const a = []
    for (let i = 0; i < 2; i++) for (const k of ['dusk', 'moon', 'dawn']) a.push(await switchTo(k))
    return a
  })
  console.log('warm', results[2], 'reloaded', results.at(-1))
  assert(results.at(-1).geometries <= results[2].geometries + 2)
  assert(results.at(-1).textures <= results[2].textures + 2)
  assert.equal(errors.length, 0, errors.join('\n'))
  await p.close()
  const d = await desk(browser, 1440, 900, { autoHint: false, films: false })
  const { click, dialog, loc, shot, wait, close, ply } = d
  await click('视角')
  await dialog('沉浸')
  await wait(1950)
  await shot('immersive')
  const scene = async (t, n) => {
    await click('场景')
    await loc('.scenes button').filter({ hasText: t }).click()
    await wait(1700)
    await shot(n)
  }
  await scene('云阙月华', 'immersive-moon')
  await scene('赤壁烽烟', 'immersive-dusk')
  await d.p.setViewportSize({ width: 390, height: 844 })
  await click('视角')
  await dialog('沉浸')
  await wait(1750)
  await shot('immersive-phone')
  await click('支招')
  await loc('.hintbox').click()
  await ply(2)
  await wait(790)
  await click('视角')
  await dialog('正视')
  await wait(1210)
  await ply(2)
  await close()
  console.log('OK 3 environments and normal play after leaving the immersive board')
} finally {
  await browser.close()
}
