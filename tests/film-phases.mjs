// Start npm run dev, then: node tests/film-phases.mjs
// Render real Three.js geometry in an isolated test browser; no screenshot goldens
// or machine-specific hash comparisons. Keep outputs in .test-output.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { base, launch, output } from './ui-driver.mjs'
import { studies } from '../src/game/studies.ts'

const browser = await launch()
const problems = []
try {
  const p = await browser.newPage()
  p.on('pageerror', (e) => problems.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text().slice(0, 300))
  })
  await p.goto(new URL('tests/film-studio.html', base).href)
  await p.waitForFunction(() => window.audit, null, { timeout: 25000 })
  const count = await p.evaluate(() => window.audit.length)
  const summary = []
  for (let i = 0; i < count; i++) {
    const result = await p.evaluate((i) => window.audit.run(i), i)
    summary.push(result)
    console.log(
      result.name,
      result.id,
      'meshes',
      result.meshes,
      'motion',
      result.motion.toFixed(2),
      'seek error',
      result.seekError.toFixed(3),
      'released',
      result.released
    )
  }
  fs.writeFileSync(output + '/film-phases.json', JSON.stringify(summary, null, 2))
  for (const orientation of ['desktop', 'portrait']) {
    const png = await p.evaluate((v) => window.audit.sheet(v), orientation === 'portrait')
    fs.writeFileSync(output + '/film-' + orientation + '.png', Buffer.from(png.split(',')[1], 'base64'))
    const jpg = await p.evaluate((v) => window.audit.sheet(v, true), orientation === 'portrait')
    fs.writeFileSync(output + '/film-' + orientation + '-preview.jpg', Buffer.from(jpg.split(',')[1], 'base64'))
  }
  await p.evaluate(() => window.audit.close())
  assert.equal(count, 18)
  assert.deepEqual(problems, [])
  assert.deepEqual(
    summary.map((s) => s.id),
    [...studies.map((s) => s.id), 'generic']
  )
  for (const [i, s] of summary.entries()) {
    assert.equal(s.end.winner, 'r', s.name)
    assert.equal(s.end.kind, i === 15 ? 'stale' : 'mate', s.name)
    assert.equal(s.valid, true, s.name + ': non-finite geometry or transform')
    assert.equal(s.contextLost, false, s.name)
    assert.equal(s.glError, 0, s.name)
    assert(s.meshes > 10 && s.peak > 1000, s.name + ': expected a three-dimensional stage')
    assert.equal(s.checks.length, 9)
    assert(
      s.checks.every((f) => f.triangles > 100 && f.range >= 12 && f.avg > 2 && f.avg < 253),
      s.name + ': blank or overexposed frame'
    )
    assert(s.motion > 1, s.name + ': no movement between entrance and resolution')
    assert(s.seekError < 1, s.name + ': seeking back after resizing did not recover the same image')
    assert(s.closestPoster > 1, s.name + ': duplicate key frame')
    assert.deepEqual(s.cues, [0, 1, 2, 3], s.name + ': missing, repeated or out-of-order cues')
    assert.deepEqual(s.resumed, [2, 3], s.name + ': scrub re-fired skipped cues')
    assert(s.alternateRange > 12 && s.changed > 0, s.name + ': no visible opposing general')
    assert(s.released.geometries <= summary[0].released.geometries + 2, s.name + ': residual geometry')
    assert(s.released.textures <= summary[0].released.textures + 2, s.name + ': residual texture')
  }
  console.log('OK: 18 endings x (9 + 1 opposite-side) WebGL frames, geometry, cues, seek, aspect, release')
} finally {
  await browser.close()
}
