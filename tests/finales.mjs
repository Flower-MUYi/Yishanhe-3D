import { strict as assert } from 'node:assert'
import { desk, launch } from './ui-driver.mjs'
import { studies } from '../src/game/studies.ts'
const browser = await launch()
let d
try {
  d = await desk(browser, 1200, 780, { audio: true, power: process.env.LOW === '1' })
  const { p, go, click, wait, loc, move, ply, dialog, shot, title, errors } = d
  for (const s of studies) {
    const [width, height] = [
      [1350, 810],
      [390, 844],
      [844, 390],
      [960, 730],
    ][s.index % 4]
    await p.setViewportSize({ width, height })
    await click('绝杀演武', 'nav')
    await loc('.studies button').nth(s.index).click()
    await wait(460)
    await move(s.move)
    await ply(1)
    await loc('.film-overlay').waitFor()
    await wait(2600)
    await shot('cinema-' + s.id)
    if (s.index % 4 === 0) await p.setViewportSize({ width: 400, height: 810 })
    await loc('.modal-end').waitFor({ timeout: 18500 })
    assert.equal(await loc('.verdict h1').innerText(), s.name)
    assert.deepEqual(errors, [])
    await title('关闭')
    await wait(270)
    console.log('OK', s.index + 1, s.name)
  }
  await d.close()
} catch (e) {
  if (d) {
    await d.shot('film-issue')
    console.log(d.errors, (await d.loc('body').innerText()).slice(-330))
  }
  throw e
} finally {
  await browser.close()
}
