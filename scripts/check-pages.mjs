// Reproduce GitHub Pages under a *non-root* path with no network or native engine.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { resolve, extname, sep } from 'node:path'
import { readFile } from 'node:fs/promises'
import { exercises } from '../src/game/exercises.ts'

const dir = resolve(process.argv[2] || 'dist-pages')
const mount = '/Yishanhe-3D/'
const served = new Set()
const broken = []
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.otf': 'font/otf',
  '.json': 'application/json',
  '.png': 'image/png',
  '.txt': 'text/plain',
}
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  try {
    assert.equal(req.method, 'GET')
    assert(path.startsWith(mount))
    const key = decodeURIComponent(path.slice(mount.length)) || 'index.html'
    const file = resolve(dir, key)
    assert(file.startsWith(dir + sep))
    const content = types[extname(file)]
    assert(content)
    const data = await readFile(file)
    served.add(key)
    res.writeHead(200, { 'Content-Type': content, 'X-Content-Type-Options': 'nosniff' }).end(data)
  } catch {
    broken.push(path)
    res.writeHead(404).end()
  }
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port
const base = origin + mount
process.env.XQ_URL = base
let browser
try {
  const { desk, launch } = await import('../tests/ui-driver.mjs')
  browser = await launch()
  async function probe(settings) {
    return desk(browser, 1440, 900, { autoHint: false, power: true, time: 2500, ...settings }, async (p) => {
      await p.route('**/*', (route) => {
        const url = new URL(route.request().url())
        if (!['http:', 'https:'].includes(url.protocol) || url.origin === origin) return route.continue()
        broken.push('Unexpected external request: ' + url.origin)
        return route.abort()
      })
    })
  }
  const d = await probe({ book: true })
  await d.p.evaluate(() => document.fonts.ready.then(() => true))
  assert(
    await d.p.evaluate(
      () => !!document.querySelector('#field canvas, canvas#field, canvas')?.getContext('webgl2')
    )
  )
  assert(![...served].some((f) => f.startsWith('tb/') || f === 'openings.json'), 'Avoid eager database fetch')
  await d.click('支招')
  await d.loc('.hintbox').waitFor()
  assert.match(await d.loc('.brief').innerText(), /开局库/)
  assert(served.has('openings.json'))
  await d.click('分享')
  await d.loc('img.poster').waitFor()
  const link = new URL(await d.loc('input.url').inputValue())
  assert.equal(link.origin + link.pathname, base, 'Share target fell back to another game')
  assert(link.search.length > 1)
  await d.title('关闭')
  for (const name of ['云阙月华', '赤壁烽烟', '听竹山房']) {
    await d.click('场景')
    await d.loc('.scenes button').filter({ hasText: name }).click()
    await d.wait(450)
  }
  await d.click('绝杀演武', 'nav')
  await d.dialog('观赏动画')
  assert.equal(await d.loc('.studies button').count(), 17)
  await d.loc('.studies button').first().click()
  await d.loc('.film-overlay[data-film="twin"]').waitFor()
  await d.p.getByRole('button', { name: '暂停动画', exact: true }).click()
  await d.p.getByRole('slider', { name: '绝杀动画进度' }).press('Home')
  await d.p.getByRole('button', { name: '上一式', exact: true }).click()
  await d.loc('.film-overlay[data-film="generic"]').waitFor()
  await d.p.keyboard.press('Escape')
  await d.loc('.modal-drills').waitFor()
  await d.title('关闭')
  await d.ply(0)
  await d.go(base + '?mode=pvp&fen=' + encodeURIComponent(exercises.at(-1)[2]))
  await d.click('支招')
  await d.loc('.hintbox').waitFor({ timeout: 18000 })
  assert.match(await d.loc('.brief').innerText(), /63 步制胜/)
  for (const f of [
    'tb/manifest.json',
    'tb/xraabb.json',
    'kai.otf',
    'brush.otf',
    'seal.svg',
    'dawn.png',
    'dusk.png',
    'moon.png',
  ])
    assert(served.has(f), 'Expected successful request: ' + f)
  await d.close()
  const play = await probe({ book: false })
  await play.move('b2e2')
  await play.ply(2)
  await play.wait(420)
  assert(
    [...served].some((f) => f.startsWith('assets/think.worker-')),
    'No browser search worker loaded'
  )
  assert.doesNotMatch(await play.loc('.brief').innerText(), /Pikafish/)
  await play.click('悔棋')
  await play.ply(0)
  await play.close()
  assert.deepEqual(broken, [])
  console.log(
    'Pages subpath OK:',
    mount,
    'WebGL2, opening, share, 3 scenes, film controls, 63-ply ending, worker AI and undo;',
    served.size,
    'resources; no outside requests'
  )
} finally {
  await browser?.close()
  server.close()
  server.closeAllConnections()
}
