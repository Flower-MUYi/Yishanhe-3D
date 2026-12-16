import { chromium } from 'playwright'
import fs from 'node:fs'
fs.mkdirSync('.test-output', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-webgl', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({
    viewport: { width: +process.argv[2] || 1440, height: +process.argv[3] || 900 },
  })
  page.on('pageerror', (e) => console.error(e))
  page.on('console', (m) => {
    if (m.type() !== 'debug') console.log(m.text().slice(0, 700))
  })
  await page.goto('http://127.0.0.1:5188/' + (process.argv[4] ?? 'tests/look.html'), {
    waitUntil: 'domcontentloaded',
  })
  await page.waitForFunction(() => window.s || document.querySelector('[data-ready=true]'), null, {
    timeout: 20000,
  })
  await page.waitForTimeout(700)
  if (process.argv[5]) await page.evaluate(process.argv[5])
  await page.waitForTimeout(800)
  console.log(
    await page.evaluate(() => [window.s?.renderer.info.render, document.body.innerText.slice(0, 130)])
  )
  await page.screenshot({ path: '.test-output/look.png' })
} finally {
  await browser.close()
}
