import { launch, base } from './ui-driver.mjs'
import assert from 'node:assert/strict'
const b = await launch()
try {
  const p = await b.newPage({ viewport: { width: 1350, height: 860 } })
  await p.goto(base + 'tests/look.html')
  await p.waitForFunction(() => window.s)
  const results = await p.evaluate(async () => {
    const s = window.s
    const stats = async (ms) => {
      await new Promise((r) => setTimeout(r, ms))
      const { render, memory } = s.renderer.info
      return {
        frame: render.frame,
        triangles: render.triangles,
        calls: render.calls,
        geos: memory.geometries,
        textures: memory.textures,
      }
    }
    const original = await stats(800)
    s.setPower(true)
    const mobile = await stats(870)
    for (let i = 0; i < 60; i++) {
      s.show(s.frame)
      await new Promise((r) => requestAnimationFrame(r))
    }
    const repeat = await stats(650)
    return { original, mobile, repeat }
  })
  console.log(results)
  assert(results.repeat.geos <= results.mobile.geos + 2)
  assert(results.mobile.triangles < results.original.triangles * 0.65)
  await p.setViewportSize({ width: 410, height: 810 })
  await p.waitForTimeout(1700)
  const first = await p.evaluate(() => window.s.renderer.info.render.frame)
  await p.waitForTimeout(1100)
  const second = await p.evaluate(() => window.s.renderer.info.render.frame)
  assert.equal(first, second)
  console.log('idle skipped all draws', first, second)
  const points = await p.evaluate(() => {
    const s = window.s
    s.setView('orbit', true, true)
    return [0, 4, 8, 33, 69, 81, 85, 89].map((i) => s.project(i))
  })
  for (const [x, y] of points) await p.mouse.click(x, y)
  assert.deepEqual(await p.evaluate(() => window.hits), [0, 4, 8, 33, 69, 81, 85, 89])
  await p.mouse.move(185, 300)
  await p.mouse.down()
  await p.mouse.move(210, 350, { steps: 4 })
  await p.mouse.up()
  await p.mouse.wheel(0, -150)
  assert.equal(await p.evaluate(() => window.hits.length), 8)
  await p.waitForTimeout(430)
  assert((await p.evaluate(() => window.s.renderer.info.render.frame)) > second)
  console.log('orbit, reversed picking and wake after drag OK')
} finally {
  await b.close()
}
