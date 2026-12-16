import { strict as assert } from 'node:assert'
import { launch, desk, base } from './ui-driver.mjs'
import { START, fromUci, legal, start } from '../src/game/rules.ts'
const browser = await launch()
let d
try {
  const health = async () => fetch(base + 'api/health').then((r) => r.json())
  const evaluate = (data, opts = {}) =>
    fetch(base + 'api/analysis', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      ...opts,
    })
  const run = async (data) => {
    const res = await evaluate({ start: START, path: [], ms: 1000, ...data })
    assert(res.ok)
    const records = (await res.text())
      .trim()
      .split('\n')
      .map((s) => JSON.parse(s))
      .filter(Boolean)
    const result = records.at(-1),
      pv = records.at(-2)
    assert(result.best)
    assert(pv.depth > 0)
    console.log(data.depth || 'unlimited depth', pv.depth, pv.nodes, pv.ms, result.best)
    return { best: result.best, depth: pv.depth, nodes: pv.nodes }
  }
  const quick = await run({ depth: 7, ms: 600 })
  const master = await run({ depth: 16, ms: 1800 })
  const top = await run({ depth: 0, ms: 6000 })
  assert(quick.depth <= 7 && master.depth <= 16 && top.depth > master.depth)
  assert(legal(start(), fromUci(top.best)))
  const avoid = await run({ skip: [top.best] })
  assert.notEqual(avoid.best, top.best)
  for (const input of [
    { start: '9/9/9/9/9/9/9/9/9/9 w', path: [] },
    { start: START, path: ['a2a9'] },
    { start: START, path: ['b2e2\nquit'] },
  ]) {
    const response = await evaluate(input)
    assert.equal(response.status, 400)
  }
  const ctrl = new AbortController()
  const pending = await evaluate({ start: START, path: [], ms: 22000 }, { signal: ctrl.signal })
  assert.equal((await health()).active, 1)
  ctrl.abort()
  await new Promise((r) => setTimeout(r, 350))
  assert.equal((await health()).active, 0)
  console.log('OK native UCI, root alternative, input checks and cancellation')
  d = await desk(browser, 1290, 820, { time: 2500, book: false })
  const { p, click, dialog, title, move, wait, ply, loc, shot, go, confirm } = d
  await click('支招')
  await wait(600)
  await click('停止')
  await wait(430)
  await ply(0)
  assert.equal((await health()).active, 0)
  await move('b2e2')
  await ply(1)
  await wait(485)
  await click('新对局')
  await wait(1500)
  await ply(1)
  await dialog('同屏双人')
  await dialog('应用到本局')
  await wait(2500)
  await ply(1)
  assert.equal((await health()).active, 0)
  await click('新对局')
  await dialog('人机对弈')
  await dialog('入门')
  await dialog('应用到本局')
  await ply(2)
  await wait(780)
  assert.match(await loc('.brief').innerText(), /本地搜索/)
  await click('新对局')
  await dialog('进阶')
  await dialog('黑方后行')
  await dialog('开始新局')
  await confirm()
  await ply(1)
  await wait(1050)
  await shot('black-bottom')
  await click('悔棋')
  await ply(0)
  await ply(1)
  await wait(830)
  await click('新对局')
  await dialog('揭棋')
  await dialog('红方先行')
  await dialog('宗师')
  await dialog('开始新局')
  await confirm()
  await wait(690)
  await move('b2b9')
  await ply(2)
  await wait(810)
  await shot('hidden-ai')
  assert.match(await loc('.brief').innerText(), /采样/)
  await click('新对局')
  await dialog('中国象棋')
  await dialog('开始新局')
  await confirm()
  await wait(685)
  await click('支招')
  await wait(1650)
  await shot('thinking')
  await ply(1)
  await ply(2)
  await wait(980)
  assert.match(await loc('.brief').innerText(), /Pikafish/)
  await click('悔棋')
  await ply(0)
  console.log(
    'OK hints, side changes, black opening restart, worker levels, hidden sampling, grandmaster response'
  )
  await go(base + '?fen=' + encodeURIComponent('4k4/9/7R1/6p2/9/1R7/9/9/9/2BK5 w') + '&mode=pvp')
  await click('支招')
  await ply(1)
  await wait(630)
  await shot('proven')
  assert.match(await loc('.brief').innerText(), /已验证 · 3 步制胜/)
  await loc('.brief').click()
  await loc('.certificate').waitFor()
  assert((await loc('.certificate li').count()) > 0)
  await shot('replies')
  console.log('proof report', await loc('.certificate').innerText())
  await d.close()
  d = null
} catch (e) {
  if (d) {
    console.log(d.errors)
    await d.shot('ai-failure')
    console.log((await d.loc('body').innerText()).slice(-400))
  }
  throw e
} finally {
  await browser.close()
}
