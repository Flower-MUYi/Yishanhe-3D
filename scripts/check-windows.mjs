// Launch the unpacked server with its bundled Node and exercise the actual WebGL board.
// Do not invoke the --open flag: the user's normal browser session must remain untouched.
import { strict as assert } from 'node:assert'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { join, resolve, relative } from 'node:path'
import { existsSync } from 'node:fs'
import { setTimeout as pause } from 'node:timers/promises'

const dir = resolve(process.argv[2])
assert.match(
  relative(process.cwd(), dir).replaceAll('\\', '/'),
  /^\.release-check\/verify-[\da-f]{16}\/Yishanhe-3D$/
)
assert(!existsSync(join(dir, 'node_modules')))
const probe = createServer()
probe.listen(0, '127.0.0.1')
await once(probe, 'listening')
const port = probe.address().port
probe.close()
await once(probe, 'close')
const base = 'http://127.0.0.1:' + port + '/'
process.env.XQ_URL = base
const service = spawn(join(dir, 'runtime/node.exe'), ['scripts/serve.mjs'], {
  cwd: dir,
  env: { ...process.env, PORT: String(port) },
  stdio: ['ignore', 'ignore', 'inherit'],
  windowsHide: true,
})
let browser
try {
  let health
  for (let attempt = 0; attempt < 40 && service.exitCode === null; attempt++) {
    try {
      health = await fetch(base + 'api/health', { signal: AbortSignal.timeout(500) }).then((r) => r.json())
      break
    } catch {
      await pause(125)
    }
  }
  assert.equal(health?.family, 'Yishanhe-3D', 'Bundled server did not start')
  assert.equal(health.native, false)
  const failed = []
  const { desk, launch } = await import('../tests/ui-driver.mjs')
  browser = await launch()
  const d = await desk(browser, 1360, 820, { power: true, book: false, time: 2500 }, async (p) => {
    await p.route('**/*', (route) => {
      const url = new URL(route.request().url())
      if (!['http:', 'https:'].includes(url.protocol) || url.origin + '/' === base) return route.continue()
      failed.push(url.origin)
      return route.abort()
    })
    p.on('response', (r) => {
      if (r.status() >= 400) failed.push([r.status(), new URL(r.url()).pathname])
    })
  })
  await d.move('b2e2')
  await d.ply(2)
  await d.wait(500)
  assert.doesNotMatch(await d.loc('.brief').innerText(), /Pikafish/)
  await d.click('悔棋')
  await d.ply(0)
  await d.click('绝杀演武', 'nav')
  await d.dialog('观赏动画')
  await d.loc('.studies button').filter({ hasText: '海底捞月' }).first().click()
  await d.loc('.film-overlay[data-film="lotus"]').waitFor()
  await d.p.getByRole('button', { name: '跳过', exact: true }).click()
  await d.loc('.modal-drills').waitFor()
  await d.title('关闭')
  await d.ply(0)
  await d.close()
  assert.deepEqual(failed, [])
  console.log(
    'Windows kit OK: isolated server + bundled Node, worker AI, undo, lotus preview, no external services or HTTP failures'
  )
} finally {
  await browser?.close()
  if (service.exitCode === null) service.kill()
}
