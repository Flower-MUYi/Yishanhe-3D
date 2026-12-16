import assert from 'node:assert/strict'
import { base, desk, launch } from './ui-driver.mjs'
import { exercises, exercisePosition } from '../src/game/exercises.ts'
import { fen } from '../src/game/rules.ts'
import { gzipSync, gunzipSync } from 'node:zlib'
const browser = await launch()
let d
try {
  d = await desk(browser, 1440, 900, { power: true, autoHint: false, films: false, time: 2500 })
  const { p, click, loc, dialog, title, wait, shot, go, ply } = d
  let requests = 0
  p.on('request', (r) => {
    if (r.url().endsWith('/api/analysis')) requests++
  })
  async function selectLong() {
    await dialog('破士象')
    await loc('.cases-list button').last().click()
    await loc('.case-figure img').waitFor()
    assert.equal(await loc('.case-figure img').evaluate((i) => i.naturalWidth), 484)
  }
  await click('残局工坊', 'nav')
  await click('残局库')
  await selectLong()
  await shot('collection')
  await loc('.case-figure button').click()
  await p.setViewportSize({ width: 390, height: 844 })
  await wait(340)
  await shot('collection-mobile')
  await dialog('载入工坊')
  await wait(410)
  await click('FEN')
  assert.equal(await loc('textarea').inputValue(), fen(exercisePosition(exercises.at(-1), true)))
  await shot('editor-mobile')
  await title('返回实战')
  await p.setViewportSize({ width: 1440, height: 900 })
  await wait(430)
  await shot('after-editor')
  const open = async () => {
    await click('更多')
    await loc('.dialog button').filter({ hasText: '残局库' }).click()
  }
  await open()
  await selectLong()
  await dialog('挑战宗师')
  await wait(400)
  await click('支招')
  await loc('.hintbox').waitFor()
  assert.match(await loc('.brief').innerText(), /63 步制胜/)
  await shot('long-start')
  await loc('.brief').click()
  await loc('.certificate').waitFor()
  assert.match(await loc('.modal-analysis').innerText(), /本地残局库/)
  await shot('long-proof')
  const firstPath = await loc('.certificate .path').innerText()
  for (let level = 0; level < 3; level++) await loc('.certificate li button:enabled').first().click()
  assert((await loc('.certificate .path').innerText()).length > firstPath.length)
  for (let level = 0; level < 3; level++) await dialog('上层')
  assert.equal(await loc('.certificate .path').innerText(), firstPath)
  await title('关闭')
  await click('落子', '.dock')
  await ply(2)
  await wait(700)
  assert.match(await loc('.brief').innerText(), /红方 62 步内可胜/)
  assert.equal(requests, 0)
  console.log('OK 63-ply win, every immediate defense listed, navigated certificate and optimal AI reply')
  await go()
  await open()
  await loc('.case-figure button').click()
  await dialog('挑战宗师')
  await wait(450)
  assert.equal(await loc('main').getAttribute('data-turn'), 'b')
  await click('支招')
  await loc('.hintbox').click()
  await ply(2)
  await wait(660)
  await click('支招')
  await loc('.hintbox').click()
  await ply(3)
  await loc('.modal-end').waitFor()
  assert.match(await loc('.modal-end').innerText(), /黑方胜/)
  assert.equal(requests, 0)
  console.log('OK black to move, solved in 3 plies without native calls')
  let corrupted = 0
  await p.route('**/tb/xraabb.json', async (route) => {
    const data = await route.fetch()
    const raw = gunzipSync(Buffer.from((await data.json()).gzip, 'base64'))
    raw[0] ^= 1
    corrupted++
    await route.fulfill({ response: data, json: { gzip: gzipSync(raw).toString('base64') } })
  })
  await go(base + '?fen=' + encodeURIComponent(exercises.at(-1)[2]) + '&mode=pvp')
  await click('支招')
  await loc('.hintbox').waitFor({ timeout: 18000 })
  assert.equal(corrupted, 1)
  assert.equal(requests, 1)
  assert.match(await loc('.brief').innerText(), /Pikafish/)
  console.log('OK deliberately corrupted local table rejected and search resumed')
  await d.close()
  d = null
} catch (e) {
  if (d) {
    console.log(d.errors, (await d.loc('body').innerText()).slice(-480))
    await d.shot('endgames-failure')
  }
  throw e
} finally {
  await browser.close()
}
