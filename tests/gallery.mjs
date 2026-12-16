// Run against the dev server OR a static deployment rooted at XQ_URL.
import assert from 'node:assert/strict'
import { launch, desk, base } from './ui-driver.mjs'
import { filmCatalogue, genericFinish, studies, studyPosition } from '../src/game/studies.ts'
import { fen } from '../src/game/rules.ts'

const browser = await launch()
let d
try {
  d = await desk(browser, 1366, 768, { power: true, audio: false, films: true })
  const { p, go, loc, wait, click, dialog, move, ply, title, errors, shot } = d
  const player = loc('.film-overlay')
  const slider = player.getByRole('slider', { name: '绝杀动画进度' })
  const control = (name) => player.getByRole('button', { name, exact: true })
  const press = (key) => p.keyboard.press(key)
  const value = async () => Number(await slider.inputValue())
  const shown = async (study) => {
    await loc('.film-overlay[data-film="' + study.id + '"]').waitFor()
    assert.equal(await player.locator('.caption strong').innerText(), study.name)
    assert.equal(await loc('.interface').evaluate((el) => el.inert), true)
  }
  async function moving() {
    // Distinguish the first frame after a transition from a stale slider after pause.
    await p.waitForFunction(
      () => {
        const v = Number(document.querySelector('.film-overlay input[type=range]')?.value)
        return v > 0 && v < 850
      },
      null,
      { timeout: 8500 }
    )
    const before = await value()
    await p.waitForFunction(
      (n) => Number(document.querySelector('.film-overlay input[type=range]')?.value) > n,
      before,
      { timeout: 5500 }
    )
  }
  async function pause() {
    await control('暂停动画').click()
    await control('继续播放').waitFor()
    const before = await value()
    await wait(250)
    assert.equal(await value(), before)
  }
  async function layout(width, height) {
    await p.setViewportSize({ width, height })
    await wait(220)
    const issues = await player.evaluate((el) => {
      const nodes = [...el.querySelectorAll('button, input, .caption strong')]
      return nodes.flatMap((node) => {
        const rect = node.getBoundingClientRect()
        const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
        if (
          rect.width <= 3 ||
          rect.height <= 3 ||
          rect.top < -1 ||
          rect.left < -1 ||
          rect.right > innerWidth + 1 ||
          rect.bottom > innerHeight + 1 ||
          (!node.matches('strong') && !node.contains(hit))
        ) {
          return [node.getAttribute('aria-label') || node.innerText]
        }
        return []
      })
    })
    assert.deepEqual(issues, [], 'preview controls outside the viewport or occluded at ' + width + '×' + height)
  }
  await click('新对局')
  await dialog('同屏双人')
  await dialog('开始新局')
  await wait(540)
  await move('b2e2')
  await ply(1)
  await wait(620)
  const ledger = await loc('.ledger').innerText()
  await click('绝杀演武', 'nav')
  await dialog('观赏动画')
  assert.equal(await loc('.studies button').count(), 17)
  await loc('.studies button').first().click()
  await shown(studies[0])
  await moving()
  await pause()
  await slider.focus()
  await press('End')
  assert.equal(await value(), 1000)
  await press('ArrowLeft')
  assert.equal(await value(), 950)
  await press('Home')
  assert.equal(await value(), 0)
  const track = await slider.boundingBox()
  await p.mouse.click(track.x + track.width * 0.54, track.y + track.height / 2)
  const middle = await value()
  assert(middle > 440 && middle < 670)
  for (const [w, h] of [
    [1366, 768],
    [390, 844],
    [320, 568],
    [844, 390],
    [568, 320],
  ]) {
    await layout(w, h)
    assert.equal(await value(), middle)
    await shot('gallery-' + w + 'x' + h)
  }
  await control('上一式').click()
  await shown(genericFinish)
  await moving()
  await pause()
  await control('重新播放').click()
  await shown(genericFinish)
  await moving()
  await press('PageDown')
  await shown(studies[0])
  await control('下一式').click()
  await shown(studies[1])
  await press('Escape')
  await loc('.modal-drills').waitFor()
  await p.setViewportSize({ width: 1366, height: 768 })
  await title('关闭')
  await ply(1)
  assert.equal(await loc('.ledger').innerText(), ledger)
  console.log(
    'OK gallery selection, pause, scrub, paused resize, 5 layouts, wraparound, replay, Escape, ledger'
  )

  await click('绝杀演武', 'nav')
  await dialog('观赏动画')
  await dialog('连播全部')
  for (const study of filmCatalogue) {
    await shown(study)
    await moving()
    await slider.focus()
    await press('End')
    await control('继续播放').click()
  }
  await loc('.modal-drills').waitFor()
  await title('关闭')
  await ply(1)
  assert.equal(await loc('.ledger').innerText(), ledger)
  console.log('OK linked playback of all 18 scenes, fast-forwarded via the public player, live board preserved')

  await go(base + '?fen=' + encodeURIComponent(fen(studyPosition(genericFinish))) + '&mode=pvp')
  await move(genericFinish.move)
  await ply(1)
  await shown(genericFinish)
  assert.equal(await control('上一式').count(), 0)
  await moving()
  await control('跳过').click()
  await loc('.modal-end').waitFor()
  assert.equal(await loc('.verdict h1').innerText(), genericFinish.name)
  await dialog('重播绝杀')
  await shown(genericFinish)
  await press('Escape')
  await loc('.modal-end').waitFor()
  await ply(1)
  assert.deepEqual(errors, [])
  await d.close()
  d = null
  console.log('OK actual non-study mate triggers 一着定局, replay + skip restore verdict')
} catch (e) {
  if (d) {
    await d.shot('gallery-failure')
    console.log(d.errors, (await d.loc('body').innerText()).slice(-430))
  }
  throw e
} finally {
  await browser.close()
}
