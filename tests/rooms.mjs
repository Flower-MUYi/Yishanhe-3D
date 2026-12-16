import { strict as assert } from 'node:assert'
import { launch, desk, base } from './ui-driver.mjs'
import { localSignaling } from './signaling.mjs'

const browser = await launch()
const peers = []
const route = localSignaling()
const inspect = async (page) => {
  if (process.env.XQ_OFFLINE === '1') await route(page)
  page.on('requestfailed', (r) => {
    if (!r.url().includes('favicon'))
      console.log('request unsuccessful', new URL(r.url()).host, r.failure()?.errorText)
  })
  page.on('websocket', (ws) => console.log('signalling', new URL(ws.url()).host))
  page.on('response', (r) => {
    if (!r.url().includes('127.0.0.1')) console.log('http', new URL(r.url()).host, r.status())
  })
}
async function bring(d) {
  await d.p.bringToFront()
  await d.wait(200)
}
async function equalLedgers() {
  const [a, b] = await Promise.all(peers.map((d) => d.loc('.ledger').innerText()))
  assert.equal(a, b)
}
const create = async () => {
  const h = await desk(browser, 1270, 820, { power: true }, inspect)
  peers.push(h)
  await h.click('新对局')
  await h.dialog('同屏双人')
  await h.dialog('揭棋')
  await h.dialog('开始新局')
  await h.wait(550)
  await h.click('好友联机')
  await h.dialog('创建房间')
  await h.loc('.network p').filter({ hasText: '等候好友加入' }).waitFor({ timeout: 39000 })
  const code = (await h.loc('button.code').innerText()).trim()
  assert.equal(code.length, 6)
  console.log('OK host connected')
  const g = await desk(browser, 1220, 806, { power: true }, inspect)
  peers.push(g)
  await g.go(base + '?room=' + code)
  await g.loc('.side .primary').filter({ hasText: code }).waitFor({ timeout: 38000 })
  await g.loc('main[data-game="jieqi"]').waitFor({ timeout: 38000 })
  await g.loc('.modal-online').waitFor({ state: 'hidden', timeout: 16000 })
  await g.wait(720)
  assert.equal(await g.loc('main').getAttribute('data-game'), 'jieqi')
  assert.equal(await g.loc('.dock').filter({ hasText: '支招' }).count(), 0)
  return { h, g, code }
}
try {
  const { h, g, code } = await create()
  await bring(h)
  await h.move('b2b9')
  await h.ply(1)
  await bring(g)
  await g.ply(1)
  await g.wait(920)
  await equalLedgers()
  await g.move('h7h0', true)
  await g.ply(2)
  await bring(h)
  await h.ply(2)
  await h.wait(1200)
  await equalLedgers()
  console.log('OK two-way reveals / hidden captures')
  await h.click('悔棋')
  await bring(g)
  await g.confirm()
  await bring(h)
  await h.ply(1)
  await g.ply(1)
  await equalLedgers()
  console.log('OK undo')
  await bring(g)
  await g.click('房间 ' + code)
  await g.dialog('退出房间')
  await g.confirm()
  await bring(h)
  await h.loc('.network p').filter({ hasText: '断线' }).waitFor({ timeout: 21000 })
  await bring(g)
  await g.go(base + '?room=' + code)
  await g.ply(1)
  await g.wait(470)
  await equalLedgers()
  console.log('OK rejoin')
  await g.click('求和')
  await g.confirm()
  await bring(h)
  await h.confirm()
  await h.loc('.modal-end').waitFor()
  await g.loc('.modal-end').waitFor()
  await h.dialog('再来一局')
  await bring(g)
  await g.confirm()
  await bring(h)
  await h.ply(0)
  await g.ply(0)
  console.log('OK draw / rematch')
  await h.click('房间 ' + code)
  await h.dialog('认输')
  await h.confirm()
  await bring(g)
  await g.loc('.modal-end').waitFor()
  assert.match(await g.loc('.verdict').innerText(), /黑方胜/)
  console.log('OK resignation')
  for (const peer of peers) assert.deepEqual(peer.errors, [])
} catch (e) {
  for (const d of peers)
    console.log(
      'state',
      await d.loc('.network p').allInnerTexts(),
      await d.loc('main').getAttribute('data-ply'),
      d.errors
    )
  throw e
} finally {
  await browser.close()
}
